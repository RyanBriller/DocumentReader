const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
class Input{constructor(){this.tagName='INPUT';this.type='text';this._value=''}get value(){return this._value}set value(v){this._value=v}getAttribute(){return null}dispatchEvent(){}}
let title='Flight Instructor Certificate (FAA)',inputs={};
const target={isConnected:true,getClientRects:()=>[{}],querySelector:s=>s==='form'?{}:s.startsWith('#')?null:{textContent:title},querySelectorAll:s=>s==='.form-group'?Object.entries(inputs).map(([label,input])=>({querySelector:()=>({textContent:label+'*'}),querySelectorAll:()=>[input]})):[]};
const ctx={HTMLInputElement:Input,Event:class{},getComputedStyle:()=>({visibility:'visible'}),document:{querySelectorAll:()=>[target]}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../extension/form-fill.js'),'utf8'),ctx);
inputs=Object.fromEntries(['Certificate #','Issued On','Expires','Restrictions / Limitations'].map(k=>[k,new Input()]));
await ctx.RMFSFormFill.fill(target,{kind:'instructor_certificate',fields:{document_number:'00123',issue_date:'02 JUN 2026',expiration_date:null,limitations:'Synthetic text'}});assert.equal(inputs['Certificate #'].value,'00123');assert.equal(inputs['Issued On'].value,'6/2/2026');assert.equal(inputs.Expires.value,'');
title='Aircraft Rental Insurance';inputs=Object.fromEntries(['Provider','Policy #','Agent Name','Agent Phone','Expires On'].map(k=>[k,new Input()]));
const result=await ctx.RMFSFormFill.fill(target,{kind:'rental_insurance',fields:{insurance_provider:'Example Insurer',document_number:'000123',insurance_agent_name:'DO NOT FILL',insurance_agent_phone:'555-0100',expiration_date:'2027-01-09'}});assert.equal(inputs.Provider.value,'Example Insurer');assert.equal(inputs['Policy #'].value,'000123');assert.equal(inputs['Agent Name'].value,'');assert.equal(inputs['Agent Phone'].value,'');assert.equal(inputs['Expires On'].value,'1/9/2027');assert.equal(result.filled.length,3);
console.log('Added form checks passed: instructor fields, no invented expiration, insurance fields and missing agent left blank.');
})();
