// The close control is a sibling so it never selects or drags the tab.
export function closableRegionTab(tab,remove){
  const wrap=document.createElement('span'),close=document.createElement('button');
  wrap.className='region-tab-item';wrap.setAttribute('role','presentation');
  close.type='button';close.className='region-tab-close';
  close.setAttribute('aria-label','删除分区：'+tab.textContent);close.title=close.getAttribute('aria-label');
  close.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.5"/><path d="m7 7 6 6m0-6-6 6"/></svg>';
  close.addEventListener('click',remove);wrap.append(tab,close);return wrap;
}
