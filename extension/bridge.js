(()=>{
 if(globalThis.rgBridge)return
 const handler=e=>{
   if(e.source!==window||e.data?.rgEvent!=='rg-finished')return
   const record=e.data?.record
   if(!record)return
   chrome.runtime.sendMessage({action:'complete',record}).catch(()=>{})
   removeEventListener('message',handler)
   delete globalThis.rgBridge
 }
 globalThis.rgBridge=true
 addEventListener('message',handler)
})()
