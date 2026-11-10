import test from 'node:test';
import assert from 'node:assert/strict';
import {validateBitmapFont, resizeGlyph, measureBitmapText, flipGlyph, translateGlyph} from '../src/bitmap-font.js';
import {fitSingleLine, measureSpacedText} from '../src/text-layout.js';

test('negative character spacing keeps accurate text bounds',()=>{
 const measure=()=>({width:6,actualBoundingBoxLeft:0,actualBoundingBoxRight:6,actualBoundingBoxAscent:4,actualBoundingBoxDescent:1});
 const metrics=measureSpacedText('ABC',measure,-2);
 assert.equal(metrics.width,14);assert.equal(metrics.actualBoundingBoxRight,14);
 const reverse=measureSpacedText('AB',measure,-9);
 assert.equal(reverse.actualBoundingBoxLeft,3);assert.equal(reverse.actualBoundingBoxRight,6);
 const fit=fitSingleLine('AB',reverse,10,10,1,'left');assert.ok(fit.left>=0 && fit.right<=10);
 const font={glyphs:{A:{width:6,height:2,rows:['111111','000000']}}};
 const bitmap=measureBitmapText('AA',font,2,measure,-9);
 assert.equal(bitmap.actualBoundingBoxLeft,3);assert.equal(bitmap.actualBoundingBoxRight,6);
});

test('horizontal text scale retains independent height and respects region width',()=>{
 const metrics={width:20,actualBoundingBoxLeft:0,actualBoundingBoxRight:20,actualBoundingBoxAscent:4,actualBoundingBoxDescent:4};
 const full=fitSingleLine('text',metrics,100,10,1,'left');
 const compressed=fitSingleLine('text',metrics,100,10,.5,'left');
 assert.equal(full.right-full.left,20);assert.equal(compressed.right-compressed.left,10);
 assert.equal(compressed.bottom-compressed.top,full.bottom-full.top);
 assert.ok(fitSingleLine('text',metrics,5,10,1.5,'left').right<=5);
});

test('translate shifts all lit cells together and blocks clipping at the edge',()=>{
 const glyph={width:4,height:3,rows:['0000','0110','0000']};
 assert.deepEqual(translateGlyph(glyph,1,0).rows,['0000','0011','0000']);
 assert.deepEqual(translateGlyph(glyph,0,-1).rows,['0110','0000','0000']);
 assert.deepEqual(translateGlyph(glyph,0,1).rows,['0000','0000','0110']);
 assert.deepEqual(translateGlyph(glyph,-1,0).rows,['0000','1100','0000']);
 assert.equal(translateGlyph({width:2,height:1,rows:['01']},1,0),null);
 assert.deepEqual(glyph.rows,['0000','0110','0000']);
});

test('flip reflects glyph cells while keeping its dimensions and source intact',()=>{
 const glyph={width:3,height:2,rows:['100','110']};
 assert.deepEqual(flipGlyph(glyph,'horizontal'),{width:3,height:2,rows:['001','011']});
 assert.deepEqual(flipGlyph(glyph,'vertical'),{width:3,height:2,rows:['110','100']});
 assert.deepEqual(flipGlyph(flipGlyph(glyph,'horizontal'),'vertical').rows,['011','001']);
 assert.deepEqual(glyph.rows,['100','110']);
});

test('bitmap glyphs validate and retain cells when resized',()=>{
 const glyph={width:2,height:2,rows:['10','01']};
 const font={id:'one',name:'数字',glyphs:{'0':glyph,'→':glyph}};
 assert.equal(validateBitmapFont(font),true);
 assert.deepEqual(resizeGlyph(glyph,3,2).rows,['100','010']);
 assert.equal(validateBitmapFont({...font,glyphs:{'→':{...glyph,rows:['1','01']}}}),false);
 assert.equal(validateBitmapFont({...font,glyphs:{'AB':glyph}}),false);
});
test('bitmap text measures mixed custom and fallback characters',()=>{
 const font={glyphs:{'0':{width:2,height:4,rows:['11','10','10','11']}}};
 const metrics=measureBitmapText('0中',font,8,()=>({width:6}));
 assert.equal(metrics.width,11);
 assert.equal(metrics.actualBoundingBoxAscent,4);
 assert.equal(measureBitmapText('0中',font,8,()=>({width:6}),0).width,10);
 assert.equal(measureBitmapText('0中',font,8,()=>({width:6}),3).width,13);
});
test('mixed bitmap text scales only fallback glyphs',()=>{
 const font={glyphs:{'0':{width:2,height:4,rows:['11','10','10','11']}}};
 const fallback=()=>({width:6,actualBoundingBoxRight:6,actualBoundingBoxAscent:3,actualBoundingBoxDescent:2});
 const normal=measureBitmapText('0中',font,8,fallback,0);
 const scaled=measureBitmapText('0中',font,8,fallback,0,0.5,2);
 assert.equal(normal.width,10);assert.equal(scaled.width,7);assert.equal(scaled.actualBoundingBoxAscent,6);
});
