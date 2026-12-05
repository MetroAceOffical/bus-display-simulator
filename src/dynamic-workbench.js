import {addState,appendState,programBounds,sampleProgram,setStateTiming,snapTime} from './dynamic-program.js?v=v3-69';
import {ProgramSession} from './dynamic-session.js?v=v3-69';
import {DynamicTimeline} from './dynamic-timeline.js?v=v3-72';
import {exportProgramGif} from './dynamic-export.js?v=v3-87';
import {outputFilename} from './output-settings.js';

export class DynamicWorkbench {
  constructor(host,program,{loadProject=()=>{},previewProject=()=>{},highlightRegion=()=>{},onChange=()=>{},onError=()=>{},fontSettings=()=>({}),downloadGif=()=>{},canLeaveProject=()=>true,hasManualDots=()=>false,onSaveTemplate=()=>{},onUpdateTemplate=()=>{},onOpenTemplates=()=>{}}={}) {
    this.host=host;this.session=new ProgramSession(program);this.loadProject=loadProject;this.previewProject=previewProject;this.highlightRegion=highlightRegion;this.onChange=onChange;this.onError=onError;this.fontSettings=fontSettings;this.downloadGif=downloadGif;this.canLeaveProject=canLeaveProject;this.hasManualDots=hasManualDots;this.onSaveTemplate=onSaveTemplate;this.onUpdateTemplate=onUpdateTemplate;this.onOpenTemplates=onOpenTemplates;this.selectedState=this.session.program.states[0].id;this.previewing=false;this.highlightedRegion=null;
    this.stateBar=document.createElement('section');this.stateBar.className='dynamic-state-bar';this.timelineHost=document.createElement('section');this.timelineHost.className='dynamic-timeline-panel';host.replaceChildren(this.stateBar,this.timelineHost);
    this.timeline=new DynamicTimeline(this.timelineHost,this.session,{
      canEdit:()=>this.canLeaveProject(),
      onEdit:(project)=>{this.previewing=false;this.loadProject(project,{switching:true});this.renderStates();},
      onPreview:time=>{const program=this.session.program,at=!program.loop && time>=program.duration?Math.max(0,program.duration-1e-7):time,clip=[...program.clips].sort((a,b)=>a.start-b.start).filter(item=>item.start<=at).at(-1);if(this.highlightedClip && clip?.id!==this.highlightedClip)this.highlightedRegion=null;const frame=sampleProgram(program,at)||this.session.project();if(!clip)frame.regions.forEach(region=>{region.text='';delete region.motion;});this.previewing=true;this.previewProject(frame);},
      onSelect:(clipId,partId)=>{const clip=this.session.program.clips.find(item=>item.id===clipId),track=partId?clip?.tracks.find(item=>item.clips.some(part=>part.id===partId)):null,part=track?.clips.find(item=>item.id===partId);this.highlightedClip=clipId;this.highlightedRegion=track?.regionId||null;this.timeline.seek(clip.start+(part?.start||0));this.highlightRegion(this.highlightedRegion);},
      onChange:()=>{this.previewing=false;this.loadProject(this.session.project(),{switching:false});this.renderStates();this.onChange(this.session.program);}
    });
    this.timelineHost.addEventListener('dragover',event=>{if(event.dataTransfer.types.includes('text/x-bus-state'))event.preventDefault();});
    this.timelineHost.addEventListener('drop',event=>{
      const state=event.dataTransfer.getData('text/x-bus-state');if(!state)return;event.preventDefault();const rail=event.target.closest('.dynamic-track-rail');
      const bounds=rail?.getBoundingClientRect(),at=bounds?.width?snapTime((event.clientX-bounds.left)/bounds.width*this.session.program.duration):null;this.appendSelected(state,at);
    });
    this.renderStates();
  }
  destroy(){this.exportController?.abort();this.timeline.destroy();this.host.replaceChildren();}
  button(label,action,click){const button=document.createElement('button');button.type='button';button.dataset.action=action;const icon={'add-state':'plus','add-to-timeline':'plus','save-template':'save','update-template':'rename','export-gif':'upload'}[action];if(icon){button.classList.add('icon-button');const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),use=document.createElementNS('http://www.w3.org/2000/svg','use');svg.classList.add('ui-icon');svg.setAttribute('aria-hidden','true');use.setAttribute('href','#i-'+icon);svg.append(use);button.append(svg);}button.append(document.createTextNode(label));button.addEventListener('click',click);return button;}
  run(operation){try{const result=this.session.change(operation);this.timeline.render();this.renderStates();this.onChange(this.session.program);return result;}catch(error){this.onError(error.message);return null;}}
  editState(id,checked=false){try{if(!checked && !this.canLeaveProject())return;this.timeline.pause();this.session.editState(id);this.selectedState=id;this.previewing=false;this.loadProject(this.session.project(),{switching:true});this.renderStates();}catch(error){this.onError(error.message);}}
  addState(){
    if(!this.canLeaveProject())return;
    const next=this.run(program=>addState(program,this.session.project(),`状态 ${program.states.length+1}`));if(!next)return;
    this.editState(next.id,true);
  }
  importStatic(project,name='导入状态'){if(!this.canLeaveProject())return false;const next=this.run(program=>addState(program,project,name));if(next)this.editState(next.id,true);return !!next;}
  appendSelected(id=this.selectedState,at=null){
    let created;const result=this.run(program=>{created=appendState(program,id);if(at!==null)setStateTiming(program,created.id,at,created.duration);return created;});
    if(result){this.timeline.selectedClip=created.id;this.timeline.selectedPart=null;this.timeline.render();}
  }
  applyProject(project){this.session.updateProject(project);this.renderStates();this.onChange(this.session.program);}
  openExport(){
    const program=this.session.program,bounds=programBounds(program);if(!bounds){this.onError('时间线上没有分区，请先添加分区再导出。');return;}
    const dialog=document.createElement('dialog');dialog.className='dynamic-export-dialog';dialog.innerHTML='<form><h2>导出 GIF</h2><div class="dynamic-export-fields"><label class="ui-form-field">文件名<input name="filename" value="公交电显.gif" required></label><label class="ui-form-field">开始时间（秒）<input name="start" type="number" min="0" step="0.01" required></label><label class="ui-form-field">结束时间（秒）<input name="end" type="number" min="0.01" step="0.01" required></label><label class="ui-form-field">帧率<select name="fps"><option value="50" selected>50 fps（推荐）</option><option value="25">25 fps</option><option value="24">24 fps</option><option value="12">12 fps</option><option value="60">60 fps</option><option value="120">120 fps（GIF 最多约 100 fps）</option></select></label><label class="ui-form-field">左侧 X<input name="x" type="number" step="1" required></label><label class="ui-form-field">顶部 Y<input name="y" type="number" step="1" required></label><label class="ui-form-field">宽度<input name="width" type="number" min="1" max="4096" step="1" required></label><label class="ui-form-field">高度<input name="height" type="number" min="1" max="4096" step="1" required></label><label class="ui-form-field">放大倍数<input name="scale" type="number" min="1" max="8" step="1" value="1" required></label><label class="ui-form-field">背景<select name="background"><option value="transparent">透明</option><option value="solid">纯色</option></select></label><label class="ui-form-field">纯色颜色<input name="color" type="color" value="#000000"></label></div><p>导出范围整段保持固定；截取片段循环时首尾可能不连续。循环设置跟随节目。默认 50 fps，每帧 20 毫秒。横向速度设为 50 列/秒时，每帧移动一列。60 和 120 fps 可能播放变慢，120 fps 最多生成 100 fps。</p><progress max="1" value="0" hidden></progress><p role="status" aria-live="polite"></p><div class="dialog-actions"><button type="button" data-action="cancel-export">取消</button><button type="submit" class="primary">生成 GIF</button></div></form>';
    this.host.append(dialog);const form=dialog.querySelector('form'),value=name=>form.elements.namedItem(name);value('start').value=0;value('end').value=program.duration;for(const key of ['x','y','width','height'])value(key).value=bounds[key];if(this.hasManualDots()){const warning=document.createElement('p');warning.textContent='当前逐灯修正不会包含在 GIF 中；如需保留，请另行导出 PNG。';form.insertBefore(warning,form.querySelector('progress'));}let controller=null;
    const close=()=>{controller?.abort();this.exportController=null;dialog.close();dialog.remove();};dialog.querySelector('[data-action="cancel-export"]').addEventListener('click',close);dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
    form.addEventListener('submit',async event=>{
      event.preventDefault();const filename=outputFilename(value('filename').value,'gif'),status=dialog.querySelector('[role="status"]'),submit=form.querySelector('[type=submit]'),progress=form.querySelector('progress');
      if(!filename){status.textContent='文件名无效，请重新填写。';return;}
      controller=new AbortController();this.exportController=controller;submit.disabled=true;progress.hidden=false;status.textContent='正在生成 GIF…';
      try{
        const crop=Object.fromEntries(['x','y','width','height'].map(key=>[key,Number(value(key).value)]));
        const bytes=await exportProgramGif(program,{start:Number(value('start').value),end:Number(value('end').value),fps:Number(value('fps').value),crop,scale:Number(value('scale').value),background:value('background').value==='solid'?value('color').value:null,...this.fontSettings(),signal:controller.signal,onProgress:fraction=>{progress.value=fraction;status.textContent=`正在生成 GIF：${Math.round(fraction*100)}%`;}});
        await this.downloadGif(new Blob([bytes],{type:'image/gif'}),filename);this.exportController=null;if(dialog.open){dialog.close();dialog.remove();}
      }catch(error){if(error.name!=='AbortError' && dialog.open){status.textContent=error.message;submit.disabled=false;}}
    });dialog.showModal();
  }
  renderStates(){
    this.stateBar.replaceChildren();const header=document.createElement('div');header.className='dynamic-state-heading';
    header.append(this.button('添加当前状态到时间线','add-to-timeline',()=>this.appendSelected()),this.button('动态模板','templates',()=>this.onOpenTemplates()),this.button('另存为模板','save-template',()=>this.onSaveTemplate()),this.button('更新模板','update-template',()=>this.onUpdateTemplate()),this.button('导出 GIF','export-gif',()=>this.openExport()));
    const mode=document.createElement('span');mode.className='dynamic-edit-target';mode.textContent=this.session.target.kind==='state'?'正在编辑状态标签':this.session.target.kind==='part'?'正在编辑时间线分区版本':'正在编辑时间线状态版本';header.append(mode);
    const tabs=document.createElement('div'),list=document.createElement('div');tabs.className='dynamic-state-tabs ui-sheet-tabs';list.className='ui-sheet-tablist';list.setAttribute('role','tablist');list.setAttribute('aria-label','电显状态');
    for(const [index,state] of this.session.program.states.entries()){
      const tab=this.button(state.name,'state',()=>this.editState(state.id));tab.classList.add('ui-sheet-tab');tab.dataset.stateId=state.id;tab.draggable=true;tab.setAttribute('role','tab');tab.setAttribute('aria-selected',String(this.session.target.kind==='state' && this.session.target.id===state.id));
      tab.addEventListener('keydown',event=>{const states=this.session.program.states,idx=event.key==='ArrowRight'?(index+1)%states.length:event.key==='ArrowLeft'?(index-1+states.length)%states.length:event.key==='Home'?0:event.key==='End'?states.length-1:null;if(idx===null)return;event.preventDefault();this.editState(states[idx].id);this.stateBar.querySelector(`[data-state-id="${CSS.escape(states[idx].id)}"]`)?.focus();});
      tab.addEventListener('dragstart',event=>{event.dataTransfer.setData('text/x-bus-state',state.id);event.dataTransfer.effectAllowed='copy';});list.append(tab);
    }
    const add=this.button('','add-state',()=>this.addState());add.classList.add('ui-sheet-add');add.setAttribute('aria-label','新增状态');add.title='新增状态';tabs.append(list,add);this.stateBar.append(tabs,header);
  }
}
