const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
let listener,opened=[],injected=[];
const ctx={URL,chrome:{action:{onClicked:{addListener(fn){listener=fn}}},runtime:{getURL:p=>'chrome-extension://test/'+p},tabs:{async create(o){opened.push(o)}},scripting:{async executeScript(o){injected.push(o)}}}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../extension/background.js'),'utf8'),ctx);
await listener({id:5,url:'https://app.flightschedulepro.com/schedule'});assert.equal(injected.length,1);assert.equal(opened.length,0);assert.equal(injected[0].target.tabId,5);
for(const url of ['https://example.com','https://flightschedulepro.com.evil.example','chrome://extensions'])await listener({id:6,url});
assert.equal(injected.length,1);assert.equal(opened.length,3);
ctx.chrome.scripting.executeScript=async()=>{throw Error('navigation')};await listener({id:7,url:'https://app.flightschedulepro.com'});assert.equal(opened.length,4);
console.log('Overlay routing checks passed: FSP only, no duplicate tab on successful insertion, safe fallback.');
})();
