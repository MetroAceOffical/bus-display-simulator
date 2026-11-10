import test from 'node:test';
import assert from 'node:assert/strict';
import { rulerMarks, clampZoom } from '../src/zoom.js';

test('标尺每五格标注并按灯珠间距和居中偏移定位', () => {
  assert.deepEqual(rulerMarks(12, 4, 2, 3), [{number:5,position:29},{number:10,position:59}]);
  assert.deepEqual(rulerMarks(4, 1, 0, 0), []);
});
test('缩放限制在允许范围内', () => {
  assert.equal(clampZoom(0.1,1,20),1);
  assert.equal(clampZoom(30,1,20),20);
  assert.equal(clampZoom(2.5,1,20),2.5);
});
