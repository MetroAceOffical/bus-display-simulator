import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeNewProject} from '../src/layout.js';
import {createProgram} from '../src/dynamic-program.js';
import {DynamicTemplateLibrary} from '../src/dynamic-templates.js';

class MemoryStore {
 constructor(){this.records=new Map();}
 async put(key,value){this.records.set(key,structuredClone(value));}
 async get(key){return this.records.has(key)?{key,value:structuredClone(this.records.get(key))}:undefined;}
 async list(){return [...this.records].map(([key,value])=>({key,value:structuredClone(value)}));}
 async delete(key){this.records.delete(key);}
}
test('动态模板支持保存、读取独立副本、更新和删除',async()=>{
 const store=new MemoryStore(),library=new DynamicTemplateLibrary(store),program=createProgram(makeNewProject());
 const template=await library.create('自定义',program,[]);assert.equal((await library.list()).length,1);
 program.states[0].project.regions[0].text='后续修改';const saved=await library.get(template.id);assert.equal(saved.bundle.program.states[0].project.regions[0].text,'文字');
 await library.update(template.id,'更新',program,[]);assert.equal((await library.get(template.id)).name,'更新');await library.remove(template.id);assert.equal((await library.list()).length,0);
});
test('公共模板只能复制，不能通过普通用户更新或删除',async()=>{
 const library=new DynamicTemplateLibrary(new MemoryStore(),[{id:'builtin-test',name:'公共',bundle:{}}]);
 assert.equal((await library.list()).length,1);await assert.rejects(()=>library.update('builtin-test','修改',createProgram(makeNewProject()),[]));await assert.rejects(()=>library.remove('builtin-test'));
});
