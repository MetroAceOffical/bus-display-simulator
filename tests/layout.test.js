import test from 'node:test';
import assert from 'node:assert/strict';
import { regionSize, validateLayout, fitRegion, snapPosition, makePreset, makeTemplate, TEMPLATES, parseProject, makeRegion, duplicateRegion, copyRegionSettings, resizeFromCorner, pasteIntoSpace, sceneBounds, exportLayout, exportRegions } from '../src/layout.js';
test('export bounds include all regions and preserve their relative positions',()=>{
 const a={...makeRegion('a'),x:-20,y:30,cols:2,rows:2,dot:1,gapX:0,gapY:0};
 const b={...a,id:'b',x:10,y:34};
 const project={version:1,width:200,height:100,regions:[a,b]};
 const result=exportRegions(project);
 assert.equal(result.width,32);assert.equal(result.height,6);
 assert.deepEqual(result.regions.map(r=>[r.x,r.y]),[[0,0],[30,4]]);
 assert.deepEqual([project.regions[0].x,project.width],[-20,200]);
 assert.equal(exportRegions({...project,regions:[]}),null);
});
const r = {...makeRegion('a'), x:0, y:0, cols:10, rows:2, dot:4, gapX:2, gapY:2};
test('built-in templates are valid, distinct, and create independent projects', () => {
 assert.ok(TEMPLATES.length>=4);
 const projects=TEMPLATES.map(t=>makeTemplate(t.id));
 for(const p of projects){assert.equal(validateLayout(p).ok,true);assert.deepEqual(parseProject(JSON.stringify(p)),p);}
 assert.ok(new Set(projects.map(p=>JSON.stringify(p))).size>=4);
 const copy=makeTemplate(TEMPLATES[0].id);projects[0].regions[0].text='changed';assert.notEqual(copy.regions[0].text,'changed');
 assert.throws(()=>makeTemplate('unknown'));
});
test('dimensions count gaps only between dots', () => assert.deepEqual(regionSize(r), {width:58,height:10}));
test('touching edges are valid, overlap and boundary overflow are rejected', () => {
 const project={width:120,height:20,regions:[r,{...r,id:'b',x:58}]};
 assert.equal(validateLayout(project).ok,true);
 assert.equal(validateLayout({...project,regions:[r,{...r,id:'b',x:57}]}).reason,'overlap');
 assert.equal(validateLayout({...project,width:100}).reason,'bounds');
});
test('fit reduces rows and columns without changing bead size or gaps', () => {
 const fit=fitRegion({...r,x:0}, {width:50,height:6});
 assert.equal(fit.cols,8); assert.equal(fit.rows,1); assert.equal(fit.dot,4); assert.equal(fit.gapX,2);
});
test('snap aligns to nearby region edges or screen edges', () => {
 assert.deepEqual(snapPosition({...r,id:'b',dot:5,x:59,y:1}, {width:120,height:20,regions:[r]}, 3), {x:58,y:0});
});
test('preset is valid and import rejects invalid or overlapping data', () => {
 const preset=makePreset(); assert.equal(validateLayout(preset).ok,true);
 assert.deepEqual(parseProject(JSON.stringify(preset)),preset);
 assert.throws(()=>parseProject(JSON.stringify({...preset,regions:[preset.regions[0],preset.regions[0]]})));
 assert.throws(()=>parseProject('{}'));
});
test('FangZheng YaoTi projects validate and round trip', () => {
 const preset=makePreset();preset.regions[0].font='fzyaoti';
 assert.equal(validateLayout(preset).ok,true);
 assert.equal(parseProject(JSON.stringify(preset)).regions[0].font,'fzyaoti');
});
test('FangZheng MeiHei projects validate and round trip', () => {
 const preset=makePreset();preset.regions[0].font='fzmeihei';
 assert.equal(validateLayout(preset).ok,true);
 assert.equal(parseProject(JSON.stringify(preset)).regions[0].font,'fzmeihei');
});
test('all installed FangZheng pixel fonts validate and round trip',()=>{
 for(const font of ['fzpixel12','fzpixel15','fzpixel18','fzpixel24','fzpixelduoba']){
  const preset=makePreset();preset.regions[0].font=font;
  assert.equal(validateLayout(preset).ok,true,font);assert.equal(parseProject(JSON.stringify(preset)).regions[0].font,font);
 }
});
test('negative character spacing is preserved and out-of-range values are rejected', () => {
 const preset=makePreset();preset.regions[0].textSpacing=-4;
 assert.equal(parseProject(JSON.stringify(preset)).regions[0].textSpacing,-4);
 preset.regions[0].textSpacing=-4097;assert.equal(validateLayout(preset).ok,false);
});
test('duplicate keeps every setting and text while placing it to the right', () => {
 const source={...r,text:'original',name:'A',bold:true,boxWidth:60};
 const anchor={...r,id:'later',x:80,boxWidth:60};
 const copy=duplicateRegion(source,anchor,'new');
 assert.deepEqual(copy,{...source,id:'new',x:140,y:anchor.y});
 assert.equal(source.x,0);
});
test('pasting settings retains the target identity, coordinates and text', () => {
 const source={...r,text:'source',name:'copied',bold:true,wrap:true,boxWidth:60};
 const target={...makeRegion('b'),x:100,y:20,text:'target',italic:true};
 const result=copyRegionSettings(source,target);
 assert.deepEqual(result,{...source,id:'b',x:100,y:20,text:'target'});
 assert.equal(result.italic,undefined);
});
test('each corner resizes against its opposite corner',()=>{
 const original={...makeRegion('corner'),x:20,y:20,cols:4,rows:4};
 const right=original.x+regionSize(original).width,bottom=original.y+regionSize(original).height;
 for(const corner of ['nw','ne','sw','se']){
   const changed=resizeFromCorner(original,corner,corner.includes('w')?-6:6,corner.includes('n')?-6:6);
   assert.equal(changed.cols,5);assert.equal(changed.rows,5);
   assert.equal(corner.includes('w')?changed.x+regionSize(changed).width:changed.x,corner.includes('w')?right:original.x);
   assert.equal(corner.includes('n')?changed.y+regionSize(changed).height:changed.y,corner.includes('n')?bottom:original.y);
 }
});
test('corner dragging can extend beyond the top and left edges',()=>{
 const original={...makeRegion('corner'),x:0,y:0,cols:4,rows:4};
 const changed=resizeFromCorner(original,'nw',-6,-6);
 assert.equal(changed.x,-6);assert.equal(changed.y,-6);
});
test('paste finds nearby vacant space on the board before inserting',()=>{
 const a={...makeRegion('a'),cols:2,rows:2},b={...a,id:'b',x:30};
 const project={version:1,width:50,height:10,regions:[a,b]};
 const result=pasteIntoSpace(project,a,a,'new');
 assert.equal(result.mode,'space');assert.equal(result.project.regions[2].x,10);assert.equal(result.project.regions[1].x,30);
});
test('paste inserts to the right and pushes only colliding regions',()=>{
 const a={...makeRegion('a'),cols:2,rows:2},b={...a,id:'b',x:10},c={...a,id:'c',x:20},d={...a,id:'d',x:20,y:10};
 const project={version:1,width:30,height:10,regions:[a,b,c,d]};
 const result=pasteIntoSpace(project,a,a,'new');
 assert.equal(result.mode,'insert');assert.deepEqual(result.project.regions.map(r=>r.x),[0,20,30,20,10]);
 assert.equal(validateLayout(result.project,{allowOverflow:true}).ok,true);
 assert.deepEqual(sceneBounds(result.project),{left:0,top:0,right:40,bottom:20,width:40,height:20});
});
test('overflow can be retained or expanded on export',()=>{
 const a={...makeRegion('a'),x:-6,y:-4,cols:2,rows:2};
 const project={version:1,width:20,height:20,regions:[a]};
 assert.equal(validateLayout(project,{allowOverflow:true}).ok,true);
 assert.equal(validateLayout(project).reason,'bounds');
 assert.deepEqual(exportLayout(project,false),project);
 const expanded=exportLayout(project,true);
 assert.equal(expanded.width,26);assert.equal(expanded.height,24);assert.equal(expanded.regions[0].x,0);assert.equal(expanded.regions[0].y,0);
 assert.equal(project.regions[0].x,-6);
 assert.deepEqual(parseProject(JSON.stringify(project)),project);
});
test('insertion that exceeds the preview limit leaves the source untouched',()=>{
 const a={...makeRegion('a'),cols:4096,rows:1,dot:1,gapX:0,gapY:0};
 const project={version:1,width:4096,height:1,regions:[a]};
 assert.equal(pasteIntoSpace(project,a,a,'new').error,'limit');
 assert.equal(project.regions.length,1);assert.equal(project.regions[0].x,0);
});
