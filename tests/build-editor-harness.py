from pathlib import Path
import re
import sys
model=Path('src/model.js').read_text(encoding='utf8').replace('export ', '')
layout='\n'.join(Path('src/layout.js').read_text(encoding='utf8').splitlines()[1:]).replace('export ', '')
text_layout=Path('src/text-layout.js').read_text(encoding='utf8').replace('export ', '')
bitmap_font=Path('src/bitmap-font.js').read_text(encoding='utf8').replace('export ', '')
manual_dots=Path('src/manual-dots.js').read_text(encoding='utf8').replace('export ', '')
renderer='\n'.join(line for line in Path('src/render-project.js').read_text(encoding='utf8').splitlines() if not line.startswith('import ')).replace('export ', '')
zoom=Path('src/zoom.js').read_text(encoding='utf8').replace('export ', '')
output_settings=Path('src/output-settings.js').read_text(encoding='utf8').replace('export ', '')
administrative_divisions=Path('src/administrative-divisions.js').read_text(encoding='utf8').replace('export ', '')
map_outlines=Path('src/map-outlines.js').read_text(encoding='utf8').replace('export ', '')
app='\n'.join(line for line in Path('src/app.js').read_text(encoding='utf8').splitlines() if not line.startswith('import '))
isolation="""
const localStorage=(()=>{const data=new Map();return {getItem:key=>data.has(key)?data.get(key):null,setItem:(key,value)=>data.set(key,String(value)),removeItem:key=>data.delete(key)};})();
const indexedDB={open(){throw new Error('隔离测试不访问持久存储');}};
"""
check=r"""
async function runChecks(){
const checks={};
const meiheiFaces=await document.fonts.load('16px "DisplayBundledMeiHei"');
checks.meiheiBundled=meiheiFaces.length>0 && meiheiFaces[0].status==='loaded';
const meiheiReference=new FontFace('MeiHeiReference','url("../assets/fonts/FZMHJW.TTF")');await meiheiReference.load();document.fonts.add(meiheiReference);
let fontTest=document.createElement('canvas');fontTest.width=420;fontTest.height=80;let fontCtx=fontTest.getContext('2d');
const fontSample=name=>{fontCtx.clearRect(0,0,420,80);fontCtx.font=`48px "${name}"`;fontCtx.fillText('土桥东站杨庄',0,55);return fontTest.toDataURL();};
checks.meiheiExactFile=fontSample('DisplayBundledMeiHei')===fontSample('MeiHeiReference');
const pixelFiles={fzpixel12:'FZXIANGSU12.TTF',fzpixel15:'FZXIANGSU15.TTF',fzpixel18:'FZXIANGSU18.TTF',fzpixel24:'FZXIANGSU24.TTF',fzpixelduoba:'FZSJ-DUOBAXST.TTF'};
checks.pixelFontsExact=true;
for(const [id,file] of Object.entries(pixelFiles)){const family=pixelFonts[id][0],faces=await document.fonts.load(`48px "${family}"`);const reference=new FontFace('Reference'+id,`url("../assets/fonts/${file}")`);await reference.load();document.fonts.add(reference);checks.pixelFontsExact=checks.pixelFontsExact && faces.length>0 && faces[0].status==='loaded' && fontSample(family)===fontSample('Reference'+id) && fontSample(family)!==fontSample('Arial');}
const resetForTest=()=>useTemplate('124');
checks.preset=project.width===1376 && project.regions.length===5 && canvas.width===1376 && canvas.height===224;
let initialTheme=document.documentElement.dataset.theme;document.querySelector('#theme-toggle').click();checks.themeSwitch=document.documentElement.dataset.theme!==initialTheme && localStorage.getItem('bus-display-theme')===document.documentElement.dataset.theme;document.querySelector('#theme-toggle').click();
let specimenHeight=document.querySelector('.text-style-preview-sample').getBoundingClientRect().height;
let specimenSize=document.querySelector('[data-key="size"]');specimenSize.value='14';specimenSize.dispatchEvent(new Event('change',{bubbles:true}));checks.specimenSizeChanges=document.querySelector('.text-style-preview-sample').getBoundingClientRect().height<specimenHeight;
let specimenBefore=document.querySelector('.text-style-preview-sample').getBoundingClientRect().width;let specimenGap=document.querySelector('[data-key="textSpacing"]');specimenGap.value='4';specimenGap.dispatchEvent(new Event('change',{bubbles:true}));checks.specimenSpacingChanges=document.querySelector('.text-style-preview-sample').getBoundingClientRect().width>specimenBefore;useTemplate('124');
const specimenPosition=()=>{const sample=document.querySelector('.text-style-preview-sample').getBoundingClientRect(),frame=document.querySelector('.text-style-preview-frame').getBoundingClientRect();return {x:sample.left-frame.left,y:sample.top-frame.top};};
const setSpecimen=(key,value)=>{const input=document.querySelector(`[data-key="${key}"]`);input.value=value;input.dispatchEvent(new Event('change',{bubbles:true}));};
setSpecimen('textOffsetX',0);setSpecimen('textOffsetY',0);
setSpecimen('align','left');const specimenLeft=specimenPosition().x;setSpecimen('align','center');const specimenCenter=specimenPosition().x;setSpecimen('align','right');const specimenRight=specimenPosition().x;
checks.specimenAlignment=specimenLeft<specimenCenter && specimenCenter<specimenRight;
setSpecimen('align','center');let specimenStart=specimenPosition();setSpecimen('textOffsetX',2);let specimenRightOffset=specimenPosition();setSpecimen('textOffsetY',2);let specimenDownOffset=specimenPosition();checks.specimenOffsets=specimenRightOffset.x>specimenStart.x && specimenDownOffset.y>specimenRightOffset.y;
const themeBefore=document.querySelector('.text-style-preview-sample canvas').toDataURL();document.querySelector('#theme-toggle').click();checks.specimenTheme=document.querySelector('.text-style-preview-sample canvas').toDataURL()!==themeBefore;document.querySelector('#theme-toggle').click();useTemplate('124');
checks.fontPickers=!!document.querySelector('#region-editor .font-picker') && !!document.querySelector('#global-editor .font-picker');
let picker=document.querySelector('#region-editor .font-picker');picker.querySelector('summary').click();let option=[...picker.querySelectorAll('.font-picker-option')].find(b=>b.textContent.includes('黑体 / 无衬线'));option.click();checks.fontPickerApplies=current().font==='hei' && document.querySelector('.text-style-preview-sample').style.fontFamily.includes('SimHei');useTemplate('124');
checks.workspaceStartsVisible=!document.querySelector('#template-gallery').open && document.querySelector('.preview-card').getBoundingClientRect().height>0;

let panSnapshot=JSON.stringify(project),panBox=overlay.querySelector('.region-box');
previewWrap.setPointerCapture=()=>{};previewWrap.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'mouse',pointerId:901,button:0,clientX:100,clientY:100,bubbles:true,cancelable:true}));previewWrap.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',pointerId:901,clientX:150,clientY:125,bubbles:true,cancelable:true}));previewWrap.dispatchEvent(new PointerEvent('pointerup',{pointerType:'mouse',pointerId:901,clientX:150,clientY:125,bubbles:true,cancelable:true}));
checks.panPreview=stage.style.translate==='50px 25px' && JSON.stringify(project)===panSnapshot;
document.querySelector('#preview-zoom-reset').click();checks.panReset=panX===0 && panY===0;let trackpadBefore=previewZoom;previewWrap.dispatchEvent(new WheelEvent('wheel',{deltaY:-80,ctrlKey:true,clientX:200,clientY:100,bubbles:true,cancelable:true}));checks.trackpadZoom=previewZoom>trackpadBefore;document.querySelector('#preview-zoom-reset').click();

document.querySelector('#open-templates').click();document.querySelector('#template-create').click();checks.sidebarSaveTemplateButton=document.querySelector('#template-save-dialog').open && document.querySelector('#template-save-title').textContent==='保存为新模板';document.querySelector('#template-save-cancel').click();document.querySelector('#close-templates').click();
document.querySelector('#open-templates').click();checks.templateGalleryOpens=document.querySelector('#template-gallery').open;const templateList=document.querySelector('#template-list');checks.templateListScrollable=getComputedStyle(templateList).overflowY==='auto' && templateList.scrollHeight>templateList.clientHeight;let filterTop=document.querySelector('.template-tools').getBoundingClientRect().top;templateList.scrollTop=80;checks.templateFiltersFixed=Math.abs(document.querySelector('.template-tools').getBoundingClientRect().top-filterTop)<1;let oldListScroll=templateList.scrollTop;[...document.querySelectorAll('.template-card')].find(card=>card.textContent.includes(TEMPLATES[1].name)).click();checks.templateListScrollRetained=oldListScroll>0 && templateList.scrollTop===oldListScroll;templateList.scrollTop=0;
manualDots.set(selected,new Map([[0,true]]));manualSignatures.set(selected,signatureFor(current()));[...document.querySelectorAll('.template-card')].find(card=>card.textContent.includes(TEMPLATES[1].name)).click();document.querySelector('#template-use').click();checks.templateManualWarning=document.querySelector('#template-dialog').open && document.querySelector('#template-message').textContent.includes('逐灯修正');document.querySelector('#template-dialog [value="cancel"]').click();manualDots.clear();manualSignatures.clear();
checks.templateGallery=document.querySelectorAll('.template-card').length===TEMPLATES.length && !!document.querySelector('#quick-export');
[...document.querySelectorAll('.template-card')].find(card=>card.textContent.includes(TEMPLATES[1].name)).click();
checks.templatePreviewDoesNotSwitch=project.width===1376 && document.querySelector('#template-detail-name').textContent.includes('线路号');
document.querySelector('#template-use').click();
checks.templateDirect=project.width===768 && project.regions.length===2 && !document.querySelector('#template-dialog').open && !document.querySelector('#template-gallery').open;
document.querySelector('#open-templates').click();
project.regions[0].text='未保存的修改';
[...document.querySelectorAll('.template-card')].find(card=>card.textContent.includes(TEMPLATES[2].name)).click();document.querySelector('#template-use').click();
checks.templateWarning=document.querySelector('#template-dialog').open && project.regions[0].text==='未保存的修改';
document.querySelector('#template-dialog [value="cancel"]').click();
checks.templateCancel=!document.querySelector('#template-dialog').open && project.regions[0].text==='未保存的修改';
[...document.querySelectorAll('.template-card')].find(card=>card.textContent.includes(TEMPLATES[2].name)).click();document.querySelector('#template-use').click();document.querySelector('#template-dialog [value="apply"]').click();
checks.templateApply=project.height===144 && project.regions[0].id==='upper';
checks.templateConfirmReturnsToEditor=!document.querySelector('#template-gallery').open;
document.querySelector('#open-templates').click();
document.querySelector('#template-create').click();checks.templateMapInitial=document.querySelector('#template-region-map').getAttribute('viewBox')==='70 -68 70 58';fillTemplateLocations('旧省','旧市');checks.templateLegacyLocation=document.querySelector('#template-province').value==='旧省' && document.querySelector('#template-city').value==='旧市';document.querySelector('#template-name').value='测试自定义';document.querySelector('#template-description').value='测试';document.querySelector('#template-province').value='江苏省';document.querySelector('#template-province').dispatchEvent(new Event('change'));checks.templateProvinceMap=document.querySelector('#template-region-map .map-province.selected') && document.querySelector('#template-region-map').getAttribute('viewBox')!=='70 -68 70 58';checks.templateCountyCities=['常州市 · 金坛区','苏州市 · 张家港市','苏州市 · 太仓市','苏州市 · 昆山市'].every(name=>[...document.querySelector('#template-city').options].some(option=>option.value===name));checks.templateProvinceCoverage=document.querySelector('#template-province').options.length>=35;document.querySelector('#template-city').value='苏州市 · 昆山市';document.querySelector('#template-city').dispatchEvent(new Event('change'));checks.templateCountyMap=document.querySelector('#template-map-note').textContent.includes('所属地级市');document.querySelector('#template-city').value='无锡市';document.querySelector('#template-company').value='测试公交';document.querySelector('#template-vehicle').value='测试车型';document.querySelector('#template-routes').value='88路';document.querySelector('#template-position').value='侧屏';
document.querySelector('#template-city').dispatchEvent(new Event('change'));checks.templateMapCity=document.querySelector('#template-region-map .map-city.selected') && document.querySelector('#template-map-caption').textContent.includes('无锡市');document.querySelector('#template-position').dispatchEvent(new Event('change'));checks.templateBusPosition=document.querySelector('.bus-display.selected')?.dataset.position==='侧屏';
const logoTransfer=new DataTransfer();logoTransfer.items.add(new File([Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgQIA60e6kgAAAABJRU5ErkJggg=='),c=>c.charCodeAt(0))],'logo.png',{type:'image/png'}));document.querySelector('#template-logo-file').files=logoTransfer.files;document.querySelector('#template-logo-file').dispatchEvent(new Event('change',{bubbles:true}));for(let i=0;i<30 && !templateLogoDraft;i++)await new Promise(resolve=>setTimeout(resolve,20));document.querySelector('#template-save-form').requestSubmit();
checks.templateCreate=templateLibrary.custom.some(t=>t.name==='测试自定义') && activeTemplate.startsWith('custom-');
checks.templatePersist=loadTemplateLibrary().custom.some(t=>t.name==='测试自定义');
const savedTemplateLibrary=localStorage.getItem(TEMPLATE_STORAGE);localStorage.setItem(TEMPLATE_STORAGE,JSON.stringify({custom:[{id:'custom-legacy',name:'旧模板',description:'',project:clone(project)}]}));checks.legacyTemplateLoaded=loadTemplateLibrary().custom.some(t=>t.id==='custom-legacy');localStorage.setItem(TEMPLATE_STORAGE,savedTemplateLibrary);
checks.templateMetadata=templateLibrary.custom.some(t=>t.province==='江苏省' && t.city==='无锡市' && t.company==='测试公交' && t.vehicle==='测试车型' && t.routes==='88路' && t.position==='侧屏' && validTemplateLogo(t.logo));
const savedCompanyLogo=templateLibrary.custom.find(t=>t.name==='测试自定义').logo;checks.companyLogoStored=Array.isArray(readTemplatePresets().companyLogos) && readTemplatePresets().companyLogos.some(entry=>entry.name==='测试公交' && entry.logo===savedCompanyLogo);const logoPresetsSnapshot=clone(templatePresets);templatePresets.companyLogos=[];checks.companyLogoLegacy=companyLogoFor('测试公交')===savedCompanyLogo;templatePresets=logoPresetsSnapshot;document.querySelector('#template-create').click();const autoLogoPicker=document.querySelector('[data-preset-picker="company"]');autoLogoPicker.open=true;await new Promise(resolve=>setTimeout(resolve,0));[...autoLogoPicker.querySelectorAll('.template-picker-list button')].find(button=>button.textContent==='测试公交').click();document.querySelector('#template-logo-remove').click();[...autoLogoPicker.querySelectorAll('.template-picker-list button')].find(button=>button.textContent==='测试公交').click();checks.companyLogoAutofill=templateLogoDraft===savedCompanyLogo && !document.querySelector('#template-logo-preview').hidden;document.querySelector('#template-save-cancel').click();

const provinceFilter=document.querySelector('#template-province-filter'),cityFilter=document.querySelector('#template-city-filter');provinceFilter.value='江苏省';provinceFilter.dispatchEvent(new Event('change'));cityFilter.value='无锡市';cityFilter.dispatchEvent(new Event('change'));checks.templateLocationFilter=document.querySelectorAll('.template-card').length===1 && document.querySelector('.template-card').textContent.includes('测试自定义');
const companyFilter=document.querySelector('#template-company-filter');checks.companyFilterExists=!!companyFilter;checks.templateGroupExists=!!document.querySelector('.template-group-header');checks.templateGroupFramed=document.querySelector('.template-group')?.tagName==='FIELDSET' && !!document.querySelector('.template-group > legend .template-group-header');if(companyFilter){companyFilter.value='测试公交';companyFilter.dispatchEvent(new Event('change'));checks.templateCompanyFilter=document.querySelectorAll('.template-card').length===1 && document.querySelector('.template-group-header').textContent.includes('测试公交');checks.templateGroupLogo=!!document.querySelector('.template-group-header img');}
document.querySelector('.template-card').click();checks.templateDetails=document.querySelector('#template-detail-fields').textContent.includes('测试公交') && document.querySelector('#template-detail-fields').textContent.includes('测试车型') && !document.querySelector('#template-detail-logo-wrap').hidden;
document.querySelector('#template-edit-details').click();document.querySelector('#template-company').value='更新公交';document.querySelector('#template-save-form').requestSubmit();checks.templateEditDetails=templateLibrary.custom.some(t=>t.company==='更新公交' && t.routes==='88路' && validTemplateLogo(t.logo));
checks.templatePresetsAutoSaved=readTemplatePresets().company.includes('测试公交') && readTemplatePresets().vehicle.includes('测试车型') && readTemplatePresets().routes.includes('88路');
document.querySelector('#template-edit-details').click();const routePicker=document.querySelector('[data-preset-picker="routes"]');routePicker.open=true;await new Promise(resolve=>setTimeout(resolve,0));const routeSearch=routePicker.querySelector('.template-picker-search');routeSearch.value='美丽江宁1号线';routePicker.querySelector('.template-picker-create').click();routeSearch.value='美丽江宁2号线';routePicker.querySelector('.template-picker-create').click();checks.routeMultiCreate=document.querySelector('#template-routes').value.includes('美丽江宁1号线') && document.querySelector('#template-routes').value.includes('美丽江宁2号线') && readTemplatePresets().routes.includes('美丽江宁1号线');routeSearch.value='美丽';routeSearch.dispatchEvent(new Event('input'));checks.routeFuzzySearch=routePicker.querySelectorAll('.template-picker-list button').length===2;routePicker.querySelector('.template-picker-search-button').click();checks.routeSearchButton=routePicker.querySelector('.template-picker-status').textContent.includes('2') && !!routePicker.querySelector('.template-picker-search-button svg');routePicker.querySelector('.template-picker-delete').click();[...routePicker.querySelectorAll('.template-picker-list button')].find(button=>button.textContent==='美丽江宁1号线').click();checks.routePickerStaysOpen=routePicker.open;checks.routeDelete=!readTemplatePresets().routes.includes('美丽江宁1号线') && !document.querySelector('#template-routes').value.includes('美丽江宁1号线') && templateLibrary.custom.some(t=>t.routes==='88路');const vehiclePicker=document.querySelector('[data-preset-picker="vehicle"]');vehiclePicker.open=true;await new Promise(resolve=>setTimeout(resolve,0));const vehicleSearch=vehiclePicker.querySelector('.template-picker-search');vehicleSearch.value='车辆A';vehiclePicker.querySelector('.template-picker-create').click();vehicleSearch.value='车辆B';vehiclePicker.querySelector('.template-picker-create').click();checks.vehicleMultiCreate=document.querySelector('#template-vehicle').value.includes('车辆A') && document.querySelector('#template-vehicle').value.includes('车辆B');vehicleSearch.value='车辆';vehicleSearch.dispatchEvent(new Event('input'));checks.vehicleSearch=vehiclePicker.querySelectorAll('.template-picker-list button').length===2;vehiclePicker.querySelector('.template-picker-search-button').click();checks.vehicleSearchButton=vehiclePicker.querySelector('.template-picker-status').textContent.includes('2') && vehiclePicker.querySelector('.template-picker-delete').getAttribute('aria-label')==='删除预设';vehiclePicker.querySelector('.template-picker-delete').click();[...vehiclePicker.querySelectorAll('.template-picker-list button')].find(button=>button.textContent==='车辆A').click();checks.vehicleDelete=!readTemplatePresets().vehicle.includes('车辆A');document.querySelector('#template-save-cancel').click();
document.querySelector('#template-edit-details').click();const companyPicker=document.querySelector('[data-preset-picker="company"]');checks.companyPicker=!!companyPicker;if(companyPicker){companyPicker.open=true;await new Promise(resolve=>setTimeout(resolve,0));const companySearch=companyPicker.querySelector('.template-picker-search');companySearch.value='江宁公交一公司';companyPicker.querySelector('.template-picker-create').click();companySearch.value='江宁公交二公司';companyPicker.querySelector('.template-picker-create').click();checks.companyMultiCreate=splitPresetValues(document.querySelector('#template-company').value).includes('江宁公交一公司') && splitPresetValues(document.querySelector('#template-company').value).includes('江宁公交二公司');companySearch.value='江宁';companySearch.dispatchEvent(new Event('input'));const logoRenameFixture=clone(templatePresets);setCompanyLogo(logoRenameFixture,'江宁公交一公司',savedCompanyLogo);saveTemplatePresets(logoRenameFixture);companyPicker.querySelector('.template-picker-search-button').click();checks.companySearch=companyPicker.querySelectorAll('.template-picker-list button').length===2 && companyPicker.querySelector('.template-picker-status').textContent.includes('2');[...companyPicker.querySelectorAll('.template-picker-list button')].find(button=>button.textContent==='江宁公交一公司').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));companySearch.value='江宁公交新公司';companyPicker.querySelector('.template-picker-create').click();checks.companyRename=readTemplatePresets().company.includes('江宁公交新公司') && !readTemplatePresets().company.includes('江宁公交一公司') && splitPresetValues(document.querySelector('#template-company').value).includes('江宁公交新公司');checks.companyLogoRename=readTemplatePresets().companyLogos.some(entry=>entry.name==='江宁公交新公司' && entry.logo===savedCompanyLogo);companySearch.value='江宁';companySearch.dispatchEvent(new Event('input'));companyPicker.querySelector('.template-picker-delete').click();[...companyPicker.querySelectorAll('.template-picker-list button')].find(button=>button.textContent==='江宁公交新公司').click();checks.companyDelete=!readTemplatePresets().company.includes('江宁公交新公司') && templateLibrary.custom.some(t=>t.company==='更新公交');document.querySelector('#template-save-form').requestSubmit();checks.companyMultiPersist=loadTemplateLibrary().custom.some(t=>splitPresetValues(t.company).includes('更新公交') && splitPresetValues(t.company).includes('江宁公交二公司'));checks.companyLogoMultiSafe=readTemplatePresets().companyLogos.some(entry=>entry.name==='更新公交' && entry.logo===savedCompanyLogo) && !readTemplatePresets().companyLogos.some(entry=>entry.name==='江宁公交二公司');if(companyFilter){companyFilter.value='江宁公交二公司';companyFilter.dispatchEvent(new Event('change'));checks.templateMultiCompanyFilter=document.querySelectorAll('.template-card').length===1 && document.querySelector('.template-group-header').textContent.includes('江宁公交二公司');companyFilter.value='';companyFilter.dispatchEvent(new Event('change'));}document.querySelector('#template-edit-details').click();checks.companyMultiReopen=splitPresetValues(document.querySelector('#template-company').value).includes('江宁公交二公司');document.querySelector('#template-company').value='更新公交';document.querySelector('#template-save-form').requestSubmit();}else document.querySelector('#template-save-cancel').click();checks.noPresetManager=!document.querySelector('#open-template-presets');
document.querySelector('#template-edit-details').click();document.querySelector('#template-logo-remove').click();document.querySelector('#template-save-form').requestSubmit();checks.templateLogoRemove=templateLibrary.custom.some(t=>t.company==='更新公交' && !t.logo);checks.companyLogoCleared=Array.isArray(readTemplatePresets().companyLogos) && readTemplatePresets().companyLogos.some(entry=>entry.name==='更新公交' && entry.logo==='');
document.querySelector('#template-search').value='更新公交';document.querySelector('#template-search').dispatchEvent(new Event('input'));checks.templateMetadataSearch=document.querySelectorAll('.template-card').length===1;document.querySelector('#template-search').value='';document.querySelector('#template-search').dispatchEvent(new Event('input'));if(companyFilter)companyFilter.value='';provinceFilter.value='';provinceFilter.dispatchEvent(new Event('change'));
project.regions[0].text='修改后的模板文字';document.querySelector('#template-update').click();document.querySelector('#template-name').value='测试更新';document.querySelector('#template-save-form').requestSubmit();
checks.templateUpdate=templateLibrary.custom.some(t=>t.name==='测试更新' && t.project.regions[0].text==='修改后的模板文字');
document.querySelector('#template-search').value='测试更新';document.querySelector('#template-search').dispatchEvent(new Event('input'));
checks.templateSearch=document.querySelectorAll('.template-card').length===1;
document.querySelector('#template-delete').click();document.querySelector('#template-remove-dialog [value="delete"]').click();
checks.templateDelete=templateLibrary.custom.length===0 && project.regions[0].text==='修改后的模板文字';
document.querySelector('#template-search').value='';document.querySelector('#template-search').dispatchEvent(new Event('input'));
useTemplate('124');
document.querySelector('#template-update').click();document.querySelector('#template-name').value='修改内置';document.querySelector('#template-save-form').requestSubmit();
checks.templateBuiltinUpdate=loadTemplateLibrary().overrides.some(t=>t.id==='124' && t.name==='修改内置');
document.querySelector('#template-delete').click();document.querySelector('#template-remove-dialog [value="delete"]').click();
checks.templateBuiltinDelete=loadTemplateLibrary().hidden.includes('124') && !getTemplate('124');
document.querySelector('#template-restore').click();document.querySelector('#template-remove-dialog [value="delete"]').click();
checks.templateBuiltinRestore=!!getTemplate('124') && !loadTemplateLibrary().hidden.includes('124') && loadTemplateLibrary().overrides.length===0;
useTemplate('124');
checks.templateClose=document.querySelector('#template-gallery').open===false;
const currentBeforeDetailEdit=JSON.stringify(project),originalNanjing=makeTemplate('nanjing'),sourceBefore=getTemplate('nanjing').source;
document.querySelector('#open-templates').click();[...document.querySelectorAll('.template-card')].find(card=>card.textContent.includes('南京 · 路号与终点')).click();document.querySelector('#template-edit-details').click();document.querySelector('#template-company').value='待核实企业';document.querySelector('#template-save-form').requestSubmit();
checks.otherTemplateMetadataOnly=JSON.stringify(project)===currentBeforeDetailEdit && activeTemplate==='124' && JSON.stringify(getTemplate('nanjing').project)===JSON.stringify(originalNanjing) && getTemplate('nanjing').source===sourceBefore;const outsideTemplate={id:'custom-preview-overflow',name:'超出画板预览测试',description:'',project:{version:1,width:20,height:20,regions:[{...makeRegion('negative-preview'),x:-6,y:-4,cols:2,rows:2},{...makeRegion('positive-preview'),x:30,y:12,cols:2,rows:2}]}};const projectBeforeTemplatePreview=JSON.stringify(outsideTemplate.project);templateLibrary.custom.push(outsideTemplate);inspectedTemplate=outsideTemplate.id;updateTemplates();const expectedOutside=exportRegions(outsideTemplate.project),expectedTemplateCanvas=document.createElement('canvas');renderProject(expectedTemplateCanvas,expectedOutside,bitmapFonts);const actualTemplateCanvas=document.querySelector('#template-preview');checks.templatePreviewFitsOutside=actualTemplateCanvas.width===expectedOutside.width && actualTemplateCanvas.height===expectedOutside.height && actualTemplateCanvas.toDataURL()===expectedTemplateCanvas.toDataURL();checks.templatePreviewDoesNotMutate=JSON.stringify(outsideTemplate.project)===projectBeforeTemplatePreview;templateLibrary.custom=templateLibrary.custom.filter(t=>t.id!==outsideTemplate.id);inspectedTemplate=null;updateTemplates();document.querySelector('#close-templates').click();
let yaotiSelect=document.querySelector('[data-key="font"]');yaotiSelect.value='fzyaoti';yaotiSelect.dispatchEvent(new Event('change',{bubbles:true}));
checks.yaotiSelectable=current().font==='fzyaoti' && parseProject(JSON.stringify(project)).regions[0].font==='fzyaoti';
let yaotiProperty=document.querySelector('#global-property');yaotiProperty.value='font';yaotiProperty.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('#global-value').value='fzyaoti';document.querySelector('#global-apply').click();
checks.yaotiGlobal=project.regions.every(r=>r.font==='fzyaoti');useTemplate('124');
let meiheiSelect=document.querySelector('[data-key="font"]');meiheiSelect.value='fzmeihei';meiheiSelect.dispatchEvent(new Event('change',{bubbles:true}));
checks.meiheiSelectable=current().font==='fzmeihei' && parseProject(JSON.stringify(project)).regions[0].font==='fzmeihei';
let meiheiProperty=document.querySelector('#global-property');meiheiProperty.value='font';meiheiProperty.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('#global-value').value='fzmeihei';document.querySelector('#global-apply').click();
checks.meiheiGlobal=project.regions.every(r=>r.font==='fzmeihei');useTemplate('124');
checks.pixelFontsSelectable=Object.keys(pixelFiles).every(id=>[...document.querySelector('[data-key="font"]').options].some(option=>option.value===id));
let pixelSelect=document.querySelector('[data-key="font"]');pixelSelect.value='fzpixel24';pixelSelect.dispatchEvent(new Event('change',{bubbles:true}));for(let i=0;i<100 && pixelFontStates.fzpixel24==='loading';i++)await new Promise(resolve=>setTimeout(resolve,50));checks.pixelFontSelected=current().font==='fzpixel24' && pixelFontStates.fzpixel24==='ready' && !document.querySelector('#quick-export').disabled && parseProject(JSON.stringify(project)).regions[0].font==='fzpixel24';
let pixelGlobal=document.querySelector('#global-property');pixelGlobal.value='font';pixelGlobal.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('#global-value').value='fzpixelduoba';document.querySelector('#global-apply').click();for(let i=0;i<100 && pixelFontStates.fzpixelduoba==='loading';i++)await new Promise(resolve=>setTimeout(resolve,50));checks.pixelFontGlobal=project.regions.every(r=>r.font==='fzpixelduoba') && !document.querySelector('#quick-export').disabled;useTemplate('124');
document.querySelector('#open-bitmap-fonts').click();
checks.manualFontSaveUI=!document.querySelector('#bitmap-font-name') && !!document.querySelector('#bitmap-save-font');
const originalPrompt=window.prompt;window.prompt=()=>null;document.querySelector('#bitmap-create-font').click();checks.bitmapNewBlank=!!selectedBitmap() && Object.keys(selectedBitmap().glyphs).join('')==='0123456789' && Object.values(selectedBitmap().glyphs).every(g=>g.rows.every(row=>!row.includes('1'))) && document.querySelectorAll('#bitmap-glyph-list .glyph-card').length===10 && readBitmapFonts().length===0;document.querySelector('#bitmap-save-font').click();checks.bitmapSaveCancel=readBitmapFonts().length===0;window.prompt=()=> '实测字库';checks.bitmapNewNotAutosaved=readBitmapFonts().length===0 && Object.keys(selectedBitmap().glyphs).length===10;document.querySelector('#bitmap-save-font').click();document.querySelector('[data-glyph="0"]').click();
checks.bitmapCreate=selectedBitmap()?.name==='实测字库' && Object.keys(selectedBitmap().glyphs).length===10 && readBitmapFonts().length===1;checks.glyphHeaderToolbar=!!document.querySelector('.bitmap-heading .bitmap-toolbar');checks.glyphHistoryAtCanvas=!!document.querySelector('.bitmap-canvas-heading #bitmap-undo') && !!document.querySelector('.bitmap-canvas-heading #bitmap-redo') && !!document.querySelector('.bitmap-canvas-heading #bitmap-undo-copy');checks.glyphCurrentNoCaption=!document.querySelector('#bitmap-current');checks.glyphCurrentMarker=document.querySelector('[data-glyph="0"]')?.getAttribute('aria-current')==='true';const glyphZoomSizes=[8,12,14,28,64];checks.glyphSquareAtAllZooms=glyphZoomSizes.every(size=>{setGlyphZoom(size,0,0);const cell=document.querySelector('#bitmap-grid .bitmap-cell').getBoundingClientRect(),next=document.querySelector('#bitmap-grid .bitmap-cell[data-x="1"][data-y="0"]').getBoundingClientRect(),down=document.querySelector('#bitmap-grid .bitmap-cell[data-x="0"][data-y="1"]').getBoundingClientRect();return Math.abs(cell.width-cell.height)<0.1 && Math.abs(cell.width-size)<0.1 && Math.abs((next.left-cell.left)-(down.top-cell.top))<0.1;});setGlyphZoom(14,0,0);const glyphArea=document.querySelector('.bitmap-grid-area'),panBefore=glyphArea.getBoundingClientRect(),glyphPanData=JSON.stringify(selectedBitmap().glyphs['0']);glyphWrap.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'mouse',pointerId:801,button:0,clientX:100,clientY:100,bubbles:true,cancelable:true}));glyphWrap.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',pointerId:801,clientX:150,clientY:125,bubbles:true,cancelable:true}));glyphWrap.dispatchEvent(new PointerEvent('pointerup',{pointerType:'mouse',pointerId:801,clientX:150,clientY:125,bubbles:true,cancelable:true}));const panAfter=glyphArea.getBoundingClientRect();checks.glyphBlankPan=Math.abs((panAfter.left-panBefore.left)-50)<0.1 && Math.abs((panAfter.top-panBefore.top)-25)<0.1 && JSON.stringify(selectedBitmap().glyphs['0'])===glyphPanData;glyphWrap.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',pointerId:802,button:0,clientX:200,clientY:200,bubbles:true,cancelable:true}));glyphWrap.dispatchEvent(new PointerEvent('pointermove',{pointerType:'touch',pointerId:802,clientX:215,clientY:210,bubbles:true,cancelable:true}));const panBeforePinch=glyphArea.style.translate;glyphWrap.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',pointerId:803,button:0,clientX:245,clientY:200,bubbles:true,cancelable:true}));glyphWrap.dispatchEvent(new PointerEvent('pointermove',{pointerType:'touch',pointerId:803,clientX:280,clientY:200,bubbles:true,cancelable:true}));checks.glyphPanPinchStops=glyphArea.style.translate===panBeforePinch && !glyphWrap.classList.contains('panning');glyphWrap.dispatchEvent(new PointerEvent('pointerup',{pointerType:'touch',pointerId:803,bubbles:true,cancelable:true}));glyphWrap.dispatchEvent(new PointerEvent('pointerup',{pointerType:'touch',pointerId:802,bubbles:true,cancelable:true}));checks.glyphRightGroups=!!document.querySelector('fieldset.bitmap-dimensions > legend') && !!document.querySelector('fieldset.bitmap-transform > legend') && !!document.querySelector('fieldset.bitmap-transform .bitmap-translate');checks.glyphApplyLabels=document.querySelector('#bitmap-resize').textContent.trim()==='应用' && document.querySelector('#bitmap-resize-batch').textContent.trim()==='应用至多选';checks.glyphViewAtCanvas=!!document.querySelector('.bitmap-canvas-heading #bitmap-zoom') && !!document.querySelector('#bitmap-flip-horizontal svg') && !!document.querySelector('#bitmap-clear svg');
checks.glyphToolbar=!!document.querySelector('#bitmap-search') && !!document.querySelector('#bitmap-multi-action') && !document.querySelector('.glyph-batch-check') && !document.querySelector('#bitmap-select-all');if(document.querySelector('#bitmap-search')){const input=document.querySelector('#bitmap-new-char');input.value='7';input.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#bitmap-search').click();checks.glyphSearch=document.querySelectorAll('#bitmap-glyph-list .glyph-card').length===1 && document.querySelector('#bitmap-glyph-list .glyph-card').dataset.glyph==='7';input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));}


let keyboardCell=document.querySelector('#bitmap-grid .bitmap-cell');keyboardCell.focus();keyboardCell.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));checks.glyphKeyboardNavigation=document.activeElement?.dataset.x==='1' && document.activeElement?.dataset.y==='0';
checks.glyphRuler=[...document.querySelectorAll('#bitmap-ruler-x span')].map(n=>n.textContent).join(',')==='5,10,15' && [...document.querySelectorAll('#bitmap-ruler-y span')].map(n=>n.textContent).join(',')==='5,10,15,20';
let glyphWidthBefore=document.querySelector('#bitmap-grid').getBoundingClientRect().width;let glyphZoomBefore=glyphZoom;glyphWrap.dispatchEvent(new WheelEvent('wheel',{deltaY:-100,clientX:400,clientY:300,bubbles:true,cancelable:true}));checks.glyphWheelZoom=glyphZoom>glyphZoomBefore && document.querySelector('#bitmap-grid').getBoundingClientRect().width>glyphWidthBefore && !!document.querySelector('#bitmap-zoom').value;{const cell=document.querySelector('#bitmap-grid .bitmap-cell').getBoundingClientRect();checks.glyphSquareAfterWheel=Math.abs(cell.width-cell.height)<0.1;}
const gridTest=document.querySelector('#bitmap-grid');gridTest.setPointerCapture=()=>{};const untouchedGlyph=JSON.stringify(selectedBitmap().glyphs['0']);
gridTest.querySelector('.bitmap-cell').dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',pointerId:601,clientX:100,clientY:100,bubbles:true,cancelable:true}));
glyphWrap.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',pointerId:602,clientX:140,clientY:100,bubbles:true,cancelable:true}));let pinchStart=glyphZoom;
glyphWrap.dispatchEvent(new PointerEvent('pointermove',{pointerType:'touch',pointerId:602,clientX:170,clientY:100,bubbles:true,cancelable:true}));
glyphWrap.dispatchEvent(new PointerEvent('pointerup',{pointerType:'touch',pointerId:602,bubbles:true,cancelable:true}));glyphWrap.dispatchEvent(new PointerEvent('pointerup',{pointerType:'touch',pointerId:601,bubbles:true,cancelable:true}));
checks.glyphPinch=glyphZoom>pinchStart && JSON.stringify(selectedBitmap().glyphs['0'])===untouchedGlyph;{const cell=document.querySelector('#bitmap-grid .bitmap-cell').getBoundingClientRect();checks.glyphSquareAfterPinch=Math.abs(cell.width-cell.height)<0.1;}

const originalConfirm=window.confirm;window.confirm=()=>true;
document.querySelector('#bitmap-width').value='2';document.querySelector('#bitmap-height').value='2';document.querySelector('#bitmap-resize').click();
document.querySelector('#bitmap-grid .bitmap-cell').click();document.querySelectorAll('#bitmap-grid .bitmap-cell')[3].click();
checks.bitmapPickerPreview=document.querySelectorAll('#region-editor .font-picker-option canvas').length>0;
checks.bitmapDrawNotAutosaved=selectedBitmap().glyphs['0'].rows.join('/')==='10/01' && readBitmapFonts()[0].glyphs['0'].width===16;window.confirm=()=>false;document.querySelector('#bitmap-close').click();checks.bitmapCloseProtectsDraft=document.querySelector('#bitmap-dialog').open && selectedBitmap().glyphs['0'].rows.join('/')==='10/01';document.querySelector('#bitmap-create-font').click();checks.bitmapNewProtectsDraft=selectedBitmap().glyphs['0'].rows.join('/')==='10/01';window.confirm=()=>true;document.querySelector('#bitmap-save-font').click();checks.bitmapDraw=selectedBitmap().glyphs['0'].rows.join('/')==='10/01' && readBitmapFonts()[0].glyphs['0'].rows.join('/')==='10/01';
const sampleTestRegion={...makeRegion('sample-test'),font:'hei',size:16,textSpacing:0,on:'#ffffff',background:'#000000'};
const specimenImage=region=>textStylePreview(region,false).querySelector('canvas').toDataURL();
const specimenNormal=specimenImage(sampleTestRegion);
checks.specimenBold=specimenImage({...sampleTestRegion,bold:true})!==specimenNormal;
checks.specimenItalic=specimenImage({...sampleTestRegion,italic:true})!==specimenNormal;
checks.specimenColorsIndependent=specimenImage({...sampleTestRegion,on:'#ff0000',background:'#000000'})===specimenNormal;
checks.specimenBitmap=specimenImage({...sampleTestRegion,bitmapFontId:bitmapSelected})!==specimenNormal;
checks.specimenBitmapSpacing=textStylePreview({...sampleTestRegion,bitmapFontId:bitmapSelected,textSpacing:4},false).querySelector('canvas').width>textStylePreview({...sampleTestRegion,bitmapFontId:bitmapSelected,textSpacing:0},false).querySelector('canvas').width;

checks.bitmapPreview=[...document.querySelector('[data-glyph="0"] canvas').getContext('2d').getImageData(0,0,48,40).data].some((value,index)=>index%4===3 && value>0);
document.querySelector('#bitmap-zoom').value='28';document.querySelector('#bitmap-zoom').dispatchEvent(new Event('change'));checks.bitmapZoom=document.querySelector('#bitmap-grid').style.getPropertyValue('--glyph-cell')==='28px';
let originalEight=structuredClone(selectedBitmap().glyphs['8']);
let fromGlyph=document.querySelector('[data-glyph="0"]'),toGlyph=document.querySelector('[data-glyph="8"]'),glyphDrag=new DataTransfer();
fromGlyph.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:glyphDrag}));toGlyph.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:glyphDrag}));toGlyph.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:glyphDrag}));
checks.bitmapCopyNotAutosaved=readBitmapFonts()[0].glyphs['8'].width===16;document.querySelector('#bitmap-save-font').click();checks.bitmapDragCopy=JSON.stringify(selectedBitmap().glyphs['8'])===JSON.stringify(selectedBitmap().glyphs['0']) && bitmapChar==='8' && readBitmapFonts()[0].glyphs['8'].width===2;
checks.bitmapCopyIndependent=selectedBitmap().glyphs['8']!==selectedBitmap().glyphs['0'];
document.querySelector('#bitmap-undo-copy').click();checks.bitmapCopyUndo=JSON.stringify(selectedBitmap().glyphs['8'])===JSON.stringify(originalEight) && selectedBitmap().glyphs['0'].rows.join('/')==='10/01';
document.querySelector('[data-glyph="0"]').click();
document.querySelector('#bitmap-flip-horizontal').click();document.querySelector('#bitmap-save-font').click();checks.bitmapFlipHorizontal=selectedBitmap().glyphs['0'].rows.join('/')==='01/10' && readBitmapFonts()[0].glyphs['0'].rows.join('/')==='01/10';
document.querySelector('#bitmap-flip-vertical').click();checks.bitmapFlipVertical=selectedBitmap().glyphs['0'].rows.join('/')==='10/01' && selectedBitmap().glyphs['0'].width===2 && selectedBitmap().glyphs['0'].height===2;
const bitmapGrid=document.querySelector('#bitmap-grid'),bitmapCells=bitmapGrid.querySelectorAll('.bitmap-cell'),originalElementFromPoint=document.elementFromPoint;
bitmapGrid.setPointerCapture=()=>{};document.elementFromPoint=()=>bitmapCells[2];
bitmapCells[1].dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:12,clientX:1,clientY:1}));
bitmapGrid.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerId:12,clientX:2,clientY:2}));bitmapGrid.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:12}));
document.elementFromPoint=originalElementFromPoint;checks.bitmapStroke=selectedBitmap().glyphs['0'].rows.join('/')==='11/11';
document.querySelector('#bitmap-undo').click();checks.bitmapUndoStroke=selectedBitmap().glyphs['0'].rows.join('/')==='10/01';
document.querySelector('#bitmap-redo').click();checks.bitmapRedoStroke=selectedBitmap().glyphs['0'].rows.join('/')==='11/11';document.querySelector('#bitmap-undo').click();
checks.bitmapRedoAvailable=!document.querySelector('#bitmap-redo').disabled;document.querySelector('#bitmap-save-font').click();
const bitmapTestCanvas=document.createElement('canvas'),bitmapTestRegion={...makeRegion('bitmap-test'),cols:2,rows:2,dot:1,gapX:0,gapY:0,size:2,text:'0',bitmapFontId:bitmapSelected,on:'#ffffff',off:'#000000',background:'#000000'};
renderProject(bitmapTestCanvas,{width:2,height:2,regions:[bitmapTestRegion]},bitmapFonts);
const bitmapPixel=(x,y)=>bitmapTestCanvas.getContext('2d').getImageData(x,y,1,1).data[0];
checks.bitmapExactPixels=bitmapPixel(0,0)===255 && bitmapPixel(1,0)===0 && bitmapPixel(0,1)===0 && bitmapPixel(1,1)===255;
const offsetRegion={...bitmapTestRegion,cols:6,rows:6,textOffsetX:1,textOffsetY:1};
renderProject(bitmapTestCanvas,{width:6,height:6,regions:[offsetRegion]},bitmapFonts);
checks.textOffsetPixels=bitmapPixel(3,3)===255 && bitmapPixel(4,4)===255 && bitmapPixel(2,2)===0;
offsetRegion.textOffsetX=50;offsetRegion.textOffsetY=50;
const offsetIssues=renderProject(bitmapTestCanvas,{width:6,height:6,regions:[offsetRegion]},bitmapFonts);
checks.textOffsetClamped=bitmapPixel(4,4)===255 && bitmapPixel(5,5)===255 && offsetIssues.some(i=>i.offsetClamped && i.x===2 && i.y===2);
const multilineOffsetRegion={...makeRegion('offset-lines'),cols:32,rows:20,dot:1,gapX:0,gapY:0,size:6,text:'A\nB',font:'arial',on:'#ffffff',off:'#000000',background:'#000000'};
renderProject(bitmapTestCanvas,{width:32,height:20,regions:[multilineOffsetRegion]});
let offsetStats=()=>{let top=20,count=0;for(let y=0;y<20;y++)for(let x=0;x<32;x++)if(bitmapPixel(x,y)>200){top=Math.min(top,y);count++;}return {top,count};};
const initialOffsetStats=offsetStats();multilineOffsetRegion.textOffsetY=1;renderProject(bitmapTestCanvas,{width:32,height:20,regions:[multilineOffsetRegion]});
const movedOffsetStats=offsetStats();checks.textOffsetMultiline=initialOffsetStats.count>0 && movedOffsetStats.count===initialOffsetStats.count && movedOffsetStats.top===initialOffsetStats.top+1;
let scaleRegion={...bitmapTestRegion,cols:32,rows:8,size:8,text:'0',align:'left',textScaleX:100};
renderProject(bitmapTestCanvas,{width:32,height:8,regions:[scaleRegion]},bitmapFonts);
let lastLit=()=>{let last=-1;for(let y=0;y<8;y++)for(let x=0;x<32;x++)if(bitmapPixel(x,y)>200)last=Math.max(last,x);return last;};
const fullScaleWidth=lastLit();scaleRegion.textScaleX=50;renderProject(bitmapTestCanvas,{width:32,height:8,regions:[scaleRegion]},bitmapFonts);checks.textScaleRenders=fullScaleWidth===7 && lastLit()===fullScaleWidth;
scaleRegion.rows=16;scaleRegion.textScaleX=100;scaleRegion.textScaleY=100;
const litHeight=()=>{let top=16,bottom=-1;for(let y=0;y<16;y++)for(let x=0;x<32;x++)if(bitmapPixel(x,y)>200){top=Math.min(top,y);bottom=Math.max(bottom,y);}return bottom-top+1;};
renderProject(bitmapTestCanvas,{width:32,height:16,regions:[scaleRegion]},bitmapFonts);const fullHeight=litHeight();
scaleRegion.textScaleY=50;renderProject(bitmapTestCanvas,{width:32,height:16,regions:[scaleRegion]},bitmapFonts);checks.verticalScaleRenders=fullHeight===litHeight();
scaleRegion.text='0A';scaleRegion.textScaleX=100;scaleRegion.textScaleY=100;renderProject(bitmapTestCanvas,{width:32,height:16,regions:[scaleRegion]},bitmapFonts);
const mixedFull=bitmapTestCanvas.getContext('2d').getImageData(0,0,32,16).data;scaleRegion.textScaleX=50;scaleRegion.textScaleY=50;renderProject(bitmapTestCanvas,{width:32,height:16,regions:[scaleRegion]},bitmapFonts);
const mixedScaled=bitmapTestCanvas.getContext('2d').getImageData(0,0,32,16).data;checks.bitmapMixedScale=Array.from({length:16},(_,y)=>Array.from({length:8},(_,x)=>mixedFull[(y*32+x)*4]===mixedScaled[(y*32+x)*4]).every(Boolean)).every(Boolean) && mixedFull.some((v,i)=>v!==mixedScaled[i]);
const overflowRegion={...bitmapTestRegion,cols:4,rows:4,size:4,text:'0',align:'left',textScaleX:100,textScaleY:100};const overflowFull=document.createElement('canvas'),overflowNarrow=document.createElement('canvas'),overflowExport=document.createElement('canvas');
renderProject(overflowFull,{width:4,height:4,regions:[overflowRegion]},bitmapFonts);const narrowRegion={...overflowRegion,cols:2};const overflowIssues=renderProject(overflowNarrow,{width:2,height:4,regions:[narrowRegion]},bitmapFonts);
renderProject(overflowExport,exportRegions({width:2,height:4,regions:[narrowRegion]}),bitmapFonts);const fullPixels=overflowFull.getContext('2d').getImageData(0,0,4,4).data,narrowPixels=overflowNarrow.getContext('2d').getImageData(0,0,2,4).data;
checks.overflowNotCompressed=Array.from({length:4},(_,y)=>Array.from({length:2},(_,x)=>fullPixels[(y*4+x)*4]===narrowPixels[(y*2+x)*4]).every(Boolean)).every(Boolean) && overflowIssues.some(i=>i.wide) && overflowNarrow.toDataURL()===overflowExport.toDataURL();
const autoFitRegion={...overflowRegion,text:'00',textSpacing:0};const autoFitCanvas=document.createElement('canvas');renderProject(autoFitCanvas,{width:4,height:4,regions:[autoFitRegion]},bitmapFonts);const uncompressedData=autoFitCanvas.toDataURL();
const autoFitIssues=renderProject(autoFitCanvas,{width:4,height:4,regions:[{...autoFitRegion,autoFit:true}]},bitmapFonts);checks.autoFitBitmap=autoFitIssues.some(i=>i.compressed) && autoFitCanvas.toDataURL()!==uncompressedData;
const autoFitLines={...autoFitRegion,text:'0\n0',autoFit:true};const autoFitLineIssues=renderProject(autoFitCanvas,{width:4,height:4,regions:[autoFitLines]},bitmapFonts);checks.autoFitMultiline=autoFitLineIssues.some(i=>i.multiline && i.compressed);
let spacedRegion={...bitmapTestRegion,cols:5,text:'00',align:'left',bitmapSpacing:0};
renderProject(bitmapTestCanvas,{width:5,height:2,regions:[spacedRegion]},bitmapFonts);
checks.bitmapZeroSpacing=bitmapPixel(0,0)===255 && bitmapPixel(2,0)===255 && bitmapPixel(3,0)===0;
delete spacedRegion.bitmapSpacing;renderProject(bitmapTestCanvas,{width:5,height:2,regions:[spacedRegion]},bitmapFonts);
checks.bitmapAutoSpacing=bitmapPixel(0,0)===255 && bitmapPixel(2,0)===0 && bitmapPixel(3,0)===255;
spacedRegion.textSpacing=-1;renderProject(bitmapTestCanvas,{width:5,height:2,regions:[spacedRegion]},bitmapFonts);
checks.bitmapNegativeSpacing=bitmapPixel(0,0)===255 && bitmapPixel(1,0)===255 && bitmapPixel(2,0)===0;
let deviceSpacingRegion={...makeRegion('device-spacing'),cols:64,rows:16,dot:1,gapX:0,gapY:0,size:12,font:'hei',text:'田田',align:'left',on:'#ffffff',off:'#000000',background:'#000000'};
renderProject(bitmapTestCanvas,{width:64,height:16,regions:[deviceSpacingRegion]});
let maxDeviceX=()=>{let max=-1;for(let y=0;y<16;y++)for(let x=0;x<64;x++)if(bitmapPixel(x,y)>200)max=Math.max(max,x);return max;};
const naturalDeviceRight=maxDeviceX();deviceSpacingRegion.textSpacing=-3;renderProject(bitmapTestCanvas,{width:64,height:16,regions:[deviceSpacingRegion]});checks.deviceNegativeSpacing=maxDeviceX()<naturalDeviceRight;
document.querySelector('#bitmap-width').value='4';document.querySelector('#bitmap-height').value='4';document.querySelector('#bitmap-resize').click();
checks.bitmapRedoCleared=document.querySelector('#bitmap-redo').disabled;
document.querySelector('#bitmap-move-up').click();checks.bitmapMoveEdge=selectedBitmap().glyphs['0'].rows.join('/')==='1000/0100/0000/0000' && document.querySelector('#bitmap-status').textContent.includes('边缘');
document.querySelector('#bitmap-move-right').click();checks.bitmapMoveRight=selectedBitmap().glyphs['0'].rows.join('/')==='0100/0010/0000/0000';
document.querySelector('#bitmap-move-down').click();checks.bitmapMoveDown=selectedBitmap().glyphs['0'].rows.join('/')==='0000/0100/0010/0000';
document.querySelector('#bitmap-move-up').click();document.querySelector('#bitmap-move-left').click();checks.bitmapMoveReverse=selectedBitmap().glyphs['0'].rows.join('/')==='1000/0100/0000/0000';
if(document.querySelector('#bitmap-multi-action')){document.querySelector('#bitmap-multi-action').click();checks.glyphMultiBack=document.querySelector('#bitmap-multi-action').getAttribute('aria-label').includes('返回');for(const char of ['0','1'])document.querySelector(`[data-glyph="${char}"]`).click();checks.glyphMultiSelected=['0','1'].every(char=>document.querySelector(`[data-glyph="${char}"]`).getAttribute('aria-pressed')==='true') && document.querySelector('#bitmap-multi-action').getAttribute('aria-label').includes('删除');checks.glyphCurrentInMulti=document.querySelector(`[data-glyph="${bitmapChar}"]`)?.getAttribute('aria-current')==='true';}else for(const char of ['0','1']){const check=document.querySelector(`[data-glyph="${char}"]`).parentElement.querySelector('.glyph-batch-check');check.checked=true;check.dispatchEvent(new Event('change',{bubbles:true}));}
document.querySelector('#bitmap-width').value='3';document.querySelector('#bitmap-height').value='3';window.confirm=()=>false;document.querySelector('#bitmap-resize-batch').click();
checks.bitmapBatchCancel=selectedBitmap().glyphs['0'].width===4 && selectedBitmap().glyphs['1'].width===16;window.confirm=()=>true;document.querySelector('#bitmap-resize-batch').click();
document.querySelector('#bitmap-save-font').click();checks.bitmapBatchResize=['0','1'].every(char=>selectedBitmap().glyphs[char].width===3 && selectedBitmap().glyphs[char].height===3) && selectedBitmap().glyphs['2'].width===16 && selectedBitmap().glyphs['0'].rows.join('/')==='100/010/000' && readBitmapFonts()[0].glyphs['1'].width===3;
document.querySelector('#bitmap-undo').click();checks.bitmapUndoNotAutosaved=readBitmapFonts()[0].glyphs['1'].width===3;document.querySelector('#bitmap-save-font').click();checks.bitmapUndoBatch=selectedBitmap().glyphs['0'].width===4 && selectedBitmap().glyphs['1'].width===16 && readBitmapFonts()[0].glyphs['1'].width===16;
document.querySelector('#bitmap-redo').click();checks.bitmapRedoBatch=selectedBitmap().glyphs['0'].width===3 && selectedBitmap().glyphs['1'].width===3;
if(document.querySelector('#bitmap-multi-action')){for(const char of ['0','1'])document.querySelector(`[data-glyph="${char}"]`).click();checks.bitmapBatchNone=bitmapBatchSelected.size===0 && document.querySelector('#bitmap-multi-action').getAttribute('aria-label').includes('返回');document.querySelector('#bitmap-multi-action').click();checks.glyphMultiExit=!bitmapMultiMode;}else{document.querySelector('#bitmap-select-all').click();checks.bitmapBatchAll=bitmapBatchSelected.size===10;document.querySelector('#bitmap-select-none').click();checks.bitmapBatchNone=bitmapBatchSelected.size===0;}
document.querySelector('#bitmap-width').value='2';document.querySelector('#bitmap-height').value='2';document.querySelector('#bitmap-resize').click();
document.querySelector('#bitmap-new-char').value='→';document.querySelector('#bitmap-add-glyph').click();
checks.bitmapAddSymbol=!!selectedBitmap().glyphs['→'] && bitmapChar==='→';document.querySelector('#bitmap-save-font').click();
let bitmapExport=null, originalDownload=download;download=(name,url)=>{bitmapExport={name,url};};document.querySelector('#bitmap-export-font').click();
const bitmapExportData=JSON.parse(await (await fetch(bitmapExport.url)).text());download=originalDownload;
checks.bitmapExport=bitmapExport.name==='bitmap-font.json' && validateBitmapFont(bitmapExportData.font) && bitmapExportData.kind==='bus-display-bitmap-font';
const bitmapTransfer=new DataTransfer();bitmapTransfer.items.add(new File([JSON.stringify(bitmapExportData)],'bitmap.json',{type:'application/json'}));
document.querySelector('#bitmap-file').files=bitmapTransfer.files;document.querySelector('#bitmap-file').dispatchEvent(new Event('change',{bubbles:true}));
for(let i=0;i<30 && selectedBitmap()?.id===bitmapFonts[0].id;i++)await new Promise(resolve=>setTimeout(resolve,20));checks.bitmapImportNotAutosaved=bitmapFonts.length===1 && selectedBitmap()?.id!==bitmapFonts[0].id;document.querySelector('#bitmap-save-font').click();
checks.bitmapImport=bitmapFonts.length===2 && bitmapFonts[1].id!==bitmapFonts[0].id && bitmapFonts[1].glyphs['0'].rows.join('/')==='10/01';
const importedFontId=bitmapSelected,importedBefore=JSON.stringify(readBitmapFonts()[1]);
document.querySelector('.bitmap-cell').click();window.confirm=()=>false;
const fontSelect=document.querySelector('#bitmap-font-select');fontSelect.value=bitmapFonts[0].id;fontSelect.dispatchEvent(new Event('change',{bubbles:true}));
checks.bitmapSwitchProtects=bitmapSelected===importedFontId && fontSelect.value===importedFontId && bitmapHasUnsavedChanges();
window.confirm=()=>true;fontSelect.value=bitmapFonts[0].id;fontSelect.dispatchEvent(new Event('change',{bubbles:true}));
checks.bitmapSwitchDiscard=bitmapSelected===bitmapFonts[0].id && JSON.stringify(readBitmapFonts()[1])===importedBefore;
document.querySelector('#bitmap-create-font').click();checks.bitmapCreateKeepsSaved=bitmapFonts.length===2 && readBitmapFonts().length===2 && Object.keys(selectedBitmap().glyphs).join('')==='0123456789';
fontSelect.value=bitmapFonts[0].id;fontSelect.dispatchEvent(new Event('change',{bubbles:true}));bitmapChar='→';refreshBitmapEditor();
document.querySelector('#bitmap-close').click();
let fontField=document.querySelector('[data-key="bitmapFontId"]');fontField.value=bitmapSelected;fontField.dispatchEvent(new Event('change',{bubbles:true}));
let scaleField=document.querySelector('[data-key="textScaleX"]');scaleField.value='70';scaleField.dispatchEvent(new Event('change',{bubbles:true}));checks.styleSampleScale=Math.abs(document.querySelector('.text-style-preview-sample canvas').getBoundingClientRect().width/document.querySelector('.text-style-preview-sample canvas').width-1)<0.01;checks.textScaleSetting=current().textScaleX===70 && parseProject(JSON.stringify(project)).regions[0].textScaleX===70;
let verticalField=document.querySelector('[data-key="textScaleY"]');verticalField.value='50';verticalField.dispatchEvent(new Event('change',{bubbles:true}));checks.verticalScaleSetting=current().textScaleY===50 && parseProject(JSON.stringify(project)).regions[0].textScaleY===50;checks.verticalScaleSample=Math.abs(document.querySelector('.text-style-preview-sample canvas').getBoundingClientRect().height/document.querySelector('.text-style-preview-sample canvas').height-1)<0.01;
let textOffsetField=document.querySelector('[data-key="textOffsetY"]');textOffsetField.value='-2';textOffsetField.dispatchEvent(new Event('change',{bubbles:true}));
checks.textOffsetSetting=current().textOffsetY===-2 && parseProject(JSON.stringify(project)).regions[0].textOffsetY===-2;
let actualBefore=textOffsets.get(selected).x;document.querySelector('[data-text-move="right"]').click();checks.textOffsetButton=current().textOffsetX===actualBefore+1;
textOffsetField=document.querySelector('[data-key="textOffsetX"]');textOffsetField.value='100';textOffsetField.dispatchEvent(new Event('change',{bubbles:true}));
const edgeBefore=textOffsets.get(selected).x;document.querySelector('[data-text-move="left"]').click();checks.textOffsetBackFromEdge=current().textOffsetX===edgeBefore-1;
let offsetGlobal=document.querySelector('#global-property');offsetGlobal.value='textOffsetY';offsetGlobal.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('#global-value').value='1';document.querySelector('#global-apply').click();checks.textOffsetGlobal=project.regions.every(r=>r.textOffsetY===1);
let scaleGlobal=document.querySelector('#global-property');scaleGlobal.value='textScaleX';scaleGlobal.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('#global-value').value='80';document.querySelector('#global-apply').click();checks.textScaleGlobal=project.regions.every(r=>r.textScaleX===80);
scaleGlobal.value='textScaleY';scaleGlobal.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('#global-value').value='75';document.querySelector('#global-apply').click();checks.verticalScaleGlobal=project.regions.every(r=>r.textScaleY===75);
current().bitmapSpacing=2;controls();let spacingField=document.querySelector('[data-key="textSpacing"]');checks.legacySpacingVisible=spacingField.value==='2';spacingField.value='-2';spacingField.dispatchEvent(new Event('change',{bubbles:true}));
checks.bitmapSpacingSetting=current().textSpacing===-2 && current().bitmapSpacing===undefined && parseProject(JSON.stringify(project)).regions[0].textSpacing===-2;
spacingField=document.querySelector('[data-key="textSpacing"]');spacingField.value='';spacingField.dispatchEvent(new Event('change',{bubbles:true}));checks.bitmapSpacingReset=current().textSpacing===undefined;
let spacingGlobal=document.querySelector('#global-property');spacingGlobal.value='textSpacing';spacingGlobal.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('#global-value').value='-3';document.querySelector('#global-apply').click();
checks.bitmapSpacingGlobal=project.regions.every(r=>r.textSpacing===-3);
document.querySelector('#global-value').value='';document.querySelector('#global-apply').click();checks.bitmapSpacingGlobalReset=project.regions.every(r=>r.textSpacing===undefined);
let textField=document.querySelector('[data-key="text"]');textField.value='A';textField.dispatchEvent(new Event('input',{bubbles:true}));textField.setSelectionRange(1,1);
document.querySelector('.symbol-buttons button').click();checks.bitmapInsert=current().text==='A→';
checks.bitmapProjectRoundtrip=parseProject(JSON.stringify(project)).regions[0].bitmapFontId===bitmapSelected;
document.querySelector('#open-bitmap-fonts').click();if(document.querySelector('#bitmap-multi-action')){document.querySelector('#bitmap-multi-action').click();document.querySelector('[data-glyph="→"]').click();document.querySelector('#bitmap-multi-action').click();checks.bitmapDeleteSymbol=!selectedBitmap().glyphs['→'];document.querySelector('#bitmap-undo').click();checks.glyphDeleteUndo=!!selectedBitmap().glyphs['→'];document.querySelector('#bitmap-redo').click();checks.glyphDeleteRedo=!selectedBitmap().glyphs['→'];}else{document.querySelector('#bitmap-delete-glyph').click();checks.bitmapDeleteSymbol=!selectedBitmap().glyphs['→'];}
document.querySelector('#bitmap-delete-font').click();document.querySelector('#bitmap-delete-font').click();checks.bitmapDeleteFont=bitmapFonts.length===0 && readBitmapFonts().length===0;
document.querySelector('#bitmap-close').click();window.confirm=originalConfirm;window.prompt=originalPrompt;useTemplate('124');
checks.transparent=canvas.getContext('2d').getImageData(0,0,1,1).data[3]===0;
checks.modulesTogether=!!document.querySelector('#panel-region #panel-global') && !document.querySelector('#panel-screen');
const ledRect=document.querySelector('.settings-group--leds').getBoundingClientRect(),globalRect=document.querySelector('#panel-global').getBoundingClientRect();
checks.modulesLayout=ledRect.bottom<=globalRect.top && !!document.querySelector('.region-settings #delete-region');
const first=current(); const old=first.text;
let field=document.querySelector('[data-key="text"]');field.value='Test';field.dispatchEvent(new Event('input',{bubbles:true}));
checks.edit=current().text==='Test';
field.value='A\nB';field.dispatchEvent(new Event('input',{bubbles:true}));checks.multiline=current().text==='A\nB';
checks.multilineFits=renderProject(canvas,project).some(i=>i.id===selected && i.multiline);
let centeredCanvas=document.createElement('canvas');
let centeredRegion=resizeForSpacing({...makeRegion('centered'),x:0,y:0,cols:7,rows:7,dot:1,gapX:1,gapY:1,boxWidth:13,boxHeight:13,text:'',background:'#000000',off:'#50503c'},{gapX:4,gapY:4});
renderProject(centeredCanvas,{width:13,height:13,regions:[centeredRegion]});
let centeredContext=centeredCanvas.getContext('2d'), pixel=(x,y)=>[...centeredContext.getImageData(x,y,1,1).data].join(',');
checks.centeredGrid=centeredRegion.cols===3 && centeredRegion.rows===3 && pixel(1,1)==='80,80,60,255' && pixel(11,11)==='80,80,60,255' && pixel(0,0)==='0,0,0,255' && pixel(12,12)==='0,0,0,255';
let sampleCanvas=document.createElement('canvas'), sampleRegion={...makeRegion('sample'),cols:32,rows:16,size:24,font:'arial',text:'ABCD\nEFGH',fit:false};
renderProject(sampleCanvas,{width:190,height:94,regions:[sampleRegion]});
let sampleContext=sampleCanvas.getContext('2d'),topLit=0,bottomLit=0;
for(let y=0;y<16;y++) for(let x=0;x<32;x++){let px=sampleContext.getImageData(x*6+1,y*6+1,1,1).data;if(px[0]>200)(y<8?topLit++:bottomLit++);}
checks.twoLinesVisible=topLit>0 && bottomLit>0;
let tallCanvas=document.createElement('canvas'),tallRegion={...makeRegion('tall'),cols:24,rows:8,size:45,font:'arial',text:'WIDE',fit:false,bold:true,italic:true};
let tallIssues=renderProject(tallCanvas,{width:142,height:46,regions:[tallRegion]});
checks.singleAutoFit=tallIssues.some(i=>i.id==='tall'&&i.wide);
let measureCanvas=document.createElement('canvas').getContext('2d');measureCanvas.font='italic bold 45px Arial';measureCanvas.textBaseline='middle';
let singleFit=fitSingleLine('WIDE',measureCanvas.measureText('WIDE'),24,8,1,'center');
checks.singleInkInside=singleFit.left>=-1e-6&&singleFit.right<=24+1e-6&&singleFit.top>=-1e-6&&singleFit.bottom<=8+1e-6;
let tinyIssues=renderProject(tallCanvas,{width:4,height:4,regions:[{...makeRegion('tiny'),cols:1,rows:1,size:45,text:'Long'}]});
checks.lowResolutionWarning=tinyIssues.some(i=>i.lowResolution);
let startSize=regionSize(current());field=document.querySelector('[data-key="gapX"]');field.value='4';field.dispatchEvent(new Event('change',{bubbles:true}));
checks.spacing=regionSize(current()).width===startSize.width && current().cols===60;
checks.spacingCentered=gridOffset(current()).x===1;
checks.spacingSaved=parseProject(JSON.stringify(project)).regions[0].boxWidth===startSize.width;
let shapePicker=document.querySelector('#region-editor .shape-picker');checks.shapeOptionsAreIcons=[...shapePicker.querySelectorAll('.font-picker-option')].every(button=>button.querySelector('svg') && !button.textContent.trim());shapePicker.querySelector('[aria-label="平滑圆形"]').click();
checks.shape=current().shape==='circle';
let prop=document.querySelector('#global-property');prop.value='shape';prop.dispatchEvent(new Event('change',{bubbles:true}));
checks.globalFontButtonVisibility=document.querySelector('#global-editor .font-upload').hidden;prop.value='font';prop.dispatchEvent(new Event('change',{bubbles:true}));checks.globalFontButtonVisibility=checks.globalFontButtonVisibility && !document.querySelector('#global-editor .font-upload').hidden && document.querySelector('#global-editor .font-upload').parentElement===document.querySelector('#global-apply').parentElement;prop.value='bitmapFontId';prop.dispatchEvent(new Event('change',{bubbles:true}));checks.globalFontButtonVisibility=checks.globalFontButtonVisibility && !document.querySelector('#global-editor .font-upload').hidden;prop.value='shape';prop.dispatchEvent(new Event('change',{bubbles:true}));
checks.globalShapePicker=!!document.querySelector('#global-editor .shape-picker summary svg');document.querySelector('#global-editor .shape-picker [aria-label="平滑圆形"]').click();document.querySelector('#global-apply').click();
checks.global=project.regions.every(r=>r.shape==='circle');
for(const key of ['bold','italic']){prop.value=key;prop.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('#global-value').checked=true;document.querySelector('#global-apply').click();}
checks.globalTextStyle=project.regions.every(r=>r.bold && r.italic);
checks.checkboxTypes=['bold','autoFit','italic'].every(k=>document.querySelector('#region-editor [data-key="'+k+'"]').type==='checkbox') && !document.querySelector('#region-editor [data-key="wrap"]');
checks.autoFitToggleOrder=[...document.querySelectorAll('#region-editor .text-style-toggles input')].map(input=>input.dataset.key).join(',')==='bold,autoFit,italic';
const toggleRects=[...document.querySelectorAll('#region-editor .text-style-toggles label')].map(label=>label.getBoundingClientRect());checks.autoFitToggleRow=toggleRects.every(rect=>rect.top===toggleRects[0].top);
let autoFitToggle=document.querySelector('#region-editor [data-key="autoFit"]');autoFitToggle.checked=true;autoFitToggle.dispatchEvent(new Event('change',{bubbles:true}));checks.autoFitTogglePersist=current().autoFit===true && parseProject(JSON.stringify(project)).regions[0].autoFit===true;autoFitToggle=document.querySelector('#region-editor [data-key="autoFit"]');autoFitToggle.checked=false;autoFitToggle.dispatchEvent(new Event('change',{bubbles:true}));checks.autoFitToggleOff=current().autoFit===false;
prop.value='autoFit';prop.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('#global-value').checked=true;document.querySelector('#global-apply').click();checks.autoFitGlobal=project.regions.every(r=>r.autoFit===true);prop.value='autoFit';prop.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('#global-value').checked=false;document.querySelector('#global-apply').click();
checks.globalColors=['on','off','background'].every(k=>Array.from(prop.options).some(o=>o.value===k));
const widths=project.regions.map(r=>regionSize(r).width);
prop.value='gapX';prop.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('#global-value').value='5';document.querySelector('#global-apply').click();
checks.globalSpacing=project.regions.every((r,i)=>r.gapX===5 && regionSize(r).width===widths[i]);
const x=current().x;
stage.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}));
checks.keyboard=current().x===x-1;
const oldX=current().x;let conflict=clone(project);conflict.regions[0].x=500;apply(conflict);checks.overlapRejected=current().x===oldX;
const saved=JSON.stringify(project); checks.roundtrip=JSON.stringify(parseProject(saved))===saved;
const smallerBoard=clone(project);smallerBoard.width=100;apply(smallerBoard);
checks.boardResize=project.width===100 && viewBounds.width>100 && !document.querySelector('#screen-width');
resetForTest();
document.querySelector('#add').click();
checks.addOverflow=project.regions.length===6 && validateLayout(project).reason==='bounds';
resetForTest();checks.reset=current().text===old && current().shape==='pixel';
project={version:1,width:100,height:20,regions:[{...makeRegion('one'),cols:10,rows:2}]};selected='one';controls();render();
let candidate=clone(project);candidate.regions[0]=updateStyle(candidate.regions[0],'cols',20);apply(candidate);
checks.editOverflow=project.width===100 && current().cols===20 && canvas.width===118;
let capturedExport=null;download=(name,url)=>{capturedExport={name,url};};

let previewWidthBefore=stage.getBoundingClientRect().width;let zoomBefore=previewZoom;previewWrap.dispatchEvent(new WheelEvent('wheel',{deltaY:-200,clientX:200,clientY:200,bubbles:true,cancelable:true}));checks.previewWheel=previewZoom>zoomBefore && stage.getBoundingClientRect().width>previewWidthBefore;
checks.previewRulers=[...overlay.querySelectorAll('.region-ruler-x span')].map(n=>n.textContent).join(',')==='5,10,15,20';
previewWrap.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',pointerId:701,clientX:100,clientY:100,bubbles:true,cancelable:true}));previewWrap.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',pointerId:702,clientX:140,clientY:100,bubbles:true,cancelable:true}));let previewPinchStart=previewZoom;previewWrap.dispatchEvent(new PointerEvent('pointermove',{pointerType:'touch',pointerId:702,clientX:170,clientY:100,bubbles:true,cancelable:true}));previewWrap.dispatchEvent(new PointerEvent('pointerup',{pointerType:'touch',pointerId:702,bubbles:true,cancelable:true}));previewWrap.dispatchEvent(new PointerEvent('pointerup',{pointerType:'touch',pointerId:701,bubbles:true,cancelable:true}));checks.previewPinch=previewZoom>previewPinchStart;document.querySelector('#preview-zoom-reset').click();checks.previewZoomReset=previewZoom===1;

function pngDimensions(url){const data=atob(url.split(',')[1]);const number=i=>((data.charCodeAt(i)*16777216)+(data.charCodeAt(i+1)<<16)+(data.charCodeAt(i+2)<<8)+data.charCodeAt(i+3));return [number(16),number(20)];}
document.querySelector('#save').click();checks.screenSave=capturedExport?.name==='bus-display.json';
let loadOpened=false;document.querySelector('#file').click=()=>{loadOpened=true;};document.querySelector('#load').click();checks.screenLoad=loadOpened;
document.querySelector('#quick-export').click();checks.exportAllRegions=project.width===100 && current().cols===20 && pngDimensions(capturedExport.url).join('x')==='118x10';
document.querySelector('#quick-export').click();checks.sidebarExport=pngDimensions(capturedExport.url).join('x')==='118x10';

document.querySelector('#open-output-settings').click();checks.outputSettingsOpen=document.querySelector('#output-settings-dialog').open;
document.querySelector('#output-json-name').value='线路配置';document.querySelector('#output-png-name').value='线路图片.png';document.querySelector('#output-settings-form').requestSubmit();
document.querySelector('#save').click();checks.outputJsonName=capturedExport.name==='线路配置.json';
document.querySelector('#quick-export').click();checks.outputPngName=capturedExport.name==='线路图片.png' && pngDimensions(capturedExport.url).join('x')==='118x10';
checks.outputSettingsPersist=JSON.parse(localStorage.getItem(outputKey)).json==='线路配置.json';
document.querySelector('#open-output-settings').click();document.querySelector('#output-json-name').value='坏/名称';document.querySelector('#output-settings-form').requestSubmit();checks.outputInvalid=document.querySelector('#output-settings-dialog').open && !!document.querySelector('#output-settings-status').textContent;document.querySelector('#output-settings-cancel').click();
let writes=[], existing=false;const originalOutputConfirm=window.confirm;
outputDirectory={name:'测试目录',requestPermission:async()=> 'granted',getFileHandle:async(name,options)=>{if(!options){if(!existing)throw new DOMException('missing','NotFoundError');return {}; }return {createWritable:async()=>({write:async blob=>writes.push([name,blob.type]),close:async()=>{},abort:async()=>{}})};}};
document.querySelector('#save').click();await new Promise(resolve=>setTimeout(resolve,20));
checks.outputFolderSave=writes.some(([name,type])=>name==='线路配置.json' && type==='application/json');
document.querySelector('#quick-export').click();await new Promise(resolve=>setTimeout(resolve,20));
checks.outputFolderPng=writes.some(([name,type])=>name==='线路图片.png' && type==='image/png');
existing=true;window.confirm=()=>false;const beforeWrites=writes.length;document.querySelector('#save').click();await new Promise(resolve=>setTimeout(resolve,20));checks.outputOverwriteCancel=writes.length===beforeWrites;
window.confirm=originalOutputConfirm;outputDirectory=null;outputSettings={json:'bus-display.json',png:'bus-display.png'};localStorage.removeItem(outputKey);

project={version:1,width:20,height:20,regions:[{...makeRegion('negative'),x:-6,y:-4,cols:2,rows:2}]};selected='negative';controls();render();
checks.negativePreview=canvas.width===26 && canvas.height===24 && document.querySelector('#board-outline').hidden;
document.querySelector('#quick-export').click();checks.negativeExport=project.width===20 && current().x===-6 && current().y===-4 && pngDimensions(capturedExport.url).join('x')==='10x10';
const isolatedA={...makeRegion('a'),x:-5,y:5,cols:1,rows:1,dot:4,gapX:0,gapY:0},isolatedB={...isolatedA,id:'b',x:5};
project={version:1,width:100,height:100,regions:[isolatedA,isolatedB]};selected='a';controls();render();document.querySelector('#quick-export').click();
const gapImage=new Image();gapImage.src=capturedExport.url;await gapImage.decode();const gapCanvas=document.createElement('canvas');gapCanvas.width=gapImage.width;gapCanvas.height=gapImage.height;const gapContext=gapCanvas.getContext('2d');gapContext.drawImage(gapImage,0,0);checks.exportTransparentGap=gapImage.width===14 && gapImage.height===4 && gapContext.getImageData(7,1,1,1).data[3]===0 && gapContext.getImageData(0,0,1,1).data[3]===255;

const seamA={...makeRegion('seam-a'),name:'左区',x:10,y:10,cols:3,rows:3,dot:4,gapX:2,gapY:2},seamB={...seamA,id:'seam-b',name:'右区',x:40};
project={version:1,width:100,height:60,regions:[seamA,seamB]};selected='seam-b';controls();render();stage.setPointerCapture=()=>{};
let seamUnit=stage.getBoundingClientRect().width/project.width;checks.noModeButtons=!document.querySelector('#preview-edit-mode') && !document.querySelector('#floating-edit-mode');
overlay.querySelector('[data-id="seam-b"]').dispatchEvent(new PointerEvent('pointerdown',{pointerType:'mouse',bubbles:true,pointerId:990,clientX:100,clientY:100}));stage.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerId:990,clientX:100-13*seamUnit,clientY:100}));stage.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:990,clientX:100-13*seamUnit,clientY:100}));checks.seamDrag=project.regions[1].x===28 && validateLayout(project,{allowOverflow:true}).ok;

const previewSeamPixel=seamBackdrop.getContext('2d').getImageData(26,12,1,1).data,exportSeamPixel=canvas.getContext('2d').getImageData(26,12,1,1).data;
checks.previewSeamBlend=previewSeamPixel[3]===255 && exportSeamPixel[3]===0;

project.regions[0].boxWidth=24;project.regions[1].x=34;controls();render();checks.seamNotice=document.querySelector('#warnings').textContent.includes('接缝留白过大');


const dotRegion={...makeRegion('manual'),x:10,y:10,cols:4,rows:4,text:'',dot:4,gapX:2,gapY:2,on:'#ff0000',off:'#111111'};
project={version:1,width:100,height:80,regions:[dotRegion]};selected='manual';controls();render();stage.setPointerCapture=()=>{};
document.querySelector('#preview-manual-dots').click();let dotRect=stage.getBoundingClientRect();let pointX=dotRect.left+12*dotRect.width/100,pointY=dotRect.top+12*dotRect.height/80;
let dotBox=overlay.querySelector('[data-id="manual"]');dotBox.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'mouse',bubbles:true,pointerId:991,clientX:pointX,clientY:pointY}));stage.dispatchEvent(new PointerEvent('pointerup',{pointerType:'mouse',bubbles:true,pointerId:991,clientX:pointX,clientY:pointY}));
let dotColor=canvas.getContext('2d').getImageData(12,12,1,1).data;checks.manualPaint=manualDots.get('manual')?.get(0)===true && dotColor[0]===255;

let beforePinch=JSON.stringify([...manualDots.get('manual')]);dotBox=overlay.querySelector('[data-id="manual"]');
dotBox.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',bubbles:true,pointerId:993,button:0,clientX:pointX,clientY:pointY,cancelable:true}));
previewWrap.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',bubbles:true,pointerId:994,button:0,clientX:pointX+40,clientY:pointY,cancelable:true}));
previewWrap.dispatchEvent(new PointerEvent('pointermove',{pointerType:'touch',bubbles:true,pointerId:994,clientX:pointX+60,clientY:pointY,cancelable:true}));
previewWrap.dispatchEvent(new PointerEvent('pointerup',{pointerType:'touch',bubbles:true,pointerId:994,cancelable:true}));previewWrap.dispatchEvent(new PointerEvent('pointerup',{pointerType:'touch',bubbles:true,pointerId:993,cancelable:true}));
checks.manualPinchSafe=JSON.stringify([...manualDots.get('manual')])===beforePinch;document.querySelector('#preview-zoom-reset').click();

exportPng();let manualExportImage=new Image();manualExportImage.src=capturedExport.url;await manualExportImage.decode();let manualExportCanvas=document.createElement('canvas');manualExportCanvas.width=100;manualExportCanvas.height=80;manualExportCanvas.getContext('2d').drawImage(manualExportImage,0,0);checks.manualExport=manualExportCanvas.getContext('2d').getImageData(2,2,1,1).data[0]===255;
checks.manualNotSaved=!JSON.stringify(project).includes('manualDots');let manualCandidate=clone(project);manualCandidate.regions[0].align='right';apply(manualCandidate);checks.manualAlignKeeps=manualDots.get('manual')?.get(0)===true;
manualCandidate=clone(project);manualCandidate.regions[0].x=20;apply(manualCandidate);checks.manualMoveKeeps=manualDots.get('manual')?.get(0)===true && canvas.getContext('2d').getImageData(22,12,1,1).data[0]===255;
let manualZoomBefore=previewZoom;previewWrap.dispatchEvent(new WheelEvent('wheel',{deltaY:-50,clientX:200,clientY:100,bubbles:true,cancelable:true}));checks.manualZoomKeeps=previewZoom>manualZoomBefore && manualDots.get('manual')?.get(0)===true;document.querySelector('#preview-zoom-reset').click();
manualCandidate=clone(project);manualCandidate.regions[0].text='A';apply(manualCandidate);checks.manualTextClears=!manualDots.has('manual');
dotRect=stage.getBoundingClientRect();pointX=dotRect.left+22*dotRect.width/100;pointY=dotRect.top+12*dotRect.height/80;dotBox=overlay.querySelector('[data-id="manual"]');dotBox.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'mouse',bubbles:true,pointerId:992,clientX:pointX,clientY:pointY}));stage.dispatchEvent(new PointerEvent('pointerup',{pointerType:'mouse',bubbles:true,pointerId:992}));
manualCandidate=clone(project);manualCandidate.regions[0].gapX=3;apply(manualCandidate);checks.manualSpacingClears=!manualDots.has('manual');document.querySelector('#preview-manual-dots').click();

project={version:1,width:300,height:200,regions:[{...makeRegion('drag'),cols:10,rows:2}]};selected='drag';controls();render();
stage.setPointerCapture=()=>{};
let rect=stage.getBoundingClientRect();let unit=rect.width/project.width;
overlay.querySelector('.region-box').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1,clientX:10,clientY:10}));
stage.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerId:1,clientX:10+30*unit,clientY:10+30*unit}));
stage.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1}));
checks.drag=current().x===30 && current().y===30;
overlay.querySelector('.resize-handle.se').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1,clientX:10,clientY:10}));
stage.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerId:1,clientX:10+12*unit,clientY:10}));
stage.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1}));
checks.resize=current().cols===12 && current().dot===4 && current().gapX===2;
overlay.querySelector('.resize-handle.nw').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1,clientX:10,clientY:10}));
stage.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerId:1,clientX:10-6*unit,clientY:10-6*unit}));
stage.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1}));
checks.resizeNorthWest=current().x===24 && current().y===24 && current().cols===13 && current().rows===3;
overlay.querySelector('.resize-handle.ne').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1,clientX:10,clientY:10}));
stage.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerId:1,clientX:10+6*unit,clientY:10-6*unit}));
stage.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1}));
checks.resizeNorthEast=current().x===24 && current().y===18 && current().cols===14 && current().rows===4;
overlay.querySelector('.resize-handle.sw').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1,clientX:10,clientY:10}));
stage.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerId:1,clientX:10-6*unit,clientY:10+6*unit}));
stage.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1}));
checks.resizeSouthWest=current().x===18 && current().y===18 && current().cols===15 && current().rows===5;
project={version:1,width:100,height:50,regions:[{...makeRegion('overflow-drag'),cols:2,rows:2}]};selected='overflow-drag';controls();render();
let dragUnit=stage.getBoundingClientRect().width/100;
let boardPreviewWidth=stage.getBoundingClientRect().width, boardPreviewHeight=stage.getBoundingClientRect().height;
overlay.querySelector('.region-box').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:9,clientX:10,clientY:10}));
stage.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerId:9,clientX:10+120*dragUnit,clientY:10}));
checks.dragExpandsLive=canvas.width===130 && document.querySelector('#board-outline').hidden && project.width===100;
checks.dragKeepsDisplaySize=Math.abs(stage.getBoundingClientRect().width*100/130-boardPreviewWidth)<0.1 && Math.abs(stage.getBoundingClientRect().height-boardPreviewHeight)<0.1;
stage.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerId:9,clientX:10+120*dragUnit,clientY:10}));
checks.dragScaleStable=drag.candidate.regions[0].x===120 && canvas.width===130;
stage.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:9}));
checks.dragOverflowCommitted=current().x===120 && canvas.width===130 && project.width===100;
project={version:1,width:100,height:50,regions:[{...makeRegion('negative-drag'),cols:2,rows:2}]};selected='negative-drag';controls();render();
dragUnit=stage.getBoundingClientRect().width/100;
boardPreviewWidth=stage.getBoundingClientRect().width;boardPreviewHeight=stage.getBoundingClientRect().height;
overlay.querySelector('.region-box').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:10,clientX:10,clientY:10}));
stage.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerId:10,clientX:10-20*dragUnit,clientY:10-20*dragUnit}));
checks.dragNegativeLive=canvas.width===120 && canvas.height===70 && viewBounds.left===-20 && viewBounds.top===-20;
checks.dragNegativeKeepsDisplaySize=Math.abs(stage.getBoundingClientRect().width*100/120-boardPreviewWidth)<0.1 && Math.abs(stage.getBoundingClientRect().height*50/70-boardPreviewHeight)<0.1;
stage.dispatchEvent(new PointerEvent('pointercancel',{bubbles:true,pointerId:10}));
checks.dragCancelRestores=canvas.width===100 && canvas.height===50 && current().x===0 && current().y===0;
resetForTest();
checks.png=canvas.toDataURL('image/png').startsWith('data:image/png;base64,');
checks.noOverflow=document.documentElement.scrollWidth<=innerWidth;
checks.editorBelow=document.querySelector('.editor').getBoundingClientRect().top>=document.querySelector('.preview-card').getBoundingClientRect().bottom;
checks.buttonsVisible=getComputedStyle(document.querySelector('.font-upload button')).borderTopWidth!=='0px' && getComputedStyle(document.querySelector('.delete')).borderTopWidth!=='0px';
const spacer=document.createElement('div');spacer.style.height='1200px';document.body.append(spacer);
const floating=document.querySelector('#floating-preview'),floatingCanvas=document.querySelector('#floating-sign');
const waitFor=async predicate=>{for(let i=0;i<30&&!predicate();i++)await new Promise(resolve=>setTimeout(resolve,50));};
const originalStageRect=stage.getBoundingClientRect();
window.scrollTo(0,scrollY+originalStageRect.top+originalStageRect.height/2);window.dispatchEvent(new Event('scroll'));
checks.floatingPartial=!!floating && !floating.hidden;
window.scrollTo(0,document.documentElement.scrollHeight);window.dispatchEvent(new Event('scroll'));await waitFor(()=>floating && !floating.hidden);
checks.floatingAppears=!!floating && !floating.hidden;

let floatViewport=document.querySelector('#floating-viewport'),floatSnapshot=JSON.stringify(project);
floatViewport.setPointerCapture=()=>{};
floatViewport.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'mouse',pointerId:901,button:0,clientX:100,clientY:100,bubbles:true,cancelable:true}));floatViewport.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',pointerId:901,clientX:140,clientY:120,bubbles:true,cancelable:true}));floatViewport.dispatchEvent(new PointerEvent('pointerup',{pointerType:'mouse',pointerId:901,clientX:140,clientY:120,bubbles:true,cancelable:true}));
checks.floatingPan=floatingStage.style.translate==='40px 20px' && JSON.stringify(project)===floatSnapshot;
const floatHeightBefore=floatViewport.getBoundingClientRect().height,floatWidth=floatingStage.getBoundingClientRect().width;floatViewport.dispatchEvent(new WheelEvent('wheel',{deltaY:-200,clientX:200,clientY:60,bubbles:true,cancelable:true}));checks.floatingZoom=floatingStage.getBoundingClientRect().width>floatWidth;checks.floatingFrameGrows=floatViewport.getBoundingClientRect().height>floatHeightBefore;
let trackBefore=floatingZoom;floatViewport.dispatchEvent(new WheelEvent('wheel',{deltaY:-80,ctrlKey:true,clientX:200,clientY:60,bubbles:true,cancelable:true}));checks.floatingTrackpad=floatingZoom>trackBefore;

floatViewport.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',pointerId:931,clientX:100,clientY:60,bubbles:true,cancelable:true}));floatViewport.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',pointerId:932,clientX:140,clientY:60,bubbles:true,cancelable:true}));const floatPinchBefore=floatingZoom;floatViewport.dispatchEvent(new PointerEvent('pointermove',{pointerType:'touch',pointerId:932,clientX:170,clientY:60,bubbles:true,cancelable:true}));floatViewport.dispatchEvent(new PointerEvent('pointerup',{pointerType:'touch',pointerId:932,bubbles:true,cancelable:true}));floatViewport.dispatchEvent(new PointerEvent('pointerup',{pointerType:'touch',pointerId:931,bubbles:true,cancelable:true}));checks.floatingPinch=floatingZoom>floatPinchBefore;

document.querySelector('#floating-zoom-reset').click();checks.floatingReset=floatingZoom===1 && floatingPanX===0 && floatingPanY===0;checks.floatingFrameReset=Math.abs(floatViewport.getBoundingClientRect().height-floatHeightBefore)<2;


checks.floatingMatches=!!floatingCanvas && floatingCanvas.toDataURL()===canvas.toDataURL();checks.floatingSeamSync=floatingSeamBackdrop.toDataURL()===seamBackdrop.toDataURL();
field=document.querySelector('[data-key="text"]');field.value='Floating';field.dispatchEvent(new Event('input',{bubbles:true}));
checks.floatingUpdates=!!floatingCanvas && floatingCanvas.toDataURL()===canvas.toDataURL();
const floatStage=document.querySelector('#floating-stage');
const floatRegions=document.querySelector('#floating-overlays');
checks.floatingRegions=!!floatStage && !!floatRegions && floatRegions.children.length===project.regions.length;
if(checks.floatingRegions){
  floatStage.setPointerCapture=()=>{};
  let jumped=false;const originalScroll=Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView=function(){if(this.id==='panel-region')jumped=true;};
  let box=floatRegions.querySelector('[data-id="route"]');
  box.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:3,clientX:20,clientY:20}));
  floatStage.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:3,clientX:20,clientY:20}));
  checks.floatingSelect=selected==='route' && jumped;
  let toggleBox=floatRegions.querySelector('[data-id="end"]');
  toggleBox.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:6,ctrlKey:true,clientX:20,clientY:20}));
  checks.floatingMulti=overlay.querySelectorAll('.region-box.selected').length===2 && floatRegions.querySelectorAll('.region-box.selected').length===2;
  toggleBox=floatRegions.querySelector('[data-id="end"]');
  toggleBox.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:6,ctrlKey:true,clientX:20,clientY:20}));
  checks.floatingToggle=selected==='route' && floatRegions.querySelectorAll('.region-box.selected').length===1;
  const routeHandle=floatRegions.querySelector('[data-id="route"] .resize-handle.se'), handleRect=routeHandle.getBoundingClientRect();
  checks.floatingHandleHit=document.elementFromPoint(handleRect.right-1,handleRect.top+handleRect.height/2)===routeHandle;
  Element.prototype.scrollIntoView=originalScroll;
  let unit=floatStage.getBoundingClientRect().width/project.width;
  box=floatRegions.querySelector('[data-id="start"]');
  box.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:3,clientX:20,clientY:20}));
  floatStage.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerId:3,clientX:20-10*unit,clientY:20}));
  floatStage.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:3,clientX:20-10*unit,clientY:20}));
  checks.floatingDrag=project.regions.find(r=>r.id==='start').x===7;
  const handle=floatRegions.querySelector('[data-id="start"] .resize-handle.se');
  handle.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:3,clientX:20,clientY:20}));
  floatStage.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,pointerId:3,clientX:20-12*unit,clientY:20}));
  floatStage.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:3,clientX:20-12*unit,clientY:20}));
  checks.floatingResize=project.regions.find(r=>r.id==='start').cols===78;
}else{checks.floatingSelect=false;checks.floatingHandleHit=false;checks.floatingDrag=false;checks.floatingResize=false;}
window.scrollTo(0,0);window.dispatchEvent(new Event('scroll'));await waitFor(()=>floating && floating.hidden);
checks.floatingHides=!!floating && floating.hidden;
project={version:1,width:500,height:200,regions:[{...makeRegion('copy-a'),text:'A',name:'source',bold:true}]};selected='copy-a';controls();render();
let copyEvent=new KeyboardEvent('keydown',{key:'c',ctrlKey:true,bubbles:true,cancelable:true});
let pasteEvent=new KeyboardEvent('keydown',{key:'v',ctrlKey:true,bubbles:true,cancelable:true});
stage.dispatchEvent(copyEvent);stage.dispatchEvent(pasteEvent);
let copied=current();
checks.keyboardCopy=copyEvent.defaultPrevented && pasteEvent.defaultPrevented && project.regions.length===2 && copied.id!=='copy-a' && copied.x===94 && copied.text==='A' && copied.bold===true;
stage.dispatchEvent(new KeyboardEvent('keydown',{key:'v',ctrlKey:true,bubbles:true,cancelable:true}));
checks.repeatedPaste=project.regions.length===3 && current().x===188;
project={version:1,width:500,height:200,regions:[{...makeRegion('copy-a'),text:'A'},{...makeRegion('block'),x:94,text:'B'}]};selected='copy-a';controls();render();
stage.dispatchEvent(new KeyboardEvent('keydown',{key:'c',ctrlKey:true,bubbles:true,cancelable:true}));stage.dispatchEvent(new KeyboardEvent('keydown',{key:'v',ctrlKey:true,bubbles:true,cancelable:true}));
checks.occupiedPaste=project.regions.length===3 && current().x===0 && current().y===94;
project={version:1,width:188,height:94,regions:[{...makeRegion('copy-a'),text:'A'},{...makeRegion('block'),x:94,text:'B'}]};selected='copy-a';controls();render();
stage.dispatchEvent(new KeyboardEvent('keydown',{key:'c',ctrlKey:true,bubbles:true,cancelable:true}));stage.dispatchEvent(new KeyboardEvent('keydown',{key:'v',ctrlKey:true,bubbles:true,cancelable:true}));
checks.pasteInsert=project.regions.length===3 && project.width===188 && current().x===94 && project.regions.find(r=>r.id==='block').x===188 && viewBounds.width===282;
project={version:1,width:500,height:200,regions:[{...makeRegion('source'),text:'source'},{...makeRegion('target'),x:250,text:'target'}]};selected='target';controls();render();
const editable=document.querySelector('#region-editor [data-key="text"]'),nativeCopy=new KeyboardEvent('keydown',{key:'c',ctrlKey:true,bubbles:true,cancelable:true});editable.dispatchEvent(nativeCopy);
checks.nativeTextCopy=!nativeCopy.defaultPrevented;
const deleteEvent=new KeyboardEvent('keydown',{key:'Backspace',bubbles:true,cancelable:true});stage.dispatchEvent(deleteEvent);
checks.backspaceDelete=deleteEvent.defaultPrevented && project.regions.length===1 && selected==='source';
const textInput=document.querySelector('#region-editor [data-key="text"]'),nativeBackspace=new KeyboardEvent('keydown',{key:'Backspace',bubbles:true,cancelable:true});textInput.dispatchEvent(nativeBackspace);
checks.nativeTextBackspace=!nativeBackspace.defaultPrevented && project.regions.length===1;
project.regions.push({...makeRegion('floating-delete'),x:250});selected='floating-delete';controls();render();
const floatDelete=new KeyboardEvent('keydown',{key:'Backspace',bubbles:true,cancelable:true});floatingStage.dispatchEvent(floatDelete);
checks.floatingBackspace=floatDelete.defaultPrevented && !project.regions.some(r=>r.id==='floating-delete');
project={version:1,width:500,height:200,regions:[{...makeRegion('m1'),text:'First'},{...makeRegion('m2'),x:110,text:'Second',font:'hei',size:20,bold:true,on:'#ff0000'},{...makeRegion('m3'),x:220,text:'Third'}]};selected='m1';controls();render();
let multiBox=overlay.querySelector('[data-id="m2"]');
multiBox.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:4,ctrlKey:true,clientX:20,clientY:20}));
stage.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:4,ctrlKey:true,clientX:20,clientY:20}));
checks.multiSelected=overlay.querySelectorAll('.region-box.selected').length===2 && floatingOverlay.querySelectorAll('.region-box.selected').length===2;
let multiText=document.querySelector('#region-editor [data-key="text"]');
checks.multiTextDisabled=multiText.disabled;
checks.multiMixed=document.querySelector('#region-editor [data-key="font"]').value==='' && document.querySelector('#region-editor [data-key="size"]').value==='' && document.querySelector('#region-editor [data-key="bold"]').indeterminate;
const applyMixedColor=document.querySelector('#region-editor [data-apply-color="on"]');
if(applyMixedColor)applyMixedColor.click();
checks.multiMixedColor=!!applyMixedColor && project.regions[0].on==='#ff0000' && project.regions[1].on==='#ff0000' && project.regions[2].on==='#ffff28';
let multiBold=document.querySelector('#region-editor [data-key="bold"]');multiBold.checked=true;multiBold.dispatchEvent(new Event('change',{bubbles:true}));
checks.multiStyle=project.regions[0].bold===true && project.regions[1].bold===true && !project.regions[2].bold && project.regions.map(r=>r.text).join('|')==='First|Second|Third';
const beforeMulti=project.regions.map(r=>r.cols);let colsField=document.querySelector('#region-editor [data-key="cols"]');colsField.value='30';colsField.dispatchEvent(new Event('change',{bubbles:true}));
checks.multiAtomic=project.regions.every((r,i)=>r.cols===beforeMulti[i]);
checks.multiPositionDisabled=document.querySelector('#region-editor [data-key="x"]').disabled;
const multiDelete=new KeyboardEvent('keydown',{key:'Backspace',bubbles:true,cancelable:true});stage.dispatchEvent(multiDelete);
checks.multiDeleteGuard=project.regions.length===3;
multiBox=overlay.querySelector('[data-id="m1"]');multiBox.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:7,ctrlKey:true,clientX:20,clientY:20}));
checks.multiToggleOff=overlay.querySelectorAll('.region-box.selected').length===1 && !document.querySelector('#region-editor [data-key="text"]').disabled;
multiBox=overlay.querySelector('[data-id="m1"]');multiBox.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:7,ctrlKey:true,clientX:20,clientY:20}));
checks.multiToggleOn=overlay.querySelectorAll('.region-box.selected').length===2;
selectOnly('m1');controls();render();
const multiModeButton=document.querySelector('#multi-mode');
if(multiModeButton)multiModeButton.click();
multiBox=overlay.querySelector('[data-id="m2"]');multiBox.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:8,clientX:20,clientY:20}));
checks.touchMulti=!!multiModeButton && overlay.querySelectorAll('.region-box.selected').length===2;
if(multiModeButton)multiModeButton.click();
checks.touchModeOff=!!multiModeButton && multiModeButton.getAttribute('aria-pressed')==='false' && overlay.querySelectorAll('.region-box.selected').length===2;
multiBox=overlay.querySelector('[data-id="m3"]');multiBox.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:5,clientX:20,clientY:20}));stage.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:5,clientX:20,clientY:20}));
checks.singleRestored=overlay.querySelectorAll('.region-box.selected').length===1 && !document.querySelector('#region-editor [data-key="text"]').disabled;
document.querySelector('#delete-region').click();checks.regionToolbarDelete=!project.regions.some(r=>r.id==='m3') && project.regions.length===2;
project={version:1,width:100,height:100,regions:[makeRegion('last')]};selectOnly('last');controls();render();document.querySelector('#delete-region').click();checks.emptyRegionControls=project.regions.length===0 && document.querySelector('#delete-region').disabled && !!document.querySelector('#global-editor');
resetForTest();
const png=document.createElement('pre');png.id='png';png.textContent=canvas.toDataURL('image/png');document.body.append(png);
const out=document.createElement('pre');out.id='checks';out.textContent=JSON.stringify(checks);document.body.append(out);
}
runChecks().catch(e=>{const out=document.createElement('pre');out.id='error';out.textContent=e.stack;document.body.append(out);});
"""
html=Path('index.html').read_text(encoding='utf8').replace('href="style.css?', 'href="../style.css?').replace('href="components.css?', 'href="../components.css?')
html=re.sub(r'<script type="module" src="src/app\.js\?v=[^"]+"></script>',lambda _: '<script>'+isolation+model+'\n'+layout+'\n'+text_layout+'\n'+bitmap_font+'\n'+renderer+'\n'+output_settings+'\n'+zoom+'\n'+manual_dots+'\n'+administrative_divisions+'\n'+map_outlines+'\n'+app+'\n'+check+'</script>',html)
Path(sys.argv[1] if len(sys.argv)>1 else 'tests/ui-standalone.html').write_text(html,encoding='utf8')
