import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as api from '../js/data-core.mjs';

test('batch-01: calendar dates reject year zero and impossible days', () => {
  assert.equal(api.isCalendarDate('0000-01-01'), false);
  assert.equal(api.isCalendarDate('0001-01-01'), true);
  assert.equal(api.isCalendarDate('10000-01-01'), false);
  assert.equal(api.isCalendarDate('2026-02-30'), false);
});

test('batch-01: migrated tasks drop impossible due dates', () => {
  const tasks = api.normalizeData({
    tasks: [
      { text: 'ok', due: '2026-10-20', createdAt: 'x' },
      { text: 'bad', due: '2026-02-30', createdAt: 'x' },
    ],
  }).tasks;
  assert.equal(tasks[0].due, '2026-10-20');
  assert.equal(tasks[1].due, undefined);
});

test('batch-01: migrated events ignore impossible reminded dates', () => {
  const events = api.normalizeData({
    events: [{ date: '2026-01-01', text: 'Call', time: '09:00', reminded: '2026-02-30' }],
  }).events;
  assert.equal(events[0].reminded, true);
});

test('batch-01: log filtering tolerates missing collections and rows', () => {
  assert.deepEqual(api.filterLogs(null), []);
  assert.deepEqual(api.filterLogs([null, { at: '2026-01-01', text: 'work', h: 1 }], { query: 'work' }), [
    { at: '2026-01-01', text: 'work', h: 1 },
  ]);
});

test('batch-01: finished timers do not resume as running', () => {
  const state = api.restoreTimerState({ running: true, finished: true, endAt: 5000, secondsLeft: 12 }, 25, 100);
  assert.equal(state.running, false);
  assert.equal(state.finished, true);
  assert.equal(state.endAt, null);
});

test('batch-01: minefields honor in-bounds safe openings', () => {
  const field = api.createMinefield(3, 3, 2, 99, () => 0.5);
  const safeZone = new Set([0, ...api.neighbors(0, 3, 3)]);
  for (let index = 0; index < field.length; index += 1) {
    if (safeZone.has(index)) assert.equal(field[index].mine, false);
  }
});

test('batch-01: reveal ignores malformed boards without throwing', () => {
  const prior = new Set([2]);
  assert.deepEqual(api.revealArea(null, 1, 1, 0, prior), prior);
});

test('batch-01: log export tolerates malformed input', () => {
  assert.match(api.logsToCsv(null), /^"Date"/);
  const csv = api.logsToCsv([null, { at: 'now', h: 1, text: 'ok', tags: [] }]);
  assert.match(csv, /"ok"/);
  assert.doesNotMatch(csv, /null/);
});

test('batch-01: copy naming tolerates missing inputs', () => {
  assert.equal(api.copyName(null, null), '');
  assert.equal(api.copyName('a.txt', ['a.txt']), 'Copy of a.txt');
});

test('batch-01: cloning tolerates missing file lists', () => {
  assert.deepEqual(api.cloneFiles(null, 'a', null, () => 'b'), []);
});

test('batch-01: unknown paint shapes fall back to lines', () => {
  const points = api.shapePoints('star', 0, 0, 3, 3);
  assert.deepEqual(points[0], [0, 0]);
  assert.deepEqual(points.at(-1), [3, 3]);
});

test('batch-01: note statistics count legacy mac line endings', () => {
  assert.deepEqual(api.noteStats('a\rb'), { words: 2, characters: 3, lines: 2 });
  assert.deepEqual(api.noteStats('a\r\nb'), { words: 2, characters: 4, lines: 2 });
});

test('batch-01: neighbor lookup rejects out-of-range indices', () => {
  assert.deepEqual(api.neighbors(9, 3, 3), []);
  assert.deepEqual(api.neighbors(0, 0, 3), []);
});

test('batch-01: paint fill rejects missing pixel buffers', () => {
  assert.equal(api.floodFill(null, 1, 1, 0, 0, [1, 2, 3, 255]), 0);
});

test('batch-01: smudge rejects uneven pixel buffers without throwing', () => {
  const odd = new Uint8ClampedArray(3);
  assert.equal(api.smudgePixels(odd), odd);
  assert.deepEqual([...odd], [0, 0, 0]);
});