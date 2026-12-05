import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeGif, frameDelays, frameSchedule, GifEncoder } from '../src/gif-encode.js';
import { scrollOffset } from '../src/scroll.js';

test('默认 GIF 每 20 毫秒采样，速度 50 时每帧前进一列',()=>{
  const frames=frameSchedule(0,1);
  assert.equal(frames.length,50);
  frames.forEach(({time,delay},i)=>{
    assert.equal(delay,2);
    assert.equal(scrollOffset({direction:'right',speed:50,elapsed:time},{left:0,right:1},{width:100}).x,i);
  });
  const options={width:1,height:1,frames:[new Uint8ClampedArray([255,0,0,255])]};
  assert.deepEqual(encodeGif(options),encodeGif({...options,fps:50}));
});
test('50 fps 截取片段不产生 10 毫秒的尾帧',()=>{
  assert.deepEqual(frameSchedule(7,7.05,50),[{time:7,delay:2},{time:7.02,delay:3}]);
  assert.deepEqual(frameSchedule(7,7.01,50),[{time:7,delay:2}]);
});

test('25 与 24 fps 的帧延迟累计保持时长',()=>{
  assert.equal(frameDelays(25,25).reduce((a,b)=>a+b,0),100);
  const delays=frameDelays(24,24);assert.equal(delays.reduce((a,b)=>a+b,0),100);assert.ok(delays.includes(4) && delays.includes(5));
});
test('高帧率按 GIF 时间精度生成正延迟并保持总时长',()=>{
  const sixty=frameSchedule(0,1,60);
  assert.equal(sixty.length,60);assert.equal(sixty.reduce((sum,frame)=>sum+frame.delay,0),100);
  assert.ok(sixty.every(frame=>frame.delay===1 || frame.delay===2));
  const requested120=frameSchedule(0,1,120);
  assert.equal(requested120.length,100);assert.equal(requested120.reduce((sum,frame)=>sum+frame.delay,0),100);
  assert.ok(requested120.every(frame=>frame.delay===1));
  assert.equal(requested120[1].time,0.01);
});
test('50 fps 兼容 GIF 每帧为 20 毫秒，播放时长与节目一致',()=>{
 const frames=frameSchedule(0,1,50);
 assert.equal(frames.length,50);assert.ok(frames.every(frame=>frame.delay===2));
 assert.equal(frames.reduce((sum,frame)=>sum+frame.delay,0),100);
});
test('GIF 包含透明帧、延迟和循环信息',()=>{
  const frame=new Uint8ClampedArray([255,0,0,255,0,0,0,0]);
  const bytes=encodeGif({width:2,height:1,frames:[frame,frame],fps:25,loop:true});
  assert.equal(new TextDecoder().decode(bytes.slice(0,6)),'GIF89a');
  assert.equal(bytes.at(-1),0x3b);
  assert.ok(new TextDecoder('latin1').decode(bytes).includes('NETSCAPE2.0'));
});
test('截取片段从节目绝对时间采样并保留最后一帧的实际时长',()=>{
  const schedule=frameSchedule(7,7.1,25);
  assert.deepEqual(schedule.map(x=>x.delay),[4,4,2]);
  assert.deepEqual(schedule.map(x=>Math.round(x.time*100)),[700,704,708]);
  assert.equal(frameSchedule(0,1,24).reduce((sum,frame)=>sum+frame.delay,0),100);
});
test('编码器可逐帧加入，避免保留全部原始画面',()=>{
  const frame=new Uint8ClampedArray([255,0,0,255]);
  const encoder=new GifEncoder(1,1,false);encoder.addFrame(frame,4);encoder.addFrame(frame,5);
  assert.deepEqual(encoder.finish(),encodeGif({width:1,height:1,frames:[frame,frame],delays:[4,5],loop:false}));
});
test('相同颜色的大面积画面使用 LZW 压缩',()=>{
  const frame=new Uint8Array(256*256*4);for(let i=3;i<frame.length;i+=4)frame[i]=255;
  const bytes=encodeGif({width:256,height:256,frames:[frame],fps:25});assert.ok(bytes.length<5000,`GIF 太大: ${bytes.length}`);
});
