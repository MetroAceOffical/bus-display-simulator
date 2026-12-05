import {ProgramHistory} from './dynamic-program.js';
import {sampleRegionProgram,validateRegionProgram} from './region-program.js?v=v3-69';

const clone=value=>structuredClone(value);
export class RegionSession {
  constructor(program){if(!validateRegionProgram(program).ok)throw Error('动态节目无效');this.program=clone(program);this.program.sources??=[...new Map(this.program.segments.map(s=>[s.region.id,clone(s.region)])).values()];this.selectedId=this.program.segments[0]?.id||null;this.selectedSourceId=null;this.history=new ProgramHistory(this.program);}
  selected(){return this.program.segments.find(s=>s.id===this.selectedId);}
  removeSource(id){
    if(!this.program.sources.some(r=>r.id===id))return;
    this.change(p=>{
      p.sources=p.sources.filter(r=>r.id!==id);
      p.segments=p.segments.filter(s=>s.region.id!==id);
      p.duration=Math.max(.1,p.minimumDuration||0,...p.segments.map(s=>s.start+s.duration));
    });
    if(this.selectedSourceId===id)this.selectedSourceId=null;
    if(!this.selected() && !this.selectedSourceId)this.selectedSourceId=this.program.sources[0]?.id||null;
  }
  selectSource(id){if(!this.program.sources.some(r=>r.id===id))throw Error('分区不存在');this.selectedSourceId=id;this.selectedId=null;}
  project(){if(this.selectedSourceId){const source=this.program.sources.find(r=>r.id===this.selectedSourceId);return {...clone(this.program.project),regions:source?[clone(source)]:[]};}const part=this.selected(),project=sampleRegionProgram(this.program,part?.start??0);for(const region of project.regions)delete region.motion;if(part)project.regions.sort((a,b)=>(a.id===part.region.id?-1:b.id===part.region.id?1:0));return project;}
  updateProject(project){
    if(this.selectedSourceId){const id=this.selectedSourceId,region=project.regions.find(r=>r.id===id);if(!region || project.regions.length!==1)throw Error('请只修改所选分区');this.change(p=>{p.sources[p.sources.findIndex(r=>r.id===id)]=clone(region);});return;}
    const part=this.selected();if(!part)throw Error('请选择时间线中的分区');
    const before=this.project(),time=part.start,active=this.program.segments.filter(s=>s.start<=time && time<s.start+s.duration),changed=project.regions.filter(r=>JSON.stringify(r)!==JSON.stringify(before.regions.find(old=>old.id===r.id)));
    this.change(p=>{
      p.project.width=project.width;p.project.height=project.height;
      for(const current of changed){const target=active.find(s=>s.region.id===current.id),source=p.sources.findIndex(r=>r.id===current.id);if(source>=0)p.sources[source]=clone(current);else p.sources.push(clone(current));if(target)p.segments.find(s=>s.id===target.id).region=clone(current);else p.segments.push({...clone(part),id:crypto.randomUUID(),region:clone(current)});}
      const removed=new Set(before.regions.filter(r=>!project.regions.some(next=>next.id===r.id)).map(r=>r.id));p.segments=p.segments.filter(s=>!(active.some(a=>a.id===s.id) && removed.has(s.region.id)));
    });
    if(changed.length===1){const target=this.program.segments.find(s=>s.region.id===changed[0].id && s.start<=time && time<s.start+s.duration);if(target)this.selectedId=target.id;}
  }
  change(operation){const candidate=clone(this.program),result=operation(candidate),validation=validateRegionProgram(candidate);if(!validation.ok)throw Error(validation.reason||'分区重叠或节目格式无效');this.program=candidate;this.history.record(candidate);if(!this.selected())this.selectedId=this.program.segments[0]?.id||null;return result;}
  undo(){this.program=this.history.undo();if(this.selectedSourceId && !this.program.sources.some(r=>r.id===this.selectedSourceId))this.selectedSourceId=null;if(!this.selected())this.selectedId=this.program.segments[0]?.id||null;}
  redo(){this.program=this.history.redo();if(this.selectedSourceId && !this.program.sources.some(r=>r.id===this.selectedSourceId))this.selectedSourceId=null;if(!this.selected())this.selectedId=this.program.segments[0]?.id||null;}
}
