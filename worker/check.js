import {inspectHTML} from '../web/inspect.js'
import {publicPage,pageRecording} from '../web/audit.js'
async function readBounded(res){
 if(!res.body)return {markup:'',partial:false}
 const reader=res.body.getReader(),dec=new TextDecoder()
 let left=524288,markup='',partial=false
 try{
   for(;;){
     const {done,value}=await reader.read()
     if(done)break
     markup+=dec.decode(value.subarray(0,left),{stream:true})
     left-=value.length
     if(left<=0){partial=true;break}
   }
 }finally{reader.cancel().catch(()=>{})}
 return {markup:markup+dec.decode(),partial}
}
export async function checkPage(address,{requestPage=fetch,ownHost}={}){
 let url=publicPage(address)
 const root=url.hostname.replace(/^www\./,'')
 const start=Date.now(),controller=new AbortController()
 let timer
 const deadline=new Promise((_,reject)=>{
   timer=setTimeout(()=>{controller.abort();reject(Error('Timeout'))},12000)
 })
 const run=async()=>{
   for(let redirects=0;redirects<=3;redirects++){
     if(url.hostname===ownHost||url.hostname.endsWith('.chatgpt.site')||controller.signal.aborted)throw Error('Not a public target')
     const res=await requestPage(url.href,{method:'GET',redirect:'manual',credentials:'omit',signal:controller.signal,
        headers:{'Accept':'text/html,application/xhtml+xml','User-Agent':'ReplayGuard/3.0 (single-page QA check)'}})
     if(res.status<200||res.status>599)throw Error('Unrecognized response')
     if(res.status>=300&&res.status<400){
       res.body?.cancel().catch(()=>{})
       let next
       try{const dest=res.headers.get('location');if(dest)next=publicPage(new URL(dest,url).href)}catch{}
       if(redirects<3&&next&&next.hostname.replace(/^www\./,'')===root&&next.href!==url.href){url=next;continue}
       return pageRecording(inspectHTML('',false,redirects,false),res.status,Date.now()-start)
     }
     const html=/^(text\/html|application\/xhtml\+xml)(?:\s*;|$)/i.test(res.headers.get('content-type')||'')
     const {markup,partial}=html?await readBounded(res):{markup:'',partial:false}
     if(!html)res.body?.cancel().catch(()=>{})
     return pageRecording(inspectHTML(markup,partial,redirects,html),res.status,Date.now()-start)
   }
 }
 try{return await Promise.race([run(),deadline])}finally{clearTimeout(timer)}
}
