const assert=require('node:assert/strict');
const {documentBounds}=require('../extension/crop.js');
function page(w,h,rects){const p=new Uint8Array(w*h*4).fill(255);for(const [x,y,r,b]of rects)for(let yy=y;yy<b;yy++)for(let xx=x;xx<r;xx++){const i=(yy*w+xx)*4;p[i]=40;p[i+1]=140;p[i+2]=120;}return p;}
assert.equal(documentBounds(page(500,700,[]),500,700),null);
const crop=documentBounds(page(500,700,[[285,30,480,160],[0,0,500,2],[0,0,2,700],[20,600,22,602]]),500,700);
assert(crop&&crop.x<285&&crop.right>480&&crop.y<30&&crop.bottom>160);
assert(crop.x>260&&crop.bottom<190,'must ignore scanner border and specks');
assert.equal(documentBounds(page(500,700,[[10,10,220,160],[270,400,480,550]]),500,700),null,'ambiguous multiple cards keep full page');
console.log('Crop checks passed: blank page, scanner noise, padded card, multiple cards.');

const attached=documentBounds(page(500,700,[[300,0,500,135],[499,0,500,700],[0,0,500,1]]),500,700);
assert(attached&&attached.x>270&&attached.bottom<165,'card touching scanner rules must separate from page border');

const {documentRegions}=require('../extension/crop.js');
const multiple=documentRegions(page(500,700,[[5,20,400,290],[100,305,290,425]]),500,700);
assert.equal(multiple.length,2,'large document and smaller ID both detected');
assert(multiple[0].bottom<=multiple[1].y,'crop padding must not overlap neighboring documents');
