import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeNewProject } from '../src/layout.js';
import { createProgram, addState, appendState, sampleProgram, resizeStateClip, validateProgram, parseProgram, scrollOffset, frameProject, programBounds, setStateTiming, setPartTiming, copyClipToState, ProgramHistory, duplicateStateClip, addTrackPart, snapTime, setProgramDuration } from '../src/dynamic-program.js';

test('静态转动态建立独立的状态和 10 秒片段',()=>{
  const source=makeNewProject(), p=createProgram(source);
  assert.equal(p.states.length,1);assert.equal(p.clips[0].duration,10);
  source.regions[0].text='外部修改';p.states[0].project.regions[0].text='状态修改';
  assert.notEqual(p.clips[0].project.regions[0].text,'外部修改');
  assert.notEqual(p.clips[0].project.regions[0].text,'状态修改');
  assert.equal(validateProgram(p).ok,true);
});
test('动态节目可记录来源静态模板，但不修改模板画面',()=>{
 const source=makeNewProject(),program=createProgram(source,{sourceTemplateId:'124'});
 assert.equal(program.sourceTemplateId,'124');program.states[0].project.regions[0].text='动态';assert.equal(source.regions[0].text,'文字');assert.equal(validateProgram(program).ok,true);
});
test('追加状态使用当时的独立副本',()=>{
  const p=createProgram(makeNewProject());const s=addState(p,p.states[0].project,'第二状态');
  s.project.regions[0].text='文明出行';const clip=appendState(p,s.id);
  s.project.regions[0].text='后来修改';assert.equal(clip.project.regions[0].text,'文明出行');assert.equal(clip.start,10);
});
test('静止内容保持；滚动片段结束后清空到下一片段',()=>{
  const p=createProgram(makeNewProject()),track=p.clips[0].tracks[0],first=track.clips[0];
  first.start=1;first.duration=2;first.effect='scroll';first.repeat=false;
  assert.equal(sampleProgram(p,0).regions[0].text,'');
  assert.equal(sampleProgram(p,1).regions[0].text,'文字');
  assert.equal(sampleProgram(p,1).regions[0].motion.repeat,false);
  assert.equal(sampleProgram(p,3).regions[0].text,'');
  first.effect='static';assert.equal(sampleProgram(p,6).regions[0].text,'文字');
});
test('缩短状态不删除内部内容，延长可恢复',()=>{
  const p=createProgram(makeNewProject());resizeStateClip(p,p.clips[0].id,4);
  assert.equal(p.clips[0].tracks[0].clips[0].duration,10);
  p.clips[0].tracks[0].clips[0].effect='scroll';assert.equal(sampleProgram(p,5).regions[0].text,'');
  resizeStateClip(p,p.clips[0].id,10);assert.equal(sampleProgram(p,8).regions[0].text,'文字');
});
test('状态边界之外的静止片段不会在空隙中提前显示',()=>{
  const p=createProgram(makeNewProject()),part=p.clips[0].tracks[0].clips[0];part.start=4;part.duration=2;
  resizeStateClip(p,p.clips[0].id,4);assert.equal(sampleProgram(p,5).regions[0].text,'');
  resizeStateClip(p,p.clips[0].id,10);assert.equal(sampleProgram(p,5).regions[0].text,'文字');
});
test('拒绝状态或同轨重叠，支持保存与恢复',()=>{
  const p=createProgram(makeNewProject()),s=addState(p,p.states[0].project,'下一状态'),c=appendState(p,s.id);
  c.start=9.9;assert.equal(validateProgram(p).ok,false);c.start=10;
  const a=p.clips[0].tracks[0].clips[0];p.clips[0].tracks[0].clips.push({...structuredClone(a),id:'overlap',start:3});
  assert.equal(validateProgram(p).ok,false);p.clips[0].tracks[0].clips.pop();
  assert.deepEqual(parseProgram(JSON.stringify(p)),p);
});
test('滚动按时间整格移动，可从屏外进入并独立循环',()=>{
  const ink={left:0,right:12,top:2,bottom:8},viewport={width:8,height:10};
  const m={direction:'left',speed:2,entry:'inside',repeat:false,elapsed:0.49};
  assert.deepEqual(scrollOffset(m,ink,viewport),{x:0,y:0});m.elapsed=1;assert.deepEqual(scrollOffset(m,ink,viewport),{x:-2,y:0});
  m.entry='outside';m.elapsed=0;assert.deepEqual(scrollOffset(m,ink,viewport),{x:8,y:0});
  m.repeat=true;m.elapsed=10;assert.deepEqual(scrollOffset(m,ink,viewport),{x:8,y:0});
  m.entry='inside';m.elapsed=6;assert.deepEqual(scrollOffset(m,ink,viewport),{x:8,y:0});
  m.entry='outside';
  m.direction='down';m.elapsed=0;assert.deepEqual(scrollOffset(m,ink,viewport),{x:0,y:-8});
});
test('导出按固定裁剪范围处理负坐标且不改变节目',()=>{
  const project=makeNewProject();project.regions[0].x=-20;project.regions[0].y=-5;
  const program=createProgram(project),before=JSON.stringify(program);
  const frame=frameProject(program,1,{x:-25,y:-10,width:100,height:100});
  assert.equal(frame.width,100);assert.equal(frame.height,100);assert.equal(frame.regions[0].x,5);assert.equal(frame.regions[0].y,5);
  assert.equal(JSON.stringify(program),before);assert.throws(()=>frameProject(program,1,{x:0,y:0,width:4097,height:10}));
});
test('默认导出范围包括时间线上各状态，不包含未使用状态',()=>{
  const first=makeNewProject();first.regions[0].x=-20;
  const p=createProgram(first),second=makeNewProject();second.regions[0].x=150;
  const s=addState(p,second,'第二状态');appendState(p,s.id);
  const unused=makeNewProject();unused.regions[0].x=900;addState(p,unused,'未加入');
  assert.deepEqual(programBounds(p),{x:-20,y:0,width:264,height:94});
});
test('拖动状态不能覆盖后一个状态，失败不改变节目',()=>{
  const p=createProgram(makeNewProject()),s=addState(p,p.states[0].project,'第二状态');appendState(p,s.id);
  const before=JSON.stringify(p);assert.throws(()=>setStateTiming(p,p.clips[0].id,0,10.1));assert.equal(JSON.stringify(p),before);
  setStateTiming(p,p.clips[1].id,11,10);assert.equal(p.clips[1].start,11);assert.equal(p.duration,21);
});
test('延长内部片段时状态同步延长，碰到后续状态则原样保留',()=>{
  const p=createProgram(makeNewProject()),part=p.clips[0].tracks[0].clips[0];setPartTiming(p,p.clips[0].id,part.id,0,12,true);
  assert.equal(p.clips[0].duration,12);assert.equal(p.duration,12);
  const s=addState(p,p.states[0].project,'第二状态');appendState(p,s.id);const before=JSON.stringify(p);
  assert.throws(()=>setPartTiming(p,p.clips[0].id,part.id,0,13,true));assert.equal(JSON.stringify(p),before);
});
test('复制时间线画面回状态及撤销重做保持副本独立',()=>{
  const p=createProgram(makeNewProject()),history=new ProgramHistory(p);p.clips[0].project.regions[0].text='时间线';copyClipToState(p,p.clips[0].id,p.states[0].id);
  assert.equal(p.states[0].project.regions[0].text,'时间线');p.clips[0].project.regions[0].text='后续';assert.equal(p.states[0].project.regions[0].text,'时间线');
  history.record(p);const original=history.undo(p);assert.equal(original.states[0].project.regions[0].text,'文字');assert.equal(history.redo(original).states[0].project.regions[0].text,'时间线');
});
test('可将时间线播放头处的独立分区版本复制回状态',()=>{
  const p=createProgram(makeNewProject()),clip=p.clips[0],part=clip.tracks[0].clips[0];part.region.text='轨道版本';part.effect='scroll';
  copyClipToState(p,clip.id,p.states[0].id,0);assert.equal(p.states[0].project.regions[0].text,'轨道版本');assert.equal(p.states[0].project.regions[0].motion,undefined);
});
test('复制节目片段生成独立版本与新的内部标识',()=>{
  const p=createProgram(makeNewProject()),original=p.clips[0],copy=duplicateStateClip(p,original.id);
  assert.equal(copy.start,10);assert.notEqual(copy.id,original.id);assert.notEqual(copy.tracks[0].clips[0].id,original.tracks[0].clips[0].id);
  copy.tracks[0].clips[0].region.text='副本';assert.equal(original.tracks[0].clips[0].region.text,'文字');assert.equal(validateProgram(p).ok,true);
});
test('添加分区片段继承当前分区样式且不允许重叠',()=>{
  const p=createProgram(makeNewProject()),clip=p.clips[0],first=clip.tracks[0].clips[0];first.duration=3;
  const part=addTrackPart(p,clip.id,first.region.id,7,3);assert.equal(part.region.text,'文字');part.region.text='独立';assert.equal(first.region.text,'文字');
  const before=JSON.stringify(p);assert.throws(()=>addTrackPart(p,clip.id,first.region.id,8,1));assert.equal(JSON.stringify(p),before);
});
test('20 秒节目可在两分区与全屏状态之间切换并保持前后版本独立',()=>{
  const initial=makeNewProject();initial.regions[0].cols=4;initial.regions[0].text='1';
  const second={...structuredClone(initial.regions[0]),id:'destination',x:30,text:'终点'};initial.regions.push(second);
  const p=createProgram(initial);p.clips[0].tracks[1].clips[0].effect='scroll';p.clips[0].tracks[1].clips[0].speed=2;
  const next=makeNewProject();next.regions[0].text='文明出行';const state=addState(p,next,'文明用语');appendState(p,state.id);
  assert.equal(sampleProgram(p,5).regions[0].text,'1');assert.equal(sampleProgram(p,5).regions[1].motion.elapsed,5);
  assert.equal(sampleProgram(p,10).regions.length,1);assert.equal(sampleProgram(p,10).regions[0].text,'文明出行');
  state.project.regions[0].text='修改标签';assert.equal(sampleProgram(p,15).regions[0].text,'文明出行');assert.equal(validateProgram(p).ok,true);
});
test('时间线始终按 0.1 秒编辑，开启吸附时靠近播放头或片段边缘',()=>{
  assert.equal(snapTime(1.46,{enabled:false,points:[1.8],threshold:.4}),1.5);
  assert.equal(snapTime(1.46,{enabled:true,points:[1.6,1.8],threshold:.2}),1.6);
  assert.equal(snapTime(-2),0);assert.equal(snapTime(1.46,{enabled:true,points:[1.8],threshold:.1}),1.5);
});
test('节目默认随片段缩短，也可手动保留更长的长度',()=>{
 const p=createProgram(makeNewProject());resizeStateClip(p,p.clips[0].id,5);assert.equal(p.duration,5);
 setProgramDuration(p,12);resizeStateClip(p,p.clips[0].id,4);assert.equal(p.duration,12);assert.throws(()=>setProgramDuration(p,3));
 setProgramDuration(p,null);assert.equal(p.duration,4);
});
