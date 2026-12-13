const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
class Input{constructor(){this.tagName='INPUT';this.type='text';this._value='';this.events=[];}get value(){return this._value}set value(v){this._value=v}getAttribute(){return null}dispatchEvent(e){this.events.push(e.type)}}
class File{constructor(){this.name='original.pdf';this.size=100}}
class DataTransfer{constructor(){this.files=[];this.items={add:f=>this.files.push(f)}}}
const date=new Input();
let enabled=false,clicks=0,duplicate=false,current=true,queued=false;
const toggle={getAttribute:k=>k==='aria-checked'?String(enabled):null,click(){enabled=true;clicks++}};
const attrs={'ngf-select':'onFileSelect()','ng-model':'file',datafield:'file','ngf-pattern':'.pdf','ngf-multiple':'false'};
let capture=null,prevented=false,buttonClicks=0;
const button={getAttribute:k=>attrs[k]??null,addEventListener(){},removeEventListener(){},click(){buttonClicks++;capture({target:upload,isTrusted:false,preventDefault(){prevented=true}})}};
const upload={tagName:'INPUT',type:'file',isConnected:true,files:[],getAttribute:k=>attrs[k]??null,dispatchEvent(e){assert.equal(e.type,'change');this.changed=(this.changed||0)+1}};
const group=(name,input)=>({querySelector:()=>({textContent:name}),querySelectorAll:()=>[input]});
const groups=[group('Has Expiration',toggle),group('Expires On* ',date)];
const target={isConnected:true,getClientRects:()=>[{}],querySelector:s=>s==='form'?{}:{textContent:'Photo Id'},querySelectorAll:s=>s==='.form-group'?groups:s==='fileuploader button[ngf-select]'?(duplicate?[button,button]:[button]):s==='fileuploader .files-list'?[{textContent:queued?'existing.pdf':''}]:[]};
const ctx={setTimeout,File,DataTransfer,HTMLInputElement:Input,Event:class{constructor(type){this.type=type}},getComputedStyle:()=>({visibility:'visible'}),document:{addEventListener(n,f){capture=f},removeEventListener(){capture=null},querySelectorAll:s=>s==='button[ngf-select]'?(duplicate?[button,button]:[button]):s==='input[type="file"][ngf-select]'?[upload]:current?[target]:[]}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../extension/form-fill.js'),'utf8'),ctx);
const request={kind:'photo_id',fields:{expiration_date:'01/12/2034'},attach:true,file:new File()};
let result=await ctx.RMFSFormFill.fill(target,request);
assert.equal(date.value,'1/12/2034');assert.equal(clicks,1);assert.equal(upload.files[0],request.file);assert.equal(upload.changed,1);assert.equal(prevented,true);assert.equal(capture,null);assert.deepEqual(date.events,['input','change','blur']);assert.ok(result.filled.includes('Expiration'));
await ctx.RMFSFormFill.fill(target,request);assert.equal(clicks,1);assert.equal(upload.changed,1);
upload.isConnected=false;duplicate=true;result=await ctx.RMFSFormFill.fill(target,{...request,overwrite:true});assert.match(result.attachment,/ambiguous/);assert.equal(upload.changed,1);
duplicate=false;queued=true;result=await ctx.RMFSFormFill.fill(target,{...request,overwrite:true});assert.match(result.attachment,/Existing attachment kept/);assert.equal(upload.changed,1);assert.equal(buttonClicks,1);
assert.equal(ctx.RMFSFormFill.dateValue('01/12/2005',false),'1/12/2005');assert.equal(ctx.RMFSFormFill.dateValue('2005-01-12',false),'1/12/2005');assert.equal(ctx.RMFSFormFill.dateValue('02/30/2034',false),null);
console.log('Photo ID checks passed: custom switch, unpadded date, body-level upload association, duplicate/queued attachment protection.');
})();
