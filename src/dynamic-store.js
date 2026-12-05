// 事务完成后才返回成功，避免浏览器存储失败时误报已保存。
export class DynamicStore {
  constructor(name='bus-display-dynamic-v1'){this.name=name;}
  open(){
    return new Promise((resolve,reject)=>{
      const request=indexedDB.open(this.name,1);
      request.onupgradeneeded=()=>request.result.createObjectStore('records',{keyPath:'key'});
      request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error||new Error('无法打开浏览器存储'));
      request.onblocked=()=>reject(new Error('浏览器存储正被其他页面占用'));
    });
  }
  async run(mode,operation){
    const db=await this.open();
    try{return await new Promise((resolve,reject)=>{
      const transaction=db.transaction('records',mode),request=operation(transaction.objectStore('records'));
      transaction.oncomplete=()=>resolve(request.result);transaction.onabort=()=>reject(transaction.error||new Error('浏览器存储失败'));transaction.onerror=()=>reject(transaction.error||new Error('浏览器存储失败'));
    });}finally{db.close();}
  }
  get(key){return this.run('readonly',store=>store.get(key));}
  put(key,value){return this.run('readwrite',store=>store.put({key,value,updatedAt:Date.now()}));}
  delete(key){return this.run('readwrite',store=>store.delete(key));}
  list(){return this.run('readonly',store=>store.getAll());}
}
