const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const code=fs.readFileSync(path.join(__dirname,'../extension/reader.js'),'utf8');
const fn=code.slice(code.indexOf('function applyFormKind('),code.indexOf("window.addEventListener('message',event=>{",code.indexOf('function applyFormKind(')));
let resets=0;const kind={value:''};const ctx={typeFields:{photo_id:[],pilot_certificate:[],medical_certificate:[]},kinds:{photo_id:'Photo ID'},$:()=>kind,generation:0,controller:{abort(){}},busy:true,resetResult(){resets++},buttons(){},status(){}};
vm.runInNewContext(fn,ctx);ctx.applyFormKind('photo_id');assert.equal(kind.value,'photo_id');assert.equal(resets,1);ctx.applyFormKind('photo_id');assert.equal(resets,1);ctx.applyFormKind('medical_certificate');assert.equal(kind.value,'medical_certificate');assert.equal(resets,2);ctx.applyFormKind('invalid');assert.equal(kind.value,'medical_certificate');assert.equal(resets,2);
console.log('Form context checks passed: automatic type, same-type cached result preserved, changed type resets result, invalid hint ignored.');
