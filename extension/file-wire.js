(() => {
  const limit=10*1024*1024;
  function validMeta(file){return typeof file?.name==='string'&&file.name.length>0&&file.name.length<=1024&&typeof file.type==='string'&&file.type.length<=200;}
  globalThis.RMFSFileWire={
    async encode(file){
      if(!validMeta(file)||!file.size||file.size>limit)throw new Error('Choose an original file under 10 MB.');
      const bytes=await file.arrayBuffer();
      if(bytes.byteLength!==file.size)throw new Error('Could not read the complete original file.');
      return {name:file.name,type:file.type,lastModified:file.lastModified,bytes};
    },
    decode(data){
      if(!validMeta(data)||!(data.bytes instanceof ArrayBuffer)||!data.bytes.byteLength||data.bytes.byteLength>limit)throw new Error('Original file transfer was incomplete. Select the file again.');
      return new File([data.bytes],data.name,{type:data.type,lastModified:Number.isFinite(data.lastModified)?data.lastModified:Date.now()});
    }
  };
})();
