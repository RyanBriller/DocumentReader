const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
let host,currentTarget={id:1},frames=0;
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.listeners={};this.style={setProperty(k,v){this[k]=v},getPropertyValue(k){return this[k]}};if(tag==='iframe'){frames++;this.contentWindow={postMessage(message){this.lastMessage=message}};}}
 append(...els){this.children.push(...els)}
 attachShadow(){return this.shadowRoot=new Element('shadow')}
 setAttribute(){} focus(){} addEventListener(n,f){this.listeners[n]=f}
 querySelector(s){for(const c of this.children){if((s.startsWith('iframe')&&c.tag==='iframe')||(s==='button'&&c.tag==='button'))return c;const found=c.querySelector(s);if(found)return found;}return null}
}
const ctx={location:{origin:'https://app.flightschedulepro.com'},chrome:{runtime:{getURL:p=>'chrome-extension://test/'+p}},document:{activeElement:{},getElementById:()=>host,createElement:t=>new Element(t),documentElement:{append:e=>host=e}},window:{addEventListener(){},innerWidth:1200,innerHeight:800},RMFSFormFill:{findTarget:kind=>kind==='photo_id'?currentTarget:null},encodeURIComponent};
const code=fs.readFileSync(path.join(__dirname,'../extension/overlay.js'),'utf8');vm.runInNewContext(code,ctx);ctx.RMFSOpenReader();
const frame=host.shadowRoot.querySelector('iframe'),close=host.shadowRoot.querySelector('button');assert.match(frame.src,/kind=photo_id/);frame.retainedResult={test:true};close.listeners.click();assert.equal(host.style.display,'none');
currentTarget={id:2};vm.runInNewContext(code,ctx);ctx.RMFSOpenReader();assert.equal(host.style.display,'block');assert.equal(host.shadowRoot.querySelector('iframe'),frame);assert.equal(frame.retainedResult.test,true);assert.equal(frames,1);assert.equal(frame.contentWindow.lastMessage.kind,'photo_id');
ctx.RMFSResumeReader=()=>{};frame.contentWindow.lastMessage=null;vm.runInNewContext(code,ctx);ctx.RMFSOpenReader('photo_id');assert.equal(frame.contentWindow.lastMessage.kind,'photo_id');
const runtime=ctx.chrome.runtime;ctx.chrome.runtime=undefined;assert.throws(()=>ctx.RMFSOpenReader(),/toolbar icon/);ctx.chrome.runtime=runtime;
console.log('Cache checks passed: close hides, reopen retains same iframe/state, toolbar reinjection creates no duplicate.');
