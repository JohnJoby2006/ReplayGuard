import {beginTrace,flowSelectors} from './trace.js'
// Only coarse event types enter this recorder. Never inspect text or network payloads.
export function monitorPage({consent=false,page='other',onReport=()=>{}}={}){
 if(consent!==true)throw Error('A capture needs explicit consent.')
 const events=new AbortController(),original=window.fetch,seen=new WeakSet()
 let version=0,done=false
 const capture=beginTrace(page,s=>{cleanup();onReport(s)})
 function mark(k,n,pos){if(!done){version++;return capture.mark(k,n,pos)}}
 const position=(key,el)=>Array.prototype.indexOf.call(document.querySelectorAll(flowSelectors[key]),el)
 function listen(name,fn){window.addEventListener(name,fn,{capture:true,signal:events.signal})}
 async function observed(...args){
   mark('request')
   try{
     const response=await original.apply(this,args)
     if(response.status>=400)mark('http',response.status)
     else mark('response')
     return response
   }catch(e){if(e?.name!=='AbortError')mark('unexpected');throw e}
 }
 const observer=new MutationObserver(()=>{version++})
 observer.observe(document.documentElement,{subtree:true,childList:true,attributes:true,characterData:true})
 function cleanup(){
   done=true
   observer.disconnect()
   events.abort()
   if(window.fetch===observed)window.fetch=original
 }
 window.fetch=observed
 listen('input',e=>{if(!seen.has(e.target)){seen.add(e.target);mark('input',0,position('input',e.target))}})
 listen('click',e=>{
   const control=e.target?.closest?.(flowSelectors.click)
   if(!control)return
   mark('click',0,position('click',control))
   if(control.matches('a[href]'))return
   const id=version
   setTimeout(()=>{if(!done&&id===version)mark('unresponsive')},2400)
 })
 listen('submit',()=>mark('submit'))
 listen('invalid',()=>mark('form'))
 listen('error',e=>{if(e instanceof ErrorEvent)mark('script')})
 listen('unhandledrejection',()=>mark('script'))
 listen('popstate',()=>mark('change'))
 listen('load',e=>{if(e.target===document)mark('ready')})
 listen('pagehide',()=>mark('clean'))
 return {stop:()=>mark('clean'),cancel(){capture.cancel();cleanup()},assert(ok){if(!ok)mark('unexpected')}}
}
