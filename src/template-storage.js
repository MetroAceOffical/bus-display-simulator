// Store each distinct image once while keeping every legacy template's metadata.
export function packTemplates(library,presets){
  const result={version:1,library:structuredClone(library),presets:structuredClone(presets),logos:[]},ids=new Map();
  const pack=item=>{if(typeof item?.logo!=='string' || !item.logo)return;let id=ids.get(item.logo);if(id===undefined){id=result.logos.length;ids.set(item.logo,id);result.logos.push(item.logo);}item.logo={image:id};};
  for(const item of [...(result.library.custom||[]),...(result.library.overrides||[]),...(result.presets.companyLogos||[])])pack(item);
  return result;
}
export function unpackTemplates(packed){
  if(packed?.version!==1 || !packed.library || !packed.presets || !Array.isArray(packed.logos))throw new Error('模板数据格式无效');
  const {library,presets}=structuredClone(packed);
  for(const item of [...(library.custom||[]),...(library.overrides||[]),...(presets.companyLogos||[])])if(item?.logo && typeof item.logo==='object'){
    const id=item.logo.image;if(!Number.isInteger(id) || typeof packed.logos[id]!=='string')throw new Error('模板图片数据无效');item.logo=packed.logos[id];
  }
  return {library,presets};
}
export function recoverCompanyLogos(library,presets){
  const result=structuredClone(presets);result.companyLogos||=[];
  const candidates=[...(library.overrides||[]),...(library.custom||[])];
  for(const template of candidates){
    const names=typeof template.company==='string'?template.company.split(/[,，、\n]/).map(x=>x.trim()).filter(Boolean):[];
    if(names.length!==1 || !/^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(template.logo||''))continue;
    const entry=result.companyLogos.find(item=>item.name===names[0]);
    if(!entry)result.companyLogos.push({name:names[0],logo:template.logo});else if(!entry.logo)entry.logo=template.logo;
  }
  return result;
}

export class TemplateStore {
  constructor(name='bus-display-static-templates-v2'){this.name=name;}
  open(){return new Promise((resolve,reject)=>{const request=indexedDB.open(this.name,1);request.onupgradeneeded=()=>request.result.createObjectStore('records',{keyPath:'key'});request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);request.onblocked=()=>reject(new Error('模板存储正被其他页面占用'));});}
  async initialize(readLegacy){
    const db=await this.open();
    try{return await new Promise((resolve,reject)=>{
      const tx=db.transaction('records','readwrite'),store=tx.objectStore('records'),request=store.get('state');let result,error;
      request.onsuccess=()=>{try{if(request.result){result=request.result;unpackTemplates(result.data);}else{const {library,presets}=readLegacy();result={key:'state',revision:1,data:packTemplates(library,recoverCompanyLogos(library,presets))};store.add(result);}}catch(e){error=e;tx.abort();}};
      tx.oncomplete=()=>resolve({revision:result.revision,...unpackTemplates(result.data)});tx.onabort=()=>reject(error||tx.error||new Error('模板迁移失败'));tx.onerror=()=>{};
    });}finally{db.close();}
  }
  async save(library,presets,revision){
    const data=packTemplates(library,presets),db=await this.open();
    try{return await new Promise((resolve,reject)=>{
      const tx=db.transaction('records','readwrite'),store=tx.objectStore('records'),request=store.get('state');let error;
      request.onsuccess=()=>{if(!request.result || request.result.revision!==revision){error=new Error('模板已在其他页面修改，请先保存当前画面并刷新页面。');tx.abort();return;}store.put({key:'state',revision:revision+1,data});};
      tx.oncomplete=()=>resolve(revision+1);tx.onabort=()=>reject(error||tx.error||new Error('模板保存失败'));tx.onerror=()=>{};
    });}finally{db.close();}
  }
}
