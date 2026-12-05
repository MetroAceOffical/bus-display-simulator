import { regionSize, validateLayout } from './layout.js';
import {sampleRegionProgram,validateRegionProgram} from './region-program.js?v=v3-69';
export { scrollOffset } from './scroll.js?v=v3-69';

const copy=value=>structuredClone(value);
const id=()=>crypto.randomUUID();
const end=clip=>clip.start+clip.duration;
const validTime=value=>Number.isFinite(value) && value>=0 && value<=86400 && Math.abs(value*10-Math.round(value*10))<1e-7;
const overlaps=clips=>[...clips].sort((a,b)=>a.start-b.start).some((clip,i,sorted)=>i>0 && clip.start<end(sorted[i-1])-1e-8);
export function recalculateDuration(program){program.duration=Math.max(.1,program.minimumDuration||0,...program.clips.map(end));}
export function setProgramDuration(program,duration){
  if(duration===null){delete program.minimumDuration;recalculateDuration(program);return;}
  if(!validTime(duration) || !duration || program.clips.some(clip=>end(clip)>duration+1e-8))throw new Error('节目长度不能短于片段结束时间');
  program.minimumDuration=duration;recalculateDuration(program);
}
export function snapTime(time,{enabled=true,points=[],threshold=.1}={}) {
  if(!Number.isFinite(time))throw new Error('无效的时间');
  let value=Math.max(0,time);
  if(enabled){const nearest=points.filter(point=>Number.isFinite(point) && point>=0 && Math.abs(point-value)<=threshold).sort((a,b)=>Math.abs(a-value)-Math.abs(b-value))[0];if(nearest!==undefined)value=nearest;}
  return Math.max(0,Math.round(value*10)/10);
}

