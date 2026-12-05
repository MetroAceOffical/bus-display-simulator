import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeNewProject} from '../src/layout.js';
import {createProgram,addState} from '../src/dynamic-program.js';
import {createProgramBundle,readProgramBundle} from '../src/dynamic-bundle.js';

const font={id:'f1',name:'用户字库',glyphs:{'0':{width:2,height:2,rows:['11','10']}}};
test('打包包括未加入时间线的状态所用字库，并提示缺失字体',()=>{
  const p=createProgram(makeNewProject()),state=addState(p,p.states[0].project,'未使用');state.project.regions[0].bitmapFontId='f1';state.project.regions[0].font='custom';
  const bundle=createProgramBundle(p,[font]);assert.equal(bundle.bitmapFonts.length,1);assert.equal(bundle.needsUserFont,true);assert.deepEqual(bundle.missingBitmapFontIds,[]);
  assert.deepEqual(createProgramBundle(p,[]).missingBitmapFontIds,['f1']);
});
test('导入遇到同 ID 不同字库时保留两个字库及其独立引用',()=>{
  const p=createProgram(makeNewProject());p.states[0].project.regions[0].bitmapFontId='f1';
  const bundle=createProgramBundle(p,[font]),existing={...font,glyphs:{'0':{width:2,height:2,rows:['00','01']}}};
  const result=readProgramBundle(JSON.stringify(bundle),[existing]);
  assert.equal(result.addedFonts.length,1);assert.notEqual(result.addedFonts[0].id,'f1');
  assert.equal(result.program.states[0].project.regions[0].bitmapFontId,result.addedFonts[0].id);assert.deepEqual(existing.glyphs['0'].rows,['00','01']);
});
