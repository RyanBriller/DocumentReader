'use strict';
const $ = id => document.getElementById(id);
function hostOrigin(){
  const candidate=new URLSearchParams(location.search).get('parentOrigin')||document.referrer;
  const url=new URL(candidate);
  if(url.protocol!=='https:'||!(url.hostname==='flightschedulepro.com'||url.hostname.endsWith('.flightschedulepro.com')))throw new Error('Open the reader from the FSP document form.');
  return url.origin;
}
let cropPages = [], sourceFile=null, latestResult=null, importingFromFSP=false;
const typeFields={photo_id:['id_type','document_number','expiration_date'],pilot_certificate:['pilot_certificate_level','document_number','issue_date','ratings','limitations'],rental_insurance:['insurance_provider','document_number','expiration_date'],instructor_certificate:['document_number','issue_date','expiration_date','ratings','limitations'],medical_certificate:['medical_class','date_of_birth','examination_date','limitations']};
let imageData = null, imageURL = null, ready = false, busy = false, generation = 0, resultJSON = '', controller = null;
const labels = {insurance_provider:'Provider',insurance_agent_name:'Agent name',insurance_agent_phone:'Agent phone',id_type:'ID type',full_name:'Full name',first_name:'First name',last_name:'Last name',date_of_birth:'Date of birth',address:'Address',document_number:'Document number',issuing_authority:'Issuing authority',issue_date:'Issue date',expiration_date:'Printed expiration',pilot_certificate_level:'Pilot certificate level',ratings:'Ratings',medical_class:'Medical class',examination_date:'Examination date',limitations:'Limitations'};
const kinds = {photo_id:'Photo ID',pilot_certificate:'Pilot certificate',rental_insurance:'Aircraft rental insurance',instructor_certificate:'Flight instructor certificate',medical_certificate:'Medical certificate',other:'Other document',unreadable:'Could not read document'};
function status(text) { $('status').textContent = text; }
function buttons() { document.querySelectorAll('#crop-pages input, #crop-pages button').forEach(input=>input.disabled=busy); $('read').disabled = !$('kind').value || !imageData || !cropPages.some(page=>page.use.checked) || !ready || busy; $('file').disabled = busy; $('kind').disabled = busy; }
async function api(path, options = {}) {
  const configResponse = await fetch('connection.json', {cache:'no-store'});
  if (!configResponse.ok) throw new Error('Start the local helper using Start.command, then click Check connection.');
  const config = await configResponse.json();
  if (config.url !== 'http://127.0.0.1:8766' || typeof config.token !== 'string') throw new Error('Restart the local helper.');
  const response = await fetch(config.url + path, {...options, cache:'no-store', headers:{'X-RMFS-Token':config.token,...(options.body ? {'Content-Type':'application/json'} : {})}});
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'The local helper could not complete this request.');
  return data;
}
async function connect() {
  try {
    const data = await api('/health');
    ready = data.ready;
    $('remember-text').textContent = `Remember on this computer using ${data.credential_store || 'system credential storage'}`;
    $('remember-label').hidden = !data.remember_supported;
    $('remember-key').disabled = !data.remember_supported;
    $('forget-key').hidden = !ready && !data.saved_key && !data.credential_error;
    $('connection-title').textContent = ready ? `OpenAI key configured · ${data.model === 'gpt-6.1-terra' ? 'GPT-6.1 Terra' : data.model}` : 'Local helper ready · Connect OpenAI';
    $('connection-note').textContent = data.credential_error || (ready ? (data.saved_key ? `API key saved in ${data.credential_store}. It will reconnect when the helper restarts.` : 'Ready to read. Your API key is held only in the helper’s memory.') : 'Enter your OpenAI API key below.');
    $('key-form').hidden = ready;
  } catch {
    ready = false;
    $('connection-title').textContent = 'Start the local helper';
    $('connection-note').textContent = 'Start the local helper: Start.cmd on Windows or Start.command on Mac, then click Check connection.';
    $('key-form').hidden = true;
  }
  buttons();
}
$('reconnect').addEventListener('click', connect);
$('key-form').addEventListener('submit', async event => {
  event.preventDefault();
  const key = $('api-key').value.trim();
  $('api-key').value = '';
  try { await api('/configure', {method:'POST', body:JSON.stringify({key,remember:!$('remember-key').disabled && $('remember-key').checked})}); await connect(); }
  catch (error) { $('connection-note').textContent = error.message; }
});
$('forget-key').addEventListener('click',async()=>{
  const button=$('forget-key');button.disabled=true;
  try{await api('/forget-key',{method:'POST',body:'{}'});await connect();status('Disconnected. The saved key was removed, if present.');}
  catch(error){$('connection-note').textContent=error.message;}
  finally{button.disabled=false;}
});
function resetResult() { latestResult=null; $('fill-controls').hidden=true; $('fill-status').textContent=''; $('result').hidden = true; $('empty').hidden = false; $('fields').replaceChildren(); $('warnings').replaceChildren(); $('raw').textContent = ''; $('json').textContent = ''; resultJSON = ''; }
function clear() {
  generation++; controller?.abort(); controller = null;
  sourceFile=null; imageData = null; cropPages = []; $('crop-pages').replaceChildren();
  if (imageURL) URL.revokeObjectURL(imageURL);
  imageURL = null; $('preview').removeAttribute('src'); $('preview').hidden = true; $('pdf-preview').hidden = true; $('preview-wrap').hidden = true;
  $('file').value = ''; $('filename').textContent = ''; $('api-key').value = '';
  busy = false; resetResult(); buttons(); status('Cleared. Choose another document.');
}
$('clear').addEventListener('click', clear);
function selectedImages() {
  const selected=cropPages.filter(page=>page.use.checked);
  if(!selected.length)throw new Error('Select a crop to read first.');
  return selected.map(page=>page.crop.toDataURL('image/jpeg',.95));
}
function showCrop(canvas, index) {
  const bounds=documentRegions(canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);
  const section=document.createElement('section');section.className='crop-page';
  const heading=document.createElement('h3');heading.textContent=`Page ${index+1} · ${bounds.length} suggested document${bounds.length===1?'':'s'}`;section.append(heading);
  const note=document.createElement('p');note.textContent='Read separate documents separately. Select both sides only when they belong to the same document. Only checked crops are sent; the full page is not included.';section.append(note);
  const list=document.createElement('div');section.append(list);
  const add=document.createElement('button');add.className='quiet';add.textContent='Add another crop';section.append(add);
  $('crop-pages').append(section);
  let serial=0;
  function addCrop(bounds) {
    const number=++serial,box=document.createElement('section');box.className='crop-document';
    const title=document.createElement('h4');title.textContent=`Page ${index+1} · Crop ${number}`;box.append(title);
    const marked=document.createElement('canvas');marked.width=canvas.width;marked.height=canvas.height;
    const crop=document.createElement('canvas');
    const images=document.createElement('div');images.className='crop-images';
    for(const [label,node] of [['Original · crop outlined',marked],['Selected crop · rotated view',crop]]){const figure=document.createElement('figure'),caption=document.createElement('figcaption');caption.textContent=label;figure.append(caption,node);images.append(figure);}box.append(images);
    const label=document.createElement('label'),use=document.createElement('input');use.type='checkbox';use.checked=cropPages.length===0;label.append(use,document.createTextNode(' Include this crop in the next read'));box.append(label);
    const note=document.createElement('p');note.textContent='Drag inside the green box to move it; drag a corner or edge to resize. Drag outside it to draw a new box. Select this crop and rotate upright before reading.';box.append(note);
    const controls=document.createElement('div');controls.className='crop-controls';
    const initial=bounds||{x:0,y:0,right:canvas.width,bottom:canvas.height};
    const values=[initial.x/canvas.width*100,initial.y/canvas.height*100,initial.right/canvas.width*100,initial.bottom/canvas.height*100];
    const inputs=values.map((value,i)=>{const wrap=document.createElement('label'),input=document.createElement('input');wrap.textContent=['Left %','Top %','Right %','Bottom %'][i];input.type='number';input.min=0;input.max=100;input.step=.1;input.value=value.toFixed(1);wrap.append(input);controls.append(wrap);return input;});box.append(controls);
    const actions=document.createElement('div');actions.className='crop-actions';
    const left=document.createElement('button'),right=document.createElement('button'),remove=document.createElement('button'),angle=document.createElement('span');
    left.textContent='↶ Rotate left';right.textContent='↷ Rotate right';remove.textContent='Remove crop';
    for(const button of [left,right,remove])button.className='quiet';actions.append(left,right,angle,remove);box.append(actions);
    const page={crop,use};cropPages.push(page);let rotation=0;
    function update(){
      let [l,t,r,b]=inputs.map(input=>Math.max(0,Math.min(100,Number(input.value)||0)));
      l=Math.min(l,99.9);t=Math.min(t,99.9);r=Math.min(100,Math.max(l+.1,r));b=Math.min(100,Math.max(t+.1,b));
      const x=Math.floor(l*canvas.width/100),y=Math.floor(t*canvas.height/100),w=Math.min(canvas.width-x,Math.max(1,Math.ceil((r-l)*canvas.width/100))),h=Math.min(canvas.height-y,Math.max(1,Math.ceil((b-t)*canvas.height/100)));
      crop.width=rotation%180?h:w;crop.height=rotation%180?w:h;
      const ctx=crop.getContext('2d');ctx.translate(crop.width/2,crop.height/2);ctx.rotate(rotation*Math.PI/180);ctx.drawImage(canvas,x,y,w,h,-w/2,-h/2,w,h);
      const markedCtx=marked.getContext('2d');markedCtx.drawImage(canvas,0,0);markedCtx.strokeStyle='#00a887';markedCtx.lineWidth=Math.max(3,canvas.width/250);markedCtx.strokeRect(x,y,w,h);
      const handle=Math.max(8,canvas.width/65);markedCtx.fillStyle='#00a887';
      for(const [hx,hy] of [[x,y],[x+w/2,y],[x+w,y],[x,y+h/2],[x+w,y+h/2],[x,y+h],[x+w/2,y+h],[x+w,y+h]])markedCtx.fillRect(hx-handle/2,hy-handle/2,handle,handle);
      angle.textContent=`${rotation}°`;box.classList.toggle('crop-selected',use.checked);resetResult();
    }
    marked.className='crop-editor';marked.setAttribute('aria-label',`Page ${index+1} crop ${number}. Drag to move or resize; percentage fields also adjust the box.`);
    let drag=null;
    function point(event){
      const rect=marked.getBoundingClientRect(),scale=Math.min(rect.width/canvas.width,rect.height/canvas.height);
      const ox=(rect.width-canvas.width*scale)/2,oy=(rect.height-canvas.height*scale)/2;
      return {x:Math.max(0,Math.min(100,(event.clientX-rect.left-ox)/(canvas.width*scale)*100)),y:Math.max(0,Math.min(100,(event.clientY-rect.top-oy)/(canvas.height*scale)*100)),tx:12/(canvas.width*scale)*100,ty:12/(canvas.height*scale)*100};
    }
    marked.addEventListener('pointerdown',event=>{
      if(busy||event.button!==0)return;
      const p=point(event),[l,t,r,b]=inputs.map(input=>Number(input.value));
      const withinX=p.x>=l-p.tx&&p.x<=r+p.tx,withinY=p.y>=t-p.ty&&p.y<=b+p.ty;
      const edges={left:withinY&&Math.abs(p.x-l)<p.tx,right:withinY&&Math.abs(p.x-r)<p.tx,top:withinX&&Math.abs(p.y-t)<p.ty,bottom:withinX&&Math.abs(p.y-b)<p.ty};
      const mode=Object.values(edges).some(Boolean)?'resize':p.x>=l&&p.x<=r&&p.y>=t&&p.y<=b?'move':'draw';
      drag={start:p,values:[l,t,r,b],edges,mode};marked.setPointerCapture(event.pointerId);event.preventDefault();
    });
    marked.addEventListener('pointermove',event=>{
      if(!drag||busy)return;
      const p=point(event),dx=p.x-drag.start.x,dy=p.y-drag.start.y;let [l,t,r,b]=drag.values;
      if(drag.mode==='draw'){l=Math.min(drag.start.x,p.x);r=Math.max(drag.start.x,p.x);t=Math.min(drag.start.y,p.y);b=Math.max(drag.start.y,p.y);}
      else if(drag.mode==='move'){const mx=Math.max(-l,Math.min(100-r,dx)),my=Math.max(-t,Math.min(100-b,dy));l+=mx;r+=mx;t+=my;b+=my;}
      else{if(drag.edges.left)l=Math.min(r-.1,p.x);if(drag.edges.right)r=Math.max(l+.1,p.x);if(drag.edges.top)t=Math.min(b-.1,p.y);if(drag.edges.bottom)b=Math.max(t+.1,p.y);}
      [l,t,r,b].forEach((value,i)=>inputs[i].value=Math.max(0,Math.min(100,value)).toFixed(1));update();
    });
    for(const name of ['pointerup','pointercancel','lostpointercapture'])marked.addEventListener(name,()=>{drag=null;});
    inputs.forEach(input=>input.addEventListener('input',update));use.addEventListener('change',()=>{update();buttons();});
    left.addEventListener('click',()=>{rotation=(rotation+270)%360;update();});right.addEventListener('click',()=>{rotation=(rotation+90)%360;update();});
    remove.addEventListener('click',()=>{cropPages=cropPages.filter(item=>item!==page);box.remove();resetResult();buttons();});
    update();list.append(box);
  }
  for(const region of bounds.length?bounds:[null])addCrop(region);
  add.addEventListener('click',()=>{addCrop(null);buttons();});
}
$('file').addEventListener('change', async () => {
  const file=$('file').files[0];if(!file)return; sourceFile=file;
  const fromFSP=importingFromFSP;importingFromFSP=false;
  $('attach-original').checked=!fromFSP;
  $('attachment-note').textContent=fromFSP?'This file is already selected in FSP. Fill all will fill fields without attaching it again.':'Includes every page of the original file, not only selected crops. FSP may upload the attachment immediately.';
  const turn=++generation;resetResult();imageData=null;cropPages=[];$('crop-pages').replaceChildren();$('preview-wrap').hidden=true;buttons();
  if(file.size>10*1024*1024){status('Choose a file under 10 MB.');return;}
  const isPDF=file.type==='application/pdf'||(!file.type&&/\.pdf$/i.test(file.name));
  if(!isPDF&&!['image/jpeg','image/png','image/webp'].includes(file.type)){status('Choose a PDF, JPG, PNG, or WebP.');return;}
  busy=true;buttons();status(isPDF?'Rendering PDF locally and finding document edges…':'Finding document edges locally…');
  try {
    let sources=[file];
    if(isPDF){const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(new Blob([file],{type:'application/pdf'}));});const response=await api('/preview',{method:'POST',body:JSON.stringify({document:data})});sources=response.pages.map(data=>{const encoded=data.split(',')[1],bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));return new Blob([bytes],{type:'image/png'});});}
    let pageIndex=0;
    for(const source of sources){
      const bitmap=await createImageBitmap(source);
      try {
        if(turn!==generation)return;
        if(bitmap.width*bitmap.height>40000000)throw new Error('Image is too large. Choose a smaller file.');
        const scale=Math.min(1,3000/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);
        const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);showCrop(canvas,pageIndex++);
      }finally{bitmap.close();}
    }
    if(turn!==generation)return;
    imageData=true;$('preview-wrap').hidden=false;$('filename').textContent=file.name;status('Crops ready. Select one document to read, adjust its edges, and rotate it upright. You can select front and back together. Nothing has been sent to OpenAI.');
  }catch(error){if(turn===generation){cropPages=[];$('crop-pages').replaceChildren();status(error.message||'Could not prepare this document. For PDFs, start the updated local helper.');}}
  finally{if(turn===generation){busy=false;buttons();}}
});
function render(result) {
  resetResult();
  $('document-type').textContent = kinds[result.document_type] || 'Document';
  const warnings = ['Review every value against the document. These are extracted values, not verified facts.',...result.warnings];
  warnings.forEach(text => { const li = document.createElement('li'); li.textContent = text; $('warnings').append(li); });
  const relevant=typeFields[$('kind').value]||Object.keys(labels);
  for (const key of relevant) { const label=labels[key];
    const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = label; const value = result.fields[key]; const input=document.createElement('input');input.type='text';input.value=value||'';input.placeholder=(key.endsWith('_date')||key==='date_of_birth')?'MM/DD/YYYY or YYYY-MM-DD':'Not found / unclear';input.dataset.field=key;input.setAttribute('aria-label',label);dd.append(input); row.append(dt,dd); $('fields').append(row);
  }
  resultJSON = JSON.stringify(result,null,2); $('json').textContent = resultJSON; $('raw').textContent = result.raw_text || 'No text detected.';
  latestResult=result;
  const matches=result.document_type===$('kind').value;
  $('type-warning').textContent=matches?'Edit any value before filling. Use MM/DD/YYYY or YYYY-MM-DD for dates. Blank values will be skipped.':'The extracted document type does not match your selection. Choose the correct type and read again.';
  $('attachment-name').textContent=sourceFile?.name||'No file';
  $('fill-controls').hidden=!matches||new URLSearchParams(location.search).get('overlay')!=='1';
  $('fill-all').disabled=false;
  $('empty').hidden = true; $('result').hidden = false;
}
$('read').addEventListener('click', async () => {
  if (!$('kind').value || !imageData || !cropPages.some(page=>page.use.checked) || !ready || busy) return;
  const turn = ++generation; busy = true; buttons(); resetResult();
  controller = new AbortController(); const active = controller;
  const timeout = setTimeout(() => active.abort(),150000);
  status('Reading with GPT… This may take a minute.');
  try {
    const payload=JSON.stringify({document:selectedImages(),kind:$('kind').value});
    if(payload.length>15*1024*1024)throw new Error('These previews are too large to send together. Select fewer crops or split the document into fewer pages.');
    const data = await api('/extract',{method:'POST',body:payload,signal:active.signal});
    if (turn !== generation) return;
    render(data.result); status('Finished. Review the values and any warnings.');
  } catch(error) {
    if (turn === generation) status(error.name === 'AbortError' ? 'The request timed out. It may still be processing; check before retrying.' : error.message);
  } finally { clearTimeout(timeout); if (turn === generation) {busy=false;controller=null;buttons();} }
});
$('copy').addEventListener('click',async () => {
  try { await navigator.clipboard.writeText(resultJSON); status('JSON copied.'); }
  catch { status('Copy was unavailable. Open Extracted JSON and select the text to copy it.'); }
});
window.addEventListener('pagehide', () => { controller?.abort(); if (imageURL) URL.revokeObjectURL(imageURL); imageData=null;cropPages=[];resultJSON='';sourceFile=null;latestResult=null; });
applyFormKind(new URLSearchParams(location.search).get('kind'));
connect();

