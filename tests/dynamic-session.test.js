import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeNewProject} from '../src/layout.js';
import {createProgram,addState,appendState} from '../src/dynamic-program.js';
import {ProgramSession} from '../src/dynamic-session.js';

test('编辑状态不会改变已加入时间线的副本',()=>{
 const p=createProgram(makeNewProject()),session=new ProgramSession(p);
 const edit=session.project();edit.regions[0].text='状态修改';session.updateProject(edit);
 assert.equal(session.program.states[0].project.regions[0].text,'状态修改');assert.equal(session.program.clips[0].tracks[0].clips[0].region.text,'文字');
});
test('编辑时间线分区片段只更新该片段',()=>{
 const p=createProgram(makeNewProject()),state=addState(p,p.states[0].project,'第二状态');appendState(p,state.id);
 const first=p.clips[0],part=first.tracks[0].clips[0],session=new ProgramSession(p);session.editPart(first.id,part.id);
 const edit=session.project();edit.regions[0].text='滚动文字';session.updateProject(edit);
 assert.equal(session.program.clips[0].tracks[0].clips[0].region.text,'滚动文字');assert.equal(session.program.clips[1].tracks[0].clips[0].region.text,'文字');
 assert.equal(session.program.states[0].project.regions[0].text,'文字');
});
test('会话撤销及重做恢复独立节目版本',()=>{
 const session=new ProgramSession(createProgram(makeNewProject())),edit=session.project();edit.regions[0].text='已修改';session.updateProject(edit);
 session.undo();assert.equal(session.project().regions[0].text,'文字');session.redo();assert.equal(session.project().regions[0].text,'已修改');
});
test('时间线更改验证失败时保留原节目',()=>{
 const session=new ProgramSession(createProgram(makeNewProject())),before=JSON.stringify(session.program);
 assert.throws(()=>session.change(program=>{program.clips[0].duration=-1;}));assert.equal(JSON.stringify(session.program),before);
 session.change(program=>{program.loop=false;});assert.equal(session.program.loop,false);session.undo();assert.equal(session.program.loop,true);
});
test('编辑状态片段的一项设置不会覆盖其分区片段已有的其他设置',()=>{
 const p=createProgram(makeNewProject()),clip=p.clips[0],part=clip.tracks[0].clips[0];part.region.text='独立文字';
 const session=new ProgramSession(p);session.editClip(clip.id);const edit=session.project();edit.regions[0].on='#123456';session.updateProject(edit);
 const saved=session.program.clips[0].tracks[0].clips[0].region;assert.equal(saved.text,'独立文字');assert.equal(saved.on,'#123456');
});
test('时间线同时显示的分区不能重叠，失败时不改变节目',()=>{
 const base=makeNewProject();base.regions[0].cols=2;base.regions[0].rows=2;const second={...structuredClone(base.regions[0]),id:'other',x:20};base.regions.push(second);
 const p=createProgram(base),clip=p.clips[0];clip.tracks[0].clips[0].region.x=10;const session=new ProgramSession(p),part=clip.tracks[1].clips[0];session.editPart(clip.id,part.id);
 const edit=session.project(),before=JSON.stringify(session.program);edit.regions.find(r=>r.id==='other').x=15;
 assert.throws(()=>session.updateProject(edit));assert.equal(JSON.stringify(session.program),before);
});
