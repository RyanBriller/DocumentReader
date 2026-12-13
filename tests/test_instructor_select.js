const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
let active=null;
class Input{constructor(widget){this.widget=widget;this.tagName='INPUT';this.type='text';this._value=''}get value(){return this._value}set value(v){this._value=v}focus(){active=this.widget}click(){active=this.widget}dispatchEvent(){}}
function widget(options){const w={options,tokens:[],querySelector(){return this.input},querySelectorAll(){return this.tokens.map(textContent=>({textContent}))}};w.input=new Input(w);return w;}
const categories=widget(['AIRPLANE SINGLE ENGINE LAND','AIRPLANE MULTIENGINE LAND']),ratings=widget(['INSTRUMENT AIRPLANE']);
const target={isConnected:true,getClientRects:()=>[{}],querySelector:s=>s==='#s2id_categories'?categories:s==='#s2id_ratings'?ratings:s==='form'?{}:{textContent:'Flight Instructor Certificate (FAA)'},querySelectorAll:()=>[]};
const ctx={setTimeout,HTMLInputElement:Input,Event:class{},KeyboardEvent:class{},MouseEvent:class{},getComputedStyle:()=>({visibility:'visible'}),document:{querySelectorAll(s){
 if(!s.includes('select2-drop-active'))return [target];
 return (active?.options||[]).filter(v=>v===active.input.value).map(textContent=>({textContent,getClientRects:()=>[{}],dispatchEvent(){active.tokens.push(textContent)}}));
}}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../extension/form-fill.js'),'utf8'),ctx);
let result=await ctx.RMFSFormFill.fill(target,{kind:'instructor_certificate',fields:{ratings:'AIRPLANE SINGLE ENGINE LAND; AIRPLANE MULTIENGINE LAND; INSTRUMENT AIRPLANE'}});
assert.equal(categories.tokens.length,2);assert.equal(ratings.tokens.length,1);assert.equal(result.filled.length,3);assert.equal(result.skipped.length,0);assert.ok(result.filled.every(label=>label.startsWith('Instruction ')));
assert.equal(ctx.RMFSFormFill.findTarget('pilot_certificate'),null);
await ctx.RMFSFormFill.fill(target,{kind:'instructor_certificate',fields:{ratings:'AIRPLANE SINGLE ENGINE LAND'}});assert.equal(categories.tokens.length,2);
console.log('Instructor checks passed: multiple categories, separate instrument rating, token confirmation, no duplicates.');
})();
