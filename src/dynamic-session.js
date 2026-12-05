import {validateLayout} from './layout.js';
import {ProgramHistory,validateProgram} from './dynamic-program.js?v=v3-69';

const clone=value=>structuredClone(value);
export class ProgramSession {
  constructor(program){
    if(!validateProgram(program).ok)throw new Error('动态节目无效');
    this.program=clone(program);this.target={kind:'state',id:this.program.states[0].id};this.playhead=0;this.history=new ProgramHistory(this.program);
  }
  editState(id){if(!this.program.states.some(state=>state.id===id))throw new Error('状态不存在');this.target={kind:'state',id};}
  editClip(id){const clip=this.program.clips.find(item=>item.id===id);if(!clip)throw new Error('片段不存在');this.target={kind:'clip',id};this.playhead=clip.start;}
  editPart(clipId,partId){
    const clip=this.program.clips.find(item=>item.id===clipId),track=clip?.tracks.find(item=>item.clips.some(part=>part.id===partId)),part=track?.clips.find(item=>item.id===partId);
    if(!part)throw new Error('分区片段不存在');this.target={kind:'part',id:clipId,partId,regionId:track.regionId};this.playhead=clip.start+part.start;
  }
  project(){
    if(this.target.kind==='state')return clone(this.program.states.find(state=>state.id===this.target.id).project);
    const clip=this.program.clips.find(item=>item.id===this.target.id),project=clone(clip.project);
    if(this.target.kind==='part'){
      const part=clip.tracks.flatMap(track=>track.clips).find(item=>item.id===this.target.partId);
      project.regions=project.regions.map(region=>region.id===this.target.regionId?clone(part.region):region);
    }
    return project;
  }
  updateProject(project){
    if(!validateLayout(project,{allowOverflow:true}).ok)throw new Error('画面无效');
    const candidate=clone(this.program);
    if(this.target.kind==='state')candidate.states.find(state=>state.id===this.target.id).project=clone(project);
    else {
      const clip=candidate.clips.find(item=>item.id===this.target.id);
      if(this.target.kind==='part'){
        const before=this.project(),region=project.regions.find(item=>item.id===this.target.regionId),part=clip.tracks.flatMap(track=>track.clips).find(item=>item.id===this.target.partId);
        if(!region || project.width!==before.width || project.height!==before.height || JSON.stringify(project.regions.filter(item=>item.id!==region.id))!==JSON.stringify(before.regions.filter(item=>item.id!==region.id)))throw new Error('编辑分区片段时只能修改该分区');
        part.region=clone(region);
      }else{
        const next=clone(project),local=Math.max(0,this.playhead-clip.start),oldTracks=clip.tracks,previous=clip.project;
        const tracks=next.regions.map(region=>{
          const track=oldTracks.find(item=>item.regionId===region.id);
          if(!track)return {regionId:region.id,clips:[{id:crypto.randomUUID(),start:0,duration:clip.duration,effect:'static',direction:'left',speed:1,entry:'inside',repeat:true,region:clone(region)}]};
          const replacement=clone(track),active=replacement.clips.find(item=>item.start<=local && local<item.start+item.duration),old=previous.regions.find(item=>item.id===region.id);
          if(active && old)for(const key of new Set([...Object.keys(old),...Object.keys(region)]))if(JSON.stringify(old[key])!==JSON.stringify(region[key])){if(key in region)active.region[key]=clone(region[key]);else delete active.region[key];}
          return replacement;
        });
        clip.project=next;clip.tracks=tracks;
      }
    }
    if(!validateProgram(candidate).ok)throw new Error('修改后分区重叠或节目格式无效');this.program=candidate;this.history.record(this.program);
  }
  change(operation){
    const candidate=clone(this.program),result=operation(candidate);
    if(!validateProgram(candidate).ok)throw new Error('动态节目格式无效或片段重叠');
    this.program=candidate;this.history.record(candidate);this.ensureTarget();return result;
  }
  undo(){this.program=this.history.undo();this.ensureTarget();}
  redo(){this.program=this.history.redo();this.ensureTarget();}
  ensureTarget(){
    const exists=this.target.kind==='state'?this.program.states.some(item=>item.id===this.target.id):this.program.clips.some(item=>item.id===this.target.id && (this.target.kind!=='part' || item.tracks.some(track=>track.clips.some(part=>part.id===this.target.partId))));
    if(!exists)this.target={kind:'state',id:this.program.states[0].id};
  }
}
