const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {File}=require('node:buffer');
(async()=>{
const ctx={File,ArrayBuffer,Date};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../extension/file-wire.js'),'utf8'),ctx);
const source=new File([new Uint8Array([0,255,19,64,10])],'sample.pdf',{type:'application/pdf',lastModified:12345});
const payload=await ctx.RMFSFileWire.encode(source);assert.ok(payload.bytes instanceof ArrayBuffer);assert.equal(Object.values(payload).some(v=>v instanceof File),false);
const received=ctx.RMFSFileWire.decode(structuredClone(payload));assert.notEqual(received,source);assert.equal(received.name,source.name);assert.equal(received.type,source.type);assert.equal(received.lastModified,12345);assert.deepEqual(new Uint8Array(await received.arrayBuffer()),new Uint8Array(await source.arrayBuffer()));
assert.throws(()=>ctx.RMFSFileWire.decode({...payload,bytes:new ArrayBuffer(0)}));assert.throws(()=>ctx.RMFSFileWire.decode({...payload,bytes:new ArrayBuffer(10*1024*1024+1)}));await assert.rejects(()=>ctx.RMFSFileWire.encode(null));
console.log('File transfer checks passed: bytes only, reconstructed file, exact binary contents and metadata, invalid-size rejection.');
})();
