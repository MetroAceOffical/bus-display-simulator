import {readProgramBundle} from './dynamic-bundle.js?v=v3-69';
import {frameProject,programBounds} from './dynamic-program.js?v=v3-69';
import {renderProject} from './render-project.js?v=v3-83';

export class DynamicGallery {
  constructor(host,library,{fonts=()=>[],onNew=()=>{},onUse=()=>{},onError=()=>{},hasDraft=()=>false,onResume=()=>{},sourceLabel=()=>''}={}){
    this.host=host;this.library=library;this.fonts=fonts;this.onNew=onNew;this.onUse=onUse;this.onError=onError;this.hasDraft=hasDraft;this.onResume=onResume;this.sourceLabel=sourceLabel;this.selected=null;this.loaded=null;this.frame=0;
    host.querySelector('#dynamic-template-play').addEventListener('click',()=>this.togglePlay());
    host.querySelector('#dynamic-template-use').addEventListener('click',()=>{if(this.selected && this.loaded)this.onUse(this.selected,this.loaded);});
    host.querySelector('#dynamic-template-delete').addEventListener('click',()=>this.remove());
  }
  stop(){if(this.frame)cancelAnimationFrame(this.frame);this.frame=0;this.host.querySelector('#dynamic-template-play').textContent='播放预览';}
  async refresh(){
    this.stop();const list=this.host.querySelector('#dynamic-template-list');list.replaceChildren();const row=document.createElement('div');row.className='template-group-cards';
    const create=document.createElement('button');create.type='button';create.className='template-card new-project-card';create.innerHTML='<strong>＋ 新建</strong><span>创建动态节目</span>';create.addEventListener('click',()=>this.onNew());row.append(create);list.append(row);
    if(this.hasDraft()){const resume=document.createElement('button');resume.type='button';resume.className='template-card';resume.innerHTML='<strong>继续上次编辑</strong><span>恢复本机草稿</span>';resume.addEventListener('click',()=>this.onResume());row.append(resume);}
    try{
      const templates=await this.library.list(),groups=new Map();
      for(const template of templates){
        const source=template.bundle?.program?.sourceTemplateId||'',groupName=source?(this.sourceLabel(source)||'原显示器模板已移除'):'未关联显示器';
        if(!groups.has(source)){const group=document.createElement('fieldset'),legend=document.createElement('legend'),cards=document.createElement('div');group.className='template-group';legend.textContent=groupName;cards.className='template-group-cards';group.append(legend,cards);groups.set(source,{group,cards});}
        const cards=groups.get(source).cards;
        const button=document.createElement('button'),title=document.createElement('strong'),detail=document.createElement('span');button.type='button';button.className='template-card';button.dataset.dynamicTemplate=template.id;button.setAttribute('aria-pressed',String(template.id===this.selected?.id));
        if(template.cover){const img=document.createElement('img');img.src=template.cover;img.alt='';img.className='dynamic-template-cover';button.append(img);}
        const program=template.bundle?.program;title.textContent=template.name;detail.textContent=program?.kind==='bus-display-region-program'?`${program.duration} 秒 · ${program.segments.length} 个分区片段`:`${program?.duration??0} 秒 · ${program?.states?.length??0} 个状态`;button.append(title,detail);button.addEventListener('click',()=>this.select(template));cards.append(button);
      }
      if(!templates.length){const empty=document.createElement('p');empty.textContent='尚无动态模板，可从新建节目开始。';list.append(empty);}for(const group of groups.values())list.append(group.group);this.host.querySelector('#dynamic-library-status').textContent='';
    }catch(error){this.host.querySelector('#dynamic-library-status').textContent='无法读取动态模板：'+error.message;}
  }
  select(template){
    try{
      this.stop();this.selected=template;this.loaded=readProgramBundle(JSON.stringify(template.bundle),this.fonts());
      const program=this.loaded.program,canvas=this.host.querySelector('#dynamic-template-preview'),bounds=programBounds(program);
      const source=program.sourceTemplateId?(this.sourceLabel(program.sourceTemplateId)||'原显示器模板已移除'):'未关联显示器';this.host.querySelector('#dynamic-template-name').textContent=template.name;this.host.querySelector('#dynamic-template-info').textContent=program.kind==='bus-display-region-program'?`${source} · ${program.duration} 秒 · ${program.segments.length} 个分区片段`:`${source} · ${program.duration} 秒 · ${program.states.length} 个状态 · ${program.clips.length} 个时间线片段`;
      for(const selector of ['#dynamic-template-use','#dynamic-template-play','#dynamic-template-delete'])this.host.querySelector(selector).disabled=false;this.host.querySelector('#dynamic-template-delete').disabled=this.library.builtins.some(item=>item.id===template.id);
      if(bounds){renderProject(canvas,frameProject(program,0,bounds),[...this.fonts(),...this.loaded.addedFonts]);}else{canvas.width=1;canvas.height=1;}
      if(template.cover){const img=new Image();img.onload=()=>{if(this.selected?.id===template.id && !this.frame){canvas.width=img.width;canvas.height=img.height;canvas.getContext('2d').drawImage(img,0,0);}};img.src=template.cover;}
      for(const button of this.host.querySelectorAll('[data-dynamic-template]'))button.setAttribute('aria-pressed',String(button.dataset.dynamicTemplate===template.id));
    }catch(error){this.selected=null;this.loaded=null;this.onError('动态模板无效：'+error.message);}
  }
  togglePlay(){
    if(this.frame){this.stop();return;}if(!this.loaded)return;const program=this.loaded.program,bounds=programBounds(program);if(!bounds)return;
    const canvas=this.host.querySelector('#dynamic-template-preview'),start=performance.now();this.host.querySelector('#dynamic-template-play').textContent='停止预览';
    const tick=now=>{let time=(now-start)/1000;if(time>=program.duration){if(program.loop)time%=program.duration;else{time=Math.max(0,program.duration-1e-7);this.stop();}}renderProject(canvas,frameProject(program,time,bounds),[...this.fonts(),...this.loaded.addedFonts]);if(this.frame)this.frame=requestAnimationFrame(tick);};
    this.frame=requestAnimationFrame(tick);
  }
  async remove(){
    if(!this.selected || !confirm(`删除动态模板“${this.selected.name}”？`))return;
    try{await this.library.remove(this.selected.id);this.selected=null;this.loaded=null;this.host.querySelector('#dynamic-template-name').textContent='选择动态模板';this.host.querySelector('#dynamic-template-info').textContent='选择左侧模板查看详情。';for(const selector of ['#dynamic-template-use','#dynamic-template-play','#dynamic-template-delete'])this.host.querySelector(selector).disabled=true;await this.refresh();}catch(error){this.onError(error.message);}
  }
}