// 状态库和节目中的每个版本都是独立副本，内部片段时间相对于状态开始。
export function createProgram(project,{sourceTemplateId=null}={}) {
  if(!validateLayout(project,{allowOverflow:true}).ok)throw new Error('无效的静态画面');
  const program={kind:'bus-display-program',version:1,loop:true,duration:10,states:[],clips:[]};
  if(sourceTemplateId!==null){if(typeof sourceTemplateId!=='string' || !sourceTemplateId || sourceTemplateId.length>100)throw new Error('无效的模板标识');program.sourceTemplateId=sourceTemplateId;}
  const state=addState(program,project,'状态 1');appendState(program,state.id);return program;
}
export function addState(program,project,name) {
  if(!validateLayout(project,{allowOverflow:true}).ok)throw new Error('无效的状态画面');
  const state={id:id(),name,project:copy(project)};program.states.push(state);return state;
}
export function appendState(program,stateId) {
  const state=program.states.find(item=>item.id===stateId);if(!state)throw new Error('状态不存在');
  const start=Math.max(0,...program.clips.map(end)),project=copy(state.project);
  if(start+10>86400)throw new Error('节目过长');
  const clip={id:id(),stateId,name:state.name,start,duration:10,project,tracks:project.regions.map(region=>({regionId:region.id,clips:[{id:id(),start:0,duration:10,effect:'static',direction:'left',speed:1,entry:'inside',repeat:true,region:copy(region)}]}))};
  program.clips.push(clip);recalculateDuration(program);return clip;
}
export function duplicateStateClip(program,clipId) {
  const source=program.clips.find(item=>item.id===clipId);if(!source)throw new Error('状态片段不存在');
  const start=Math.max(0,...program.clips.map(end));if(start+source.duration>86400)throw new Error('节目过长');
  const result=copy(source);result.id=id();result.start=start;for(const track of result.tracks)for(const part of track.clips)part.id=id();
  program.clips.push(result);recalculateDuration(program);return result;
}
export function addTrackPart(program,clipId,regionId,start,duration) {
  const clip=program.clips.find(item=>item.id===clipId),track=clip?.tracks.find(item=>item.regionId===regionId),region=clip?.project.regions.find(item=>item.id===regionId);
  if(!clip || !track || !region || !validTime(start) || !validTime(duration) || !duration || clip.start+start+duration>86400)throw new Error('无效的分区片段');
  if(track.clips.some(other=>start<end(other)-1e-8 && start+duration>other.start+1e-8))throw new Error('同一分区的片段不能重叠');
  const expanded=Math.max(clip.duration,start+duration);
  if(program.clips.some(other=>other!==clip && clip.start<end(other)-1e-8 && clip.start+expanded>other.start+1e-8))throw new Error('后续状态阻止延长');
  const part={id:id(),start,duration,effect:'static',direction:'left',speed:1,entry:'inside',repeat:true,region:copy(region)};
  track.clips.push(part);clip.duration=expanded;recalculateDuration(program);return part;
}
export function resizeStateClip(program,clipId,duration) {
  const clip=program.clips.find(item=>item.id===clipId);if(!clip)throw new Error('状态片段不存在');setStateTiming(program,clipId,clip.start,duration);
}
export function setStateTiming(program,clipId,start,duration) {
  const clip=program.clips.find(item=>item.id===clipId);if(!clip || !validTime(start) || !validTime(duration) || !duration || start+duration>86400)throw new Error('无效的状态时间');
  if(program.clips.some(other=>other!==clip && start<end(other)-1e-8 && start+duration>other.start+1e-8))throw new Error('状态不能重叠');
  clip.start=start;clip.duration=duration;recalculateDuration(program);
}
export function setPartTiming(program,clipId,partId,start,duration,extendState=false) {
  const clip=program.clips.find(item=>item.id===clipId),track=clip?.tracks.find(item=>item.clips.some(part=>part.id===partId)),part=track?.clips.find(item=>item.id===partId);
  if(!clip || !part || !validTime(start) || !validTime(duration) || !duration || start+duration>86400)throw new Error('无效的分区片段时间');
  if(track.clips.some(other=>other!==part && start<end(other)-1e-8 && start+duration>other.start+1e-8))throw new Error('同一分区的片段不能重叠');
  const expanded=extendState?Math.max(clip.duration,start+duration):clip.duration;
  if(clip.start+expanded>86400 || program.clips.some(other=>other!==clip && clip.start<end(other)-1e-8 && clip.start+expanded>other.start+1e-8))throw new Error('后续状态阻止延长');
  part.start=start;part.duration=duration;clip.duration=expanded;recalculateDuration(program);
}
export function copyClipToState(program,clipId,stateId,localTime=null) {
  const clip=program.clips.find(item=>item.id===clipId),state=program.states.find(item=>item.id===stateId);
  if(!clip || !state)throw new Error('状态不存在');
  if(localTime===null)state.project=copy(clip.project);
  else {
    if(!Number.isFinite(localTime))throw new Error('无效的播放时间');
    const time=clip.start+Math.max(0,Math.min(clip.duration-1e-7,localTime)),project=sampleProgram(program,time);
    project.regions.forEach(region=>delete region.motion);state.project=project;
  }
}
export class ProgramHistory {
  constructor(program){this.states=[copy(program)];this.index=0;}
  record(program){const current=copy(program);if(JSON.stringify(this.states[this.index])===JSON.stringify(current))return;this.states.splice(this.index+1);this.states.push(current);if(this.states.length>100)this.states.shift();this.index=this.states.length-1;}
  undo(){if(this.index>0)this.index--;return copy(this.states[this.index]);}
  redo(){if(this.index<this.states.length-1)this.index++;return copy(this.states[this.index]);}
}
export function sampleProgram(program,time) {
  if(program.kind==='bus-display-region-program')return sampleRegionProgram(program,time);
  if(!Number.isFinite(time))throw new Error('无效的播放时间');
  const ordered=[...program.clips].sort((a,b)=>a.start-b.start);if(!ordered.length)return null;
  const clip=ordered.filter(item=>item.start<=time).at(-1)||ordered[0],elapsed=time-clip.start,local=Math.min(elapsed,clip.duration),project=copy(clip.project);
  project.regions=project.regions.map(region=>{
    const track=clip.tracks.find(item=>item.regionId===region.id),entries=track?[...track.clips].sort((a,b)=>a.start-b.start):[];
    const selected=entries.filter(item=>item.start<=local && item.start<clip.duration).at(-1);
    if(!selected)return {...region,text:''};
    if((local>=end(selected) || elapsed>=clip.duration) && selected.effect==='scroll')return {...selected.region,text:''};
    const result=copy(selected.region);
    if(selected.effect==='scroll')result.motion={direction:selected.direction,speed:selected.speed,entry:selected.entry,repeat:selected.repeat,elapsed:Math.max(0,local-selected.start)};
    return result;
  });
  return project;
}
export function frameProject(program,time,crop) {
  if(!crop || !['x','y','width','height'].every(key=>Number.isInteger(crop[key])) || crop.width<1 || crop.height<1 || crop.width>4096 || crop.height>4096)throw new Error('无效的导出范围');
  const project=sampleProgram(program,time);if(!project)throw new Error('节目没有状态');
  return {...project,width:crop.width,height:crop.height,regions:project.regions.map(region=>({...region,x:region.x-crop.x,y:region.y-crop.y}))};
}
export function programBounds(program) {
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  const add=region=>{const size=regionSize(region);left=Math.min(left,region.x);top=Math.min(top,region.y);right=Math.max(right,region.x+size.width);bottom=Math.max(bottom,region.y+size.height);};
  if(program.kind==='bus-display-region-program')for(const part of program.segments)add(part.region);
  else for(const clip of program.clips){for(const region of clip.project.regions)add(region);for(const track of clip.tracks)for(const part of track.clips)if(part.start<clip.duration)add(part.region);}
  return Number.isFinite(left)?{x:left,y:top,width:right-left,height:bottom-top}:null;
}
export function validateProgram(program) {
  if(program?.kind==='bus-display-region-program')return validateRegionProgram(program);
  try {
    if(!program || program.kind!=='bus-display-program' || program.version!==1 || (program.sourceTemplateId!==undefined && (typeof program.sourceTemplateId!=='string' || !program.sourceTemplateId || program.sourceTemplateId.length>100)) || typeof program.loop!=='boolean' || !validTime(program.duration) || program.duration===0 || (program.minimumDuration!==undefined && (!validTime(program.minimumDuration) || program.minimumDuration>program.duration)) || !Array.isArray(program.states) || !Array.isArray(program.clips) || !program.states.length)throw Error();
    const ids=new Set();const unique=value=>{if(typeof value!=='string' || !value || ids.has(value))throw Error();ids.add(value);};
    for(const state of program.states){unique(state.id);if(typeof state.name!=='string' || !validateLayout(state.project,{allowOverflow:true}).ok)throw Error();}
    if(overlaps(program.clips))throw Error();
    for(const clip of program.clips){
      unique(clip.id);if(!program.states.some(state=>state.id===clip.stateId) || typeof clip.name!=='string' || !validTime(clip.start) || !validTime(clip.duration) || !clip.duration || end(clip)>program.duration+1e-8 || !validateLayout(clip.project,{allowOverflow:true}).ok || !Array.isArray(clip.tracks))throw Error();
      const regionIds=new Set(clip.project.regions.map(region=>region.id)),seen=new Set();
      for(const track of clip.tracks){
        if(!regionIds.has(track.regionId) || seen.has(track.regionId) || !Array.isArray(track.clips) || overlaps(track.clips))throw Error();seen.add(track.regionId);
        for(const part of track.clips){unique(part.id);if(!validTime(part.start) || !validTime(part.duration) || !part.duration || !['static','scroll'].includes(part.effect) || !['left','right','up','down'].includes(part.direction) || !['inside','outside'].includes(part.entry) || typeof part.repeat!=='boolean' || !Number.isFinite(part.speed) || part.speed<=0 || part.speed>1000 || part.region?.id!==track.regionId || !validateLayout({...clip.project,regions:[part.region]},{allowOverflow:true}).ok)throw Error();}
      }
      // 不同轨道的分区版本可能单独移动，检查每个变化时刻的完整画面。
      const changes=new Set([0]);
      for(const track of clip.tracks)for(const part of track.clips)if(part.start<clip.duration)changes.add(part.start);
      for(const local of changes)if(!validateLayout(sampleProgram(program,clip.start+Math.min(clip.duration-1e-7,local+1e-7)),{allowOverflow:true}).ok)throw Error();
    }
    return {ok:true};
  }catch{return {ok:false,reason:'动态节目格式无效或片段重叠'};}
}
export function parseProgram(json) {
  const value=JSON.parse(json);if(!validateProgram(value).ok)throw new Error('动态节目格式无效');return value;
}
