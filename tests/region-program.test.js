import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeNewProject, regionSize} from '../src/layout.js';
import {createRegionProgram, importProject, addProjectSources, insertSourceRegion, setRegionTiming, sampleRegionProgram, validateRegionProgram, migrateLegacyProgram} from '../src/region-program.js';
import {createProgram, addState, appendState, sampleProgram} from '../src/dynamic-program.js';
import {RegionSession} from '../src/region-session.js';
import {createProgramBundle,readProgramBundle} from '../src/dynamic-bundle.js';

function twoRegions(){const project=makeNewProject();project.regions[0].cols=4;const first=project.regions[0];project.regions.push({...structuredClone(first),id:'destination',name:'终点',x:regionSize(first).width,cols:16,text:'终点'});return project;}

test('节目与模板包保留每个分区独立的加粗程度',()=>{
  const project=twoRegions();project.regions[0].boldLevel='0';project.regions[1].boldLevel='2';
  const program=createRegionProgram(project), restored=readProgramBundle(JSON.stringify(createProgramBundle(program,[])),[]).program;
  assert.deepEqual(sampleRegionProgram(restored,1).regions.map(r=>r.boldLevel),['0','2']);
});

test('导入画面生成同时开始的独立分区片段，并保存面积比例',()=>{
  const project=twoRegions(), p=createRegionProgram(project);
  assert.equal(p.segments.length,2);assert.deepEqual(p.segments.map(s=>[s.start,s.duration]),[[0,10],[0,10]]);
  assert.equal(p.segments[1].region.cols/p.segments[0].region.cols,4);
  p.segments[0].region.text='123';assert.notEqual(project.regions[0].text,'123');assert.equal(validateRegionProgram(p).ok,true);
});
test('时间相交时不同位置可并行，位置重叠则拒绝，时间错开可以使用相同位置',()=>{
  const p=createRegionProgram(twoRegions()),a=p.segments[0],b=p.segments[1];
  setRegionTiming(p,b.id,2,10);assert.equal(sampleRegionProgram(p,3).regions.length,2);
  const before=JSON.stringify(p);assert.throws(()=>importProject(p,{...twoRegions(),regions:[structuredClone(a.region)]},5,2),/重叠/);assert.equal(JSON.stringify(p),before);
  importProject(p,{...twoRegions(),regions:[structuredClone(a.region)]},12,2);assert.equal(validateRegionProgram(p).ok,true);
});
test('旧节目转换保留原画面分区版本、滚动和状态边界',()=>{
  const old=createProgram(twoRegions());old.clips[0].tracks[1].clips[0].effect='scroll';
  const next=addState(old,old.states[0].project,'下一画面');next.project.regions[0].text='下一站';appendState(old,next.id);
  const migrated=migrateLegacyProgram(old);assert.equal(validateRegionProgram(migrated).ok,true);
  for(const time of [0,5,9.9,10,15,19.9]){
    const a=sampleProgram(old,time),b=sampleRegionProgram(migrated,time);
    assert.deepEqual(b.regions,a.regions);
  }
});
test('转换旧节目的空隙仍保持原本的静止和熄灯显示',()=>{
  const old=createProgram(twoRegions());old.clips[0].start=2;old.clips[0].tracks[1].clips[0].effect='scroll';old.clips[0].tracks[1].clips[0].duration=3;
  const next=addState(old,old.states[0].project,'下一画面');appendState(old,next.id);old.clips[1].start=15;old.duration=25;
  const migrated=migrateLegacyProgram(old);
  for(const time of [0,1,2,5,9,12,14.9,15,24.9])assert.deepEqual(sampleRegionProgram(migrated,time).regions,sampleProgram(old,time).regions);
});
test('编辑分区不能与同一时间的其他分区发生空间重叠，失败不改变节目',()=>{
  const p=createRegionProgram(twoRegions()),session=new RegionSession(p),project=session.project(),before=JSON.stringify(session.program);
  project.regions[0].x=project.regions[1].x;
  assert.throws(()=>session.updateProject(project),/重叠/);assert.equal(JSON.stringify(session.program),before);
});
test('可以编辑画面中其他同时显示的分区',()=>{
  const session=new RegionSession(createRegionProgram(twoRegions())),project=session.project();project.regions[1].text='新终点';session.updateProject(project);
  assert.equal(session.program.segments[1].region.text,'新终点');assert.equal(session.selected().region.name,'终点');
});
test('可同时修改多个分区并添加或删除分区，失败时整体回滚',()=>{
  const session=new RegionSession(createRegionProgram(twoRegions())),project=session.project();project.regions.forEach(r=>r.on='#ffffff');session.updateProject(project);assert.equal(session.program.segments.every(s=>s.region.on==='#ffffff'),true);
  const added=session.project();added.regions.push({...structuredClone(added.regions[1]),id:'extra',name:'额外',x:300});session.updateProject(added);assert.equal(session.program.segments.length,3);
  const removed=session.project();removed.regions=removed.regions.filter(r=>r.id!=='extra');session.updateProject(removed);assert.equal(session.program.segments.length,2);
});
test('分区节目打包保存、读取后保持片段独立',()=>{
  const p=createRegionProgram(twoRegions()),bundle=createProgramBundle(p,[]),loaded=readProgramBundle(JSON.stringify(bundle));assert.deepEqual(loaded.program,p);loaded.program.segments[0].region.text='修改';assert.notEqual(p.segments[0].region.text,'修改');
});
test('可以从模板单独插入一个分区，冲突时拒绝并保留素材',()=>{
  const p=createRegionProgram(twoRegions()),source=p.sources[0],before=JSON.stringify(p);
  assert.throws(()=>insertSourceRegion(p,source.id,5,3),/重叠/);assert.equal(JSON.stringify(p),before);
  const added=insertSourceRegion(p,source.id,10,3);assert.equal(added.region.id,source.id);assert.equal(p.segments.length,3);assert.equal(p.sources.length,2);
  p.segments=p.segments.filter(s=>s.region.id!==source.id);assert.ok(p.sources.some(r=>r.id===source.id));assert.equal(validateRegionProgram(p).ok,true);
});
test('加载模板分区时不自动添加时间线片段',()=>{
 const p=createRegionProgram(makeNewProject()),count=p.segments.length,sources=addProjectSources(p,twoRegions());assert.equal(p.segments.length,count);assert.equal(sources.length,2);assert.equal(p.sources.length,3);insertSourceRegion(p,sources[1].id,10,2);assert.equal(p.segments.length,count+1);
});

test('删除分区标签清除同一来源的所有片段，保留其他素材，支持撤销',()=>{
 const p=createRegionProgram(twoRegions()),[a,b]=p.sources;insertSourceRegion(p,a.id,10,2);
 const s=new RegionSession(p);s.selectSource(a.id);s.removeSource(a.id);
 assert.deepEqual(s.program.sources.map(r=>r.id),[b.id]);assert.ok(s.program.segments.every(part=>part.region.id===b.id));assert.equal(s.program.duration,10);assert.equal(s.selectedSourceId,null);
 s.undo();assert.deepEqual(s.program,p);s.redo();s.removeSource(b.id);assert.equal(s.program.sources.length,0);assert.equal(s.program.segments.length,0);assert.equal(s.project().regions.length,0);
});
