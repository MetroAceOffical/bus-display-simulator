export function layoutLines(text, width, measure, wrap) {
  const result=[];
  for(const paragraph of String(text ?? '').replace(/\r\n?/g,'\n').split('\n')) {
    if(!wrap || !paragraph) {result.push(paragraph);continue;}
    let line='';
    for(const char of paragraph) {
      if(line && measure(line+char)>width) {result.push(line);line='';}
      line+=char;
    }
    result.push(line);
  }
  return result;
}

export function measureSpacedText(text,measure,spacing) {
  const chars=[...text];let x=0,left=0,right=0,ascent=0,descent=0;
  for(const [i,char] of chars.entries()) {
    const m=measure(char);left=Math.min(left,x-(m.actualBoundingBoxLeft||0));right=Math.max(right,x+(m.actualBoundingBoxRight??m.width));
    ascent=Math.max(ascent,m.actualBoundingBoxAscent||0);descent=Math.max(descent,m.actualBoundingBoxDescent||0);
    x+=m.width;if(i<chars.length-1)x+=spacing;
  }
  return {width:Math.max(0,x),actualBoundingBoxLeft:-left,actualBoundingBoxRight:right,actualBoundingBoxAscent:ascent,actualBoundingBoxDescent:descent};
}
export function drawSpacedText(ctx,text,spacing) {
  const chars=[...text];let x=0;
  for(const [i,char] of chars.entries()){ctx.fillText(char,x,0);x+=ctx.measureText(char).width;if(i<chars.length-1)x+=spacing;}
}
export function clampTextOffset(pixels,width,height,dx,dy,thicken) {
  let left=width,right=-1,top=height,bottom=-1;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++) {
    const alpha=pixels[(y*width+x)*4+3],previous=x?pixels[(y*width+x-1)*4+3]:0;
    if(alpha>=100 || (thicken && previous>=160)){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
  }
  if(right<0)return {x:0,y:0};
  return {x:Math.max(-left,Math.min(width-1-right,dx)),y:Math.max(-top,Math.min(height-1-bottom,dy))};
}

// Fit the full block using measured ink bounds, including italic overhangs.
export function fitMultiline(lines, measure, width, height, lineHeight, base, align, baseY=1, fit=true) {
  let blockHeight=0;
  const measured=lines.map(text=>{
    const metrics=measure(text), ascent=metrics.actualBoundingBoxAscent||0, descent=metrics.actualBoundingBoxDescent||0;
    const offset=blockHeight+ascent;
    blockHeight+=Math.max(0,ascent+descent) || lineHeight;
    return {text,metrics,offset};
  });
  const fitScale=fit?Math.min(1,height/Math.max(blockHeight*baseY,Number.EPSILON)):1;
  const scaleY=baseY*fitScale;
  const center=(height-blockHeight*scaleY)/2;
  return {scaleY,lines:measured.map(({text,metrics,offset})=>{
    const left=Math.min(0,-(metrics.actualBoundingBoxLeft||0)), right=Math.max(metrics.width,metrics.actualBoundingBoxRight||0);
    const scaleX=base*fitScale*(fit?Math.min(1,width/Math.max((right-left)*base*fitScale,Number.EPSILON)):1);
    const inkWidth=(right-left)*scaleX;
    const x=(align==='left'?0:align==='right'?width-inkWidth:(width-inkWidth)/2)-left*scaleX;
    const y=center+offset*scaleY;
    return {text,x,y,scaleX,left:x+left*scaleX,right:x+right*scaleX,
      top:y-(metrics.actualBoundingBoxAscent||0)*scaleY,bottom:y+(metrics.actualBoundingBoxDescent||0)*scaleY};
  })};
}

export function fitSingleLine(text, metrics, width, height, base, align, baseY=1, fit=true) {
  const natural=metrics.width*base;
  const scaleX=base*(fit?Math.min(1,width/Math.max(natural,Number.EPSILON)):1);
  const displayWidth=metrics.width*scaleX;
  const x=align==='left'?0:align==='right'?width-displayWidth:(width-displayWidth)/2;
  const ascent=(metrics.actualBoundingBoxAscent||0)*baseY,descent=(metrics.actualBoundingBoxDescent||0)*baseY;
  let y=height/2;
  if(ascent+descent<=height && (y-ascent<0 || y+descent>height)) y+=(ascent-descent)/2;
  const left=x-(metrics.actualBoundingBoxLeft||0)*scaleX;
  const right=x+(metrics.actualBoundingBoxRight||0)*scaleX;
  const top=y-(metrics.actualBoundingBoxAscent||0)*baseY, bottom=y+(metrics.actualBoundingBoxDescent||0)*baseY;
  if(!fit || (left>=0 && right<=width && top>=0 && bottom<=height)) {
    return {text,x,y,scaleX,scaleY:baseY,left,right,top,bottom,compressed:scaleX<base};
  }
  const fitted=fitMultiline([text],()=>metrics,width,height,height,base,align,baseY);
  return {...fitted.lines[0],scaleY:fitted.scaleY,compressed:true};
}
