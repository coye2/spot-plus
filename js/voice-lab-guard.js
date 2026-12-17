// Shows why the Voice Lab didn't start, instead of an empty page.
addEventListener('error',(e)=>{const el=document.getElementById('load');if(el)el.textContent='Voice Lab error: '+(e.message||e.error||'a file failed to load')+(e.filename?' ('+e.filename.split('/').pop()+')':'')},true);
addEventListener('unhandledrejection',(e)=>{const el=document.getElementById('load');if(el)el.textContent='Voice Lab error: '+((e.reason&&e.reason.message)||e.reason)});
setTimeout(()=>{const h=document.getElementById('host'),el=document.getElementById('load');if(h&&!h.options.length&&el)el.textContent='Still loading the lab’s files. Close this tab, open Spot+ once so it updates, then come back.'},15000);
