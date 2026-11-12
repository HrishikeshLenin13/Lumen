import assert from 'node:assert/strict';
import { test } from 'node:test';
import { floodFill } from '../js/data-core.mjs';

const replacement = [123, 45, 6, 255];

function referenceFill(pixels, width, height, start) {
  const target = pixels.slice(start * 4, start * 4 + 4);
  const seen = new Set();
  const pending = [start];
  let count = 0;
  while (pending.length) {
    const pixel = pending.pop();
    if (seen.has(pixel)) continue;
    seen.add(pixel);
    const offset = pixel * 4;
    if (!target.every((value, channel) => value === pixels[offset + channel])) continue;
    pixels.set(replacement, offset);
    count += 1;
    const x = pixel % width;
    const y = Math.floor(pixel / width);
    if (x > 0) pending.push(pixel - 1);
    if (x + 1 < width) pending.push(pixel + 1);
    if (y > 0) pending.push(pixel - width);
    if (y + 1 < height) pending.push(pixel + width);
  }
  return count;
}

test('span fill matches four-neighbor fill across irregular color and alpha boundaries', () => {
  let seed = 0xabc;
  for (let trial = 0; trial < 100; trial += 1) {
    const width = 1 + trial % 13;
    const height = 1 + trial % 11;
    const original = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < original.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      original[i] = (seed >>> 27) < 6 ? 255 : 0;
      original[i + 3] = (seed >>> 23 & 3) === 0 ? 0 : 255;
    }
    const start = trial % (width * height);
    const expected = original.slice();
    assert.equal(floodFill(original, width, height, start % width, Math.floor(start / width), replacement),
      referenceFill(expected, width, height, start), 'painted count for trial ' + trial);
    assert.deepEqual(original, expected, 'result for trial ' + trial);
  }
});

test('solid fills stack only one seed per additional row', () => {
  const width = 640;
  const height = 480;
  const pixels = new Uint8ClampedArray(width * height * 4);
  let pushes = 0;
  const original = Array.prototype.push;
  Array.prototype.push = function (...items) {
    pushes += items.length;
    return original.apply(this, items);
  };
  let painted;
  try {
    painted = floodFill(pixels, width, height, 0, 0, replacement);
  } finally {
    Array.prototype.push = original;
  }
  assert.equal(painted, width * height);
  assert.equal(pushes, height - 1);
});
