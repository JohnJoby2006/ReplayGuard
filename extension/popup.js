import {renderedAudit,pageRecording,auditRows} from './audit.js'
import {valid,report} from './core.js'
import {traceCode} from './generator.js'
const el=id=>document.getElementById(id)
const [tab]=await chrome.tabs.query({active:true,currentWindow:true})
const store=chrome.storage.session
let record
const main=func=>chrome.scripting.executeScript({target:{tabId:tab.id},world:'MAIN',func})
async function refresh(){
 const data=await store.get(['active','record'])
 record=valid(data.record)?data.record:null
 el('startBlock').hidden=!!data.active||!!record
 el('stop').hidden=data.active!==tab.id
 el('review').hidden=!record
 el('clear').hidden=!record&&!data.active
 el('info').textContent=data.active?(data.active===tab.id?'Recording this test page':'Recording another tab. Return there to stop.'):(record?'Capture ready · '+record.events.length+' events':'Ready to record')
 el('summary').textContent=record?(record.audit?auditRows(record).map(r=>(r.ok===null?'— ':r.ok?'✓ ':'! ')+r.name+' · '+r.detail).join('\n')+'\n\n':'')+JSON.stringify(record,null,2):''
}
chrome.storage.onChanged.addListener(refresh)
el('consent').onchange=()=>el('inspect').disabled=el('start').disabled=!el('consent').checked
el('inspect').onclick=async()=>{
 if(!el('consent').checked)return
 try{
  el('inspect').disabled=el('start').disabled=true
  const [r]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:renderedAudit})
  const snapshot=pageRecording(r.result.audit,0,r.result.ms)
  if(!valid(snapshot))throw Error('Invalid report')
  await store.set({record:snapshot,active:null})
  await refresh()
 }catch{
  el('info').textContent='Open a regular test page and try again.'
  el('inspect').disabled=el('start').disabled=false
 }
}
el('start').onclick=async()=>{
 if(!el('consent').checked)return
 try{
   el('inspect').disabled=el('start').disabled=true
   const target={tabId:tab.id}
   await chrome.scripting.executeScript({target,files:['bridge.js']})
   await chrome.scripting.executeScript({target,world:'MAIN',files:['monitor-bundle.js']})
   await store.set({active:tab.id,record:null})
   await chrome.scripting.executeScript({target,world:'MAIN',args:[el('page').value],func:page=>window.__rgStart(page)})
   await chrome.action.setBadgeText({text:'REC'})
   await refresh()
 }catch{await store.set({active:null});el('inspect').disabled=el('start').disabled=false;await refresh();el('info').textContent='Cannot capture this page. Use an authorized HTTP test page.'}
}
el('stop').onclick=async()=>{
 try{
  const [r]=await main(()=>window.__rgSession?.stop())
  if(valid(r.result)&&r.result.trace)await store.set({active:null,record:r.result})
  else if(!(await store.get('record')).record)await store.set({active:null})
 }catch{await store.set({active:null})}
 await chrome.action.setBadgeText({text:''})
 await refresh()
}
el('clear').onclick=async()=>{
 const {active}=await store.get('active')
 if(active&&active!==tab.id){el('info').textContent='Return to the recording tab to discard.';return}
 if(active)await main(()=>window.__rgSession?.cancel()).catch(()=>{})
 await store.clear()
 await chrome.action.setBadgeText({text:''})
 el('consent').checked=false;el('inspect').disabled=el('start').disabled=true
 await refresh()
}
for(const [id,suffix,make] of [['json','json',r=>JSON.stringify(r,null,2)],['md','md',report],['spec','spec.ts',traceCode]]){
 el(id).onclick=()=>{
   if(!valid(record)||!record.trace)return
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([make(record)],{type:'text/plain'}))
   a.download='replayguard.'+suffix;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
}
await refresh()
