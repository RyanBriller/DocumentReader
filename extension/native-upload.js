(() => {
  globalThis.RMFSNativeUploadCleanup?.();
  let pending=null,sequence=0;
  const kinds=['photo_id','pilot_certificate','instructor_certificate','rental_insurance','medical_certificate'];
  const onClick=event=>{
    const element=event.target;
    if(element?.tagName==='INPUT'&&element.type==='file'){
      if(pending&&Date.now()-pending.started<1000)pending.input=element;
      return;
    }
    const button=element?.closest?.('fileuploader button[ngf-select]');
    if(!event.isTrusted||!button||button.disabled)return;
    pending=null;sequence++;
    for(const kind of kinds){
      const target=globalThis.RMFSFormFill.findTarget(kind);
      if(target?.contains(button)){pending={kind,target,started:Date.now(),sequence};break;}
    }
  };
  const onChange=async event=>{
    if(!event.isTrusted||!pending||event.target!==pending.input)return;
    const selected=pending;pending=null;
    const file=event.target.files?.[0];
    if(!file||event.target.files.length!==1)return;
    try{
      const fileData=await globalThis.RMFSFileWire.encode(file);
      if(selected.sequence!==sequence||globalThis.RMFSFormFill.findTarget(selected.kind)!==selected.target)return;
      globalThis.RMFSOpenReader(selected.kind);
      globalThis.RMFSReaderImport({kind:selected.kind,fileData});
    }catch(error){
      if(selected.sequence!==sequence||globalThis.RMFSFormFill.findTarget(selected.kind)!==selected.target)return;
      globalThis.RMFSShowReaderError(selected.target,error);
    }
  };
  document.addEventListener('click',onClick,true);
  document.addEventListener('change',onChange,true);
  globalThis.RMFSNativeUploadCleanup=()=>{sequence++;pending=null;document.removeEventListener('click',onClick,true);document.removeEventListener('change',onChange,true);};
})();
