export const sourceBegin = 'BEGIN_NIHONGO_BATCH_V1';
export const sourceEnd = 'END_NIHONGO_BATCH_V1';
export const sourceLimit = 11600;

function strings(values, length) {
  return Array.isArray(values) && values.length === length && values.every(value => typeof value === 'string' && value.trim());
}

// A complete bounded source remains recoverable when later display text is truncated.
export function decodeIntensiveSource(text) {
  const start = text.indexOf(sourceBegin);
  const end = text.indexOf(sourceEnd, start + sourceBegin.length);
  if (start < 0 || end < 0 || end + sourceEnd.length > sourceLimit) throw Error('Complete source markers must fit within 11600 characters');
  const source = text.slice(start, end + sourceEnd.length);
  const data = JSON.parse(text.slice(start + sourceBegin.length, end).trim());
  if (data.v !== 1 || !/^\d{4}-\d{2}-\d{2}$/.test(data.date || '') || !/^\d{2}:\d{2}$/.test(data.time || '') || !strings(data.groups, 5)) throw Error('Invalid source identity or groups');
  if (!Array.isArray(data.s) || data.s.length !== 50 || !Array.isArray(data.e) || data.e.length !== 20 || !Array.isArray(data.g) || data.g.length !== 10 || !Array.isArray(data.q) || data.q.length !== 10) throw Error('Source must contain 50 sentences, 20 expressions, 10 grammar entries and 10 quizzes');
  const sentences = data.s.map((row, index) => {
    if (!Array.isArray(row) || row.length !== 5 || !strings(row.slice(0, 4), 4) || !Array.isArray(row[4]) || row[4].length < 1) throw Error('Incomplete source sentence');
    const [jp, kana, pron, ko, entries] = row;
    const words = entries.map(word => {
      if (strings(word, 3)) return {jp: word[0], kana: word[1], ko: word[2]};
      if (strings(word, 2) && /^[\p{Script=Hiragana}\p{Script=Katakana}ー・\s]+$/u.test(word[0])) return {jp: word[0], kana: word[0], ko: word[1]};
      throw Error('Vocabulary reading missing');
    });
    return {jp, kana, pron, ko, words, point: '', grammar: '', group: data.groups[Math.floor(index / 10)]};
  });
  const expressions = data.e.map(row => {
    if (!strings(row, 3)) throw Error('Incomplete expression');
    return {jp: row[0], kana: row[1], ko: row[2]};
  });
  const grammar = data.g.map(row => {
    if (!strings(row, 4)) throw Error('Incomplete grammar');
    return {jp: row[0], ko: row[1], explanation: row[1], example: row[2], translation: row[3]};
  });
  const quizzes = data.q.map(row => {
    if (!Array.isArray(row) || row.length !== 4 || !strings([row[0], row[3]], 2) || !strings(row[1], 4) || new Set(row[1]).size !== 4 || !Number.isInteger(row[2]) || row[2] < 0 || row[2] > 3) throw Error('Incomplete quiz');
    return {question: row[0], options: row[1], correct: row[2], explanation: row[3]};
  });
  return {date: data.date, time: data.time, source, content: {sentences, expressions, grammar, quizzes}};
}

export function captureSourceForRun(result) {
  if (!result.run_id || !result.scheduled_for || typeof result.content_text !== 'string') throw Error('Recorded run identity and source required');
  const decoded = decodeIntensiveSource(result.content_text);
  const time = new Date(result.scheduled_for);
  if (!Number.isFinite(time.getTime())) throw Error('Invalid scheduled time');
  const date = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Seoul'}).format(time);
  const clock = new Intl.DateTimeFormat('en-GB', {timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hour12: false}).format(time);
  if (decoded.date !== date || decoded.time !== clock) throw Error('Source does not match the recorded Korean execution time');
  return {date, run_id: result.run_id, scheduled_for: result.scheduled_for, content: decoded.content,
    source: {automation_id: '6aa1f93636708191b1a446ae704d14f3', run_id: result.run_id,
      scheduled_for: result.scheduled_for, content_truncated: false,
      result_content_truncated: result.content_truncated === true,
      format: 'complete_capsule_v1', text: decoded.source}};
}

export function captureCompletedResult(result) {
  if (!result.completed_at) throw Error('Completed run result required');
  return captureSourceForRun(result);
}
