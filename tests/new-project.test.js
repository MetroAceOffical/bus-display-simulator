import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeNewProject, validateLayout, regionSize } from '../src/layout.js';

test('new projects start with one independent editable example region', () => {
  const first=makeNewProject(), second=makeNewProject();
  assert.equal(first.regions.length,1);
  assert.equal(first.regions[0].name,'示例分区');
  assert.equal(validateLayout(first).ok,true);
  assert.ok(regionSize(first.regions[0]).width<=first.width);
  first.regions[0].text='修改';
  assert.notEqual(first.regions[0].text,second.regions[0].text);
});
