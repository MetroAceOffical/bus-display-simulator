export function scrollOffset(motion,ink,viewport) {
  const horizontal=motion.direction==='left' || motion.direction==='right',forward=motion.direction==='right' || motion.direction==='down';
  const low=horizontal?ink.left:ink.top,high=horizontal?ink.right:ink.bottom,extent=horizontal?viewport.width:viewport.height;
  const outside=forward?-high:extent-low,start=motion.entry==='outside'?outside:0;
  const finish=forward?extent-low:-high,initialDistance=Math.max(0,Math.ceil(Math.abs(finish-start)));
  const loopDistance=Math.max(1,Math.ceil(Math.abs(finish-outside))),steps=Math.max(0,Math.floor(motion.elapsed*motion.speed+1e-9));
  const origin=motion.repeat && steps>=initialDistance?outside:start;
  const travel=motion.repeat && steps>=initialDistance?(steps-initialDistance)%loopDistance:Math.min(steps,initialDistance);
  const value=Math.round(origin)+(forward?travel:-travel);
  return horizontal?{x:value,y:0}:{x:0,y:value};
}
