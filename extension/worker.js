import {valid} from './core.js'
chrome.runtime.onMessage.addListener((msg,sender,answer)=>{
 if(msg.action!=='complete'||!sender.tab||sender.id!==chrome.runtime.id)return
 const id=sender.tab.id
 ;(async()=>{
   const {active}=await chrome.storage.session.get('active')
   const s=msg.record
   if(active!==id||!valid(s)||!s.trace||s.demo||s.id!==1)return
   await chrome.storage.session.set({active:null,record:s})
   await chrome.action.setBadgeText({text:'✓'})
 })().then(()=>answer(true)).catch(()=>answer(false))
 return true
})
chrome.tabs.onRemoved.addListener(async tab=>{
 if((await chrome.storage.session.get('active')).active===tab){
   await chrome.storage.session.set({active:null})
   await chrome.action.setBadgeText({text:''})
 }
})
