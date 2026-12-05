import test from 'node:test';
import assert from 'node:assert/strict';
import {readInitialData} from '../src/site-initial-data.js';

test('initial data is used only when the browser has no saved value', () => {
  const seed = {custom:[{id:'example'}]};
  const empty = {getItem: () => null};
  const initial = readInitialData(empty, 'templates', seed);
  assert.deepEqual(initial, seed);
  initial.custom.pop();
  assert.equal(seed.custom.length, 1);
  assert.deepEqual(readInitialData({getItem: () => '{"custom":[]}'}, 'templates', seed), {custom:[]});
  assert.deepEqual(readInitialData({getItem: () => '[]'}, 'fonts', [1]), []);
});
