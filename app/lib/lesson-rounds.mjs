const DAY_MS = 86_400_000;
const FIRST_ROUND = Date.parse('2026-09-29T00:00:00Z');

// The original morning lesson series is numbered by its Korean calendar date.
// A missing import must not change the labels of any other lesson.
export function lessonRoundLabel(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return '';
  const time = Date.parse(date + 'T00:00:00Z');
  if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== date) return '';
  return time < FIRST_ROUND ? date : `${(time - FIRST_ROUND) / DAY_MS + 1}회차`;
}
