import test from 'node:test';
import assert from 'node:assert/strict';
import {packTemplates,unpackTemplates,recoverCompanyLogos} from '../src/template-storage.js';

test('shared image data is stored once while all template metadata and distinct logos survive',()=>{
 const a='data:image/png;base64,AAA=',b='data:image/png;base64,BBB=';
 const library={custom:[{id:'1',company:'常州公交',logo:a,extra:'保留'},{id:'2',company:'常州公交',logo:a},{id:'3',company:'另一公司',logo:b}],overrides:[],hidden:['old']};
 const presets={company:['常州公交'],vehicle:['车型'],routes:['1'],companyLogos:[{name:'常州公交',logo:a}],companyLocations:[{name:'常州公交',city:'常州'}]};
 const packed=packTemplates(library,presets);
 assert.equal(packed.logos.length,2);
 assert.deepEqual(unpackTemplates(packed),{library,presets});
});

test('migration restores an empty company logo from an existing single-company template without changing the originals',()=>{
 const logo='data:image/png;base64,AAA=';
 const library={custom:[{id:'1',company:'常州公交',logo}],overrides:[],hidden:[]};
 const presets={company:['常州公交'],companyLogos:[{name:'常州公交',logo:''}],companyLocations:[]};
 const result=recoverCompanyLogos(library,presets);
 assert.equal(result.companyLogos[0].logo,logo);
 assert.equal(presets.companyLogos[0].logo,'');
});
