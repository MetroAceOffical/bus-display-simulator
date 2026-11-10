import { manualSignature, hitDot } from './manual-dots.js?v=v3-36';
import { rulerMarks, clampZoom } from './zoom.js';
import { outputFilename } from './output-settings.js';
import { measureSpacedText, drawSpacedText } from './text-layout.js?v=v3-35';
import { makePreset, makeTemplate, TEMPLATES, makeRegion, regionSize, gridOffset, validateLayout, snapPosition, seamWarnings, previewSeamBridges, parseProject, resizeForSpacing, resizeFromCorner, pasteIntoSpace, sceneBounds, exportRegions, LIMIT } from './layout.js?v=v3-37';
import { renderProject, fonts } from './render-project.js?v=v3-37';
import { validateBitmapFont, resizeGlyph, flipGlyph, translateGlyph, drawBitmapText, measureBitmapText } from './bitmap-font.js?v=v3-35';
import { administrativeDivisions } from './administrative-divisions.js?v=v3-22';
import { mapProvinces, mapCities } from './map-outlines.js?v=v3-22';

let project=makePreset(), selected=project.regions[0].id, drag=null;
let templateBaseline=JSON.stringify(project), activeTemplate='124', pendingTemplate=null;
let bitmapFonts=readBitmapFonts(), bitmapSelected=bitmapFonts[0]?.id||'', bitmapWorking=bitmapFonts[0]?structuredClone(bitmapFonts[0]):null, bitmapChar='0', bitmapStroke=null, bitmapDrag=null, bitmapCopyUndo=null;
let bundledMeiHeiState='loading',bitmapMultiMode=false;
const pixelFonts={fzpixel12:['DisplayPixel12','方正像素 12'],fzpixel15:['DisplayPixel15','方正像素 15'],fzpixel18:['DisplayPixel18','方正像素 18'],fzpixel24:['DisplayPixel24','方正像素 24'],fzpixelduoba:['DisplayPixelDuoba','多巴胺像素体']};
const pixelFontStates={};
function ensurePixelFonts(regions){
  for(const id of new Set(regions.map(r=>r.font))){
    if(!pixelFonts[id] || pixelFontStates[id])continue;
    pixelFontStates[id]='loading';
    document.fonts.load(`16px "${pixelFonts[id][0]}"`).then(faces=>{pixelFontStates[id]=faces.length?'ready':'error';render();refreshTextStylePreview();updateTemplates();}).catch(()=>{pixelFontStates[id]='error';render();});
  }
}
const bitmapBatchSelected=new Set();
const bitmapHistories=new Map();let bitmapStrokeBefore=null;
let viewBounds=sceneBounds(project);
let textOffsets=new Map();
const manualDots=new Map(),manualSignatures=new Map();let manualMode=false,manualStroke=null,manualDotStates=new Map();
const extraSelected=new Set();
let multiMode=false;
const $=s=>document.querySelector(s);
const themeToggle=$('#theme-toggle');
let theme='light';
try {theme=localStorage.getItem('bus-display-theme') || (matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');} catch {}
function applyTheme(value){theme=value==='dark'?'dark':'light';document.documentElement.dataset.theme=theme;themeToggle.setAttribute('aria-pressed',String(theme==='dark'));themeToggle.textContent=theme==='dark'?'浅色模式':'深色模式';}
applyTheme(theme);
themeToggle.addEventListener('click',()=>{applyTheme(theme==='dark'?'light':'dark');refreshTextStylePreview();try{localStorage.setItem('bus-display-theme',theme);}catch{}});
const canvas=$('#sign'), seamBackdrop=$('#seam-backdrop'), floatingSeamBackdrop=$('#floating-seam-backdrop'), stage=$('#stage'), overlay=$('#overlays'), editor=$('#region-editor'), list=$('#regions'), warning=$('#warnings'), globalPanel=$('#panel-global');
const floating=$('#floating-preview'), floatingCanvas=$('#floating-sign'), floatingStage=$('#floating-stage'), floatingOverlay=$('#floating-overlays');
function syncFloating() {
  if(floating.hidden)return;
  if(floatingCanvas.width!==canvas.width || floatingCanvas.height!==canvas.height){floatingCanvas.width=canvas.width;floatingCanvas.height=canvas.height;}
  floatingStage.style.setProperty('--float-ratio',canvas.width/canvas.height);
  const context=floatingCanvas.getContext('2d');context.clearRect(0,0,floatingCanvas.width,floatingCanvas.height);context.drawImage(canvas,0,0);
  if(floatingSeamBackdrop.width!==seamBackdrop.width || floatingSeamBackdrop.height!==seamBackdrop.height){floatingSeamBackdrop.width=seamBackdrop.width;floatingSeamBackdrop.height=seamBackdrop.height;}
  const seamContext=floatingSeamBackdrop.getContext('2d');seamContext.clearRect(0,0,floatingSeamBackdrop.width,floatingSeamBackdrop.height);seamContext.drawImage(seamBackdrop,0,0);
  updateFloatingViewport();
}
let scrollScheduled=false;
function updateFloating() {
  scrollScheduled=false;
  const shouldShow=stage.getBoundingClientRect().top<0;
  if(shouldShow===!floating.hidden)return;
  floating.hidden=!shouldShow;
  if(shouldShow)syncFloating();
}
function scheduleFloating() {
  if(!scrollScheduled){scrollScheduled=true;requestAnimationFrame(updateFloating);}
}
window.addEventListener('scroll',updateFloating,{passive:true});
window.addEventListener('resize',updateFloating);
const clone=p=>structuredClone(p);
const current=()=>project.regions.find(r=>r.id===selected);
const isSelected=id=>id===selected || extraSelected.has(id);
const multipleSelected=()=>extraSelected.size>0;
function selectOnly(id) {selected=id;extraSelected.clear();}
function setMultiMode(enabled) {multiMode=enabled;const button=$('#multi-mode');button.setAttribute('aria-pressed',String(enabled));button.querySelector('span').textContent=enabled?'多选：开':'多选';}
function restoreSelection(id,extras=[]) {selectOnly(id);for(const value of extras)extraSelected.add(value);}
function toggleSelection(id) {
  if(id===selected) {
    const rest=[...extraSelected];
    if(rest.length){selected=rest[rest.length-1];extraSelected.delete(selected);}else selected=null;
  } else if(extraSelected.has(id)) extraSelected.delete(id);
  else {if(selected!==null)extraSelected.add(selected);selected=id;}
}
const labels={invalid:'参数无效或超过允许范围。',overlap:'分区不能重叠，请调整位置或行列数。',limit:'预览范围超出 4096 像素限制。'};
function message(text) { warning.textContent=text; }
function previewLayout(candidate,bounds) {
  return {...candidate,width:bounds.width,height:bounds.height,regions:candidate.regions.map(r=>({...r,x:r.x-bounds.left,y:r.y-bounds.top}))};
}
function signatureFor(region) {return manualSignature(region,bitmapFonts.find(font=>font.id===region.bitmapFontId));}
function validManualDots(view) {
  for(const [id,signature] of manualSignatures) {
    const region=project.regions.find(item=>item.id===id);
    if(!region || signatureFor(region)!==signature){manualSignatures.delete(id);manualDots.delete(id);}
  }
  return new Map([...manualDots].filter(([id])=>{const region=view.regions.find(item=>item.id===id);return region && manualSignatures.get(id)===signatureFor(region);}));
}
function updateManualStatus(){
  const count=[...manualDots.values()].reduce((sum,cells)=>sum+cells.size,0);
  $('#manual-dots-status').textContent=manualMode?`逐灯修正已开启：点击灯珠切换亮暗，拖动可连续涂改。当前 ${count} 颗；文字、字体或阵列参数改变后，对应分区的修正会清除。`:count?`当前有 ${count} 颗灯珠已手动修正，导出 PNG 时会保留；修正不保存到配置文件。`:'';
  $('#manual-dots-clear').disabled=!count;
}
function setManualMode(value){
  manualMode=value;manualStroke=null;
  for(const id of ['preview-manual-dots','floating-manual-dots']){const button=$('#'+id);button.setAttribute('aria-pressed',String(value));button.textContent=value?'逐灯修正：开':'逐灯修正：关';}
  for(const surface of [stage,floatingStage])surface.classList.toggle('manual-dots-active',value);
  render();
}
for(const id of ['preview-manual-dots','floating-manual-dots'])$('#'+id).addEventListener('click',()=>setManualMode(!manualMode));
$('#manual-dots-clear').addEventListener('click',()=>{manualDots.clear();manualSignatures.clear();render();});
function render(view=project) {
  ensurePixelFonts(view.regions);
  viewBounds=sceneBounds(view);
  const preview=previewLayout(view,viewBounds);manualDotStates=new Map();const issues=renderProject(canvas,preview,bitmapFonts,validManualDots(view),manualMode?manualDotStates:null);updateManualStatus();
  seamBackdrop.width=canvas.width;seamBackdrop.height=canvas.height;const seamContext=seamBackdrop.getContext('2d');
  for(const seam of previewSeamBridges(preview.regions)){seamContext.fillStyle=seam.color;seamContext.fillRect(seam.x,seam.y,seam.width,seam.height);}
  textOffsets=new Map(view.regions.map(r=>{const limited=issues.find(i=>i.id===r.id && i.offsetClamped);return [r.id,limited?{x:limited.x,y:limited.y}:{x:r.textOffsetX??0,y:r.textOffsetY??0}];}));
  syncFloating();
  $('#screen-summary').textContent=`${project.regions.length} 个分区`;
  stage.style.aspectRatio=`${viewBounds.width} / ${viewBounds.height}`;
  stage.style.setProperty('--sign-ratio',viewBounds.width/viewBounds.height);
  stage.style.setProperty('--board-ratio',view.width/view.height);
  stage.style.setProperty('--scene-scale',viewBounds.width/view.width);
  for(const board of [$('#board-outline'),$('#floating-board')]) {
    board.hidden=true;
  }
  for(const container of [overlay,floatingOverlay]) {
    container.replaceChildren();
    for(const r of view.regions) {
      const {width,height}=regionSize(r), box=document.createElement('div');
      box.className='region-box'+(isSelected(r.id)?' selected':'');
      box.dataset.id=r.id; box.title=r.name;
      Object.assign(box.style,{left:`${(r.x-viewBounds.left)/viewBounds.width*100}%`,top:`${(r.y-viewBounds.top)/viewBounds.height*100}%`,width:`${width/viewBounds.width*100}%`,height:`${height/viewBounds.height*100}%`});
      if(r.id===selected && !multipleSelected()) addRegionRulers(box,r);
      if(r.id===selected && !multipleSelected()) for(const corner of ['nw','ne','sw','se']) {const handle=document.createElement('span');handle.className='resize-handle '+corner;handle.dataset.resize=corner;handle.title='拖动调整分区大小';box.append(handle);}
      container.append(box);
    }
  }
  updateRulerVisibility();
  const messages=issues.map(i=>i.name+'：'+(i.offsetClamped?`文字已到分区边缘，实际偏移为 ${i.x}, ${i.y} 格。`:i.lowResolution?'点阵分辨率过低，文字可能难以辨认；可增加行列数或减少文字。':i.compressed?'文字已自动压缩以适应分区。':'文字超出分区的部分不会显示。'));
  const seams=seamWarnings(view.regions.find(r=>r.id===selected),view);if(seams.length)messages.push(`与“${seams.join('、')}”的接缝留白过大，无法在不重叠的情况下对齐灯珠；可调整分区尺寸或灯珠间距。`);
  if(project.regions.some(r=>r.font==='custom')&&!loadedFont) messages.push('自定义字体未加载，请在本设备重新选择字体文件。');
  if(project.regions.some(r=>r.bitmapFontId && !bitmapFonts.some(f=>f.id===r.bitmapFontId)))messages.push('有分区使用的点阵字库未加载，请导入原字库；当前使用设备字体。');
  const needsMeiHei=project.regions.some(r=>r.font==='fzmeihei');
  if(needsMeiHei && bundledMeiHeiState!=='ready')messages.push(bundledMeiHeiState==='loading'?'正在加载方正美黑，请稍候。':'方正美黑字体文件加载失败，请检查项目中的字体文件。');
  const requiredPixels=[...new Set(project.regions.map(r=>r.font))].filter(id=>pixelFonts[id] && pixelFontStates[id]!=='ready');
  for(const id of requiredPixels)messages.push(pixelFontStates[id]==='error'?`${pixelFonts[id][1]}加载失败，请检查字体文件。`:`正在加载${pixelFonts[id][1]}，请稍候。`);
  $('#quick-export').disabled=(needsMeiHei && bundledMeiHeiState!=='ready') || requiredPixels.length>0;
  message(messages.join(' '));
  scheduleFloating();
}
const fontOptions=[['song','宋体 / 衬线'],['hei','黑体 / 无衬线'],['kai','楷体'],['fang','仿宋'],['deng','等线'],['yahei','微软雅黑'],['youyuan','幼圆'],['stxihei','华文细黑'],['stzhongsong','华文中宋'],['fzyaoti','方正姚体'],['fzmeihei','方正美黑简体'],...Object.entries(pixelFonts).map(([id,[,name]])=>[id,name]),['arial','Arial'],['arialn','Arial Narrow'],['digits','窄体数字 / Arial'],['custom','用户加载的字体']];
const sections=[
  ['内容与文字',[
    ['name','名称','text'],['text','显示文字','textarea'],
    ['font','设备字体','select',fontOptions],['bitmapFontId','点阵字库','bitmap-font'],['size','字号（点阵格）','number'],['textScaleX','文字横向缩放（%）','number'],['textScaleY','文字纵向缩放（%）','number'],['textOffsetX','文字水平偏移（格）','number'],['textOffsetY','文字垂直偏移（格）','number'],['textSpacing','字符间距（格）','number'],
    ['align','水平对齐','select',[['left','左对齐'],['center','居中'],['right','右对齐']]],
    ['bold','加粗','check'],['autoFit','自动压缩','check'],['italic','倾斜','check']]],
  ['位置与点阵',[
    ['x','横坐标 X（px）','number'],['y','纵坐标 Y（px）','number'],
    ['cols','列数','number'],['rows','行数','number']]],
  ['灯珠样式',[
    ['dot','灯珠直径（px）','number'],['shape','灯珠形状','select',[['pixel','参考像素形'],['circle','平滑圆形']]],
    ['gapX','水平间距（px）','number'],['gapY','垂直间距（px）','number'],
    ['on','亮灯颜色','color'],['off','暗灯颜色','color'],['background','分区背景','color']]]
];
const styleSpecs=sections.flatMap(([,items])=>items).filter(([key])=>!['name','text','x','y','cols','rows'].includes(key));
const fieldUnits={size:'格',textScaleX:'%',textScaleY:'%',textSpacing:'格',textOffsetX:'格',textOffsetY:'格',x:'px',y:'px',dot:'px',gapX:'px',gapY:'px'};
let loadedFont=null;
let regionClipboard=null;
function updateCopyButtons() {
  $('#copy-region').disabled=!current() || multipleSelected();
  $('#paste-region').disabled=!regionClipboard || multipleSelected();
}
function copyStatus(text) { $('#copy-status').textContent=text; }
function removeCurrentRegion() {
  if(multipleSelected()){message('请先选中单个分区，再执行删除。');return;}
  if(!current())return;
  project.regions=project.regions.filter(r=>r.id!==selected);
  selectOnly(project.regions[0]?.id||null);
  controls();render();
}
function nextRegionId() {
  let n=1;while(project.regions.some(r=>r.id==='region-'+n))n++;
  return 'region-'+n;
}
function copyRegion() {
  if(!current() || multipleSelected())return;
  regionClipboard={snapshot:clone(current()),anchorId:selected};
  updateCopyButtons();copyStatus(`已复制分区“${current().name || '未命名分区'}”，可粘贴到附近空白处。`);
}
function pasteRegion() {
  if(!regionClipboard || multipleSelected())return;
  const anchor=project.regions.find(r=>r.id===regionClipboard.anchorId) || regionClipboard.snapshot;
  const id=nextRegionId(),result=pasteIntoSpace(project,regionClipboard.snapshot,anchor,id);
  if(result.error){copyStatus('无法粘贴：移动后的预览范围超出限制或分区重叠。');return;}
  const previous=selected;selectOnly(id);
  const committed=apply(result.project,{afterCommit:()=>{
    if(regionClipboard)regionClipboard.anchorId=id;
    copyStatus(result.mode==='space'?'分区已粘贴到附近空白处。':'分区已插入右侧，受影响的分区已向右移动。');
  }});
  if(!committed){selectOnly(previous);controls();render();copyStatus('无法粘贴，请检查分区位置。');}
}
$('#copy-region').addEventListener('click',copyRegion);
$('#paste-region').addEventListener('click',pasteRegion);
function makeInput(spec,value) {
  const [key,,type,options]=spec;
  let input;
  if(type==='select' || type==='bitmap-font') {input=document.createElement('select');const choices=type==='bitmap-font'?[['','不使用'],...bitmapFonts.map(f=>[f.id,f.name]),...(value&&!bitmapFonts.some(f=>f.id===value)?[[value,'未加载']]:[])]:options;for(const [v,t] of choices){const op=document.createElement('option');op.value=v;op.textContent=t;input.append(op);}}
  else if(type==='textarea'){input=document.createElement('textarea');input.rows=2;input.maxLength=1000;}
  else {input=document.createElement('input');input.type=type==='check'?'checkbox':type;if(type==='number'){input.min=['textScaleX','textScaleY'].includes(key)?10:['x','y','textSpacing','textOffsetX','textOffsetY'].includes(key)?-LIMIT:['gapX','gapY'].includes(key)?0:1;input.max=['textScaleX','textScaleY'].includes(key)?300:LIMIT;input.step=1;if(key==='textSpacing')input.placeholder='自动';}}
  input.dataset.key=key;
  if(type==='check') input.checked=!!value;else input.value=value??'';
  return input;
}
function bitmapSample(font,text='0123456789',style={}) {
  const canvas=document.createElement('canvas');canvas.width=250;canvas.height=34;canvas.className='bitmap-font-sample';canvas.setAttribute('aria-label',`字库数字预览 ${text}`);
  const ctx=canvas.getContext('2d');ctx.fillStyle='#69ac7c';ctx.font=`${style.italic?'italic ':''}${style.bold?'bold ':''}20px ${fonts[style.font]||'sans-serif'}`;ctx.textBaseline='middle';
  const size=25,metrics=measureBitmapText(text,font,size,char=>ctx.measureText(char),2),scale=Math.min(1,240/Math.max(1,metrics.width));
  ctx.translate(4,17);ctx.scale(scale,1);drawBitmapText(ctx,text,font,size,2);return canvas;
}
function shapeIcon(value) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 16 16');svg.setAttribute('aria-hidden','true');svg.classList.add('shape-icon');
  const shape=document.createElementNS(svg.namespaceURI,value==='circle'?'circle':'path');
  if(value==='circle'){shape.setAttribute('cx','8');shape.setAttribute('cy','8');shape.setAttribute('r','8');}
  else shape.setAttribute('d','M4 0h8v4h4v8h-4v4H4v-4H0V4h4z');
  svg.append(shape);return svg;
}
function fontPicker(select,key,title) {
  const details=document.createElement('details');details.className='font-picker'+(key==='shape'?' shape-picker':'');
  const summary=document.createElement('summary');
  const setSummary=option=>{summary.replaceChildren();summary.setAttribute('aria-label',title+'：'+(option?.textContent||'请选择'));if(key==='shape' && option?.value)summary.append(shapeIcon(option.value));else summary.textContent=option?.textContent||'请选择';};
  setSummary(select.selectedOptions[0]);details.append(summary);
  const list=document.createElement('div');list.className='font-picker-list';list.setAttribute('role','listbox');list.setAttribute('aria-label',title);
  for(const option of select.options){
    if(option.disabled)continue;
    const button=document.createElement('button');button.type='button';button.className='font-picker-option';button.setAttribute('role','option');button.setAttribute('aria-selected',String(option.value===select.value));
    const font=key==='bitmapFontId'?bitmapFonts.find(f=>f.id===option.value):null;
    if(font)button.append(bitmapSample(font));
    else if(key==='font'){const sample=document.createElement('span');sample.className='font-picker-sample';sample.style.fontFamily=fonts[option.value]||'sans-serif';sample.textContent='公交 0123';button.append(sample);}
    else if(key==='bitmapFontId' && option.value){const sample=document.createElement('span');sample.className='font-picker-sample';sample.textContent='未加载';button.append(sample);}
    if(key==='shape'){button.append(shapeIcon(option.value));button.setAttribute('aria-label',option.textContent);button.title=option.textContent;}
    else {const name=document.createElement('span');name.className='font-picker-name';name.textContent=option.textContent;button.append(name);}
    button.addEventListener('click',()=>{const host=details.closest('#region-editor, #global-editor');select.value=option.value;setSummary(option);details.open=false;select.dispatchEvent(new Event('change',{bubbles:true}));host?.querySelector(`select[data-key="${key}"]`)?.parentElement.querySelector('.font-picker summary')?.focus({preventScroll:true});});list.append(button);
  }
  details.append(list);details.addEventListener('keydown',event=>{
    if(event.key==='Escape' && details.open){event.preventDefault();details.open=false;summary.focus();return;}
    if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
    event.preventDefault();details.open=true;const options=[...list.querySelectorAll('button')];if(!options.length)return;
    const index=options.indexOf(document.activeElement),next=event.key==='Home'?0:event.key==='End'?options.length-1:event.key==='ArrowDown'?Math.min(index+1,options.length-1):index<0?options.length-1:Math.max(index-1,0);options[next].focus();
  });
  details.addEventListener('toggle',()=>{if(details.open)for(const other of document.querySelectorAll('.font-picker[open]'))if(other!==details)other.open=false;});
  return details;
}
document.addEventListener('click',event=>{for(const picker of document.querySelectorAll('.font-picker[open]'))if(!picker.contains(event.target))picker.open=false;});
function textStylePreview(region,multi) {
  const box=document.createElement('div');box.className='text-style-preview';
  const head=document.createElement('span');head.className='text-style-preview-label';head.textContent=multi?'文字样式示意 · 当前分区':'文字样式示意';
  const detail=document.createElement('span');detail.className='text-style-preview-scale';detail.textContent=`字号 ${region.size} 格 · 横向 ${region.textScaleX??100}% · 纵向 ${region.textScaleY??100}%`;
  const frame=document.createElement('div');frame.className='text-style-preview-frame';
  const surface=document.createElement('div');surface.className='text-style-preview-surface';surface.style.justifyContent=region.align==='left'?'flex-start':region.align==='right'?'flex-end':'center';
  const sample=document.createElement('div');sample.className='text-style-preview-sample';sample.style.fontFamily=fonts[region.font]||'sans-serif';
  const bitmap=bitmapFonts.find(f=>f.id===region.bitmapFontId),text='公交 123';
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');canvas.setAttribute('aria-label','文字样式示例：公交 123');canvas.setAttribute('role','img');
  const font=`${region.italic?'italic ':''}${region.bold?'bold ':''}${region.size}px ${fonts[region.font]||'sans-serif'}`;
  const spacing=region.textSpacing??(bitmap?region.bitmapSpacing:undefined);
  ctx.font=font;ctx.textBaseline='middle';
  const scaleX=(region.textScaleX??100)/100,scaleY=(region.textScaleY??100)/100;
  const metrics=bitmap?measureBitmapText(text,bitmap,region.size,char=>ctx.measureText(char),spacing,scaleX,scaleY):spacing?measureSpacedText(text,char=>ctx.measureText(char),spacing):ctx.measureText(text);
  const left=Math.min(0,-(metrics.actualBoundingBoxLeft||0)),right=Math.max(metrics.width,metrics.actualBoundingBoxRight||0);
  const logicalWidth=Math.max(1,right-left+4),logicalHeight=Math.max(region.size*1.3,(metrics.actualBoundingBoxAscent||0)+(metrics.actualBoundingBoxDescent||0)+4);
  const resolution=Math.min(2,2048/logicalWidth,1024/logicalHeight);
  canvas.width=Math.max(1,Math.ceil(logicalWidth*resolution));canvas.height=Math.max(1,Math.ceil(logicalHeight*resolution));
  ctx.font=font;ctx.textBaseline='middle';ctx.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--ui-text').trim()||'#23342b';
  ctx.setTransform(resolution,0,0,resolution,(2-left)*resolution,canvas.height/2);
  if(bitmap)drawBitmapText(ctx,text,bitmap,region.size,spacing,scaleX,scaleY);
  else if(spacing)drawSpacedText(ctx,text,spacing);
  else ctx.fillText(text,0,0);
  const horizontalScale=bitmap?1:(region.route?0.68:1)*scaleX;
  canvas.style.width=`${canvas.width*horizontalScale}px`;canvas.style.height=`${canvas.height*(bitmap?1:scaleY)}px`;
  sample.style.translate=`${(region.textOffsetX??0)*resolution}px ${(region.textOffsetY??0)*resolution}px`;sample.append(canvas);
  if(resolution<2)detail.textContent+=' · 示意已缩小';
  surface.append(sample);frame.append(surface);box.append(head,detail,frame);return box;
}
function refreshTextStylePreview(){const sample=editor.querySelector('.text-style-preview');if(sample && current())sample.replaceWith(textStylePreview(current(),multipleSelected()));}
function fontButton() {
  const wrap=document.createElement('div');wrap.className='font-upload';
  const button=document.createElement('button');button.type='button';button.className='text-button icon-button';button.title='支持 TTF / OTF / WOFF；仅当前浏览器会话使用，配置文件不包含字体';
  const icon=document.createElementNS('http://www.w3.org/2000/svg','svg'),use=document.createElementNS('http://www.w3.org/2000/svg','use');icon.classList.add('ui-icon');icon.setAttribute('aria-hidden','true');use.setAttribute('href','#i-upload');icon.append(use);button.append(icon,document.createTextNode('加载字体'));
  button.addEventListener('click',()=>$('#font-file').click());
  wrap.append(button);if(loadedFont){const note=document.createElement('small');note.textContent='已加载：'+loadedFont.name;wrap.append(note);}return wrap;
}
function updateStyle(region,key,value) {
  if(['gapX','gapY','dot'].includes(key)) return resizeForSpacing(region,{[key]:value});
  const changed={...region,[key]:value};
  if(key==='textSpacing'){delete changed.bitmapSpacing;if(value===undefined)delete changed.textSpacing;}
  if(key==='cols') delete changed.boxWidth;
  if(key==='rows') delete changed.boxHeight;
  if(key==='font') changed.route=value==='digits';
  return changed;
}
function textPositionButtons() {
  const wrap=document.createElement('div');wrap.className='text-position-controls';
  const label=document.createElement('span');label.textContent='文字位置微调';wrap.setAttribute('role','group');wrap.setAttribute('aria-label','文字位置微调，每次一格');const pad=document.createElement('div');pad.className='direction-pad';wrap.append(label,pad);
  for(const [direction,title,dx,dy] of [['up','上',0,-1],['down','下',0,1],['left','左',-1,0],['right','右',1,0]]) {
    const button=document.createElement('button');button.type='button';button.textContent={up:'↑',down:'↓',left:'←',right:'→'}[direction];button.title='文字向'+title+'移动一格';button.dataset.textMove=direction;button.setAttribute('aria-label','文字向'+title+'移动一格');
    button.addEventListener('click',()=>{
      const candidate=clone(project);
      candidate.regions=candidate.regions.map(r=>{if(!isSelected(r.id))return r;const position=textOffsets.get(r.id)||{x:r.textOffsetX??0,y:r.textOffsetY??0};return {...r,textOffsetX:position.x+dx,textOffsetY:position.y+dy};});
      apply(candidate);
    });pad.append(button);
  }
  return wrap;
}
function controls() {
  list.replaceChildren();
  for(const r of project.regions) {
    const button=document.createElement('button');button.type='button';button.className='region-choice'+(isSelected(r.id)?' active':'');
    button.setAttribute('aria-pressed',String(isSelected(r.id)));
    button.textContent=r.name || '未命名分区';button.addEventListener('click',e=>{if(e.ctrlKey||e.metaKey||multiMode)toggleSelection(r.id);else selectOnly(r.id);controls();render();});list.append(button);
  }
  updateCopyButtons();editor.replaceChildren();const positionTools=$('#region-position-tools');positionTools.replaceChildren();const r=current();$('#delete-region').disabled=!r || multipleSelected();if(!r){editor.append(globalPanel);return;}positionTools.append(textPositionButtons());
  const group=project.regions.filter(item=>isSelected(item.id)), multi=group.length>1;
  if(multi){const hint=document.createElement('p');hint.className='multi-note';hint.textContent=`已选中 ${group.length} 个分区。文字、名称和坐标保持各自原值；复制、删除和拖动请先选中单个分区。`;editor.append(hint);}
  const side=document.createElement('div');side.className='region-side-settings';
  for(const [sectionIndex,[heading,specs]] of sections.entries()) {
    const fieldset=document.createElement('fieldset'), legend=document.createElement('legend');legend.textContent=heading;fieldset.append(legend);
    fieldset.className='settings-group settings-group--'+['text','geometry','leds'][sectionIndex];
    const grid=document.createElement('div');grid.className='fields region-fields';
    const toggles=document.createElement('div');toggles.className='text-style-toggles';toggles.setAttribute('role','group');toggles.setAttribute('aria-label','文字样式');
    for(const spec of specs) {
      const [key,title,type]=spec, label=document.createElement('label');
      label.className='field'+(['name','text'].includes(key)?' wide':'')+(type==='check'?' toggle-field':'');if(type==='check')label.dataset.toggle=key;
      const caption=document.createElement('span');caption.textContent=key==='dot'?'直径':title.replace(/（(?:点阵格|格|px|%)）/g,'');const input=makeInput(spec,['textScaleX','textScaleY'].includes(key)?(r[key]??100):['textOffsetX','textOffsetY'].includes(key)?(r[key]??0):key==='textSpacing'?(r.textSpacing??(r.bitmapFontId?r.bitmapSpacing:undefined)):r[key]);if(fieldUnits[key]){label.dataset.unit=fieldUnits[key];input.setAttribute('aria-label',title);}label.append(caption,input);
      let mixedColor=false;
      if(multi) {
        const protectedField=['text','name','x','y'].includes(key);
        if(protectedField) {
          input.disabled=true;
          if(type!=='check' && type!=='color')input.value='';
          input.placeholder=key==='text'?'多选时不可编辑':'多选时保留各自原值';
        } else {
          const values=group.map(item=>type==='check'?!!item[key]:['textScaleX','textScaleY'].includes(key)?(item[key]??100):['textOffsetX','textOffsetY'].includes(key)?(item[key]??0):key==='textSpacing'?(item.textSpacing??(item.bitmapFontId?item.bitmapSpacing:undefined)):item[key]);
          const mixed=values.some(value=>value!==values[0]);
          if(mixed && (type==='select'||type==='bitmap-font')) {const option=document.createElement('option');option.value='';option.textContent='多个不同值';option.disabled=true;input.prepend(option);input.value='';}
          else if(mixed && type==='check') input.indeterminate=true;
          else if(mixed && type==='number') {input.value='';input.placeholder='多个不同值';}
          else if(mixed && type==='color') {caption.textContent=title+'（多个不同值）';mixedColor=true;}
        }
      }
      input.addEventListener(['text','textarea'].includes(type)?'input':'change',()=>{
        if(input.disabled)return;
        const value=type==='check'?input.checked:type==='number'?(key==='textSpacing' && input.value.trim()===''?undefined:Number(input.value)):input.value;
        if(type==='number' && key!=='textSpacing' && input.value.trim()===''){message('请输入有效数字。');return;}
        const candidate=clone(project);
        candidate.regions=candidate.regions.map(item=>isSelected(item.id)?updateStyle(item,key,value):item);
        if(candidate.regions.some(item=>!item)){controls();render();message('至少一个分区太小，所有分区均未修改。');return;}
        apply(candidate,{refreshControls:multi || !['text','textarea'].includes(type)});
        if(type==='text' && key==='name'){const button=list.querySelector('.active');if(button)button.textContent=value||'未命名分区';}
      });
      if(mixedColor){const button=document.createElement('button');button.type='button';button.className='mixed-color-apply';button.dataset.applyColor=key;button.textContent='应用当前颜色';button.addEventListener('click',e=>{e.preventDefault();input.dispatchEvent(new Event('change',{bubbles:true}));});label.append(button);}
      if(key==='text'){label.title='回车可换行';if(!multi)input.placeholder='回车换行';}
      if(key==='textSpacing')label.title='以点阵格为单位，留空为自动间距；负数可缩小间距';
      if(key==='bitmapFontId')label.title='字库中已有的字模优先使用；其他字符使用设备字体';
      if(['font','bitmapFontId','shape'].includes(key)){input.hidden=true;label.append(fontPicker(input,key,title));}
      if(type==='check'){if(!toggles.parentElement)grid.append(toggles);toggles.append(label);}else grid.append(label);
      if(key==='text')grid.append(symbolButtons(r,multi));
      if(key==='bitmapFontId')grid.append(fontButton());
    }
    fieldset.append(grid);if(heading==='内容与文字')fieldset.append(textStylePreview(r,multi));
    if(heading==='位置与点阵'){const dimensions=document.createElement('p');dimensions.className='dimensions';const s=regionSize(r);dimensions.textContent=`分区边界：${s.width} × ${s.height} px`;fieldset.append(dimensions);}
    if(sectionIndex===0)editor.append(fieldset,side);else side.append(fieldset);
  }
  side.append(globalPanel);
}
function globalControls() {
  const host=$('#global-editor');host.replaceChildren();
  const fieldset=document.createElement('fieldset'),legend=document.createElement('legend');legend.textContent='全局样式';fieldset.append(legend);
  const label=document.createElement('label');label.className='field';const caption=document.createElement('span');caption.textContent='样式项目';const select=document.createElement('select');select.id='global-property';
  for(const [key,title] of styleSpecs){const option=document.createElement('option');option.value=key;option.textContent=title.replace(/（(?:点阵格|格|px|%)）/g,'');select.append(option);}
  label.append(caption,select);fieldset.append(label);
  const valueLabel=document.createElement('label');valueLabel.className='field global-value';const valueTitle=document.createElement('span');valueTitle.textContent='设置为';valueLabel.append(valueTitle);fieldset.append(valueLabel);
  const upload=fontButton();
  const showValue=()=>{upload.hidden=!['font','bitmapFontId'].includes(select.value);valueLabel.querySelector('input,select')?.remove();valueLabel.querySelector('.font-picker')?.remove();const spec=styleSpecs.find(s=>s[0]===select.value);const r=current();const value=spec[0]==='textSpacing'?(r?.textSpacing??(r?.bitmapFontId?r.bitmapSpacing:undefined)):r?.[spec[0]]??(['textScaleX','textScaleY'].includes(spec[0])?100:['textOffsetX','textOffsetY'].includes(spec[0])?0:makeRegion('sample')[spec[0]]);const input=makeInput(spec,value);input.id='global-value';if(fieldUnits[spec[0]]){valueLabel.dataset.unit=fieldUnits[spec[0]];input.setAttribute('aria-label',spec[1]);}else delete valueLabel.dataset.unit;valueLabel.append(input);if(['font','bitmapFontId','shape'].includes(spec[0])){input.hidden=true;valueLabel.append(fontPicker(input,spec[0],spec[1]));}};
  select.addEventListener('change',showValue);showValue();
  const button=document.createElement('button');button.type='button';button.className='secondary global-apply';button.id='global-apply';button.textContent='应用到全部分区';
  button.addEventListener('click',()=>{
    const spec=styleSpecs.find(s=>s[0]===select.value), input=$('#global-value'),type=spec[2];
    const value=type==='check'?input.checked:type==='number'?(spec[0]==='textSpacing' && input.value.trim()===''?undefined:Number(input.value)):input.value;
    if(type==='number'&&spec[0]!=='textSpacing'&&input.value.trim()===''){message('请输入有效数字。');return;}
    const candidate=clone(project);candidate.regions=candidate.regions.map(r=>updateStyle(r,spec[0],value));
    if(candidate.regions.some(r=>!r)){message('至少一个分区太小，无法应用；所有分区均未修改。');return;}
    apply(candidate); 
  });
  fieldset.append(upload,button);host.append(fieldset);
}

function apply(candidate,{refreshControls=true,afterCommit=null}={}) {
  const result=validateLayout(candidate,{allowOverflow:true});
  if(!result.ok){controls();render();message(labels[result.reason]||labels.invalid);return false;}
  project=candidate;if(refreshControls)controls();render();afterCommit?.();return true;
}
const TEMPLATE_STORAGE='bus-display-templates-v1';
function loadTemplateLibrary() {
  try {
    const data=JSON.parse(localStorage.getItem(TEMPLATE_STORAGE)||'{}');
    const clean=t=>t && typeof t.id==='string' && typeof t.name==='string' && t.name.trim() && typeof t.description==='string' && validateLayout(t.project,{allowOverflow:true}).ok;
    return {custom:Array.isArray(data.custom)?data.custom.filter(t=>clean(t)&&t.id.startsWith('custom-')):[],overrides:Array.isArray(data.overrides)?data.overrides.filter(t=>clean(t)&&TEMPLATES.some(b=>b.id===t.id)):[],hidden:Array.isArray(data.hidden)?data.hidden.filter(id=>TEMPLATES.some(t=>t.id===id)):[]};
  } catch {return {custom:[],overrides:[],hidden:[]};}
}
let templateLibrary=loadTemplateLibrary(), saveTemplateMode='create', removeTemplateAction='delete', inspectedTemplate=null;
function saveLibrary(next) {
  try {localStorage.setItem(TEMPLATE_STORAGE,JSON.stringify(next));templateLibrary=next;return true;}
  catch {$('#template-library-status').textContent='无法保存模板，请检查浏览器存储空间和权限。当前画面未改变。';return false;}
}
function allTemplates() {
  return [...TEMPLATES.filter(t=>!templateLibrary.hidden.includes(t.id)).map(t=>({...t,...templateLibrary.overrides.find(o=>o.id===t.id)})),...templateLibrary.custom];
}
function getTemplate(id) {return allTemplates().find(t=>t.id===id);}
const templateFields=[['province','省份'],['city','城市'],['company','公交公司'],['vehicle','使用车型'],['routes','使用线路'],['position','使用位置']];
const templateValue=(template,key)=>typeof template?.[key]==='string'?template[key].trim():'';
function fillTemplateCities(province,selected='') {
  const select=$('#template-city');select.replaceChildren(new Option('未填写',''));
  const cities=administrativeDivisions.find(([name])=>name===province)?.[1]||[];
  for(const [name,areas] of cities){
    const group=document.createElement('optgroup');group.label=name;
    group.append(new Option(name,name));
    for(const area of areas)group.append(new Option(`${name} · ${area}`,`${name} · ${area}`));
    select.append(group);
  }
  if(selected && ![...select.options].some(option=>option.value===selected))select.add(new Option(selected+'（原有值）',selected));
  select.value=selected;
}
function fillTemplateLocations(province,city) {
  const select=$('#template-province');select.replaceChildren(new Option('未填写',''));
  for(const [name] of administrativeDivisions)select.add(new Option(name,name));
  if(province && ![...select.options].some(option=>option.value===province))select.add(new Option(province+'（原有值）',province));
  select.value=province;fillTemplateCities(province,city);
}
function mapPath(polygons){return polygons.map(polygon=>polygon.map(ring=>ring.length?'M'+ring.map(([x,y])=>`${x},${-y*1.25}`).join('L')+'Z':'').join('')).join('');}
function mapBounds(polygons){
  const rings=polygons.flat().filter(ring=>ring.length>=3);if(!rings.length)return null;
  const ring=rings.reduce((a,b)=>a.length>b.length?a:b),xs=ring.map(p=>p[0]),ys=ring.map(p=>-p[1]*1.25);
  const left=Math.min(...xs),top=Math.min(...ys),width=Math.max(...xs)-left,height=Math.max(...ys)-top,pad=Math.max(width,height)*0.22||1;
  return `${left-pad} ${top-pad} ${width+pad*2} ${height+pad*2}`;
}
function updateTemplateMap(){
  const svg=$('#template-region-map'),province=$('#template-province').value,city=$('#template-city').value,provinceShape=province?mapProvinces.find(([name])=>name===province):null,cityName=city.includes(' · ')?city.split(' · ').pop():city;
  const cities=mapCities[province]||[],cityShape=city?(cities.find(([name])=>name===cityName)||cities.find(([name])=>name===city.split(' · ')[0])):null;
  svg.replaceChildren();
  for(const [name,polygons] of mapProvinces){const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',mapPath(polygons));path.setAttribute('class',name===province?'map-province selected':'map-province');svg.append(path);}
  if(provinceShape)for(const [name,polygons] of cities){const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',mapPath(polygons));path.setAttribute('class',cityShape?.[0]===name?'map-city selected':'map-city');svg.append(path);}
  svg.setAttribute('viewBox',mapBounds(cityShape?.[1]||provinceShape?.[1]||[])||'70 -68 70 58');
  $('#template-map-caption').textContent=[province,city].filter(Boolean).join(' / ')||'中国';
  $('#template-map-note').textContent=city && cityShape?.[0]!==cityName?'区县显示所属地级市范围。':provinceShape?'示意地图，边界经过简化。':'选择省份和城市后，地图将定位至对应区域。';
}
function updateTemplateBus(){const value=$('#template-position').value;$('#template-bus-caption').textContent=value||'请选择使用位置';for(const item of document.querySelectorAll('.bus-display'))item.classList.toggle('selected',item.dataset.position===value);}
$('#template-province').addEventListener('change',e=>{fillTemplateCities(e.target.value);updateTemplateMap();});
$('#template-city').addEventListener('change',updateTemplateMap);
$('#template-position').addEventListener('change',updateTemplateBus);
const TEMPLATE_PRESETS_STORAGE='bus-display-template-presets-v1', presetTypes=['company','vehicle','routes'];
function validTemplateLogo(value){return typeof value==='string' && /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(value) && value.length<=360000;}
function readTemplatePresets(){
  try {const data=JSON.parse(localStorage.getItem(TEMPLATE_PRESETS_STORAGE)||'{}'),presets=Object.fromEntries(presetTypes.map(key=>[key,Array.isArray(data[key])?[...new Set(data[key].filter(value=>typeof value==='string' && value.trim() && value.length<=100).map(value=>value.trim()))]:[]]));presets.companyLogos=Array.isArray(data.companyLogos)?data.companyLogos.filter(entry=>entry && typeof entry.name==='string' && entry.name.trim() && entry.name.length<=100 && (entry.logo==='' || validTemplateLogo(entry.logo))):[];return presets;}
  catch{return {...Object.fromEntries(presetTypes.map(key=>[key,[]])),companyLogos:[]};}
}
let templatePresets=readTemplatePresets();
function saveTemplatePresets(next){try{localStorage.setItem(TEMPLATE_PRESETS_STORAGE,JSON.stringify(next));templatePresets=next;refreshPresetOptions();return true;}catch{return false;}}
function refreshPresetOptions(){for(const type of presetTypes){const list=$('#preset-'+type+'-list');list.replaceChildren(...templatePresets[type].map(value=>new Option(value,value)));}}
const splitPresetValues=value=>[...new Set(value.split(/[,，、\n]/).map(item=>item.trim()).filter(Boolean))];
function companyLogoFor(name){const stored=templatePresets.companyLogos.find(entry=>entry.name===name);if(stored)return stored.logo;return [...allTemplates()].reverse().find(template=>splitPresetValues(templateValue(template,'company')).length===1 && templateValue(template,'company')===name && validTemplateLogo(template.logo))?.logo||'';}
function setCompanyLogo(presets,name,logo){presets.companyLogos=presets.companyLogos.filter(entry=>entry.name!==name);presets.companyLogos.push({name,logo});}
function renderTemplatePicker(picker){
  const type=picker.dataset.presetPicker,selected=splitPresetValues($('#template-'+type).value),query=picker.querySelector('.template-picker-search').value.trim().toLowerCase(),deleting=picker.querySelector('.template-picker-delete').getAttribute('aria-pressed')==='true',list=picker.querySelector('.template-picker-list');
  picker.querySelector('.template-picker-summary').textContent=selected.length?selected.join('、'):'请选择';list.replaceChildren();
  for(const value of [...new Set([...templatePresets[type],...selected])].filter(item=>item.toLowerCase().includes(query))){
    const button=document.createElement('button');button.type='button';button.textContent=value;button.setAttribute('aria-pressed',String(selected.includes(value)));button.title=deleting?'删除预设：'+value:'点击选择，右键或长按修改名称';
    button.addEventListener('contextmenu',event=>{event.preventDefault();if(deleting)return;picker.dataset.editing=value;const search=picker.querySelector('.template-picker-search'),create=picker.querySelector('.template-picker-create');search.value=value;search.focus();search.select();create.setAttribute('aria-label','保存修改');create.title='保存修改';picker.querySelector('.template-picker-status').textContent='修改名称后点击加号保存。';});
    button.addEventListener('click',()=>{
      if(deleting){const next=clone(templatePresets);next[type]=next[type].filter(item=>item!==value);if(type==='company')setCompanyLogo(next,value,'');if(!saveTemplatePresets(next)){picker.querySelector('.template-picker-status').textContent='无法保存预设，请检查浏览器存储空间。';return;}}
      const values=selected.includes(value)?selected.filter(item=>item!==value):deleting?selected:[...selected,value];$('#template-'+type).value=values.join('，');
      if(type==='company')companySelectionChanged(values);
      picker.querySelector('.template-picker-status').textContent=deleting?'已删除预设，其他模板不受影响。':'';renderTemplatePicker(picker);
    });list.append(button);
  }
  if(!list.children.length)list.textContent=query?'没有匹配项，可输入名称后新建。':'暂无预设，可输入名称后新建。';
}
for(const picker of document.querySelectorAll('.template-picker')){
  const search=picker.querySelector('.template-picker-search'),remove=picker.querySelector('.template-picker-delete');
  picker.addEventListener('toggle',()=>{if(picker.open){for(const other of document.querySelectorAll('.template-picker'))if(other!==picker)other.open=false;search.value='';delete picker.dataset.editing;const create=picker.querySelector('.template-picker-create');create.setAttribute('aria-label','新建');create.title='新建';remove.setAttribute('aria-pressed','false');picker.querySelector('.template-picker-status').textContent='右键或长按条目可修改名称。';renderTemplatePicker(picker);}});
  search.addEventListener('input',()=>renderTemplatePicker(picker));
  search.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();picker.querySelector('.template-picker-search-button').click();}else if(event.key==='Escape'){event.preventDefault();picker.open=false;picker.querySelector('summary').focus();}});
  picker.querySelector('.template-picker-search-button').addEventListener('click',()=>{renderTemplatePicker(picker);const count=picker.querySelectorAll('.template-picker-list button').length;picker.querySelector('.template-picker-status').textContent=`找到 ${count} 项。`;});
  remove.addEventListener('click',()=>{const enabled=remove.getAttribute('aria-pressed')!=='true';remove.setAttribute('aria-pressed',String(enabled));delete picker.dataset.editing;picker.querySelector('.template-picker-create').setAttribute('aria-label','新建');picker.querySelector('.template-picker-create').title='新建';picker.querySelector('.template-picker-status').textContent=enabled?'删除模式：点击条目将删除该预设。':'右键或长按条目可修改名称。';renderTemplatePicker(picker);});
  picker.querySelector('.template-picker-create').addEventListener('click',()=>{
    const value=search.value.trim(),type=picker.dataset.presetPicker;if(!value){picker.querySelector('.template-picker-status').textContent='请输入名称。';return;}
    if(/[,，、\n]/.test(value)){picker.querySelector('.template-picker-status').textContent='请一次输入一条名称，不要使用逗号或顿号。';return;}
    const old=picker.dataset.editing,next=clone(templatePresets);if(old && old!==value && next[type].includes(value)){picker.querySelector('.template-picker-status').textContent='这个预设已存在。';return;}
    if(old){next[type]=[...new Set([...next[type].filter(item=>item!==old),value])];if(type==='company'){const logo=companyLogoFor(old);setCompanyLogo(next,old,'');setCompanyLogo(next,value,logo);}}else if(!next[type].includes(value))next[type].push(value);
    if(!saveTemplatePresets(next)){picker.querySelector('.template-picker-status').textContent='无法保存预设，请检查浏览器存储空间。';return;}
    let selected=splitPresetValues($('#template-'+type).value);if(old)selected=[...new Set(selected.map(item=>item===old?value:item))];else if(!selected.includes(value))selected.push(value);$('#template-'+type).value=selected.join('，');if(type==='company')companySelectionChanged(selected);search.value='';delete picker.dataset.editing;picker.querySelector('.template-picker-create').setAttribute('aria-label','新建');picker.querySelector('.template-picker-create').title='新建';remove.setAttribute('aria-pressed','false');picker.querySelector('.template-picker-status').textContent=old?'已修改预设名称，其他模板不受影响。':'已新建并选择。';renderTemplatePicker(picker);
  });
}
document.addEventListener('click',event=>{for(const picker of document.querySelectorAll('.template-picker'))if(picker.open && !event.composedPath().includes(picker))picker.open=false;});
refreshPresetOptions();
function updateTemplateFilter(select,templates,key,placeholder) {
  const previous=select.value,values=[...new Set(templates.flatMap(t=>key==='company'?splitPresetValues(templateValue(t,key)):[templateValue(t,key)]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh-CN'));
  select.replaceChildren(new Option(placeholder,''));
  for(const value of values)select.add(new Option(value,value));
  if(templates.some(t=>!templateValue(t,key)))select.add(new Option('未填写','__unset__'));
  select.value=[...select.options].some(option=>option.value===previous)?previous:'';
}
function updateTemplates() {
  const host=$('#template-list'),previousScroll=host.scrollTop;host.replaceChildren();
  const templates=allTemplates(),province=$('#template-province-filter'),city=$('#template-city-filter'),company=$('#template-company-filter');
  updateTemplateFilter(province,templates,'province','全部省份');
  const matches=(template,key,value)=>!value || (value==='__unset__'?!templateValue(template,key):key==='company'?splitPresetValues(templateValue(template,key)).includes(value):templateValue(template,key)===value);
  updateTemplateFilter(city,templates.filter(t=>matches(t,'province',province.value)),'city','全部城市');
  updateTemplateFilter(company,templates.filter(t=>matches(t,'province',province.value) && matches(t,'city',city.value)),'company','全部公交公司');
  const query=$('#template-search').value.trim().toLowerCase();
  const items=templates.filter(t=>matches(t,'province',province.value) && matches(t,'city',city.value) && matches(t,'company',company.value) && [t.name,t.description,t.meta,...templateFields.map(([key])=>templateValue(t,key))].some(v=>typeof v==='string' && v.toLowerCase().includes(query)));
  if(!items.some(t=>t.id===inspectedTemplate))inspectedTemplate=null;
  $('#template-empty').hidden=items.length>0;
  const groups=new Map();
  for(const template of items){
    const companies=splitPresetValues(templateValue(template,'company'));if(!companies.length)companies.push('');
    for(const name of companies){
      if(company.value && company.value!=='__unset__' && name!==company.value)continue;
      const location=[templateValue(template,'province'),templateValue(template,'city')],key=JSON.stringify([...location,name]);
      if(!groups.has(key))groups.set(key,{location,name,templates:[]});groups.get(key).templates.push(template);
    }
  }
  for(const group of groups.values()){
    const section=document.createElement('fieldset'),legend=document.createElement('legend'),heading=document.createElement('div'),logoWrap=document.createElement('div'),labels=document.createElement('div'),location=document.createElement('span'),title=document.createElement('strong'),cards=document.createElement('div');
    section.className='template-group';heading.className='template-group-header';logoWrap.className='template-group-logo';cards.className='template-group-cards';
    const logo=group.name?companyLogoFor(group.name):group.templates.find(template=>validTemplateLogo(template.logo))?.logo;
    if(logo){const img=document.createElement('img');img.src=logo;img.alt=group.name?group.name+' LOGO':'公交公司 LOGO';logoWrap.append(img);}else{logoWrap.textContent='LOGO';logoWrap.setAttribute('aria-label','未填写公交公司 LOGO');}
    location.textContent=group.location.filter(Boolean).join(' · ')||'地区未填写';title.textContent=group.name||'公交公司未填写';labels.append(location,title);heading.append(logoWrap,labels);legend.append(heading);section.append(legend,cards);host.append(section);
    for(const template of group.templates){
    const button=document.createElement('button');button.type='button';button.className='template-card';button.setAttribute('aria-pressed',String(template.id===inspectedTemplate));
    const name=document.createElement('strong'),summary=document.createElement('span');
    name.textContent=template.name;summary.textContent=[templateValue(template,'city'),templateValue(template,'routes'),templateValue(template,'position')].filter(Boolean).join(' · ')||'通用 / 未填写地区';
    button.append(name,summary);button.addEventListener('click',()=>{inspectedTemplate=template.id;updateTemplates();});cards.append(button);
    }
  }
  host.scrollTop=previousScroll;
  const inspected=getTemplate(inspectedTemplate), detail=$('#template-preview'), inspectedProject=inspected ? (inspected.project || makeTemplate(inspected.id)) : null, templatePreview=inspectedProject?exportRegions(inspectedProject):null;
  $('#template-detail-name').textContent=inspected?.name || '选择模板查看详情';
  $('#template-detail-description').textContent=inspected?.description || '选择模板，查看布局后应用。';
  $('#template-detail-meta').textContent=inspected ? (templatePreview?`${templatePreview.width} × ${templatePreview.height} px · ${inspectedProject.regions.length} 个分区`:'0 个分区') : '';
  const note=templateValue(inspected,'meta');$('#template-detail-note').textContent=/^\d+\s*×\s*\d+\s*·\s*\d+\s*个分区$/.test(note)?'':note;
  $('#template-use').disabled=!inspected;
  $('#template-edit-details').disabled=!inspected;
  const detailFields=$('#template-detail-fields');detailFields.replaceChildren();
  if(inspected)for(const [key,label] of templateFields){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=templateValue(inspected,key)||'未填写';detailFields.append(dt,dd);}
  const logo=validTemplateLogo(inspected?.logo)?inspected.logo:'';$('#template-detail-logo-wrap').hidden=!inspected;$('#template-detail-logo').hidden=!logo;$('#template-detail-logo-empty').hidden=!!logo;if(logo)$('#template-detail-logo').src=logo;else $('#template-detail-logo').removeAttribute('src');
  $('#template-detail-source').hidden=!inspected?.source;if(inspected?.source)$('#template-detail-source').href=inspected.source;
  if(inspected){ensurePixelFonts(inspectedProject.regions);renderProject(detail,templatePreview||{...inspectedProject,width:1,height:1,regions:[]},bitmapFonts);}else detail.getContext('2d').clearRect(0,0,detail.width,detail.height);
  const active=getTemplate(activeTemplate);
  $('#template-status').textContent=active ? '当前：'+active.name : '当前：未关联模板';
  $('#template-update').disabled=!active;$('#template-delete').disabled=!active;
  const source=active?.source;
  $('#template-evidence').hidden=!source;if(source)$('#template-source').href=source;
}
function useTemplate(id) {
  const template=getTemplate(id);if(!template)return;
  manualDots.clear();manualSignatures.clear();project=template.project?clone(template.project):makeTemplate(id);activeTemplate=id;templateBaseline=JSON.stringify(project);
  selectOnly(project.regions[0]?.id||null);setMultiMode(false);controls();globalControls();render();updateTemplates();
  if($('#template-gallery').open)$('#template-gallery').close();
}
function chooseTemplate(id) {
  const template=getTemplate(id);if(!template)return;
  if(JSON.stringify(project)===templateBaseline && manualDots.size===0){useTemplate(id);return;}
  pendingTemplate=id;$('#template-message').textContent='将切换到“'+template.name+'”。'+(manualDots.size?' 当前逐灯修正不会保存在配置中，请先导出 PNG。':'');$('#template-dialog').showModal();
}
$('#template-search').addEventListener('input',updateTemplates);
$('#template-province-filter').addEventListener('change',()=>{$('#template-city-filter').value='';updateTemplates();});
$('#template-city-filter').addEventListener('change',updateTemplates);
$('#template-company-filter').addEventListener('change',updateTemplates);
let templateEditId=null,templateLogoDraft='',templateLogoRead=0,templateLogoDirty=false,templateLogoUnassigned=false;
function showTemplateLogo(){const img=$('#template-logo-preview');img.hidden=!templateLogoDraft;$('#template-logo-empty').hidden=!!templateLogoDraft;if(templateLogoDraft)img.src=templateLogoDraft;else img.removeAttribute('src');$('#template-logo-remove').disabled=!templateLogoDraft;}
function companySelectionChanged(values){
  templateLogoRead++;$('#template-logo-file').value='';$('#template-save-form [type=submit]').disabled=false;if($('#template-save-status').textContent==='正在读取 LOGO…')$('#template-save-status').textContent='';$('#template-logo-hint').hidden=values.length<2;
  if(values.length===1){const stored=companyLogoFor(values[0]);if(!templateLogoUnassigned || stored)templateLogoDraft=stored;templateLogoUnassigned=false;templateLogoDirty=true;showTemplateLogo();}
}
function openTemplateSave(mode) {
  saveTemplateMode=mode;const active=getTemplate(mode==='details'?inspectedTemplate:activeTemplate);templateEditId=active?.id||null;
  $('#template-save-title').textContent=mode==='create'?'保存为新模板':mode==='details'?'编辑模板资料':'更新当前模板';
  $('#template-save-note').textContent=mode==='details'?'仅修改模板资料，保留模板原有画面。':'保存当前画板、所有分区和文字；自定义字体文件需重新加载。';
  $('#template-name').value=mode==='create'?'':(active?.name||'');
  $('#template-description').value=mode==='create'?'':(active?.description||'');
  fillTemplateLocations(templateValue(active,'province'),templateValue(active,'city'));
  for(const [key] of templateFields)if(key!=='province' && key!=='city')$('#template-'+key).value=templateValue(active,key);
  for(const picker of document.querySelectorAll('.template-picker')){picker.open=false;renderTemplatePicker(picker);}
  updateTemplateMap();updateTemplateBus();
  const companies=splitPresetValues($('#template-company').value);templateLogoDraft=validTemplateLogo(active?.logo)?active.logo:(mode==='create' && companies.length===1?companyLogoFor(companies[0]):'');templateLogoDirty=false;templateLogoUnassigned=false;templateLogoRead++;$('#template-logo-file').value='';$('#template-logo-hint').hidden=companies.length<2;$('#template-save-status').textContent='';$('#template-save-form [type=submit]').disabled=false;showTemplateLogo();
  $('#template-save-dialog').showModal();
}
$('#template-create').addEventListener('click',()=>openTemplateSave('create'));
$('#template-update').addEventListener('click',()=>openTemplateSave('update'));
$('#template-edit-details').addEventListener('click',()=>openTemplateSave('details'));
$('#template-save-cancel').addEventListener('click',()=>$('#template-save-dialog').close());
$('#template-logo-choose').addEventListener('click',()=>$('#template-logo-file').click());
$('#template-logo-remove').addEventListener('click',()=>{templateLogoRead++;templateLogoDraft='';templateLogoDirty=true;templateLogoUnassigned=false;$('#template-logo-file').value='';$('#template-save-form [type=submit]').disabled=false;$('#template-save-status').textContent='';showTemplateLogo();});
$('#template-logo-file').addEventListener('change',e=>{
  const file=e.target.files[0],reading=++templateLogoRead;if(!file)return;
  if(!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type) || file.size>256*1024){e.target.value='';$('#template-save-status').textContent='请选择不超过 256 KB 的 PNG、JPG、WebP 或 GIF 图片。';return;}
  const submit=$('#template-save-form [type=submit]'),reader=new FileReader();submit.disabled=true;$('#template-save-status').textContent='正在读取 LOGO…';
  reader.onload=()=>{if(reading!==templateLogoRead)return;submit.disabled=false;if(validTemplateLogo(reader.result)){templateLogoDraft=reader.result;templateLogoDirty=true;templateLogoUnassigned=splitPresetValues($('#template-company').value).length===0;$('#template-save-status').textContent='';showTemplateLogo();}else $('#template-save-status').textContent='图片读取失败，请重新选择。';};
  reader.onerror=()=>{if(reading!==templateLogoRead)return;submit.disabled=false;$('#template-save-status').textContent='图片读取失败，请重新选择。';};reader.readAsDataURL(file);
});
$('#template-save-form').addEventListener('submit',e=>{
  e.preventDefault();const name=$('#template-name').value.trim();if(!name){$('#template-name').focus();return;}
  const id=saveTemplateMode==='create'?'custom-'+crypto.randomUUID():templateEditId,previous=getTemplate(id);
  if(saveTemplateMode!=='create' && !previous){$('#template-save-status').textContent='模板已不存在，请重新打开模板库。';return;}
  const entry={...previous,id,name,description:$('#template-description').value.trim(),project:clone(saveTemplateMode==='details'?(previous.project||makeTemplate(id)):project),logo:templateLogoDraft};
  for(const [key] of templateFields)entry[key]=$('#template-'+key).value.trim();
  const next=clone(templateLibrary), key=id.startsWith('custom-')?'custom':'overrides';
  next[key]=next[key].filter(t=>t.id!==id);next[key].push(entry);
  if(!saveLibrary(next)){$('#template-save-status').textContent='无法保存模板，请检查浏览器存储空间和权限。';return;}
  const nextPresets=clone(templatePresets);for(const type of presetTypes)for(const value of splitPresetValues(entry[type]))if(value && !nextPresets[type].includes(value))nextPresets[type].push(value);
  const companies=splitPresetValues(entry.company);if(companies.length===1 && (templateLogoDirty || !nextPresets.companyLogos.some(item=>item.name===companies[0]) && entry.logo))setCompanyLogo(nextPresets,companies[0],entry.logo);
  const presetsSaved=saveTemplatePresets(nextPresets);
  if(saveTemplateMode!=='details'){activeTemplate=id;templateBaseline=JSON.stringify(project);}
  inspectedTemplate=id;$('#template-save-dialog').close();$('#template-library-status').textContent=presetsSaved?'模板已保存到本机浏览器。':'模板已保存，但资料预设未能保存，请检查浏览器存储空间。';updateTemplates();
});
$('#template-delete').addEventListener('click',()=>{
  const active=getTemplate(activeTemplate);if(!active)return;removeTemplateAction='delete';
  $('#template-remove-message').textContent='将删除“'+active.name+'”。';$('#template-remove-dialog [value="delete"]').textContent='删除模板';$('#template-remove-dialog').showModal();
});
$('#template-restore').addEventListener('click',()=>{removeTemplateAction='restore';$('#template-remove-message').textContent='恢复所有内置模板，并清除对内置模板的修改？自定义模板会保留。';$('#template-remove-dialog [value="delete"]').textContent='恢复内置模板';$('#template-remove-dialog').showModal();});
$('#template-remove-dialog').addEventListener('submit',e=>{
  e.preventDefault();const choice=e.submitter?.value;$('#template-remove-dialog').close();if(choice!=='delete')return;
  const next=clone(templateLibrary);
  if(removeTemplateAction==='restore'){next.hidden=[];next.overrides=[];}
  else if(activeTemplate?.startsWith('custom-'))next.custom=next.custom.filter(t=>t.id!==activeTemplate);
  else {next.hidden.push(activeTemplate);next.overrides=next.overrides.filter(t=>t.id!==activeTemplate);}
  if(!saveLibrary(next))return;
  if(removeTemplateAction==='delete')activeTemplate=null;
  $('#template-library-status').textContent=removeTemplateAction==='restore'?'内置模板已恢复。':'模板已删除，当前画面保留。';updateTemplates();
});
$('#template-dialog').addEventListener('submit',e=>{e.preventDefault();const choice=e.submitter?.value;$('#template-dialog').close();if(choice==='apply' && pendingTemplate)useTemplate(pendingTemplate);pendingTemplate=null;});
$('#template-dialog').addEventListener('cancel',()=>{pendingTemplate=null;});
$('#open-templates').addEventListener('click',()=>{inspectedTemplate=activeTemplate;updateTemplates();$('#template-gallery').showModal();});
$('#template-use').addEventListener('click',()=>{if(inspectedTemplate)chooseTemplate(inspectedTemplate);});
$('#close-templates').addEventListener('click',()=>$('#template-gallery').close());
$('#quick-export').addEventListener('click',exportPng);
$('#delete-region').addEventListener('click',removeCurrentRegion);
$('#add').addEventListener('click',()=>{
  const candidate=clone(project), id=nextRegionId(), r=makeRegion(id);
  let found=false;
  const xs=[0,...candidate.regions.map(a=>a.x+regionSize(a).width)];
  const ys=[0,...candidate.regions.map(a=>a.y+regionSize(a).height)];
  for(const y of ys) { for(const x of xs) {
    r.x=x;r.y=y;const s=regionSize(r),p={...candidate,regions:[...candidate.regions,r]};
    if(x>=0 && y>=0 && x+s.width<=candidate.width && y+s.height<=candidate.height && validateLayout(p,{allowOverflow:true}).ok){found=true;break;}
  } if(found) break; }
  if(!found){r.x=0;r.y=candidate.height;}
  candidate.regions.push(r);const previous=selected,previousExtras=[...extraSelected];selectOnly(id);
  if(!apply(candidate)) {restoreSelection(previous,previousExtras);controls();render();message('新增分区超出允许的预览范围。');}
});
$('#multi-mode').addEventListener('click',()=>setMultiMode(!multiMode));
const outputKey='bus-display-output-settings-v1';
let outputSettings={json:'bus-display.json',png:'bus-display.png'}, outputDirectory=null, draftDirectory=null;
try {const saved=JSON.parse(localStorage.getItem(outputKey));if(saved)for(const type of ['json','png'])outputSettings[type]=outputFilename(saved[type]||'',type)||outputSettings[type];} catch {}
function directoryStore(mode, value) {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('bus-display-output',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('settings');
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{const db=request.result,tx=db.transaction('settings',mode==='get'?'readonly':'readwrite'),store=tx.objectStore('settings');let result;
      const operation=mode==='get'?store.get('directory'):mode==='delete'?store.delete('directory'):store.put(value,'directory');
      operation.onsuccess=()=>{result=operation.result;};tx.oncomplete=()=>{db.close();resolve(result);};tx.onerror=()=>{db.close();reject(tx.error);};tx.onabort=()=>{db.close();reject(tx.error);};};
  });
}
let folderChanged=false;
if('showDirectoryPicker' in window) directoryStore('get').then(handle=>{if(!folderChanged && handle?.kind==='directory'){outputDirectory=handle;if($('#output-settings-dialog').open){draftDirectory=handle;showFolder();}}}).catch(()=>{});
function showFolder() {$('#output-folder-name').textContent=draftDirectory?`已选择：${draftDirectory.name}`:'浏览器默认下载位置';}
$('#open-output-settings').addEventListener('click',()=>{
  $('#output-json-name').value=outputSettings.json;$('#output-png-name').value=outputSettings.png;draftDirectory=outputDirectory;showFolder();
  $('#output-settings-status').textContent='';
  if(!('showDirectoryPicker' in window)){$('#output-select-folder').disabled=true;$('#output-folder-help').textContent='当前浏览器不支持选择文件夹，请在浏览器下载设置中修改保存位置。';}
  $('#output-settings-dialog').showModal();
});
$('#output-settings-cancel').addEventListener('click',()=>$('#output-settings-dialog').close());
$('#output-select-folder').addEventListener('click',async()=>{try{draftDirectory=await window.showDirectoryPicker({mode:'readwrite'});showFolder();$('#output-settings-status').textContent='';}catch(e){if(e.name!=='AbortError')$('#output-settings-status').textContent='无法选择文件夹，请检查浏览器权限。';}});
$('#output-default-folder').addEventListener('click',()=>{draftDirectory=null;showFolder();});
$('#output-settings-form').addEventListener('submit',e=>{
  e.preventDefault();const json=outputFilename($('#output-json-name').value,'json'),png=outputFilename($('#output-png-name').value,'png');
  if(!json||!png){$('#output-settings-status').textContent='文件名不能为空，且不能包含 / \\ : * ? " < > |，也不能使用系统保留名称或以点结尾。';return;}
  outputSettings={json,png};folderChanged=true;outputDirectory=draftDirectory;
  try{localStorage.setItem(outputKey,JSON.stringify(outputSettings));}catch{message('设置仅在当前页面有效：浏览器无法保存本地设置。');}
  directoryStore(outputDirectory?'put':'delete',outputDirectory).catch(()=>{if(outputDirectory)message('文件夹仅在当前页面有效；刷新后请重新选择。');});
  $('#output-settings-dialog').close();
});
function saveOutput(type,blob,dataUrl) {
  const name=outputSettings[type];
  if(!outputDirectory){const url=dataUrl||URL.createObjectURL(blob);download(name,url);if(!dataUrl)setTimeout(()=>URL.revokeObjectURL(url),1000);return;}
  const directory=outputDirectory;
  // requestPermission must run directly from the user's save click.
  const permission=directory.requestPermission({mode:'readwrite'});
  Promise.resolve(permission).then(async state=>{
    if(state!=='granted')throw new Error('permission');
    let exists=false;try{await directory.getFileHandle(name);exists=true;}catch(e){if(e.name!=='NotFoundError')throw e;}
    if(exists&&!window.confirm(`文件夹中已存在“${name}”，是否替换？`))return;
    const handle=await directory.getFileHandle(name,{create:true}),writer=await handle.createWritable();
    try{await writer.write(blob);await writer.close();}catch(e){await writer.abort().catch(()=>{});throw e;}
    message(`已保存到 ${directory.name}：${name}`);
  }).catch(()=>message('保存失败：请检查文件夹写入权限，或在保存设置中重新选择文件夹。'));
}
function download(name,data) {const a=document.createElement('a');a.download=name;a.href=data;a.click();}
function exportPng() {
  const layout=exportRegions(project);if(!layout){message('请先添加分区，再导出 PNG。');return;}
  const output=document.createElement('canvas');renderProject(output,layout,bitmapFonts,validManualDots(project));
  const data=output.toDataURL('image/png'),bytes=Uint8Array.from(atob(data.split(',')[1]),c=>c.charCodeAt(0));
  saveOutput('png',new Blob([bytes],{type:'image/png'}),data);
}
$('#save').addEventListener('click',()=>saveOutput('json',new Blob([JSON.stringify(project,null,2)],{type:'application/json'})));
$('#load').addEventListener('click',()=>$('#file').click());
$('#file').addEventListener('change',async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>1000000)throw Error();const p=parseProject(await file.text());if((manualDots.size || JSON.stringify(project)!==templateBaseline) && !confirm('打开配置会替换当前画面并清除逐灯修正。请先保存配置；逐灯修正可导出为 PNG。继续打开吗？'))return;manualDots.clear();manualSignatures.clear();project=p;activeTemplate=null;templateBaseline=JSON.stringify(project);selectOnly(p.regions[0]?.id||null);setMultiMode(false);controls();render();updateTemplates();}catch{message('配置文件无效，原画面未改变。');}finally{e.target.value='';}});
let previewZoom=1, glyphZoom=14, panX=0, panY=0, panDrag=null, glyphPanX=0, glyphPanY=0, glyphPanDrag=null;
const previewWrap=$('.sign-wrap'), glyphWrap=$('.bitmap-grid-wrap'), floatingViewport=$('#floating-viewport');
let floatingZoom=1,floatingPanX=0,floatingPanY=0,floatingPanDrag=null;
function addRegionRulers(box,r) {
  const size=regionSize(r), offset=gridOffset(r);
  for(const [axis,count,gap,start,length] of [['x',r.cols,r.gapX,offset.x,size.width],['y',r.rows,r.gapY,offset.y,size.height]]) {
    const ruler=document.createElement('div');ruler.className=`region-ruler region-ruler-${axis}`;ruler.setAttribute('aria-hidden','true');
    for(const mark of rulerMarks(count,r.dot,gap,start)) {const label=document.createElement('span');label.textContent=mark.number;label.style[axis==='x'?'left':'top']=`${mark.position/length*100}%`;ruler.append(label);}
    box.append(ruler);
  }
}
function updateRulerVisibility() {
  const r=current();if(!r)return;
  for(const container of [overlay,floatingOverlay]){const box=container.querySelector('.region-box.selected');if(!box)continue;const rect=box.getBoundingClientRect(),size=regionSize(r);
    box.classList.toggle('ruler-x-visible',5*(r.dot+r.gapX)*rect.width/size.width>=22);
    box.classList.toggle('ruler-y-visible',5*(r.dot+r.gapY)*rect.height/size.height>=18);}
}
function makeGlyphRulers(glyph) {
  for(const axis of ['x','y']) {
    const ruler=$('#bitmap-ruler-'+axis);ruler.replaceChildren();if(!glyph)continue;
    const count=axis==='x'?glyph.width:glyph.height;
    for(const mark of rulerMarks(count,glyphZoom,2)) {const label=document.createElement('span');label.textContent=mark.number;label.style[axis==='x'?'left':'top']=`${mark.position}px`;ruler.append(label);}
  }
}
function zoomAt(wrap,target,oldScale,newScale,x,y,applyZoom) {
  const before=target.getBoundingClientRect(), originX=x-before.left,originY=y-before.top;
  applyZoom(newScale);
  const after=target.getBoundingClientRect(),ratio=newScale/oldScale;
  wrap.scrollLeft+=after.left+originX*ratio-x;wrap.scrollTop+=after.top+originY*ratio-y;
}
function setPreviewZoom(value,x,y) {
  const next=clampZoom(value,0.5,24);if(next===previewZoom)return;
  const old=previewZoom,before=stage.getBoundingClientRect(),originX=x-before.left,originY=y-before.top;previewZoom=next;
  zoomAt(previewWrap,stage,old,next,x,y,()=>stage.style.setProperty('--preview-zoom',next));
  const after=stage.getBoundingClientRect();panX+=x-(after.left+originX*next/old);panY+=y-(after.top+originY*next/old);updatePan();
  $('#preview-zoom-value').textContent=`${Math.round(next*100)}%`;updateRulerVisibility();
}
function updateFloatingViewport(){
  if(floating.hidden)return;
  const height=floatingStage.getBoundingClientRect().height;
  if(height>0)floatingViewport.style.height=`min(${Math.ceil(height+40)}px, 55vh)`;
}
function updateFloatingPan(){floatingStage.style.translate=`${floatingPanX}px ${floatingPanY}px`;}
function setFloatingZoom(value,x,y) {
  const next=clampZoom(value,0.5,24);if(next===floatingZoom)return;
  const old=floatingZoom,before=floatingStage.getBoundingClientRect(),originX=x-before.left,originY=y-before.top;floatingZoom=next;
  floatingStage.style.setProperty('--float-zoom',next);updateFloatingViewport();
  const after=floatingStage.getBoundingClientRect();floatingPanX+=x-(after.left+originX*next/old);floatingPanY+=y-(after.top+originY*next/old);updateFloatingPan();
  $('#floating-zoom-value').textContent=`${Math.round(next*100)}%`;updateRulerVisibility();
}
function setGlyphZoom(value,x,y) {
  const next=clampZoom(value,8,64);if(next===glyphZoom)return;
  const old=glyphZoom;glyphZoom=next;
  zoomAt(glyphWrap,$('#bitmap-grid'),old+2,next+2,x,y,()=>$('#bitmap-grid').style.setProperty('--glyph-cell',`${next}px`));
  const selector=$('#bitmap-zoom');let custom=selector.querySelector('[data-custom-zoom]');if(!custom){custom=document.createElement('option');custom.dataset.customZoom='';selector.append(custom);}custom.value=String(next);custom.textContent=`${Math.round(next)}px`;selector.value=String(next);makeGlyphRulers(selectedBitmap()?.glyphs[bitmapChar]);
}
function setupZoom(wrap,setZoom,getZoom,cancelEdit) {
  wrap.addEventListener('wheel',e=>{e.preventDefault();setZoom(getZoom()*Math.exp(-e.deltaY*0.002),e.clientX,e.clientY);},{passive:false});
  const touches=new Map();let pinch=null,blocked=false;
  wrap.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch')return;touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(touches.size===2){const points=[...touches.values()];pinch={distance:Math.hypot(points[0].x-points[1].x,points[0].y-points[1].y)||1,zoom:getZoom()};blocked=true;cancelEdit();try{wrap.setPointerCapture(e.pointerId);}catch{}e.stopPropagation();e.preventDefault();}
    else if(blocked){e.stopPropagation();e.preventDefault();}
  },true);
  wrap.addEventListener('pointermove',e=>{
    if(!touches.has(e.pointerId))return;touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pinch && touches.size>=2){const points=[...touches.values()],a=points[0],b=points[1];setZoom(pinch.zoom*Math.hypot(a.x-b.x,a.y-b.y)/pinch.distance,(a.x+b.x)/2,(a.y+b.y)/2);e.stopPropagation();e.preventDefault();}
    else if(blocked){e.stopPropagation();e.preventDefault();}
  },true);
  function end(e){if(!touches.has(e.pointerId))return;touches.delete(e.pointerId);if(blocked){e.stopPropagation();if(e.cancelable)e.preventDefault();}if(touches.size<2)pinch=null;if(!touches.size)blocked=false;}
  for(const event of ['pointerup','pointercancel'])wrap.addEventListener(event,end,true);
}
setupZoom(previewWrap,setPreviewZoom,()=>previewZoom,()=>{panDrag=null;cancelManualStroke(stage);previewWrap.classList.remove('panning');if(drag?.surface===stage){drag=null;render();}});
setupZoom(floatingViewport,setFloatingZoom,()=>floatingZoom,()=>{floatingPanDrag=null;cancelManualStroke(floatingStage);floatingViewport.classList.remove('panning');if(drag?.surface===floatingStage){drag=null;render();}});
setupZoom(glyphWrap,setGlyphZoom,()=>glyphZoom,()=>{
  glyphPanDrag=null;glyphWrap.classList.remove('panning');
  if(bitmapStrokeBefore){const before=bitmapStrokeBefore;bitmapStroke=null;bitmapStrokeBefore=null;bitmapWorking=before;refreshBitmapEditor();}
});
glyphWrap.addEventListener('pointerdown',e=>{
  if(e.defaultPrevented || e.target.closest('.bitmap-cell') || !['mouse','touch'].includes(e.pointerType) || e.button!==0)return;
  glyphPanDrag={id:e.pointerId,x:e.clientX,y:e.clientY,panX:glyphPanX,panY:glyphPanY};
  try{glyphWrap.setPointerCapture(e.pointerId);}catch{}glyphWrap.classList.add('panning');e.stopPropagation();e.preventDefault();
},true);
glyphWrap.addEventListener('pointermove',e=>{
  if(!glyphPanDrag || glyphPanDrag.id!==e.pointerId)return;
  glyphPanX=glyphPanDrag.panX+e.clientX-glyphPanDrag.x;glyphPanY=glyphPanDrag.panY+e.clientY-glyphPanDrag.y;
  $('.bitmap-grid-area').style.translate=`${glyphPanX}px ${glyphPanY}px`;e.stopPropagation();e.preventDefault();
},true);
function endGlyphPan(e){if(!glyphPanDrag || glyphPanDrag.id!==e.pointerId)return;glyphPanDrag=null;glyphWrap.classList.remove('panning');e.stopPropagation();if(e.cancelable)e.preventDefault();}
for(const event of ['pointerup','pointercancel','lostpointercapture'])glyphWrap.addEventListener(event,endGlyphPan,true);
function updatePan(){stage.style.translate=`${panX}px ${panY}px`;}
previewWrap.addEventListener('pointerdown',e=>{
  if(e.target.closest('.region-box') || !['mouse','touch'].includes(e.pointerType) || e.button!==0)return;
  panDrag={id:e.pointerId,x:e.clientX,y:e.clientY,panX,panY,moved:false};
  try{previewWrap.setPointerCapture(e.pointerId);}catch{}previewWrap.classList.add('panning');e.stopPropagation();e.preventDefault();
},true);
previewWrap.addEventListener('pointermove',e=>{
  if(!panDrag||panDrag.id!==e.pointerId)return;
  const dx=e.clientX-panDrag.x,dy=e.clientY-panDrag.y;if(Math.hypot(dx,dy)>2)panDrag.moved=true;
  if(panDrag.moved){panX=panDrag.panX+dx;panY=panDrag.panY+dy;updatePan();}
  e.stopPropagation();e.preventDefault();
},true);
function endPreviewPan(e){
  if(!panDrag||panDrag.id!==e.pointerId)return;panDrag=null;previewWrap.classList.remove('panning');
  e.stopPropagation();if(e.cancelable)e.preventDefault();
}
for(const event of ['pointerup','pointercancel','lostpointercapture'])previewWrap.addEventListener(event,endPreviewPan,true);
$('#preview-zoom-reset').addEventListener('click',()=>{const rect=previewWrap.getBoundingClientRect();setPreviewZoom(1,rect.left+rect.width/2,rect.top+rect.height/2);panX=0;panY=0;updatePan();previewWrap.scrollLeft=0;previewWrap.scrollTop=0;});
floatingViewport.addEventListener('pointerdown',e=>{
  if(e.target.closest('.region-box') || !['mouse','touch'].includes(e.pointerType) || e.button!==0)return;
  floatingPanDrag={id:e.pointerId,x:e.clientX,y:e.clientY,panX:floatingPanX,panY:floatingPanY,moved:false};
  try{floatingViewport.setPointerCapture(e.pointerId);}catch{}floatingViewport.classList.add('panning');e.stopPropagation();e.preventDefault();
},true);
floatingViewport.addEventListener('pointermove',e=>{
  if(!floatingPanDrag||floatingPanDrag.id!==e.pointerId)return;const dx=e.clientX-floatingPanDrag.x,dy=e.clientY-floatingPanDrag.y;
  if(Math.hypot(dx,dy)>2)floatingPanDrag.moved=true;
  if(floatingPanDrag.moved){floatingPanX=floatingPanDrag.panX+dx;floatingPanY=floatingPanDrag.panY+dy;updateFloatingPan();}
  e.stopPropagation();e.preventDefault();
},true);
function endFloatingPan(e){
  if(!floatingPanDrag||floatingPanDrag.id!==e.pointerId)return;floatingPanDrag=null;floatingViewport.classList.remove('panning');
  e.stopPropagation();if(e.cancelable)e.preventDefault();
}
for(const event of ['pointerup','pointercancel','lostpointercapture'])floatingViewport.addEventListener(event,endFloatingPan,true);
$('#floating-zoom-reset').addEventListener('click',()=>{floatingZoom=1;floatingPanX=0;floatingPanY=0;floatingStage.style.setProperty('--float-zoom',1);updateFloatingViewport();updateFloatingPan();$('#floating-zoom-value').textContent='100%';updateRulerVisibility();});
new ResizeObserver(updateRulerVisibility).observe(stage);
new ResizeObserver(()=>{updateFloatingViewport();updateRulerVisibility();}).observe(floatingStage);
function cancelManualStroke(surface) {
  if(manualStroke?.surface!==surface)return;
  const {id,beforeCells,beforeSignature}=manualStroke;manualStroke=null;
  if(beforeCells){manualDots.set(id,beforeCells);manualSignatures.set(id,beforeSignature);}else{manualDots.delete(id);manualSignatures.delete(id);}
  render();
}
function manualHit(surface,event,region) {
  const rect=surface.getBoundingClientRect();if(!rect.width||!rect.height)return null;
  const x=viewBounds.left+(event.clientX-rect.left)*viewBounds.width/rect.width,y=viewBounds.top+(event.clientY-rect.top)*viewBounds.height/rect.height;
  return hitDot(region,x,y);
}
function paintManualDot(surface,event) {
  const region=project.regions.find(item=>item.id===manualStroke?.id);if(!region)return;
  const hit=manualHit(surface,event,region);if(!hit || manualStroke.last===hit.index)return;
  manualStroke.last=hit.index;const states=manualDotStates.get(region.id);if(!states)return;
  let cells=manualDots.get(region.id);if(!cells){cells=new Map();manualDots.set(region.id,cells);manualSignatures.set(region.id,signatureFor(region));}
  if(manualStroke.value===Boolean(states[hit.index]))cells.delete(hit.index);else cells.set(hit.index,manualStroke.value);
  if(!cells.size){manualDots.delete(region.id);manualSignatures.delete(region.id);}
  render();
}
function attachSurface(surface) {
  surface.addEventListener('pointerdown',e=>{
    const box=e.target.closest('.region-box');if(!box || drag)return;
    if(manualMode){const region=project.regions.find(r=>r.id===box.dataset.id),hit=region && manualHit(surface,e,region);if(!hit)return;selectOnly(region.id);controls();const states=manualDotStates.get(region.id);if(!states)return;const cells=manualDots.get(region.id),lit=cells?.has(hit.index)?cells.get(hit.index):Boolean(states[hit.index]);manualStroke={id:region.id,surface,pointerId:e.pointerId,value:!lit,last:null,beforeCells:cells?new Map(cells):null,beforeSignature:manualSignatures.get(region.id)};surface.setPointerCapture(e.pointerId);paintManualDot(surface,e);e.preventDefault();return;}
    if(e.ctrlKey||e.metaKey||multiMode){toggleSelection(box.dataset.id);controls();render();surface.focus({preventScroll:true});e.preventDefault();return;}
    selectOnly(box.dataset.id);const r=current();
    const rect=surface.getBoundingClientRect();
    drag={id:r.id,surface,pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,original:clone(r),bounds:{...viewBounds},width:rect.width,height:rect.height,resize:e.target.dataset.resize||null,candidate:null,moved:false};
    surface.setPointerCapture(e.pointerId);controls();render();surface.focus({preventScroll:true});e.preventDefault();
  });
  surface.addEventListener('pointermove',e=>{
    if(manualStroke?.surface===surface && manualStroke.pointerId===e.pointerId){paintManualDot(surface,e);e.preventDefault();return;}
    if(!drag || drag.surface!==surface || drag.pointerId!==e.pointerId)return;
    const deltaX=e.clientX-drag.startX,deltaY=e.clientY-drag.startY;
    if(Math.hypot(deltaX,deltaY)>2)drag.moved=true;
    if(!drag.moved)return;
    const dx=Math.round(deltaX*drag.bounds.width/drag.width),dy=Math.round(deltaY*drag.bounds.height/drag.height);
    const c=clone(project),index=c.regions.findIndex(a=>a.id===drag.id), original=drag.original;
    let r;
    if(drag.resize) r=resizeFromCorner(original,drag.resize,dx,dy);
    else {r={...original,x:original.x+dx,y:original.y+dy};Object.assign(r,snapPosition(r,c,6));}
    c.regions[index]=r;
    drag.candidate=c;const status=validateLayout(c,{allowOverflow:true});
    const bounds=sceneBounds(c);
    if(status.reason!=='invalid' && bounds.width<=LIMIT && bounds.height<=LIMIT)render(c);
    for(const container of [overlay,floatingOverlay]) {
      const box=container.querySelector('[data-id="'+CSS.escape(drag.id)+'"]');
      if(box)box.style.borderColor=status.ok?'#b7e663':'#ff6e60';
    }
  });
  surface.addEventListener('pointerup',e=>{
    if(manualStroke?.surface===surface && manualStroke.pointerId===e.pointerId){manualStroke=null;return;}
    if(!drag || drag.surface!==surface || drag.pointerId!==e.pointerId)return;
    const action=drag;drag=null;
    if(action.moved && action.candidate)apply(action.candidate);else render();
    if(surface===floatingStage && !action.moved && !action.resize)$('#panel-region').scrollIntoView({behavior:'smooth',block:'start'});
  });
  surface.addEventListener('pointercancel',()=>{if(manualStroke?.surface===surface)manualStroke=null;if(drag?.surface===surface){drag=null;render();}});
  surface.addEventListener('keydown',e=>{
    if(e.key==='Backspace' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.isComposing){
      e.preventDefault();if(!e.repeat)removeCurrentRegion();return;
    }
    if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey){
      const key=e.key.toLowerCase();
      if(key==='c' && current()){e.preventDefault();if(multipleSelected())copyStatus('请先选中单个分区，再复制。');else copyRegion();return;}
      if(key==='v' && regionClipboard){e.preventDefault();if(multipleSelected())copyStatus('请先选中单个分区，再粘贴。');else pasteRegion();return;}
    }
    const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!d||!current())return;e.preventDefault();if(multipleSelected()){message('请先选中单个分区，再移动。');return;}const c=clone(project),r=c.regions.find(a=>a.id===selected);r.x+=d[0];r.y+=d[1];apply(c);
  });
}
attachSurface(stage);attachSurface(floatingStage);
const BITMAP_STORAGE='bus-display-bitmap-fonts-v1';
function readBitmapFonts() {
  try {const fonts=JSON.parse(localStorage.getItem('bus-display-bitmap-fonts-v1')||'[]');return Array.isArray(fonts)?fonts.filter(validateBitmapFont):[];}
  catch{return [];}
}
function saveBitmapFonts(fonts) {
  try{localStorage.setItem(BITMAP_STORAGE,JSON.stringify(fonts));bitmapFonts=fonts;return true;}
  catch{$('#bitmap-status').textContent='保存失败，请检查浏览器本地存储空间或权限。';return false;}
}
function selectedBitmap(){return bitmapWorking;}
function bitmapHasUnsavedChanges(){const font=selectedBitmap();if(!font)return false;const saved=bitmapFonts.find(item=>item.id===font.id);return !saved || JSON.stringify(saved)!==JSON.stringify(font);}
function discardBitmapChanges(){if(!bitmapHasUnsavedChanges())return true;if(!confirm('字库有未保存的修改，放弃这些修改吗？'))return false;if(bitmapSelected)bitmapHistories.delete(bitmapSelected);return true;}
function selectSavedBitmap(id){bitmapSelected=id;const font=bitmapFonts.find(item=>item.id===id);bitmapWorking=font?clone(font):null;bitmapChar='';bitmapCopyUndo=null;bitmapMultiMode=false;bitmapBatchSelected.clear();}
function bitmapHistory() {
  if(!bitmapSelected)return null;
  if(!bitmapHistories.has(bitmapSelected))bitmapHistories.set(bitmapSelected,{undo:[],redo:[]});
  return bitmapHistories.get(bitmapSelected);
}
function updateBitmapHistoryButtons() {
  const history=bitmapHistory();$('#bitmap-undo').disabled=!history?.undo.length;$('#bitmap-redo').disabled=!history?.redo.length;
}
function recordBitmapHistory(before) {
  const currentFont=selectedBitmap();if(!before || !currentFont || before.id!==currentFont.id || JSON.stringify(before)===JSON.stringify(currentFont))return;
  const history=bitmapHistory();history.undo.push(before);if(history.undo.length>30)history.undo.shift();history.redo=[];updateBitmapHistoryButtons();
}
function applyBitmapHistory(direction) {
  const history=bitmapHistory(),from=history?.[direction],to=history?.[direction==='undo'?'redo':'undo'],currentFont=selectedBitmap();
  if(!from?.length || !currentFont)return false;
  const previous=from[from.length-1];bitmapWorking=clone(previous);
  from.pop();to.push(clone(currentFont));bitmapCopyUndo=null;refreshBitmapEditor();
  $('#bitmap-status').textContent=direction==='undo'?'已撤销上一步字库修改，请保存以保留。':'已重做字库修改，请保存以保留。';return true;
}
function updateBitmapBatchControls() {
  const count=bitmapBatchSelected.size,action=$('#bitmap-multi-action'),label=!bitmapMultiMode?'进入多选':count?'删除选中字符':'返回';
  $('#bitmap-selection-count').hidden=!bitmapMultiMode;$('#bitmap-selection-count').textContent=`已选 ${count} 个`;
  action.disabled=!selectedBitmap();action.title=label;action.setAttribute('aria-label',label);action.setAttribute('aria-pressed',String(bitmapMultiMode));action.classList.toggle('danger',bitmapMultiMode && count>0);action.querySelector('use').setAttribute('href',!bitmapMultiMode?'#i-select':count?'#i-trash':'#i-back');
  $('#bitmap-resize-batch').disabled=!selectedBitmap() || count===0;
}
function drawGlyphPreview(canvas,glyph) {
  const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);
  const scale=Math.min(canvas.width/glyph.width,canvas.height/glyph.height);
  const ox=(canvas.width-glyph.width*scale)/2,oy=(canvas.height-glyph.height*scale)/2;
  ctx.fillStyle='#c6e769';for(let y=0;y<glyph.height;y++)for(let x=0;x<glyph.width;x++)if(glyph.rows[y][x]==='1')ctx.fillRect(ox+x*scale,oy+y*scale,scale,scale);
}
function renderBitmapGlyphList(font,chars){
  const list=$('#bitmap-glyph-list'),scroll=list.scrollTop,query=$('#bitmap-new-char').value.trim().toLowerCase();list.replaceChildren();
  for(const char of chars.filter(value=>value.toLowerCase().includes(query))){
    const item=document.createElement('div'),b=document.createElement('button'),preview=document.createElement('canvas'),label=document.createElement('span');
    item.className='glyph-item';
    b.type='button';b.className='glyph-card';b.draggable=!bitmapMultiMode;b.dataset.glyph=char;b.title=bitmapMultiMode?`${char}：点击选择或取消`:`${char}：点击编辑，拖到其他字符复制`;b.setAttribute('aria-label',`字符 ${char}`);b.setAttribute('aria-pressed',String(bitmapMultiMode?bitmapBatchSelected.has(char):char===bitmapChar));if(char===bitmapChar)b.setAttribute('aria-current','true');
    preview.width=48;preview.height=40;preview.setAttribute('aria-hidden','true');drawGlyphPreview(preview,font.glyphs[char]);label.textContent=char;b.append(preview,label);
    b.addEventListener('click',()=>{if(bitmapMultiMode){if(bitmapBatchSelected.has(char))bitmapBatchSelected.delete(char);else bitmapBatchSelected.add(char);renderBitmapGlyphList(font,chars);updateBitmapBatchControls();}else{bitmapChar=char;refreshBitmapEditor();}});
    b.addEventListener('dragstart',e=>{if(bitmapMultiMode){e.preventDefault();return;}bitmapDrag={fontId:bitmapSelected,char};e.dataTransfer.effectAllowed='copy';e.dataTransfer.setData('text/plain',char);b.classList.add('dragging');});
    b.addEventListener('dragover',e=>{if(bitmapDrag?.fontId===bitmapSelected && bitmapDrag.char!==char){e.preventDefault();e.dataTransfer.dropEffect='copy';b.classList.add('drag-target');}});
    b.addEventListener('dragleave',()=>b.classList.remove('drag-target'));
    b.addEventListener('dragend',()=>{bitmapDrag=null;list.querySelectorAll('.dragging,.drag-target').forEach(el=>el.classList.remove('dragging','drag-target'));});
    b.addEventListener('drop',e=>{
      e.preventDefault();b.classList.remove('drag-target');const source=bitmapDrag;bitmapDrag=null;
      if(!source || source.fontId!==bitmapSelected || source.char===char)return;
      const font=selectedBitmap();if(!font?.glyphs[source.char] || !font.glyphs[char])return;
      const previous=clone(font.glyphs[char]),copy=clone(font.glyphs[source.char]),previousChar=bitmapChar;bitmapChar=char;
      if(JSON.stringify(previous)===JSON.stringify(copy)){bitmapCopyUndo=null;refreshBitmapEditor();$('#bitmap-status').textContent='两个字模相同，无需复制。';return;}
      if(changeBitmap(f=>{f.glyphs[char]=copy;})){bitmapCopyUndo={fontId:bitmapSelected,char,glyph:previous};refreshBitmapEditor();$('#bitmap-status').textContent=`已将“${source.char}”复制到“${char}”，可以继续编辑或撤销复制。`;}
      else bitmapChar=previousChar;
    });
    item.append(b);list.append(item);
  }
  list.scrollTop=scroll;
}
function refreshBitmapEditor() {
  const select=$('#bitmap-font-select');select.replaceChildren();
  if(!bitmapFonts.length && !bitmapWorking){const o=document.createElement('option');o.value='';o.textContent='请先新建或导入字库';select.append(o);}
  for(const f of bitmapFonts){const o=document.createElement('option');o.value=f.id;o.textContent=f.id===bitmapSelected?selectedBitmap().name+(bitmapHasUnsavedChanges()?'（未保存）':''):f.name;select.append(o);}
  if(bitmapWorking && !bitmapFonts.some(f=>f.id===bitmapSelected)){const o=document.createElement('option');o.value=bitmapSelected;o.textContent=bitmapWorking.name+'（未保存）';select.append(o);}
  select.value=bitmapSelected;const font=selectedBitmap(), chars=font?Object.keys(font.glyphs):[];
  if(!chars.includes(bitmapChar))bitmapChar=chars[0]||'';
  for(const char of bitmapBatchSelected)if(!chars.includes(char))bitmapBatchSelected.delete(char);
  renderBitmapGlyphList(font,chars);
  for(const id of ['bitmap-save-font','bitmap-rename-font','bitmap-export-font','bitmap-delete-font','bitmap-add-glyph'])$('#'+id).disabled=!font;
  const glyph=font?.glyphs[bitmapChar];for(const id of ['bitmap-resize','bitmap-clear','bitmap-flip-horizontal','bitmap-flip-vertical','bitmap-move-up','bitmap-move-down','bitmap-move-left','bitmap-move-right'])$('#'+id).disabled=!glyph;
  updateBitmapBatchControls();
  $('#bitmap-undo-copy').disabled=!bitmapCopyUndo || bitmapCopyUndo.fontId!==bitmapSelected;
  updateBitmapHistoryButtons();
  const grid=$('#bitmap-grid');grid.replaceChildren();makeGlyphRulers(glyph);if(!glyph)return;
  $('#bitmap-width').value=glyph.width;$('#bitmap-height').value=glyph.height;grid.style.setProperty('--glyph-cols',glyph.width);
  for(let y=0;y<glyph.height;y++)for(let x=0;x<glyph.width;x++){const b=document.createElement('button');b.type='button';b.tabIndex=x===0 && y===0?0:-1;b.className='bitmap-cell';b.dataset.x=x;b.dataset.y=y;b.setAttribute('aria-label',`第 ${y+1} 行第 ${x+1} 列`);b.setAttribute('aria-pressed',String(glyph.rows[y][x]==='1'));grid.append(b);}
}
function changeBitmap(change,{redraw=true,record=true}={}) {
  const currentFont=selectedBitmap();if(!currentFont)return false;const before=clone(currentFont),font=clone(currentFont);
  change(font);if(!validateBitmapFont(font)){ $('#bitmap-status').textContent='字模参数无效。';return false;}
  if(JSON.stringify(before)===JSON.stringify(font))return true;
  bitmapWorking=font;
  if(record)recordBitmapHistory(before);
  bitmapCopyUndo=null;$('#bitmap-undo-copy').disabled=true;
  $('#bitmap-status').textContent='字库有未保存的修改。';if(redraw)refreshBitmapEditor();return true;
}
function symbolButtons(region,multi) {
  const wrap=document.createElement('div');wrap.className='symbol-buttons';
  const font=bitmapFonts.find(f=>f.id===region.bitmapFontId),chars=font?Object.keys(font.glyphs).filter(c=>!/^\d$/.test(c)):[];
  if(!chars.length){wrap.hidden=true;return wrap;}const label=document.createElement('span');label.textContent='插入特殊字符';wrap.append(label);
  for(const char of chars){const b=document.createElement('button');b.type='button';b.textContent=char;b.disabled=multi;b.title='插入 '+char;b.addEventListener('click',()=>{const input=editor.querySelector('[data-key="text"]');if(!input || input.disabled)return;input.setRangeText(char,input.selectionStart,input.selectionEnd,'end');input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();});wrap.append(b);}
  return wrap;
}
$('#open-bitmap-fonts').addEventListener('click',()=>{refreshBitmapEditor();$('#bitmap-dialog').showModal();});
$('#bitmap-close').addEventListener('click',()=>{if(!discardBitmapChanges())return;selectSavedBitmap(bitmapFonts.some(font=>font.id===bitmapSelected)?bitmapSelected:bitmapFonts[0]?.id||'');$('#bitmap-dialog').close();});
$('#bitmap-dialog').addEventListener('cancel',e=>{if(!discardBitmapChanges()){e.preventDefault();return;}selectSavedBitmap(bitmapFonts.some(font=>font.id===bitmapSelected)?bitmapSelected:bitmapFonts[0]?.id||'');});
$('#bitmap-dialog').addEventListener('close',()=>{bitmapMultiMode=false;bitmapBatchSelected.clear();});
$('#bitmap-font-select').addEventListener('change',e=>{const id=e.target.value;if(id===bitmapSelected)return;if(!discardBitmapChanges()){e.target.value=bitmapSelected;return;}selectSavedBitmap(id);$('#bitmap-status').textContent='字模修改需点击“保存”后才会保留。';refreshBitmapEditor();});
window.addEventListener('beforeunload',e=>{if($('#bitmap-dialog').open && bitmapHasUnsavedChanges()){e.preventDefault();e.returnValue='';}});
$('#bitmap-multi-action').addEventListener('click',()=>{
  if(!bitmapMultiMode){bitmapMultiMode=true;bitmapBatchSelected.clear();}
  else if(!bitmapBatchSelected.size)bitmapMultiMode=false;
  else {const chars=[...bitmapBatchSelected].filter(char=>selectedBitmap()?.glyphs[char]);if(!chars.length || !confirm(`删除选中的 ${chars.length} 个字符？`))return;if(!changeBitmap(font=>{for(const char of chars)delete font.glyphs[char];}))return;bitmapBatchSelected.clear();}
  renderBitmapGlyphList(selectedBitmap(),Object.keys(selectedBitmap()?.glyphs||{}));updateBitmapBatchControls();
});
$('#bitmap-new-char').addEventListener('input',()=>renderBitmapGlyphList(selectedBitmap(),Object.keys(selectedBitmap()?.glyphs||{})));
$('#bitmap-new-char').addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();$('#bitmap-search').click();}});
$('#bitmap-search').addEventListener('click',()=>{renderBitmapGlyphList(selectedBitmap(),Object.keys(selectedBitmap()?.glyphs||{}));$('#bitmap-status').textContent=`找到 ${$('#bitmap-glyph-list').children.length} 个字符。`;});
$('#bitmap-undo').addEventListener('click',()=>applyBitmapHistory('undo'));
$('#bitmap-redo').addEventListener('click',()=>applyBitmapHistory('redo'));
$('#bitmap-undo-copy').addEventListener('click',()=>{if(bitmapCopyUndo?.fontId===bitmapSelected)applyBitmapHistory('undo');});
$('#bitmap-dialog').addEventListener('keydown',e=>{
  if(!(e.ctrlKey||e.metaKey) || e.altKey || e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))return;
  const key=e.key.toLowerCase(),direction=key==='z'?(e.shiftKey?'redo':'undo'):key==='y'?'redo':null;
  if(direction){e.preventDefault();applyBitmapHistory(direction);}
});
$('#bitmap-zoom').addEventListener('change',e=>{const rect=glyphWrap.getBoundingClientRect();setGlyphZoom(Number(e.target.value),rect.left+rect.width/2,rect.top+rect.height/2);});
$('#bitmap-create-font').addEventListener('click',()=>{
  if(!discardBitmapChanges())return;const glyphs=Object.fromEntries([...'0123456789'].map(char=>[char,resizeGlyph(null,16,24)]));const font={id:'bitmap-'+crypto.randomUUID(),name:'未命名字库',glyphs};bitmapWorking=font;bitmapSelected=font.id;bitmapChar='0';bitmapCopyUndo=null;bitmapBatchSelected.clear();bitmapMultiMode=false;$('#bitmap-new-char').value='';$('#bitmap-status').textContent='已新建字库，可绘制数字并添加其他字符，完成后请保存。';refreshBitmapEditor();
});
$('#bitmap-save-font').addEventListener('click',()=>{
  const font=selectedBitmap();if(!font)return;const saved=bitmapFonts.find(item=>item.id===font.id),nextFont=clone(font);
  if(!saved){const input=prompt('请输入字库名称：',font.name==='未命名字库'?'':font.name);if(input===null)return;const name=input.trim();if(!name || name.length>80){$('#bitmap-status').textContent='请输入不超过 80 个字符的字库名称。';return;}nextFont.name=name;}
  const next=clone(bitmapFonts),index=next.findIndex(item=>item.id===font.id);if(index<0)next.push(nextFont);else next[index]=nextFont;
  if(!saveBitmapFonts(next))return;bitmapWorking=clone(nextFont);refreshBitmapEditor();controls();globalControls();render();$('#bitmap-status').textContent='字库已保存到本机浏览器。';
});
$('#bitmap-rename-font').addEventListener('click',()=>{const font=selectedBitmap();if(!font)return;const input=prompt('请输入新的字库名称：',font.name);if(input===null)return;const name=input.trim();if(!name || name.length>80){$('#bitmap-status').textContent='请输入不超过 80 个字符的字库名称。';return;}changeBitmap(f=>{f.name=name;});});
$('#bitmap-delete-font').addEventListener('click',()=>{const font=selectedBitmap();if(!font || !confirm(`删除字库“${font.name}”？请先导出备份。`))return;const exists=bitmapFonts.some(f=>f.id===font.id);if(exists && !saveBitmapFonts(bitmapFonts.filter(f=>f.id!==font.id)))return;bitmapHistories.delete(font.id);selectSavedBitmap(bitmapFonts[0]?.id||'');refreshBitmapEditor();controls();globalControls();render();$('#bitmap-status').textContent='字库已删除。';});
$('#bitmap-export-font').addEventListener('click',()=>{const font=selectedBitmap();if(!font)return;const url=URL.createObjectURL(new Blob([JSON.stringify({version:1,kind:'bus-display-bitmap-font',font},null,2)],{type:'application/json'}));download('bitmap-font.json',url);setTimeout(()=>URL.revokeObjectURL(url),1000);});
$('#bitmap-import-font').addEventListener('click',()=>$('#bitmap-file').click());
$('#bitmap-file').addEventListener('change',async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>3*1024*1024)throw Error();const data=JSON.parse(await file.text());if(data.version!==1 || data.kind!=='bus-display-bitmap-font' || !validateBitmapFont(data.font))throw Error();if(!discardBitmapChanges())return;const font=data.font;if(bitmapFonts.some(f=>f.id===font.id))font.id='bitmap-'+crypto.randomUUID();bitmapWorking=font;bitmapSelected=font.id;bitmapChar='';bitmapCopyUndo=null;bitmapBatchSelected.clear();bitmapMultiMode=false;$('#bitmap-new-char').value='';refreshBitmapEditor();$('#bitmap-status').textContent='字库已导入，点击保存后才会保留。';}catch{$('#bitmap-status').textContent='字库文件无效，原有字库没有改变。';}finally{e.target.value='';}});
$('#bitmap-add-glyph').addEventListener('click',()=>{const char=$('#bitmap-new-char').value;if([...char].length!==1 || /[\r\n\s]/u.test(char)){$('#bitmap-status').textContent='请输入一个非空白字符，例如 →。';return;}if(selectedBitmap()?.glyphs[char]){$('#bitmap-status').textContent='该字符已存在，请在列表中选择编辑。';return;}if(changeBitmap(f=>{f.glyphs[char]=resizeGlyph(null,16,24);})){bitmapChar=char;$('#bitmap-new-char').value='';refreshBitmapEditor();}});
$('#bitmap-resize').addEventListener('click',()=>{const width=Number($('#bitmap-width').value),height=Number($('#bitmap-height').value);if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||width>64||height<1||height>64){$('#bitmap-status').textContent='行数和列数需要在 1 到 64 之间。';return;}const old=selectedBitmap()?.glyphs[bitmapChar];if((width<old.width||height<old.height)&&!confirm('缩小画布会裁切超出部分，继续吗？'))return;changeBitmap(f=>{f.glyphs[bitmapChar]=resizeGlyph(f.glyphs[bitmapChar],width,height);});});
$('#bitmap-resize-batch').addEventListener('click',()=>{
  const width=Number($('#bitmap-width').value),height=Number($('#bitmap-height').value),font=selectedBitmap(),chars=[...bitmapBatchSelected].filter(c=>font?.glyphs[c]);
  if(!chars.length){$('#bitmap-status').textContent='请先选择要调整的字符。';return;}
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||width>64||height<1||height>64){$('#bitmap-status').textContent='行数和列数需要在 1 到 64 之间。';return;}
  if(chars.some(c=>width<font.glyphs[c].width || height<font.glyphs[c].height) && !confirm(`将调整 ${chars.length} 个字符；缩小画布会裁切超出的点，继续吗？`))return;
  if(changeBitmap(f=>{for(const char of chars)f.glyphs[char]=resizeGlyph(f.glyphs[char],width,height);}))$('#bitmap-status').textContent=`已调整 ${chars.length} 个字符的画布。`;
});
$('#bitmap-clear').addEventListener('click',()=>{if(!confirm('清空当前字符的所有亮点？'))return;changeBitmap(f=>{const g=f.glyphs[bitmapChar];f.glyphs[bitmapChar]=resizeGlyph(null,g.width,g.height);});});
for(const direction of ['horizontal','vertical'])$('#bitmap-flip-'+direction).addEventListener('click',()=>{if(changeBitmap(f=>{f.glyphs[bitmapChar]=flipGlyph(f.glyphs[bitmapChar],direction);}))$('#bitmap-status').textContent=direction==='horizontal'?'已水平翻转当前字模。':'已垂直翻转当前字模。';});
for(const [direction,dx,dy] of [['up',0,-1],['down',0,1],['left',-1,0],['right',1,0]])$('#bitmap-move-'+direction).addEventListener('click',()=>{
  const glyph=selectedBitmap()?.glyphs[bitmapChar];if(!glyph)return;const moved=translateGlyph(glyph,dx,dy);
  if(!moved){$('#bitmap-status').textContent='亮点已到画布边缘，无法继续平移；请先扩大画布。';return;}
  if(changeBitmap(f=>{f.glyphs[bitmapChar]=moved;}))$('#bitmap-status').textContent='已将当前字形整体平移一格。';
});
function paintBitmapCell(cell,value) {
  if(!cell?.classList.contains('bitmap-cell'))return;const x=Number(cell.dataset.x),y=Number(cell.dataset.y),glyph=selectedBitmap()?.glyphs[bitmapChar];if(!glyph || (glyph.rows[y][x]==='1')===value)return;
  if(changeBitmap(f=>{const g=f.glyphs[bitmapChar],row=g.rows[y];g.rows[y]=row.slice(0,x)+(value?'1':'0')+row.slice(x+1);},{redraw:false,record:bitmapStroke===null})){cell.setAttribute('aria-pressed',String(value));const preview=[...document.querySelectorAll('#bitmap-glyph-list .glyph-card')].find(b=>b.dataset.glyph===bitmapChar)?.querySelector('canvas');if(preview)drawGlyphPreview(preview,selectedBitmap().glyphs[bitmapChar]);}
}
$('#bitmap-grid').addEventListener('pointerdown',e=>{const cell=e.target.closest('.bitmap-cell');if(!cell)return;e.preventDefault();bitmapStrokeBefore=clone(selectedBitmap());bitmapStroke=cell.getAttribute('aria-pressed')!=='true';e.currentTarget.setPointerCapture(e.pointerId);paintBitmapCell(cell,bitmapStroke);});
$('#bitmap-grid').addEventListener('pointermove',e=>{if(bitmapStroke!==null)paintBitmapCell(document.elementFromPoint(e.clientX,e.clientY)?.closest('.bitmap-cell'),bitmapStroke);});
for(const event of ['pointerup','pointercancel','lostpointercapture'])$('#bitmap-grid').addEventListener(event,()=>{bitmapStroke=null;if(bitmapStrokeBefore){recordBitmapHistory(bitmapStrokeBefore);bitmapStrokeBefore=null;}});
$('#bitmap-grid').addEventListener('keydown',e=>{const cell=e.target.closest('.bitmap-cell');if(!cell)return;const step={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!step)return;e.preventDefault();const next=$(`#bitmap-grid .bitmap-cell[data-x="${Number(cell.dataset.x)+step[0]}"][data-y="${Number(cell.dataset.y)+step[1]}"]`);if(next){cell.tabIndex=-1;next.tabIndex=0;next.focus();}});
$('#bitmap-grid').addEventListener('click',e=>{if(e.detail!==0)return;const cell=e.target.closest('.bitmap-cell');if(cell)paintBitmapCell(cell,cell.getAttribute('aria-pressed')!=='true');});
$('#font-file').addEventListener('change',async e=>{
  const file=e.target.files[0];if(!file)return;
  try {
    if(file.size>30*1024*1024)throw Error();
    const face=new FontFace('DisplayUserFont',await file.arrayBuffer());await face.load();
    if(loadedFont)document.fonts.delete(loadedFont.face);document.fonts.add(face);loadedFont={face,name:file.name};for(const r of project.regions)if(r.font==='custom'){manualDots.delete(r.id);manualSignatures.delete(r.id);}
    controls();globalControls();render();message('本地字体已加载；请选择“用户加载的字体”应用。');
  } catch {message('字体加载失败，请选择浏览器支持的 TTF、OTF 或 WOFF 文件。');}
  finally {e.target.value='';}
});
controls();globalControls();render();updateTemplates();updateFloating();
document.fonts.load('16px "DisplayBundledMeiHei"').then(faces=>{bundledMeiHeiState=faces.length?'ready':'error';render();refreshTextStylePreview();}).catch(()=>{bundledMeiHeiState='error';render();});

