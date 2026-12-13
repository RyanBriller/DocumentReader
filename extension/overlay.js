globalThis.RMFSOpenReader = (requestedKind) => {
  'use strict';
  const runtime=globalThis.chrome?.runtime;
  if(typeof runtime?.getURL!=='function')throw new Error('Document Reader was updated. Click its Chrome toolbar icon to reconnect this page, then try again.');
  let extensionOrigin;
  try{extensionOrigin=runtime.getURL('').replace(/\/$/,'');}catch{throw new Error('Click the Document Reader toolbar icon to reconnect this page after the update.');}
  const id='rmfs-document-reader-overlay';
  const availableKinds=['photo_id','pilot_certificate','instructor_certificate','rental_insurance','medical_certificate'];
  const openKinds=availableKinds.filter(kind=>globalThis.RMFSFormFill?.findTarget(kind));
  const formKind=openKinds.includes(requestedKind)?requestedKind:(openKinds.length===1?openKinds[0]:'');
  let existing=document.getElementById(id);
  if(existing&&globalThis.RMFSOverlayHost!==existing){existing.remove();existing=null;}
  if(existing?.shadowRoot?.querySelector('iframe[data-rmfs-reader]')){
    globalThis.RMFSResumeReader?.();
    existing.shadowRoot.querySelector('iframe[data-rmfs-reader]').contentWindow.postMessage({type:'rmfs-reader-context',kind:formKind},extensionOrigin);
    return;
  }
  let previousFocus=document.activeElement;
  const host=document.createElement('div');host.id=id;globalThis.RMFSOverlayHost=host;
  host.style.cssText='position:fixed!important;inset:0!important;z-index:2147483647!important;display:block!important;pointer-events:none!important;';
  const shadow=host.attachShadow({mode:'open'});
  const style=document.createElement('style');
  style.textContent=`
    :host{all:initial;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#203448}
    .shade{position:fixed;inset:0;background:rgba(18,35,49,.3);backdrop-filter:blur(3px);pointer-events:auto}
    .panel{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(1180px,96vw);height:min(920px,92vh);display:flex;flex-direction:column;background:#f2f5f8;border:1px solid #fff;border-radius:20px;overflow:hidden;box-shadow:0 28px 90px #102c5060;pointer-events:auto}
    .bar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 18px;background:#fff;border-bottom:1px solid #dce5ec;cursor:move;touch-action:none;flex:none}
    .title{font-size:15px;font-weight:750}.note{font-size:11px;color:#637588;margin-top:3px}
    button{font:600 13px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:#edf3f7;color:#345368;border:1px solid #cad8e2;border-radius:9px;padding:8px 14px;cursor:pointer}
    button:focus-visible{outline:3px solid #5c9dd0;outline-offset:2px}
    iframe{width:100%;flex:1;min-height:0;border:0;background:#f2f5f8}
    @media(max-width:600px){.panel{width:100vw;height:96vh;border-radius:14px}.note{max-width:230px}.bar{padding:10px}}
  `;
  const shade=document.createElement('div');shade.className='shade';
  const panel=document.createElement('section');panel.className='panel';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','RMFS Document Reader');
  const bar=document.createElement('header');bar.className='bar';
  const info=document.createElement('div'),title=document.createElement('div'),note=document.createElement('div');
  title.className='title';title.textContent='RMFS Document Reader';note.className='note';note.textContent='Review extracted values · Fill all leaves FSP unsaved';info.append(title,note);
  const close=document.createElement('button');close.type='button';close.textContent='Close';close.setAttribute('aria-label','Close Document Reader');bar.append(info,close);
  const targets=Object.fromEntries(['photo_id','pilot_certificate','instructor_certificate','rental_insurance','medical_certificate'].map(kind=>[kind,globalThis.RMFSFormFill?.findTarget(kind)]));
  const selectedKind=()=>{const active=Object.keys(targets).filter(kind=>targets[kind]);return active.length===1?active[0]:'';};
  const frame=document.createElement('iframe');frame.dataset.rmfsReader='true';frame.title='Document crops and extracted values';frame.src=runtime.getURL('reader.html?overlay=1&parentOrigin='+encodeURIComponent(location.origin)+'&kind='+encodeURIComponent(formKind));
  function dismiss(){host.style.setProperty('display','none','important');if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});}
  globalThis.RMFSResumeReader=()=>{
    previousFocus=document.activeElement;
    for(const kind of Object.keys(targets))targets[kind]=globalThis.RMFSFormFill?.findTarget(kind);
    frame.contentWindow.postMessage({type:'rmfs-reader-context',kind:selectedKind()},extensionOrigin);
    host.style.setProperty('display','block','important');
    note.textContent='Previous document retained · Check the document and intended person before filling · Clear to discard';
    close.focus({preventScroll:true});
  };
  let readerReady=false,pendingImport=null;
  const flushImport=()=>{
    if(readerReady&&pendingImport){frame.contentWindow.postMessage({type:'rmfs-reader-import',...pendingImport},extensionOrigin);pendingImport=null;}
  };
  globalThis.RMFSReaderImport=payload=>{pendingImport=payload;flushImport();};
  let filling=false;
  async function onMessage(event){
    if(event.source!==frame.contentWindow||event.origin!==extensionOrigin)return;
    if(event.data?.type==='rmfs-reader-ready'){readerReady=true;flushImport();return;}
    if(event.data?.type==='rmfs-reader-close'){dismiss();return;}
    if(event.data?.type==='rmfs-reader-fill'&&!filling&&host.style.getPropertyValue('display')!=='none'){
      filling=true;
      try{const request={...event.data,file:event.data.attach?globalThis.RMFSFileWire.decode(event.data.fileData):null};const result=await globalThis.RMFSFormFill.fill(targets[event.data.kind],request);frame.contentWindow.postMessage({type:'rmfs-reader-fill-result',result},extensionOrigin);}
      catch(error){frame.contentWindow.postMessage({type:'rmfs-reader-fill-result',error:error.message||'Could not fill this form.'},extensionOrigin);}
      finally{filling=false;}
    }
  }
  function onResize(){panel.style.left='50%';panel.style.top='50%';panel.style.transform='translate(-50%,-50%)';}
  close.addEventListener('click',dismiss);
  shadow.addEventListener('keydown',event=>{if(event.key==='Escape'){event.stopPropagation();dismiss();}});
  window.addEventListener('message',onMessage);window.addEventListener('resize',onResize);
  let drag=null;
  bar.addEventListener('pointerdown',event=>{if(event.button!==0||event.target===close)return;const rect=panel.getBoundingClientRect();drag={x:event.clientX,y:event.clientY,left:rect.left,top:rect.top};bar.setPointerCapture(event.pointerId);event.preventDefault();});
  bar.addEventListener('pointermove',event=>{if(!drag)return;panel.style.transform='none';panel.style.left=Math.max(0,Math.min(window.innerWidth-panel.offsetWidth,drag.left+event.clientX-drag.x))+'px';panel.style.top=Math.max(0,Math.min(window.innerHeight-panel.offsetHeight,drag.top+event.clientY-drag.y))+'px';});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])bar.addEventListener(type,()=>{drag=null;});
  panel.append(bar,frame);shadow.append(style,shade,panel);document.documentElement.append(host);close.focus({preventScroll:true});
};
