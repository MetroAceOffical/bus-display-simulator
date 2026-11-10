export function validateBitmapFont(font) {
  if(!font || typeof font.id!=='string' || !font.id || font.id.length>100 || typeof font.name!=='string' || !font.name.trim() || font.name.length>80 || !font.glyphs || typeof font.glyphs!=='object' || Array.isArray(font.glyphs) || Object.keys(font.glyphs).length>512)return false;
  return Object.entries(font.glyphs).every(([char,g])=>[...char].length===1 && !/[\r\n\s]/u.test(char) && g && Number.isInteger(g.width) && Number.isInteger(g.height) && g.width>=1 && g.width<=64 && g.height>=1 && g.height<=64 && Array.isArray(g.rows) && g.rows.length===g.height && g.rows.every(row=>typeof row==='string' && row.length===g.width && /^[01]+$/.test(row)));
}
export function resizeGlyph(glyph,width,height) {
  return {width,height,rows:Array.from({length:height},(_,y)=>(glyph?.rows[y]||'').slice(0,width).padEnd(width,'0'))};
}
export function flipGlyph(glyph,direction) {
  return {...glyph,rows:direction==='horizontal'?glyph.rows.map(row=>[...row].reverse().join('')):[...glyph.rows].reverse()};
}
export function translateGlyph(glyph,dx,dy) {
  const rows=Array.from({length:glyph.height},()=>Array(glyph.width).fill('0'));
  for(let y=0;y<glyph.height;y++)for(let x=0;x<glyph.width;x++)if(glyph.rows[y][x]==='1') {
    const nx=x+dx,ny=y+dy;if(nx<0 || ny<0 || nx>=glyph.width || ny>=glyph.height)return null;
    rows[ny][nx]='1';
  }
  return {...glyph,rows:rows.map(row=>row.join(''))};
}
export function measureBitmapText(text,font,size,fallback,spacing=Math.max(1,size/8),scaleX=1,scaleY=1) {
  const chars=[...text], space=spacing;let width=0,left=0,right=0,ascent=0,descent=0;
  for(const [i,char] of chars.entries()) {
    const glyph=font.glyphs[char];
    const metric=glyph?null:fallback(char),advance=glyph?glyph.width*size/glyph.height:metric.width*scaleX;
    left=Math.min(left,width-(metric?.actualBoundingBoxLeft||0)*scaleX);right=Math.max(right,width+(glyph?advance:(metric.actualBoundingBoxRight??metric.width)*scaleX));
    ascent=Math.max(ascent,glyph?size/2:(metric.actualBoundingBoxAscent||0)*scaleY);descent=Math.max(descent,glyph?size/2:(metric.actualBoundingBoxDescent||0)*scaleY);
    width+=advance;
    if(i<chars.length-1)width+=space;
  }
  return {width:Math.max(0,width),actualBoundingBoxLeft:-left,actualBoundingBoxRight:right,actualBoundingBoxAscent:ascent,actualBoundingBoxDescent:descent};
}
export function drawBitmapText(ctx,text,font,size,spacing=Math.max(1,size/8),scaleX=1,scaleY=1) {
  const chars=[...text], space=spacing;let x=0;
  for(const [i,char] of chars.entries()) {
    const glyph=font.glyphs[char];
    if(glyph){const scale=size/glyph.height;for(let y=0;y<glyph.height;y++)for(let col=0;col<glyph.width;col++)if(glyph.rows[y][col]==='1')ctx.fillRect(x+col*scale,-size/2+y*scale,scale,scale);x+=glyph.width*scale;}
    else {ctx.save();ctx.translate(x,0);ctx.scale(scaleX,scaleY);ctx.fillText(char,0,0);ctx.restore();x+=ctx.measureText(char).width*scaleX;}
    if(i<chars.length-1)x+=space;
  }
}
