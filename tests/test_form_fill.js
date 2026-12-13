const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
class File {constructor(){this.name='original.pdf';this.size=123;}}
class DataTransfer {constructor(){this.files=[];this.items={add:f=>this.files.push(f)};}}
const upload={files:[],dispatchEvent(e){assert.equal(e.type,'change');this.changed=(this.changed||0)+1;}};
let current=true;
const target={isConnected:true,getClientRects:()=>[{}],querySelector:s=>s==='form'?{}:{textContent:'Pilot Certificate (FAA)'},querySelectorAll:s=>s==='input[type="file"]'?[upload]:[]};
const context={File,DataTransfer,Event:class{constructor(type){this.type=type;}},document:{querySelectorAll:()=>current?[target]:[]},getComputedStyle:()=>({visibility:'visible'})};
vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'../extension/form-fill.js'),'utf8'),context);
const {fill,dateValue}=context.RMFSFormFill,file=new File(),request={kind:'pilot_certificate',fields:{},attach:true,file};
let result=await fill(target,request);assert.equal(upload.files[0],file);assert.equal(upload.changed,1);assert.match(result.attachment,/original.pdf/);
await fill(target,request);assert.equal(upload.changed,1,'Repeat keeps existing selection');
await fill(target,{...request,attach:false,overwrite:true});assert.equal(upload.changed,1);
await fill(target,{...request,overwrite:true});assert.equal(upload.changed,2);
current=false;await assert.rejects(()=>fill(target,request),/matching FSP/);assert.equal(upload.changed,2);
assert.equal(dateValue('2 JUN 2026',false),'6/2/2026');assert.equal(dateValue('2026-06-02',true),'2026-06-02');assert.equal(dateValue('31 FEB 2026',true),null);assert.equal(dateValue('6/2/2026',true),'2026-06-02');
console.log('Form checks passed: original file identity, upload event, repeated-fill protection, opt out, stale form refusal, dates.');
})();
