import test from 'node:test';
import assert from 'node:assert/strict';
import { WIDTH, HEIGHT, REGIONS, DEFAULT_FIELDS, normalizeText } from '../src/model.js';
test('regions cover the whole screen exactly once', () => { const cells = new Uint8Array(WIDTH * HEIGHT); for (const r of REGIONS) for (let y = r.y; y < r.y + r.height; y++) for (let x = r.x; x < r.x + r.width; x++) cells[y * WIDTH + x]++; assert.ok(cells.every(n => n === 1)); });
test('default fields and normalized input', () => { assert.deepEqual(Object.values(DEFAULT_FIELDS), ['\u5965\u4f53\u4e1c\u95e8', '124', '\u533a\u95f4', '\u52a0\u8f66', '\u795e\u6b66\u95e8']); assert.equal(normalizeText('a\r\nb\nc'), 'a b c'); assert.equal(normalizeText(''), ''); });
