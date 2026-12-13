(() => {
  globalThis.RMFSFormButtonsCleanup?.();
  document.querySelectorAll('[data-rmfs-auto-fill]').forEach(button=>button.remove());
  globalThis.RMFSShowReaderError=(target,error)=>{
    let note=target.querySelector('[data-rmfs-reader-error]');
    if(!note){note=document.createElement('p');note.dataset.rmfsReaderError='true';note.setAttribute('role','alert');note.style.cssText='color:#a12727;margin:10px;font:14px system-ui';(target.querySelector('fileuploader')||target).append(note);}
    note.textContent=error?.message||'Could not open Document Reader. Click its Chrome toolbar icon to reconnect this page.';
  };
  function update(){
    for(const kind of ['photo_id','pilot_certificate','instructor_certificate','rental_insurance','medical_certificate']){
      const target=globalThis.RMFSFormFill.findTarget(kind);
      if(!target||target.querySelector('[data-rmfs-auto-fill]'))continue;
      const anchor=target.querySelector('fileuploader')||target.querySelector('form');
      if(!anchor)continue;
      const button=document.createElement('button');
      button.type='button';button.dataset.rmfsAutoFill='true';button.textContent='Auto Fill';
      button.title='Open Document Reader to review and fill this document';
      button.style.cssText='display:inline-block;margin:10px 8px;padding:9px 16px;border:0;border-radius:8px;background:#176f87;color:white;font:600 14px system-ui;cursor:pointer';
      button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();try{globalThis.RMFSOpenReader(kind);target.querySelector('[data-rmfs-reader-error]')?.remove();}catch(error){globalThis.RMFSShowReaderError(target,error);}});
      anchor.append(button);
    }
  }
  let scheduled=false;
  const observer=new MutationObserver(()=>{if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;update();});});
  observer.observe(document.documentElement,{childList:true,subtree:true});
  globalThis.RMFSFormButtonsCleanup=()=>observer.disconnect();
  update();
})();
