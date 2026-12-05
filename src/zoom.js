export function rulerMarks(count, dot, gap, offset=0) {
  const marks=[];
  for(let n=5;n<=count;n+=5)marks.push({number:n,position:offset+(n-1)*(dot+gap)+dot/2});
  return marks;
}
export function clampZoom(value,min,max) { return Math.max(min,Math.min(max,value)); }
