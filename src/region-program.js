import {regionSize,validateLayout} from './layout.js';
import {sampleProgram,validateProgram} from './dynamic-program.js';

const copy=value=>structuredClone(value);
const id=()=>crypto.randomUUID();
const validTime=value=>Number.isFinite(value) && value>=0 && value<=86400 && Math.abs(value*10-Math.round(value*10))<1e-7;
const end=part=>part.start+part.duration;
const timeOverlap=(a,b)=>a.start<end(b)-1e-8 && b.start<end(a)-1e-8;
function spatialOverlap(a,b){const x=regionSize(a),y=regionSize(b);return a.x<b.x+y.width && a.x+x.width>b.x && a.y<b.y+y.height && a.y+x.height>b.y;}
function ensureNoConflict(segments){for(let i=0;i<segments.length;i++)for(let j=i+1;j<segments.length;j++)if(timeOverlap(segments[i],segments[j]) && spatialOverlap(segments[i].region,segments[j].region))throw Error('同一时间的分区位置重叠');}
function makeSegment(region,start,duration,groupId){return {id:id(),groupId,start,duration,effect:'static',direction:'left',speed:1,entry:'inside',repeat:true,region:copy(region)};}
function refreshDuration(program){program.duration=Math.max(.1,program.minimumDuration||0,...program.segments.map(end));}
export function createRegionProgram(project,{sourceTemplateId=null}={}){
  if(!validateLayout(project,{allowOverflow:true}).ok)throw Error('无效的静态画面');
  const p={kind:'bus-display-region-program',version:2,loop:true,duration:.1,project:{...copy(project),regions:[]},sources:[],segments:[]};
  if(sourceTemplateId!==null)p.sourceTemplateId=sourceTemplateId;
  importProject(p,project,0,10);return p;
}
export function importProject(program,project,start,duration){
  if(!validateLayout(project,{allowOverflow:true}).ok || !validTime(start) || !validTime(duration) || !duration || start+duration>86400)throw Error('无效的画面或时间');
  const groupId=id(),added=project.regions.map(region=>{const r=copy(region);r.id=id();return makeSegment(r,start,duration,groupId);});
  ensureNoConflict([...program.segments,...added]);program.sources??=[];program.sources.push(...added.map(s=>copy(s.region)));program.segments.push(...added);refreshDuration(program);return added;
}
export function addProjectSources(program,project){
  if(!validateLayout(project,{allowOverflow:true}).ok)throw Error('无效的静态画面');
  const added=project.regions.map(region=>({...copy(region),id:id()}));program.sources??=[];program.sources.push(...added);return added;
}
export function insertSourceRegion(program,sourceId,start,duration=10){
  const region=program.sources?.find(item=>item.id===sourceId);if(!region || !validTime(start) || !validTime(duration) || !duration || start+duration>86400)throw Error('无效的分区或时间');
  const part=makeSegment(region,start,duration,id());ensureNoConflict([...program.segments,part]);program.segments.push(part);refreshDuration(program);return part;
}
export function setRegionTiming(program,segmentId,start,duration){
  const current=program.segments.find(s=>s.id===segmentId);if(!current || !validTime(start) || !validTime(duration) || !duration || start+duration>86400)throw Error('无效的分区时间');
  const next={...current,start,duration};ensureNoConflict(program.segments.map(s=>s.id===segmentId?next:s));Object.assign(current,{start,duration});refreshDuration(program);
}
export function setRegionProgramDuration(program,duration){
  if(duration===null){delete program.minimumDuration;refreshDuration(program);return;}
  if(!validTime(duration) || !duration || program.segments.some(s=>end(s)>duration+1e-8))throw Error('节目长度不能短于片段结束时间');program.minimumDuration=duration;refreshDuration(program);
}
export function sampleRegionProgram(program,time){
  if(!Number.isFinite(time))throw Error('无效的播放时间');
  const active=program.segments.filter(s=>s.start<=time && time<end(s));
  return {...copy(program.project),regions:active.map(s=>{const r=copy(s.region);if(s.effect==='scroll')r.motion={direction:s.direction,speed:s.speed,entry:s.entry,repeat:s.repeat,elapsed:time-s.start};return r;})};
}
export function validateRegionProgram(program){
  try{
    if(!program || program.kind!=='bus-display-region-program' || program.version!==2 || typeof program.loop!=='boolean' || !validTime(program.duration) || !program.duration || (program.minimumDuration!==undefined && (!validTime(program.minimumDuration) || program.minimumDuration>program.duration)) || !Array.isArray(program.segments) || !validateLayout(program.project,{allowOverflow:true}).ok || program.project.regions.length)throw Error();
    if(program.sources!==undefined && (!Array.isArray(program.sources) || new Set(program.sources.map(r=>r.id)).size!==program.sources.length || !program.sources.every(r=>validateLayout({...program.project,regions:[r]},{allowOverflow:true}).ok)))throw Error();
    const ids=new Set();for(const s of program.segments){if(!s.id || ids.has(s.id) || !validTime(s.start) || !validTime(s.duration) || !s.duration || end(s)>program.duration+1e-8 || !['static','scroll'].includes(s.effect) || !['left','right','up','down'].includes(s.direction) || !['inside','outside'].includes(s.entry) || typeof s.repeat!=='boolean' || !Number.isFinite(s.speed) || s.speed<=0 || s.speed>1000 || !validateLayout({...program.project,regions:[s.region]},{allowOverflow:true}).ok)throw Error();ids.add(s.id);}
    ensureNoConflict(program.segments);return {ok:true};
  }catch(error){return {ok:false,reason:error.message||'动态节目格式无效'};}
}
export function migrateLegacyProgram(old){
  if(!validateProgram(old).ok)throw Error('旧动态节目无效');
  const base=copy(old.states[0].project);base.regions=[];
  const p={kind:'bus-display-region-program',version:2,loop:old.loop,duration:old.duration,project:base,segments:[]};if(old.minimumDuration)p.minimumDuration=old.minimumDuration;if(old.sourceTemplateId)p.sourceTemplateId=old.sourceTemplateId;
  const ordered=[...old.clips].sort((a,b)=>a.start-b.start);
  if(ordered.length && ordered[0].start>0){const groupId=id();for(const region of sampleProgram(old,0).regions)p.segments.push(makeSegment(region,0,ordered[0].start,groupId));}
  for(const [index,clip] of ordered.entries()){
    const groupId=id();
    for(const region of clip.project.regions){
      const entries=[...(clip.tracks.find(t=>t.regionId===region.id)?.clips||[])].filter(s=>s.start<clip.duration).sort((a,b)=>a.start-b.start);let position=0;
      for(let i=0;i<entries.length;i++){
        const e=entries[i],next=Math.min(clip.duration,entries[i+1]?.start??clip.duration);
        if(e.start>position)p.segments.push(makeSegment({...region,text:''},clip.start+position,e.start-position,groupId));
        const activeEnd=e.effect==='scroll'?Math.min(next,end(e)):next;
        if(activeEnd>e.start){const s=makeSegment(e.region,clip.start+e.start,activeEnd-e.start,groupId);for(const key of ['effect','direction','speed','entry','repeat'])s[key]=e[key];p.segments.push(s);}
        if(next>activeEnd)p.segments.push(makeSegment({...e.region,text:''},clip.start+activeEnd,next-activeEnd,groupId));position=next;
      }
      if(!entries.length)p.segments.push(makeSegment({...region,text:''},clip.start,clip.duration,groupId));
    }
    const gapEnd=ordered[index+1]?.start??old.duration,gapStart=clip.start+clip.duration;
    if(gapEnd>gapStart)for(const region of sampleProgram(old,gapStart).regions)p.segments.push(makeSegment(region,gapStart,gapEnd-gapStart,groupId));
  }
  if(!validateRegionProgram(p).ok)throw Error('旧节目包含无法转换的分区');return p;
}
