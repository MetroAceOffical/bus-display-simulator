import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRegion, snapPosition, seamWarnings } from '../src/layout.js';
const a={...makeRegion('a'),x:10,y:10,cols:3,rows:3,dot:4,gapX:2,gapY:2};
const b={...a,id:'b'};
const move=(r,others=[a])=>snapPosition(r,{width:300,height:300,regions:[...others,r]},6);
test('相邻分区吸附时接缝保留灯珠间距并对齐行列',()=>{
  assert.deepEqual(move({...b,x:27,y:11}),{x:28,y:10});
  assert.deepEqual(move({...b,x:-7,y:11}),{x:-8,y:10});
  assert.deepEqual(move({...b,x:11,y:27}),{x:10,y:28});
  assert.deepEqual(move({...b,x:11,y:-7}),{x:10,y:-8});
});
test('吸附计算保留居中边距，剩余空间过大时提示',()=>{
  const large={...a,boxWidth:18};const right={...b,x:28,y:10};
  assert.deepEqual(move(right,[large]),{x:29,y:10});
  const padded={...a,boxWidth:24}; const touching={...b,x:34,y:10};
  assert.equal(seamWarnings(touching,{regions:[padded,touching]}).length,1);
});
test('不改变不同灯珠参数的边框吸附，并避免推入其他分区',()=>{
  assert.deepEqual(move({...b,x:27,y:11,dot:5}),{x:26,y:10});
  const obstacle={...a,id:'obstacle',x:29,y:10};const moving={...b,x:26,y:10};
  const pos=move(moving,[a,obstacle]);
  assert.notEqual(pos.x,28);
});
