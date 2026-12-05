const icons={collapse:'collapse',play:'play',rewind:'rewind',undo:'undo',redo:'redo',copy:'copy',paste:'paste',delete:'trash'};

export function timelineClock(timeline){
  const label=document.createElement('label'),input=document.createElement('input');
  label.className='timeline-clock';input.type='text';input.inputMode='decimal';input.dataset.time='';
  input.setAttribute('aria-label','播放时间（秒）');input.title='输入秒数，回车跳转，Esc 取消';
  const reset=()=>{input.value=timeline.playhead.toFixed(1);input.setCustomValidity('');};
  reset();input.addEventListener('focus',()=>{timeline.pause();input.select();});
  input.addEventListener('input',()=>input.setCustomValidity(''));
  input.addEventListener('blur',reset);
  input.addEventListener('keydown',event=>{
    if(event.isComposing || !['Enter','Escape'].includes(event.key))return;
    event.preventDefault();event.stopPropagation();
    if(event.key==='Enter'){
      const raw=input.value.trim(),n=Number(raw);
      if(!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)||!Number.isFinite(n)){
        input.setCustomValidity('请输入有效的秒数');input.reportValidity();return;
      }
      timeline.seek(Math.round(Math.min(n,timeline.session.program.duration)*10)/10);
    }
    reset();input.blur();
  });
  label.append(input,document.createTextNode('s'));return label;
}

export function effectsButton(timeline,available,active){
  const button=timelineButton('动态效果','effects',()=>{
    timeline.effectsOpen=!timeline.effectsOpen;
    if(timeline.effectsOpen)timeline.collapsed=false;
    timeline.render();timeline.host.querySelector('[data-action=effects]')?.focus({preventScroll:true});
  });
  button.disabled=!available;button.classList.toggle('effect-active',!!active);
  button.setAttribute('aria-expanded',String(!!available && !timeline.collapsed && !!timeline.effectsOpen));
  button.title=active?'当前片段已启用动态效果':'查看或设置片段效果';return button;
}

export function setTimelineButton(button,label,icon){
  button.setAttribute('aria-label',label);
  button.title=label;
  let use=button.querySelector('use');
  if(!use){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
    use=document.createElementNS(ns,'use');svg.classList.add('ui-icon');svg.setAttribute('aria-hidden','true');
    svg.append(use);button.replaceChildren(svg);button.classList.add('icon-button','timeline-icon');
  }
  use.setAttribute('href','#i-'+icon);
}

export function timelineButton(label,action,handler){
  const button=document.createElement('button');button.type='button';button.dataset.action=action;
  if(icons[action]){
    const icon=action==='play' && label==='暂停'?'pause':icons[action];
    setTimelineButton(button,label,icon);
    if(action==='collapse')button.setAttribute('aria-expanded',String(label==='收起时间线'));
    if(action==='delete')button.classList.add('danger');
  }else button.textContent=label;
  button.addEventListener('click',handler);return button;
}
