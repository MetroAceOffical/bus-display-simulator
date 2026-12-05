import { validateProgram } from './dynamic-program.js?v=v3-69';
import { validateBitmapFont } from './bitmap-font.js';

function visitRegions(program,visit) {
  if(program.kind==='bus-display-region-program'){for(const region of program.sources||[])visit(region);for(const part of program.segments)visit(part.region);return;}
  for(const state of program.states)for(const region of state.project.regions)visit(region);
  for(const clip of program.clips){for(const region of clip.project.regions)visit(region);for(const track of clip.tracks)for(const part of track.clips)visit(part.region);}
}
export function createProgramBundle(program,fonts) {
  if(!validateProgram(program).ok)throw new Error('动态节目格式无效');
  const used=new Set();let needsUserFont=false;
  visitRegions(program,region=>{if(region.bitmapFontId)used.add(region.bitmapFontId);if(region.font==='custom')needsUserFont=true;});
  const bitmapFonts=fonts.filter(font=>used.has(font.id) && validateBitmapFont(font));
  const missingBitmapFontIds=[...used].filter(id=>!bitmapFonts.some(font=>font.id===id));
  return {kind:'bus-display-program-bundle',version:1,program:structuredClone(program),bitmapFonts:structuredClone(bitmapFonts),missingBitmapFontIds,needsUserFont};
}
export function readProgramBundle(json,existingFonts=[]) {
  const bundle=JSON.parse(json);if(bundle?.kind!=='bus-display-program-bundle' || bundle.version!==1 || !validateProgram(bundle.program).ok || !Array.isArray(bundle.bitmapFonts) || !bundle.bitmapFonts.every(validateBitmapFont))throw new Error('动态节目文件无效');
  const seen=new Set(),mapping=new Map(),addedFonts=[],program=structuredClone(bundle.program);
  for(const original of bundle.bitmapFonts){
    if(seen.has(original.id))throw new Error('字库 ID 重复');seen.add(original.id);
    const existing=existingFonts.find(font=>font.id===original.id);
    if(existing && JSON.stringify(existing)===JSON.stringify(original))continue;
    const font=structuredClone(original);if(existing){font.id='bitmap-'+crypto.randomUUID();mapping.set(original.id,font.id);}
    addedFonts.push(font);
  }
  visitRegions(program,region=>{if(mapping.has(region.bitmapFontId))region.bitmapFontId=mapping.get(region.bitmapFontId);});
  const available=[...existingFonts,...addedFonts],missing=new Set();let needsUserFont=false;
  visitRegions(program,region=>{if(region.bitmapFontId && !available.some(font=>font.id===region.bitmapFontId))missing.add(region.bitmapFontId);if(region.font==='custom')needsUserFont=true;});
  return {program,addedFonts,missingBitmapFontIds:[...missing],needsUserFont};
}
