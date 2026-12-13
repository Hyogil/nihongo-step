export const normalizeSentence = text => text.normalize('NFKC').replace(/[\p{P}\s]/gu, '');

export function expandLessons(days) {
  return days.flatMap(day => {
    const rounds = day.content.sentences?.length ? [day] : [];
    const batches = [...(day.content.batches || [])].sort((a, b) => b.scheduled_for.localeCompare(a.scheduled_for) || b.run_id.localeCompare(a.run_id));
    return [...batches.map(batch => ({
      lesson_date: day.lesson_date + '#' + batch.run_id,
      source_date: day.lesson_date,
      run_id: batch.run_id,
      scheduled_for: batch.scheduled_for,
      source: batch.source,
      content: batch.content
    })), ...rounds];
  });
}

export function lessonCounts(days) {
  const rounds = expandLessons(days);
  const sentences = rounds.flatMap(round => round.content.sentences);
  return {rounds: rounds.length, sentences: sentences.length,
    unique_sentences: new Set(sentences.map(sentence => normalizeSentence(sentence.jp))).size};
}

export function batchSignature(content) {
  return content.sentences.map(sentence => normalizeSentence(sentence.jp)).sort().join('\n');
}

export function validateBatch(data) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date || '') || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(data.run_id || '')) throw Error('Invalid batch identity');
  const time = new Date(data.scheduled_for);
  if (!Number.isFinite(time.getTime()) || new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Seoul'}).format(time) !== data.date) throw Error('Batch date must match Korean execution date');
  const {content, source} = data;
  if (!source || source.run_id !== data.run_id || source.scheduled_for !== data.scheduled_for || source.automation_id !== '6aa1f93636708191b1a446ae704d14f3' || source.content_truncated !== false || !source.text?.trim()) throw Error('Complete original source required');
  if (content?.batches || content?.batch_revision) throw Error('Nested batches are invalid');
  if (content?.sentences?.length !== 50 || content.sentences.some(s => !s.jp || !s.kana || !s.pron || !s.ko || !s.words?.length || s.words.some(w => !w.jp || !w.kana || !w.ko))) throw Error('50 complete sentences required');
  if (new Set(content.sentences.map(s => normalizeSentence(s.jp))).size !== 50) throw Error('Duplicate normalized sentence within batch');
  for (const key of ['expressions', 'grammar']) {
    if (!content[key]?.length || content[key].some(item => !item.jp || !item.ko)) throw Error('Complete expressions and grammar required');
  }
  if (!content.quizzes?.length || content.quizzes.some(q => !q.question || !Array.isArray(q.options) || q.options.length < 2 || !Number.isInteger(q.correct) || !q.options[q.correct] || !q.explanation)) throw Error('Complete original quizzes required');
  if (content.sentences.some(sentence => !source.text.includes(sentence.jp) && !(source.format === 'complete_capsule_v1' && source.text.includes(JSON.stringify(sentence.jp).slice(1, -1))))) throw Error('Sentence absent from original source');
}
