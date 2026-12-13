const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../extension/reader.js'),'utf8');
const fn=source.slice(source.indexOf('function hostOrigin(){'),source.indexOf('let cropPages'));
const ctx={URL,URLSearchParams,location:{search:'?overlay=1&parentOrigin=https%3A%2F%2Fapp.flightschedulepro.com'},document:{referrer:''}};
vm.runInNewContext(fn,ctx);
assert.equal(ctx.hostOrigin(),'https://app.flightschedulepro.com');
ctx.location.search='?parentOrigin=https://flightschedulepro.com.evil.example';assert.throws(()=>ctx.hostOrigin());
ctx.location.search='?parentOrigin=http://app.flightschedulepro.com';assert.throws(()=>ctx.hostOrigin());
console.log('Bridge checks passed: empty browser referrer supported; untrusted origins rejected.');
