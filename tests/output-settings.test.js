import test from 'node:test';
import assert from 'node:assert/strict';
import { outputFilename } from '../src/output-settings.js';

test('输出名称自动补全扩展名并拒绝无效文件名', () => {
  assert.equal(outputFilename('南京 702', 'png'), '南京 702.png');
  assert.equal(outputFilename('配置.JSON', 'json'), '配置.JSON');
  for (const name of ['', '../配置', 'CON', 'name.', '坏|名称']) assert.equal(outputFilename(name, 'json'), null);
});
