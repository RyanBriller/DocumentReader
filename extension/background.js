'use strict';
chrome.action.onClicked.addListener(async tab => {
  let isFSP=false;
  try { const url=new URL(tab.url); isFSP=url.protocol==='https:'&&(url.hostname==='flightschedulepro.com'||url.hostname.endsWith('.flightschedulepro.com')); } catch {}
  if(!isFSP||!tab.id){await chrome.tabs.create({url:chrome.runtime.getURL('reader.html')});return;}
  try {
    await chrome.scripting.executeScript({target:{tabId:tab.id},files:['file-wire.js','form-fill.js','overlay.js','form-button.js','native-upload.js','launch.js']});
  } catch {
    // Restricted pages or navigation can prevent insertion; keep the reader available.
    await chrome.tabs.create({url:chrome.runtime.getURL('reader.html')});
  }
});
