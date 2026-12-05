const resetFields=['text','font','bitmapFontId','size','textScaleX','textScaleY','textSpacing','bitmapSpacing','bold','boldLevel','autoFit','italic','wrap','route','fit','cols','rows','dot','gapX','gapY','shape','boxWidth','boxHeight'];
export function manualSignature(region, bitmapFont=null) {
  const glyphs=bitmapFont ? [...new Set(region.text || '')].map(char=>[char,bitmapFont.glyphs?.[char]??null]) : null;
  return JSON.stringify([resetFields.map(key=>region[key]??null),glyphs]);
}
export function hitDot(r,px,py) {
  const gridWidth=r.cols*r.dot+(r.cols-1)*r.gapX,gridHeight=r.rows*r.dot+(r.rows-1)*r.gapY;
  const ox=Math.floor(((r.boxWidth??gridWidth)-gridWidth)/2),oy=Math.floor(((r.boxHeight??gridHeight)-gridHeight)/2);
  const dx=px-r.x-ox,dy=py-r.y-oy;if(dx<0||dy<0)return null;
  const x=Math.floor(dx/(r.dot+r.gapX)),y=Math.floor(dy/(r.dot+r.gapY));
  if(x>=r.cols||y>=r.rows||dx-x*(r.dot+r.gapX)>=r.dot||dy-y*(r.dot+r.gapY)>=r.dot)return null;
  return {x,y,index:y*r.cols+x};
}
