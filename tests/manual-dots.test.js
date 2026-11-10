import test from 'node:test';
import assert from 'node:assert/strict';
import { manualSignature, hitDot } from '../src/manual-dots.js';
const r={id:'a',x:10,y:20,cols:3,rows:2,dot:4,gapX:2,gapY:2,shape:'circle',text:'A',font:'hei',size:8,align:'left'};
test('位置和对齐变化保留修正，文字与阵列变化清除',()=>{
 const sig=manualSignature(r);
 for(const changes of [{x:30,y:50},{align:'right'},{on:'#ffffff'}])assert.equal(manualSignature({...r,...changes}),sig);
 for(const changes of [{text:'B'},{cols:4},{size:9},{gapX:3},{dot:3},{shape:'pixel'}])assert.notEqual(manualSignature({...r,...changes}),sig);
});
test('命中检测依据实际灯珠与分区内居中位置',()=>{
 assert.deepEqual(hitDot({...r,boxWidth:18},11,21),{x:0,y:0,index:0});
 assert.deepEqual(hitDot({...r,boxWidth:18},17,21),{x:1,y:0,index:1});
 assert.equal(hitDot({...r,boxWidth:18},15,21),null);
});
test('未使用字符的字模变化不清除当前分区的修正',()=>{
 const font={glyphs:{A:{rows:['1']},B:{rows:['0']}}};
 const initial=manualSignature(r,font);
 assert.equal(manualSignature(r,{glyphs:{...font.glyphs,B:{rows:['1']}}}),initial);
 assert.notEqual(manualSignature(r,{glyphs:{...font.glyphs,A:{rows:['0']}}}),initial);
});
