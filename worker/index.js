import {api} from './api.js'
const resources=__RG_FILES__
export default {
 async fetch(request,env){
   const path=new URL(request.url).pathname
   if(path.startsWith('/api/')){
     return api(request,env,{id:request.headers.get('oai-authenticated-user-id'),email:request.headers.get('oai-authenticated-user-email')})
       .catch(()=>Response.json({error:'Workspace unavailable. Try refreshing.'},{status:503}))
   }
   const file=path==='/'?'/index.html':path
   if(!Object.hasOwn(resources,file)||!['GET','HEAD'].includes(request.method))return new Response('Not found',{status:404})
   const [type,b64]=resources[file]
   const binary=atob(b64),bytes=new Uint8Array(binary.length)
   for(let i=0;i<bytes.length;i++)bytes[i]=binary.charCodeAt(i)
   const stream=new Response(bytes).body.pipeThrough(new DecompressionStream('gzip'))
   return new Response(request.method==='HEAD'?null:stream,{headers:{'Content-Type':type,'Cache-Control':'private, no-cache','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}})
 }
}
