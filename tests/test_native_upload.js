const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
const handlers={},button={disabled:false},target={contains:b=>b===button},input={tagName:'INPUT',type:'file',files:[{name:'test.pdf'}]};let active=target,opened=[],imports=[],encoded=0;
const ctx={Date,document:{addEventListener:(name,fn)=>handlers[name]=fn},RMFSFormFill:{findTarget:k=>k==='photo_id'?active:null},RMFSFileWire:{encode:async file=>{encoded++;return {name:file.name}}},RMFSOpenReader:k=>opened.push(k),RMFSReaderImport:d=>imports.push(d)};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../extension/native-upload.js'),'utf8'),ctx);
const begin=()=>{handlers.click({isTrusted:true,target:{closest:()=>button}});handlers.click({isTrusted:false,target:input});};
begin();await handlers.change({isTrusted:true,target:input});assert.deepEqual(opened,['photo_id']);assert.equal(imports[0].fileData.name,'test.pdf');assert.equal(encoded,1);
await handlers.change({isTrusted:true,target:input});assert.equal(encoded,1,'Selection consumed once');
begin();await handlers.change({isTrusted:false,target:input});assert.equal(encoded,1,'Synthetic attachment event must not reopen reader');
begin();active=null;await handlers.change({isTrusted:true,target:input});assert.equal(opened.length,1,'Do not open for a closed/changed form');
active=target;begin();await handlers.change({isTrusted:true,target:{files:input.files}});assert.equal(opened.length,1,'Unrelated file input ignored');
console.log('Native upload checks passed: exact file picker association, type forwarding, no synthetic/repeat loop, changed form protection.');
})();
