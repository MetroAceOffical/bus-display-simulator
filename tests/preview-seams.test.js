import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRegion, previewSeamBridges } from '../src/layout.js';
const left={...makeRegion('left'),x:0,y:0,cols:3,rows:3,dot:4,gapX:2,gapY:2,background:'#111111'};
test('匹配点阵的接缝仅在预览中补足背景',()=>{
 const right={...left,id:'right',x:18};
 assert.deepEqual(previewSeamBridges([left,right]),[{x:16,y:0,width:2,height:16,color:'#111111'}]);
 const below={...left,id:'below',y:18};
 assert.deepEqual(previewSeamBridges([left,below]),[{x:0,y:16,width:16,height:2,color:'#111111'}]);
});
test('不掩盖实际空白、错位点阵和背景不一致的间隙',()=>{
 assert.deepEqual(previewSeamBridges([left,{...left,id:'far',x:25}]),[]);
 assert.deepEqual(previewSeamBridges([left,{...left,id:'shift',x:18,y:1}]),[]);
 assert.deepEqual(previewSeamBridges([left,{...left,id:'color',x:18,background:'#222222'}]),[]);
});

test('横向和纵向接缝交会处不会露出棋盘格',()=>{
 const long={...left,rows:6};const upper={...left,id:'upper',x:18};const lower={...left,id:'lower',x:18,y:18};
 assert.ok(previewSeamBridges([long,upper,lower]).some(r=>r.x===16 && r.y===16 && r.width===2 && r.height===2));
});
