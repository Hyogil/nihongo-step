import assert from 'node:assert/strict';
import test from 'node:test';
import {lessonRoundLabel} from './lesson-rounds.mjs';

test('matches numbered notifications across month boundaries and gaps', () => {
  const dates = ['2026-09-29', '2026-10-09', '2026-10-26', '2026-11-19', '2026-12-06', '2026-12-07'];
  assert.deepEqual(dates.map(lessonRoundLabel), ['1회차', '11회차', '28회차', '52회차', '69회차', '70회차']);
});
test('backfilling missing dates never changes existing labels', () => {
  const before = ['2026-10-27', '2026-11-20', '2026-12-06'];
  const after = [...before, '2026-09-29', '2026-11-19'].sort();
  assert.deepEqual(after.filter(date => before.includes(date)).map(lessonRoundLabel), ['29회차', '53회차', '69회차']);
});
test('handles out-of-series and impossible dates', () => {
  assert.equal(lessonRoundLabel('2026-09-28'), '2026-09-28');
  for (const invalid of [undefined, '2026-02-30', '2026-12-32', '2026-12-7']) {
    assert.equal(lessonRoundLabel(invalid), '');
  }
});
