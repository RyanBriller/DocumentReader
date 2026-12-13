const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
class Input{constructor(){this.tagName='INPUT';this.type='text';this._value=''}get value(){return this._value}set value(v){this._value=v}getAttribute(){return null}dispatchEvent(){}}
class Select extends Input{constructor(){super();this.tagName='SELECT';this.options=['','First','Second','Third','BasicMed'].map((textContent,i)=>({textContent,value:String(i)}));}get value(){return this._value}set value(v){this._value=v}get selectedOptions(){return this.options.filter(o=>o.value===this.value)}}
const inputs={'Class/BasicMed':new Select(),'Certificate #':new Input(),'Date of Birth':new Input(),'Exam Date':new Input(),'Restrictions / Limitations':new Input(),'1st Class Expires':new Input(),'2nd Class Expires':new Input(),'3rd Class Expires':new Input()};
let calculations=0;const calculator={textContent:'Calculate Expiration Dates',getClientRects:()=>[{}],click(){calculations++;for(const key of ['1st Class Expires','2nd Class Expires','3rd Class Expires'])inputs[key].value='1/1/2030'}};
const groups=Object.entries(inputs).map(([label,input])=>({querySelector:()=>({textContent:label+'*'}),querySelectorAll:()=>[input]}));
const target={isConnected:true,getClientRects:()=>[{}],querySelector:s=>s==='form'?{}:{textContent:'Medical Certificate / BasicMed (FAA)'},querySelectorAll:s=>s==='.form-group'?groups:s==='button'?[calculator]:[]};
const ctx={setTimeout,HTMLInputElement:Input,HTMLSelectElement:Select,document:{querySelectorAll:()=>[target]},getComputedStyle:()=>({visibility:'visible'}),Event:class{constructor(type){this.type=type}}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../extension/form-fill.js'),'utf8'),ctx);
const fields={medical_class:'First Class',document_number:'DO NOT FILL',date_of_birth:'12 JAN 2005',examination_date:'07/15/2025',limitations:'Synthetic limitation'};
const result=await ctx.RMFSFormFill.fill(target,{kind:'medical_certificate',fields});assert.equal(inputs['Class/BasicMed'].selectedOptions[0].textContent,'First');assert.equal(inputs['Date of Birth'].value,'1/12/2005');assert.equal(inputs['Exam Date'].value,'7/15/2025');assert.equal(inputs['Certificate #'].value,'');assert.equal(calculations,1);assert.equal(result.filled.filter(s=>s.includes('calculated by FSP')).length,3);
await ctx.RMFSFormFill.fill(target,{kind:'medical_certificate',fields});assert.equal(calculations,1,'Preserve existing expiration values');
for(const input of Object.values(inputs))input.value='';
await ctx.RMFSFormFill.fill(target,{kind:'medical_certificate',fields:{...fields,date_of_birth:null}});assert.equal(calculations,1,'Missing DOB must not calculate');
console.log('Medical checks passed: Class/BasicMed mapping, First Class alias, DOB/exam formats, blank certificate number, native calculation and preservation.');
})();