if(new URLSearchParams(location.search).get('overlay')==='1'){
  document.body.classList.add('in-overlay');
  window.addEventListener('keydown',event=>{
    if(event.key==='Escape'){
      let parentOrigin;try{parentOrigin=hostOrigin();}catch{return;}
      window.parent.postMessage({type:'rmfs-reader-close'},parentOrigin);
    }
  });
}

function applyFormKind(kind){
  if(!Object.prototype.hasOwnProperty.call(typeFields,kind)||$('kind').value===kind)return;
  generation++;controller?.abort();controller=null;busy=false;
  $('kind').value=kind;resetResult();buttons();
  status(`Document type selected from the open FSP form: ${kinds[kind]}.`);
}
window.addEventListener('message',event=>{
  let origin;try{origin=hostOrigin();}catch{return;}
  if(event.source!==window.parent||event.origin!==origin||event.data?.type!=='rmfs-reader-context')return;
  applyFormKind(event.data.kind);
});
$('kind').addEventListener('change',()=>{resetResult();buttons();});
let fillTimer=null;
$('fill-all').addEventListener('click',async event=>{
  if(!latestResult||latestResult.document_type!==$('kind').value)return;
  let parentOrigin;try{parentOrigin=hostOrigin();}catch{$('fill-status').textContent='Close this reader and reopen it from FSP to connect Fill all.';return;}
  const fields={};$('fields').querySelectorAll('input[data-field]').forEach(input=>fields[input.dataset.field]=input.value.trim()||null);
  $('fill-all').disabled=true;$('fill-status').textContent='Filling the open form…';
  clearTimeout(fillTimer);
  fillTimer=setTimeout(()=>{$('fill-all').disabled=false;$('fill-status').textContent='No response from the form. Check its fields and attachment before retrying. Reopen the reader if needed.';},8000);
  const turn=generation,kind=$('kind').value,attach=$('attach-original').checked,overwrite=$('overwrite-fields').checked;
  try{
    const fileData=attach?await RMFSFileWire.encode(sourceFile):null;
    if(turn!==generation){clearTimeout(fillTimer);$('fill-all').disabled=false;return;}
    window.parent.postMessage({type:'rmfs-reader-fill',kind,fields,attach,fileData,overwrite},parentOrigin);
  }catch(error){clearTimeout(fillTimer);$('fill-all').disabled=false;$('fill-status').textContent=error.message||'Could not prepare the original file.';}
});
window.addEventListener('message',event=>{
  let parentOrigin;try{parentOrigin=hostOrigin();}catch{return;}
  if(event.source!==window.parent||event.origin!==parentOrigin||event.data?.type!=='rmfs-reader-fill-result')return;
  $('fill-all').disabled=false;
  clearTimeout(fillTimer);
  const result=event.data.result;
  $('fill-status').textContent=event.data.error||[`Filled: ${result.filled.join(', ')||'none'}.`,...result.skipped,result.attachment,result.message].join(' ');
});

window.addEventListener('message',event=>{
  let origin;try{origin=hostOrigin();}catch{return;}
  if(event.source!==window.parent||event.origin!==origin||event.data?.type!=='rmfs-reader-import')return;
  if(!Object.prototype.hasOwnProperty.call(typeFields,event.data.kind))return;
  generation++;controller?.abort();controller=null;busy=false;resetResult();
  applyFormKind(event.data.kind);
  if(event.data.error){status(event.data.error);buttons();return;}
  try{
    const file=RMFSFileWire.decode(event.data.fileData),transfer=new DataTransfer();transfer.items.add(file);
    $('file').files=transfer.files;importingFromFSP=true;
    $('file').dispatchEvent(new Event('change',{bubbles:true}));
  }catch(error){importingFromFSP=false;status(error.message||'Could not import this file.');buttons();}
});
if(new URLSearchParams(location.search).get('overlay')==='1'){
  try{window.parent.postMessage({type:'rmfs-reader-ready'},hostOrigin());}catch{}
}
