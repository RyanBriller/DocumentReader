const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const created=[];
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.listeners={};this.value='';this.classList={toggle(){}};created.push(this);}
 append(...items){this.children.push(...items)}replaceChildren(...items){this.children=items}remove(){}removeAttribute(){}setAttribute(){}setPointerCapture(){}
 addEventListener(type,fn){this.listeners[type]=fn}getBoundingClientRect(){return {left:0,top:0,width:500,height:700}}
 getContext(){return {drawImage(){},translate(){},rotate(){},strokeRect(){},fillRect(){},getImageData(){return {data:[]}}}}
 toDataURL(){return `${this.width}x${this.height}`}fire(type,event={}){this.listeners[type]?.(event)}
}
const ids=new Map();const document={getElementById(id){if(!ids.has(id))ids.set(id,new Element('div'));return ids.get(id)},createElement(tag){return new Element(tag)},createTextNode(text){return text},querySelectorAll(){return []}};
const context=vm.createContext({location:{search:''},URLSearchParams,document,window:{addEventListener(){}},fetch:async()=>{throw Error('offline')},URL:{},AbortController,setTimeout,clearTimeout,console,documentRegions:()=>[{x:20,y:20,right:300,bottom:300},{x:100,y:400,right:250,bottom:500}]});
vm.runInContext(fs.readFileSync(require('path').join(__dirname,'../extension/reader.js'),'utf8'),context);
const canvas=new Element('canvas');canvas.width=500;canvas.height=700;context.source=canvas;vm.runInContext('showCrop(source,0);imageData=true;busy=false;',context);
assert.equal(vm.runInContext('cropPages.length',context),2);
assert.equal(vm.runInContext('selectedImages().length',context),1,'only initial crop selected');
const right=created.find(e=>e.textContent==='↷ Rotate right');const before=vm.runInContext('[cropPages[0].crop.width,cropPages[0].crop.height]',context);right.fire('click');const after=vm.runInContext('[cropPages[0].crop.width,cropPages[0].crop.height]',context);assert.equal(after[0],before[1]);assert.equal(after[1],before[0]);
const editor=created.find(e=>e.className==='crop-editor');
editor.fire('pointerdown',{clientX:450,clientY:550,button:0,pointerId:1,preventDefault(){}});editor.fire('pointermove',{clientX:350,clientY:650});editor.fire('pointerup');
const drawn=vm.runInContext('[cropPages[0].crop.width,cropPages[0].crop.height]',context);assert(Math.abs(drawn[0]-100)<2&&Math.abs(drawn[1]-100)<2,'drag outside creates crop');
vm.runInContext('cropPages[0].use.checked=false;cropPages[1].use.checked=true;',context);assert.equal(vm.runInContext('selectedImages().length',context),1);
vm.runInContext('cropPages[1].use.checked=false;',context);assert.throws(()=>vm.runInContext('selectedImages()',context),/Select a crop/);
console.log('Crop UI checks passed: separate crops, selection isolation, rotation, manual drawing, empty selection.');
