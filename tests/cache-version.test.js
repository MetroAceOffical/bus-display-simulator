import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
test('页面为脚本和样式提供版本参数，避免使用旧缓存', () => {
  const html=readFileSync(new URL('../display.html',import.meta.url),'utf8');
  assert.match(html,/href="style\.css\?v=[^"]+"/);
  assert.match(html,/src="src\/app\.js\?v=[^"]+"/);
});
