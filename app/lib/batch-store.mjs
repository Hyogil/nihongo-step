import {randomUUID} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {batchSignature, lessonCounts, validateBatch} from './lesson-batches.mjs';

export async function readLessonDays(db) {
  const days = [];
  for (let offset = 0; ; offset += 100) {
    const page = await db.from('lessons').select('lesson_date,content').order('lesson_date', {ascending: false}).range(offset, offset + 99);
    if (page.error) throw Error('Lesson read failed');
    days.push(...page.data);
    if (page.data.length < 100) return days;
  }
}

// A short revision filter avoids putting private lesson JSON in the request URL.
export async function compareAndSaveDay(db, date, previous, content) {
  let query = db.from('lessons').update({content: {...content, batch_revision: randomUUID()}}).eq('lesson_date', date);
  query = previous.batch_revision ? query.eq('content->>batch_revision', previous.batch_revision) : query.is('content->batch_revision', null);
  const result = await query.select('lesson_date');
  if (result.error) throw Error('Lesson write failed');
  return result.data.length === 1;
}

function findRun(days, runId) {
  for (const day of days) {
    const batch = day.content.batches?.find(item => item.run_id === runId);
    if (batch) return {date: day.lesson_date, batch};
  }
}

function sameBatch(a, b) {
  // Retrieval can truncate later display text while the bounded original stays complete.
  const {result_content_truncated: aFlag, ...aSource} = a.source;
  const {result_content_truncated: bFlag, ...bSource} = b.source;
  return a.run_id === b.run_id && a.scheduled_for === b.scheduled_for &&
    isDeepStrictEqual(a.content, b.content) && isDeepStrictEqual(aSource, bSource);
}

export async function inspectBatches(db, runIds) {
  const days = await readLessonDays(db);
  return {counts: lessonCounts(days), runs: runIds.map(run_id => {
    const found = findRun(days, run_id);
    return found ? {run_id, date: found.date, status: 'registered', verified: found.batch.content.sentences.length}
      : {run_id, status: 'pending'};
  })};
}

export async function importBatch(db, data) {
  validateBatch(data);
  const {date, run_id, scheduled_for, content, source} = data;
  const initial = await readLessonDays(db);
  const before = lessonCounts(initial);
  const expected = {run_id, scheduled_for, content, source};
  const signature = batchSignature(content);
  for (let attempt = 0; attempt < 8; attempt++) {
    const days = attempt === 0 ? initial : await readLessonDays(db);
    const existing = findRun(days, run_id);
    if (existing) {
      if (existing.date !== date || !sameBatch(existing.batch, expected)) return {httpStatus: 409, error: 'different batch already exists', date, run_id, before, after: lessonCounts(days)};
      return {status: 'already_registered', date, run_id, verified: 50, before, after: lessonCounts(days)};
    }
    const duplicate = days.flatMap(day => day.content.batches || []).find(batch => batchSignature(batch.content) === signature);
    if (duplicate) return {httpStatus: 409, error: 'duplicate normalized batch', run_id, existing_run_id: duplicate.run_id, before, after: lessonCounts(days)};
    const day = days.find(item => item.lesson_date === date);
    if (!day) {
      const result = await db.from('lessons').insert({lesson_date: date, content: {sentences: [], expressions: [], grammar: [], quizzes: [], batch_revision: randomUUID(), batches: [expected]}});
      if (result.error?.code === '23505') continue;
      if (result.error) throw Error('Batch insert failed');
    } else if (!await compareAndSaveDay(db, date, day.content, {...day.content, batches: [...(day.content.batches || []), expected]})) continue;
    const saved = await readLessonDays(db);
    const actual = findRun(saved, run_id);
    if (!actual || actual.date !== date || !isDeepStrictEqual(actual.batch, expected)) throw Error('Batch readback failed');
    return {status: 'created', date, run_id, verified: 50, before, after: lessonCounts(saved)};
  }
  throw Error('Concurrent updates, retry original request');
}
