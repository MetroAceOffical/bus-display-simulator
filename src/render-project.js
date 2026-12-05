import { regionSize, gridOffset } from './layout.js?v=v3-37';
import { layoutLines, fitMultiline, fitSingleLine, measureSpacedText, drawSpacedText, clampTextOffset } from './text-layout.js?v=v3-83';
import { measureBitmapText, drawBitmapText } from './bitmap-font.js?v=v3-35';
import { scrollOffset } from './scroll.js?v=v3-69';
export const fonts={song:'"SimSun", "Songti SC", serif',hei:'"SimHei", "PingFang SC", sans-serif',digits:'"Arial", sans-serif',kai:'"KaiTi", serif',fang:'"FangSong", serif',deng:'"DengXian", sans-serif',yahei:'"Microsoft YaHei", sans-serif',youyuan:'"YouYuan", sans-serif',stxihei:'"STXihei", sans-serif',stzhongsong:'"STZhongsong", serif',fzyaoti:'"FZYaoTi", "方正姚体", serif',fzmeihei:'"DisplayBundledMeiHei", "FZMeiHei-M07S", "方正美黑简体", sans-serif',fzpixel12:'"DisplayPixel12", sans-serif',fzpixel15:'"DisplayPixel15", sans-serif',fzpixel18:'"DisplayPixel18", sans-serif',fzpixel24:'"DisplayPixel24", sans-serif',fzpixelduoba:'"DisplayPixelDuoba", sans-serif',arial:'"Arial", sans-serif',arialn:'"Arial Narrow", sans-serif',custom:'"DisplayUserFont", sans-serif'};
export function renderProject(canvas, project, bitmapFonts=[], manualDots=new Map(), dotStates=null) {
  canvas.width=project.width; canvas.height=project.height;
  const ctx=canvas.getContext('2d'); ctx.clearRect(0,0,canvas.width,canvas.height);
  const issues=[];
  for (const r of project.regions) {
    const size=regionSize(r), offset=gridOffset(r);
    ctx.fillStyle=r.background; ctx.fillRect(r.x,r.y,size.width,size.height);
    const mask=document.createElement('canvas'); mask.width=r.cols; mask.height=r.rows;
    const m=mask.getContext('2d',{willReadFrequently:true});
    m.font=`${r.italic?'italic ':''}${(r.boldLevel===undefined?r.bold:r.boldLevel==='2')?'bold ':''}${r.size}px ${fonts[r.font]}`;
    m.textBaseline='middle';
    const bitmap=bitmapFonts.find(font=>font.id===r.bitmapFontId);
    const scaleX=(r.textScaleX??100)/100,scaleY=(r.textScaleY??100)/100;
    const base=bitmap?1:(r.route?0.68:1)*scaleX;
    const baseY=bitmap?1:scaleY;
    const spacing=r.textSpacing??(bitmap?r.bitmapSpacing:undefined);
    const measure=text=>bitmap?measureBitmapText(text,bitmap,r.size,char=>m.measureText(char),spacing,scaleX,scaleY):spacing?measureSpacedText(text,char=>m.measureText(char),spacing):m.measureText(text);
    const draw=text=>bitmap?drawBitmapText(m,text,bitmap,r.size,spacing,scaleX,scaleY):spacing?drawSpacedText(m,text,spacing):m.fillText(text,0,0);
    const lines=layoutLines(r.text,r.cols,text=>{const m=measure(text);return (spacing<0?Math.max(m.width,(m.actualBoundingBoxLeft||0)+(m.actualBoundingBoxRight||0)):m.width)*base;},false);
    const lineHeight=r.size*1.1;
    let drawLines,ink,move;
    if(lines.length>1) {
      const fit=fitMultiline(lines,measure,r.cols,r.rows,lineHeight,base,r.align,baseY,r.motion?false:!!r.autoFit);
      drawLines=fit.lines.map(line=>({...line,scaleY:fit.scaleY}));
      ink=fit.lines.reduce((bounds,line)=>({left:Math.min(bounds.left,line.left),right:Math.max(bounds.right,line.right),top:Math.min(bounds.top,line.top),bottom:Math.max(bounds.bottom,line.bottom)}),{left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity});
      move=r.motion?scrollOffset(r.motion,ink,{width:r.cols,height:r.rows}):{x:0,y:0};
      const lowResolution=r.size*fit.scaleY<3 || lines.some(line=>[...line.replace(/\s/g,'')].length>r.cols) || lines.length>r.rows;
      const compressed=!!r.autoFit && (fit.scaleY<baseY || fit.lines.some(line=>line.scaleX<base));
      if(lowResolution || compressed || fit.lines.some(line=>line.left<0 || line.right>r.cols || line.top<0 || line.bottom>r.rows)) issues.push({id:r.id,name:r.name,multiline:true,lowResolution,compressed});
    } else {
      const text=lines[0];
      const line=fitSingleLine(text,measure(text),r.cols,r.rows,base,r.align,baseY,r.motion?false:!!r.autoFit);
      drawLines=[line];ink=line;
      move=r.motion?scrollOffset(r.motion,line,{width:r.cols,height:r.rows}):{x:0,y:0};
      const lowResolution=r.size*line.scaleY<3 || [...text.replace(/\s/g,'')].length>r.cols;
      if(lowResolution || line.compressed || line.left<0 || line.right>r.cols || line.top<0 || line.bottom>r.rows) issues.push({id:r.id,name:r.name,wide:true,lowResolution,compressed:line.compressed});
    }
    const paint=(shift)=>{
      for(const line of drawLines){m.save();m.beginPath();m.rect(0,0,r.cols,r.rows);m.clip();
        m.translate(line.x+move.x+shift.x,line.y+move.y+shift.y);m.scale(line.scaleX,line.scaleY);
        m.fillStyle='#fff';draw(line.text);m.restore();}
    };
    paint({x:0,y:0});
    let pixels=m.getImageData(0,0,r.cols,r.rows).data;
    const requestedX=r.textOffsetX??0,requestedY=r.textOffsetY??0,thicken=!bitmap && (r.boldLevel===undefined?!r.route:r.boldLevel!=='0');
    const shift=r.motion?{x:requestedX,y:requestedY}:requestedX || requestedY?clampTextOffset(pixels,r.cols,r.rows,requestedX,requestedY,thicken):{x:0,y:0};
    if(!r.motion){
      if(ink.right>r.cols && requestedX<shift.x)shift.x=Math.min(shift.x,Math.max(requestedX,Math.floor(r.cols-ink.right)));
      if(ink.left<0 && requestedX>shift.x)shift.x=Math.max(shift.x,Math.min(requestedX,Math.ceil(-ink.left)));
      if(ink.bottom>r.rows && requestedY<shift.y)shift.y=Math.min(shift.y,Math.max(requestedY,Math.floor(r.rows-ink.bottom)));
      if(ink.top<0 && requestedY>shift.y)shift.y=Math.max(shift.y,Math.min(requestedY,Math.ceil(-ink.top)));
    }
    if((shift.x!==requestedX || shift.y!==requestedY) && pixels.some((value,index)=>index%4===3 && value>=100))issues.push({id:r.id,name:r.name,offsetClamped:true,x:shift.x,y:shift.y});
    if(shift.x || shift.y){m.clearRect(0,0,r.cols,r.rows);paint(shift);pixels=m.getImageData(0,0,r.cols,r.rows).data;}
    const overrides=manualDots.get(r.id),states=dotStates?new Uint8Array(r.rows*r.cols):null;if(states)dotStates.set(r.id,states);
    for(let y=0;y<r.rows;y++) for(let x=0;x<r.cols;x++) {
      const index=y*r.cols+x,baseLit=pixels[index*4+3]>=100 || (thicken && x>0 && pixels[(index-1)*4+3]>=160);
      if(states)states[index]=baseLit?1:0;const lit=overrides?.has(index)?overrides.get(index):baseLit;
      ctx.fillStyle=lit?r.on:r.off;
      const px=r.x+offset.x+x*(r.dot+r.gapX), py=r.y+offset.y+y*(r.dot+r.gapY);
      if(r.shape==='circle') {ctx.beginPath(); ctx.arc(px+r.dot/2,py+r.dot/2,r.dot/2,0,Math.PI*2); ctx.fill();}
      else if(r.dot>=3) {
        const cut=Math.max(1,Math.round(r.dot/4));
        ctx.fillRect(px+cut,py,r.dot-2*cut,r.dot); ctx.fillRect(px,py+cut,r.dot,r.dot-2*cut);
      } else ctx.fillRect(px,py,r.dot,r.dot);
    }
  }
  return issues;
}
