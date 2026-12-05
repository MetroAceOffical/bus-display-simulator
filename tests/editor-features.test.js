import test from 'node:test';
import assert from 'node:assert/strict';
import {makeRegion, regionSize, resizeForSpacing, validateLayout, gridOffset, parseProject} from '../src/layout.js';
import {layoutLines, fitMultiline, fitSingleLine, clampTextOffset} from '../src/text-layout.js';
import {manualSignature} from '../src/manual-dots.js';
test('three bold levels survive project save and invalidate manual dot corrections',()=>{
 const region=makeRegion('weight'),project={version:1,width:200,height:200,regions:[region]};
 for(const level of ['0','1','2']){
  const changed={...region,boldLevel:level};
  assert.equal(parseProject(JSON.stringify({...project,regions:[changed]})).regions[0].boldLevel,level);
  assert.notEqual(manualSignature(changed),manualSignature(region));
 }
 assert.equal(validateLayout({...project,regions:[{...region,boldLevel:'3'}]}).ok,false);
});
test('automatic compression is optional, validated, preserved, and invalidates manual corrections',()=>{
 const region=makeRegion('fit');const project={version:1,width:200,height:200,regions:[region]};
 assert.ok(!region.autoFit);assert.equal(validateLayout(project).ok,true);
 const enabled={...region,autoFit:true};assert.equal(parseProject(JSON.stringify({...project,regions:[enabled]})).regions[0].autoFit,true);
 assert.notEqual(manualSignature(enabled),manualSignature(region));
 assert.equal(validateLayout({...project,regions:[{...region,autoFit:'yes'}]}).ok,false);
});
test('overflow preserves the requested scale for single and multiple lines',()=>{
 const metrics={width:60,actualBoundingBoxLeft:0,actualBoundingBoxRight:60,actualBoundingBoxAscent:12,actualBoundingBoxDescent:8};
 const single=fitSingleLine('wide',metrics,20,10,1.5,'left',2,false);
 assert.equal(single.scaleX,1.5);assert.equal(single.scaleY,2);assert.ok(single.right>20 && single.top<0);
 const multi=fitMultiline(['a','b'],()=>metrics,20,10,20,1.5,'left',2,false);
 assert.equal(multi.scaleY,2);assert.ok(multi.lines.every(line=>line.scaleX===1.5 && line.right>20));
});
test('vertical scaling changes height independently while fitting the region',()=>{
 const metrics={width:20,actualBoundingBoxLeft:0,actualBoundingBoxRight:20,actualBoundingBoxAscent:6,actualBoundingBoxDescent:4};
 const small=fitSingleLine('text',metrics,40,20,1,'center',0.5);
 assert.equal(small.scaleX,1);assert.equal(small.scaleY,0.5);
 const large=fitMultiline(['a','b'],()=>metrics,40,12,10,1,'center',2);
 assert.ok(large.scaleY<2);
 for(const line of large.lines){assert.ok(line.top>=-1e-9 && line.bottom<=12+1e-9);}
});
test('vertical scale validates and invalidates manual dot edits',()=>{
 const base=makeRegion('scale');const project={width:200,height:200,regions:[{...base,textScaleY:80}]};
 assert.equal(validateLayout(project).ok,true);
 assert.notEqual(manualSignature(base),manualSignature(project.regions[0]));
 project.regions[0].textScaleY=301;assert.equal(validateLayout(project).ok,false);
});
test('text offsets are constrained by actual lit cells, including thickening',()=>{
 const pixels=new Uint8ClampedArray(5*4*4);pixels[(1*5+1)*4+3]=255;pixels[(2*5+2)*4+3]=255;
 assert.deepEqual(clampTextOffset(pixels,5,4,-3,3,false),{x:-1,y:1});
 assert.deepEqual(clampTextOffset(pixels,5,4,3,-3,true),{x:1,y:-1});
 assert.deepEqual(clampTextOffset(new Uint8ClampedArray(16),2,2,3,-2,false),{x:0,y:0});
});
test('spacing change preserves the region boundary and fits whole columns',()=>{
 const r={...makeRegion('a'),cols:10,rows:4,dot:4,gapX:2,gapY:2};
 const before=regionSize(r), changed=resizeForSpacing(r,{gapX:4,gapY:3});
 assert.deepEqual(regionSize(changed),before);
 assert.equal(changed.cols,7);assert.equal(changed.rows,3);
 assert.ok(validateLayout({width:200,height:100,regions:[changed]}).ok);
});
test('spacing change refuses to fit a bead when the region is too small',()=>{
 const r={...makeRegion('a'),cols:1,rows:1,dot:4};
 assert.equal(resizeForSpacing(r,{dot:5}),null);
});
test('changing horizontal spacing does not alter the row count',()=>{
 const r={...makeRegion('a'),rows:2,boxHeight:100};
 assert.equal(resizeForSpacing(r,{gapX:4}).rows,2);
});
test('remaining space is distributed around the LED grid',()=>{
 const r={...makeRegion('a'),cols:2,rows:2,dot:1,gapX:3,gapY:3,boxWidth:13,boxHeight:13};
 assert.deepEqual(gridOffset(r),{x:4,y:4});
 assert.deepEqual(regionSize(r),{width:13,height:13});
});
test('odd remaining pixels keep dots aligned to the pixel grid',()=>{
 const r={...makeRegion('a'),cols:2,rows:2,dot:1,gapX:3,gapY:3,boxWidth:10,boxHeight:10};
 assert.deepEqual(gridOffset(r),{x:2,y:2});
});
test('explicit and automatic line breaks preserve empty lines and wrap text',()=>{
 const measure=s=>[...s].length;
 assert.deepEqual(layoutLines('ABCD\n\nEF',2,measure,true),['AB','CD','','EF']);
 assert.deepEqual(layoutLines('AB\nCD',1,measure,false),['AB','CD']);
});
test('two long lines fit the same region in both axes',()=>{
 const measure=()=>({width:48,actualBoundingBoxLeft:2,actualBoundingBoxRight:50,actualBoundingBoxAscent:13,actualBoundingBoxDescent:5});
 const result=fitMultiline(['first','second'],measure,32,16,18,1,'center');
 assert.ok(result.scaleY<1);
 for(const line of result.lines) {
   assert.ok(line.left>=-1e-9 && line.right<=32+1e-9);
   assert.ok(line.top>=-1e-9 && line.bottom<=16+1e-9);
 }
});
test('adjacent text lines use their ink bounds without extra vertical space',()=>{
 const measure=()=>({width:8,actualBoundingBoxLeft:0,actualBoundingBoxRight:8,actualBoundingBoxAscent:5,actualBoundingBoxDescent:3});
 const result=fitMultiline(['first','second'],measure,20,16,20,1,'center');
 assert.equal(result.scaleY,1);
 assert.ok(Math.abs(result.lines[0].bottom-result.lines[1].top)<1e-9);
});
test('explicit empty lines retain vertical space',()=>{
 const measure=s=>({width:5,actualBoundingBoxLeft:0,actualBoundingBoxRight:5,actualBoundingBoxAscent:s?4:0,actualBoundingBoxDescent:s?2:0});
 const result=fitMultiline(['a','','b'],measure,20,30,10,1,'center');
 assert.ok(result.lines[2].top-result.lines[0].bottom>=9.99);
});
test('oversized and overhanging single-line text fits all four sides',()=>{
 const metrics={width:60,actualBoundingBoxLeft:4,actualBoundingBoxRight:66,actualBoundingBoxAscent:22,actualBoundingBoxDescent:9};
 for(const align of ['left','center','right']){
   const line=fitSingleLine('text',metrics,32,12,1,align);
   assert.ok(line.left>=-1e-9 && line.right<=32+1e-9);
   assert.ok(line.top>=-1e-9 && line.bottom<=12+1e-9);
   assert.ok(line.compressed);
 }
});
test('a single line that already fits keeps the original placement',()=>{
 const metrics={width:20,actualBoundingBoxLeft:0,actualBoundingBoxRight:20,actualBoundingBoxAscent:6,actualBoundingBoxDescent:4};
 const line=fitSingleLine('ok',metrics,40,20,1,'center');
 assert.equal(line.x,10);assert.equal(line.y,10);assert.equal(line.scaleX,1);assert.equal(line.scaleY,1);assert.equal(line.compressed,false);
});
test('a single line with asymmetric font metrics uses available rows before clipping',()=>{
 const metrics={width:10,actualBoundingBoxLeft:0,actualBoundingBoxRight:10,actualBoundingBoxAscent:17,actualBoundingBoxDescent:12};
 const line=fitSingleLine('字体',metrics,40,32,1,'left',1,false);
 assert.ok(line.top>=0 && line.bottom<=32);
 assert.equal(line.scaleY,1);
});
test('font styles can round trip while old projects still validate',()=>{
 const base=makeRegion('styled');
 assert.equal(validateLayout({width:200,height:200,regions:[base]}).ok,true);
 assert.equal(validateLayout({width:200,height:200,regions:[{...base,bold:true,italic:true}]}).ok,true);
 assert.equal(validateLayout({width:200,height:200,regions:[{...base,bold:'yes'}]}).ok,false);
});
