import {timelineButton,setTimelineButton,timelineClock,effectsButton} from './timeline-controls.js?v=v3-72';
import {addTrackPart,copyClipToState,recalculateDuration,setPartTiming,setProgramDuration,setStateTiming,snapTime} from './dynamic-program.js?v=v3-69';
import {regionSize,sceneBounds} from './layout.js';

// 与主编辑器通过回调交换画面，时间线自身不持有静态模板或用户字库。
export class DynamicTimeline {
  constructor(host,session,{onEdit=()=>{},onPreview=()=>{},onChange=()=>{},onSelect=()=>{},canEdit=()=>true}={}) {
    this.host=host;this.session=session;this.onEdit=onEdit;this.onPreview=onPreview;this.onChange=onChange;this.onSelect=onSelect;this.canEdit=canEdit;
    this.selectedClip=session.program.clips[0]?.id;this.selectedPart=null;this.expanded=new Set();this.snap=true;this.clipboard=null;this.playing=false;this.playhead=0;this.frame=0;this.collapsed=false;
    this.keydown=event=>this.onKey(event);host.addEventListener('keydown',this.keydown);this.render();
  }
  destroy(){this.pause();this.host.removeEventListener('keydown',this.keydown);this.host.replaceChildren();}
  button(label,action,handler){return timelineButton(label,action,handler);}
  message(text){const status=this.host.querySelector('[data-timeline-status]');if(status)status.textContent=text;}
  update(operation){try{this.session.change(operation);this.render();this.onChange(this.session.program);return true;}catch(error){this.message(error.message);return false;}}
  clip(){return this.session.program.clips.find(item=>item.id===this.selectedClip);}
  part(){return this.clip()?.tracks.flatMap(track=>track.clips).find(item=>item.id===this.selectedPart);}
  refreshSelection(){this.render();}
  selectClip(id){this.pause();this.selectedClip=id;this.selectedPart=null;this.refreshSelection();this.onSelect(id,null);}
  selectPart(clipId,partId){this.pause();this.selectedClip=clipId;this.selectedPart=partId;this.refreshSelection();this.onSelect(clipId,partId);}
  editSelection(){try{if(!this.canEdit())return;this.pause();if(this.selectedPart)this.session.editPart(this.selectedClip,this.selectedPart);else this.session.editClip(this.selectedClip);this.playhead=this.session.playhead;this.onEdit(this.session.project(),this.session.target);this.render();}catch(error){this.message(error.message);}}
  copy(){const clip=this.clip(),part=this.part();if(!clip)return;this.clipboard=part?{kind:'part',value:structuredClone(part),regionId:part.region.id}:{kind:'clip',value:structuredClone(clip)};this.message('已复制');}
  paste(){
    if(!this.clipboard)return;
    if(this.clipboard.kind==='clip'){
      let created;const old=this.clipboard.value;
      if(this.update(program=>{const start=Math.max(0,...program.clips.map(item=>item.start+item.duration)),next=structuredClone(old);next.id=crypto.randomUUID();next.start=start;for(const track of next.tracks)for(const part of track.clips)part.id=crypto.randomUUID();program.clips.push(next);recalculateDuration(program);created=next.id;})){this.selectedClip=created;this.selectedPart=null;this.render();}
    }else{
      const source=this.clipboard.value,clip=this.clip(),track=clip?.tracks.find(item=>item.regionId===this.clipboard.regionId);if(!track){this.message('请选择包含该分区的状态');return;}
      const start=Math.max(0,...track.clips.map(item=>item.start+item.duration));let created;
      if(this.update(program=>{const part=addTrackPart(program,clip.id,track.regionId,start,source.duration),identity=part.id;Object.assign(part,structuredClone(source),{id:identity,start});created=identity;})){this.selectedPart=created;this.expanded.add(clip.id);this.render();}
    }
  }
  addPart(){
    const clip=this.clip(),part=this.part();if(clip && part)this.addPartFor(clip.id,part.region.id);
  }
  addPartFor(clipId,regionId){
    const clip=this.session.program.clips.find(item=>item.id===clipId),track=clip?.tracks.find(item=>item.regionId===regionId);if(!track)return;
    const start=Math.max(0,...track.clips.map(item=>item.start+item.duration)),duration=Math.max(.1,Math.min(10,clip.duration-start));let created;
    if(this.update(program=>{created=addTrackPart(program,clip.id,track.regionId,start,duration).id;})){this.selectedClip=clip.id;this.selectedPart=created;this.render();}
  }
  deleteSelection(){
    const clip=this.clip(),part=this.part();if(!clip)return;
    if(this.update(program=>{const target=program.clips.find(item=>item.id===clip.id);if(part){const track=target.tracks.find(item=>item.clips.some(entry=>entry.id===part.id));track.clips=track.clips.filter(entry=>entry.id!==part.id);}else{program.clips=program.clips.filter(item=>item.id!==clip.id);recalculateDuration(program);}})){this.selectedPart=null;this.repairSelection();this.render();}
  }
  onKey(event){
    if(event.target.closest('input,textarea,select,[contenteditable="true"]'))return;
    const modifier=event.ctrlKey||event.metaKey;if(!modifier)return;
    const key=event.key.toLowerCase();if(key==='c'){event.preventDefault();this.copy();}else if(key==='v'){event.preventDefault();this.paste();}else if(key==='z'){event.preventDefault();event.shiftKey?this.redo():this.undo();}else if(key==='y'){event.preventDefault();this.redo();}
  }
  undo(){if(!this.canEdit())return;this.pause();this.session.undo();this.repairSelection();this.render();this.onChange(this.session.program);}
  redo(){if(!this.canEdit())return;this.pause();this.session.redo();this.repairSelection();this.render();this.onChange(this.session.program);}
  repairSelection(){if(!this.clip()){this.selectedClip=this.session.program.clips[0]?.id;this.selectedPart=null;}if(this.selectedPart && !this.part())this.selectedPart=null;}
  seek(time){this.playhead=Math.max(0,Math.min(this.session.program.duration,time));this.onPreview(this.playhead);const slider=this.host.querySelector('[data-playhead]');if(slider)slider.value=String(this.playhead);const label=this.host.querySelector('[data-time]');if(label && document.activeElement!==label)label.value=this.playhead.toFixed(1);const line=this.host.querySelector('.dynamic-playhead-line');if(line)line.style.left=(this.playhead/this.session.program.duration*100)+'%';for(const bar of this.host.querySelectorAll('[data-state-clip]')){const clip=this.session.program.clips.find(item=>item.id===bar.dataset.stateClip);bar.classList.toggle('playing',!!clip && clip.start<=this.playhead && this.playhead<clip.start+clip.duration);}}
  pause(){this.playing=false;if(this.frame)cancelAnimationFrame(this.frame);this.frame=0;const play=this.host.querySelector('[data-action="play"]');if(play)setTimelineButton(play,'播放','play');}
  togglePlay(){
    if(this.playing){this.pause();this.render();return;}
    if(this.playhead>=this.session.program.duration)this.playhead=0;this.playing=true;let last=performance.now();
    const tick=now=>{if(!this.playing)return;const length=this.session.program.duration;let next=this.playhead+(now-last)/1000;last=now;if(next>=length){if(this.session.program.loop)next%=length;else{next=length;this.pause();}}this.seek(next);if(this.playing)this.frame=requestAnimationFrame(tick);else this.render();};
    this.frame=requestAnimationFrame(tick);this.render();
  }
  render(){
    this.repairSelection();this.host.replaceChildren();this.host.classList.add('dynamic-timeline');this.host.tabIndex=0;
    const toolbar=document.createElement('div');toolbar.className='dynamic-timeline-toolbar';
    toolbar.append(this.button(this.collapsed?'展开时间线':'收起时间线','collapse',()=>{this.collapsed=!this.collapsed;if(this.collapsed)this.effectsOpen=false;this.render();}));this.host.classList.toggle('collapsed',this.collapsed);
    toolbar.append(this.button(this.playing?'暂停':'播放','play',()=>this.togglePlay()),this.button('回到开头','rewind',()=>{this.pause();this.seek(0);this.render();}),this.button('撤销','undo',()=>this.undo()),this.button('重做','redo',()=>this.redo()),this.button('复制','copy',()=>this.copy()),this.button('粘贴','paste',()=>this.paste()),this.button('删除','delete',()=>this.deleteSelection()));
    const loop=this.button(this.session.program.loop?'循环：开':'循环：关','loop',()=>this.update(program=>{program.loop=!program.loop;}));loop.setAttribute('aria-pressed',String(this.session.program.loop));toolbar.append(loop);
    const snap=this.button(this.snap?'吸附：开':'吸附：关','snap',()=>{this.snap=!this.snap;this.render();});snap.setAttribute('aria-pressed',String(this.snap));toolbar.append(snap);
    const length=document.createElement('label'),lengthInput=document.createElement('input');length.textContent='节目长度';lengthInput.type='number';lengthInput.min='.1';lengthInput.step='.1';lengthInput.value=String(this.session.program.duration);lengthInput.setAttribute('aria-label','节目长度（秒）');lengthInput.addEventListener('change',()=>this.update(program=>setProgramDuration(program,snapTime(Number(lengthInput.value)))));length.append(lengthInput);toolbar.append(length);
    toolbar.append(this.button('自动长度','auto-length',()=>this.update(program=>setProgramDuration(program,null))));
    toolbar.append(effectsButton(this,!!this.clip(),this.part()?.effect==='scroll'),timelineClock(this));this.host.append(toolbar);
    if(this.collapsed)return;
    const slider=document.createElement('input');slider.type='range';slider.min='0';slider.max=String(this.session.program.duration);slider.step='.1';slider.value=String(this.playhead);slider.dataset.playhead='';slider.setAttribute('aria-label','播放头');slider.addEventListener('input',()=>{this.pause();this.seek(Number(slider.value));});this.host.append(slider);
    const ticks=document.createElement('div');ticks.className='dynamic-ticks';const tickCount=5;for(let i=0;i<=tickCount;i++){const mark=document.createElement('span');mark.textContent=(this.session.program.duration*i/tickCount).toFixed(1)+' s';ticks.append(mark);}this.host.append(ticks);
    const rows=document.createElement('div');rows.className='dynamic-timeline-rows';this.host.append(rows);
    if(!this.session.program.clips.length){const row=document.createElement('div'),label=document.createElement('div'),rail=document.createElement('div');row.className='dynamic-track-row';label.className='dynamic-track-label';label.textContent='拖入状态';rail.className='dynamic-track-rail';row.append(label,rail);rows.append(row);}
    for(const clip of [...this.session.program.clips].sort((a,b)=>a.start-b.start))this.renderClip(rows,clip);
    const layer=document.createElement('div'),line=document.createElement('div');layer.className='dynamic-playhead-layer';line.className='dynamic-playhead-line';line.style.left=(this.playhead/this.session.program.duration*100)+'%';layer.append(line);rows.append(layer);
    if(this.effectsOpen)this.renderInspector();const status=document.createElement('p');status.dataset.timelineStatus='';status.setAttribute('role','status');this.host.append(status);
  }
  renderClip(host,clip){
    const row=document.createElement('div');row.className='dynamic-track-row';const header=document.createElement('div');header.className='dynamic-track-label';
    header.append(this.button(this.expanded.has(clip.id)?'▾':'▸','expand',()=>{this.expanded.has(clip.id)?this.expanded.delete(clip.id):this.expanded.add(clip.id);this.render();}));
    const label=document.createElement('span');label.textContent=clip.name;header.append(label);row.append(header);
    const rail=document.createElement('div');rail.className='dynamic-track-rail';const bar=this.clipBar(clip,null);bar.dataset.stateClip=clip.id;rail.append(bar);row.append(rail);host.append(row);
    if(!this.expanded.has(clip.id))return;
    for(const track of clip.tracks){
      const region=clip.project.regions.find(item=>item.id===track.regionId),line=document.createElement('div'),name=document.createElement('div'),trackRail=document.createElement('div');line.className='dynamic-track-row';name.className='dynamic-track-label dynamic-region-label';if(region)name.append(this.regionMap(clip,region));const text=document.createElement('span');text.textContent=region?.name||track.regionId;name.append(text);const add=this.button('＋','add-track-part',()=>this.addPartFor(clip.id,track.regionId));add.title='添加分区片段';add.setAttribute('aria-label',`为${region?.name||'分区'}添加片段`);name.append(add);trackRail.className='dynamic-track-rail';
      for(const part of track.clips){if(part.start>=clip.duration)continue;const element=this.clipBar(clip,part);element.dataset.part=part.id;element.dataset.clipId=clip.id;trackRail.append(element);}line.append(name,trackRail);host.append(line);
    }
  }
  regionMap(clip,highlight){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),bounds=sceneBounds(clip.project);svg.setAttribute('viewBox',`${bounds.left} ${bounds.top} ${bounds.width} ${bounds.height}`);svg.setAttribute('aria-label',`${highlight.name} 的位置和大小`);svg.classList.add('dynamic-region-map');
    for(const region of clip.project.regions){const rect=document.createElementNS(ns,'rect'),size=regionSize(region);for(const [key,value] of Object.entries({x:region.x,y:region.y,width:size.width,height:size.height}))rect.setAttribute(key,String(value));if(region.id===highlight.id)rect.classList.add('selected');svg.append(rect);}return svg;
  }
  showDragScale(program){
    const total=program.duration;for(const bar of this.host.querySelectorAll('[data-state-clip],[data-part]')){
      const clip=program.clips.find(item=>item.id===(bar.dataset.stateClip||bar.dataset.clipId));if(!clip)continue;const part=bar.dataset.part?clip.tracks.flatMap(track=>track.clips).find(item=>item.id===bar.dataset.part):null;
      const start=clip.start+(part?.start||0),duration=part?Math.max(0,Math.min(part.duration,clip.duration-part.start)):clip.duration;bar.style.left=(start/total*100)+'%';bar.style.width=(duration/total*100)+'%';
    }
    const marks=this.host.querySelectorAll('.dynamic-ticks span');marks.forEach((mark,index)=>{mark.textContent=(total*index/(marks.length-1)).toFixed(1)+' s';});const line=this.host.querySelector('.dynamic-playhead-line');if(line)line.style.left=(this.playhead/total*100)+'%';
  }
  clipBar(clip,part){
    const bar=document.createElement('button');bar.type='button';bar.className='dynamic-clip'+((this.selectedClip===clip.id && (part?this.selectedPart===part.id:!this.selectedPart))?' selected':'');
    const start=clip.start+(part?part.start:0),duration=part?Math.min(part.duration,clip.duration-part.start):clip.duration,total=this.session.program.duration;
    bar.style.left=(start/total*100)+'%';bar.style.width=(duration/total*100)+'%';bar.textContent=part?(part.effect==='scroll'?'滚动':'静止'):clip.name;bar.title=`${start.toFixed(1)} – ${(start+duration).toFixed(1)} 秒`;
    for(const side of ['left','right']){const handle=document.createElement('span');handle.className='dynamic-clip-edge '+side;handle.dataset.edge=side;bar.append(handle);}
    bar.addEventListener('click',()=>part?this.selectPart(clip.id,part.id):this.selectClip(clip.id));bar.addEventListener('dblclick',()=>{this.selectedClip=clip.id;this.selectedPart=part?.id||null;this.editSelection();});
    bar.addEventListener('pointerdown',event=>this.startDrag(event,bar,clip,part));return bar;
  }
  startDrag(event,bar,clip,part){
    if(event.button!==0)return;const rail=bar.parentElement,width=rail.getBoundingClientRect().width;if(!width)return;
    const originX=event.clientX,mode=event.target.dataset.edge||'move',initialStart=part?part.start:clip.start,initialDuration=part?part.duration:clip.duration,total=this.session.program.duration;
    const points=[this.playhead,...Array.from({length:6},(_,i)=>Math.round(total*i/5*10)/10)];
    for(const item of this.session.program.clips){if(item.id!==clip.id || part)points.push(item.start,item.start+item.duration);for(const track of item.tracks)for(const segment of track.clips)if(part?segment.id!==part.id:item.id!==clip.id)points.push(item.start+segment.start,item.start+segment.start+segment.duration);}
    let proposal=null,moved=false;
    bar.setPointerCapture(event.pointerId);
    const move=e=>{const delta=(e.clientX-originX)*total/width;if(Math.abs(e.clientX-originX)<3)return;moved=true;let start=initialStart,duration=initialDuration;
      const toTime=value=>snapTime(value,{enabled:this.snap,points:part?points.map(point=>point-clip.start):points,threshold:total*8/width});
      if(mode==='move')start=toTime(initialStart+delta);else if(mode==='left'){start=Math.min(initialStart+initialDuration-.1,toTime(initialStart+delta));duration=Math.round((initialStart+initialDuration-start)*10)/10;}else duration=Math.max(.1,Math.round((toTime(initialStart+initialDuration+delta)-initialStart)*10)/10);
      try{const candidate=structuredClone(this.session.program);if(part)setPartTiming(candidate,clip.id,part.id,start,duration,mode==='right');else setStateTiming(candidate,clip.id,start,duration);proposal={start,duration};bar.classList.remove('invalid');this.showDragScale(candidate);this.message(`${(part?clip.start+start:start).toFixed(1)} – ${(part?clip.start+start+duration:start+duration).toFixed(1)} 秒`);}catch(error){proposal=null;bar.classList.add('invalid');this.message(error.message);}
    };
    const finish=()=>{bar.removeEventListener('pointermove',move);bar.removeEventListener('pointerup',finish);bar.removeEventListener('pointercancel',cancel);if(!proposal){if(moved){const status=this.host.querySelector('[data-timeline-status]')?.textContent;this.render();if(status)this.message(status);}return;}this.update(program=>part?setPartTiming(program,clip.id,part.id,proposal.start,proposal.duration,mode==='right'):setStateTiming(program,clip.id,proposal.start,proposal.duration));};
    const cancel=()=>{proposal=null;finish();};bar.addEventListener('pointermove',move);bar.addEventListener('pointerup',finish);bar.addEventListener('pointercancel',cancel);
  }
  renderInspector(){
    const clip=this.clip();if(!clip)return;const part=this.part(),section=document.createElement('div');section.className='dynamic-inspector';
    const input=(label,value,onChange)=>{const wrapper=document.createElement('label'),field=document.createElement('input');wrapper.textContent=label;field.type='number';field.step='.1';field.min='0';field.value=String(value);field.addEventListener('change',()=>onChange(Number(field.value)));wrapper.append(field);section.append(wrapper);};
    const current=part||clip;input(part?'相对开始（秒）':'开始（秒）',current.start,start=>this.update(program=>part?setPartTiming(program,clip.id,part.id,snapTime(start),part.duration):setStateTiming(program,clip.id,snapTime(start),clip.duration)));
    input('持续（秒）',current.duration,duration=>this.update(program=>part?setPartTiming(program,clip.id,part.id,part.start,snapTime(duration),true):setStateTiming(program,clip.id,clip.start,snapTime(duration))));
    if(part){
      section.append(this.button('添加分区片段','add-part',()=>this.addPart()));
      const select=(label,key,choices)=>{const wrap=document.createElement('label'),field=document.createElement('select');wrap.textContent=label;for(const [value,text] of choices)field.add(new Option(text,value));field.value=part[key];field.addEventListener('change',()=>this.update(program=>{const target=program.clips.find(item=>item.id===clip.id).tracks.flatMap(track=>track.clips).find(item=>item.id===part.id);target[key]=field.value;}));wrap.append(field);section.append(wrap);};
      select('效果','effect',[['static','静止'],['scroll','连续滚动']]);
      if(part.effect==='scroll'){
        select('方向','direction',[['left','向左'],['right','向右'],['up','向上'],['down','向下']]);select('入场','entry',[['inside','当前位置'],['outside','屏外滚入']]);
        const speedLabel=document.createElement('label'),speedNumber=document.createElement('input'),speedSlider=document.createElement('input');speedLabel.textContent=part.direction==='up'||part.direction==='down'?'速度（行/秒）':'速度（列/秒）';speedNumber.type='number';speedNumber.min='.1';speedNumber.max='1000';speedNumber.step='.1';speedNumber.value=String(part.speed);speedSlider.type='range';speedSlider.min='.1';speedSlider.max=String(Math.max(100,part.speed));speedSlider.step='.1';speedSlider.value=String(part.speed);speedSlider.setAttribute('aria-label','滚动速度');
        const setSpeed=speed=>this.update(program=>{program.clips.find(item=>item.id===clip.id).tracks.flatMap(track=>track.clips).find(item=>item.id===part.id).speed=speed;});speedSlider.addEventListener('input',()=>{speedNumber.value=speedSlider.value;});speedSlider.addEventListener('change',()=>setSpeed(Number(speedSlider.value)));speedNumber.addEventListener('change',()=>setSpeed(Number(speedNumber.value)));speedLabel.append(speedNumber,speedSlider);section.append(speedLabel);
        const repeat=this.button(part.repeat?'重复：开':'重复：关','repeat',()=>this.update(program=>{const target=program.clips.find(item=>item.id===clip.id).tracks.flatMap(track=>track.clips).find(item=>item.id===part.id);target.repeat=!target.repeat;}));repeat.setAttribute('aria-pressed',String(part.repeat));section.append(repeat);
      }
    }
    section.append(this.button('编辑所选版本','edit',()=>this.editSelection()));
    const target=document.createElement('select');target.setAttribute('aria-label','复制回目标状态');for(const state of this.session.program.states)target.add(new Option(state.name,state.id));target.value=clip.stateId;section.append(target);
    section.append(this.button('复制到状态','copy-to-state',()=>this.update(program=>copyClipToState(program,clip.id,target.value,this.playhead-clip.start))));this.host.querySelector('.dynamic-timeline-toolbar').after(section);
  }
}
