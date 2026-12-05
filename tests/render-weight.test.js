import test from 'node:test';
import assert from 'node:assert/strict';
import {makeRegion} from '../src/layout.js';
import {renderProject} from '../src/render-project.js';

test('weight levels control the actual rendered dots and retain legacy appearance',()=>{
 const original=globalThis.document;
 let selectedFont='';
 globalThis.document={createElement:()=>({width:0,height:0,getContext(){
  const mask=this;
  return {set font(value){selectedFont=value;},set textBaseline(v){},set fillStyle(v){},save(){},restore(){},beginPath(){},rect(){},clip(){},translate(){},scale(){},fillText(){},measureText(){return {width:1,actualBoundingBoxLeft:0,actualBoundingBoxRight:1,actualBoundingBoxAscent:1,actualBoundingBoxDescent:0};},getImageData(){const data=new Uint8ClampedArray(mask.width*mask.height*4);data[(2*mask.width+2)*4+3]=255;return {data};}};
 }})};
 const canvas={width:0,height:0,getContext(){return {set fillStyle(v){},clearRect(){},fillRect(){}};}};
 const region={...makeRegion('a'),cols:6,rows:6,dot:1,gapX:0,gapY:0,size:3,text:'A'};
 function draw(properties){const states=new Map();renderProject(canvas,{width:6,height:6,regions:[{...region,...properties}]},[],new Map(),states);return {dots:[...states.get('a')],font:selectedFont};}
 try{
  const plain=draw({boldLevel:'0'}),mild=draw({boldLevel:'1'}),strong=draw({boldLevel:'2'});
  assert.equal(plain.dots.reduce((a,b)=>a+b,0),1);
  assert.equal(mild.dots.reduce((a,b)=>a+b,0),2);
  assert.equal(strong.dots.reduce((a,b)=>a+b,0),2);
  assert.ok(!plain.font.includes('bold'));assert.ok(!mild.font.includes('bold'));assert.ok(strong.font.includes('bold'));
  assert.deepEqual(draw({bold:false}).dots,mild.dots);
  assert.deepEqual(draw({route:true,bold:false}).dots,plain.dots);
 } finally {globalThis.document=original;}
});
