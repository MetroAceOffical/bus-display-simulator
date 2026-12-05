import {createProgramBundle} from './dynamic-bundle.js?v=v3-69';

const prefix='template:';
export class DynamicTemplateLibrary {
  constructor(store,builtins=[]){this.store=store;this.builtins=structuredClone(builtins);}
  async list(){const records=await this.store.list();return [...structuredClone(this.builtins),...records.filter(record=>record.key.startsWith(prefix)).map(record=>record.value)];}
  async get(id){const builtin=this.builtins.find(item=>item.id===id);if(builtin)return structuredClone(builtin);return (await this.store.get(prefix+id))?.value;}
  async create(name,program,fonts,cover=''){
    const title=String(name).trim();if(!title || title.length>60)throw new Error('模板名称无效');
    const template={id:'dynamic-'+crypto.randomUUID(),name:title,cover,bundle:createProgramBundle(program,fonts)};await this.store.put(prefix+template.id,template);return structuredClone(template);
  }
  async update(id,name,program,fonts,cover=''){
    if(this.builtins.some(item=>item.id===id))throw new Error('公共模板不能直接修改，请另存为新模板');
    const existing=await this.get(id);if(!existing)throw new Error('模板不存在');const title=String(name).trim();if(!title || title.length>60)throw new Error('模板名称无效');
    const template={...existing,name:title,cover,bundle:createProgramBundle(program,fonts)};await this.store.put(prefix+id,template);return structuredClone(template);
  }
  async remove(id){if(this.builtins.some(item=>item.id===id))throw new Error('公共模板不能删除');if(!await this.get(id))throw new Error('模板不存在');await this.store.delete(prefix+id);}
}
