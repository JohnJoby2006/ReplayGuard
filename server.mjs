import {requestPage} from './scripts/public-fetch.mjs'
import {createServer} from 'node:http'
import {readFile,mkdir} from 'node:fs/promises'
import {extname} from 'node:path'
import {types} from './scripts/types.mjs'
import {sqliteStore} from './scripts/local-db.mjs'
import {api} from './worker/api.js'
const port=Number(process.argv.includes('--port')?process.argv[process.argv.indexOf('--port')+1]:process.env.PORT||4173)
await mkdir('.rg-data',{recursive:true})
const env={...process.env,requestPage,DB:sqliteStore('.rg-data/workspace.sqlite'),local:true}
const server=createServer(async(req,res)=>{
 try{
   const url=new URL(req.url,'http://'+req.headers.host)
   if(!['127.0.0.1','localhost','[::1]'].includes(url.hostname))return res.writeHead(403).end()
   if(url.pathname.startsWith('/api/')){
     let body=''
     for await(const chunk of req){body+=chunk;if(body.length>20000)return res.writeHead(413).end()}
     const input=new Request(url,{method:req.method,body:body||undefined,headers:req.headers})
     const output=await api(input,env,{id:'loopback',email:env.RG_OWNER_EMAIL||'owner@local.test'})
     res.writeHead(output.status,Object.fromEntries(output.headers));res.end(await output.text());return
   }
   const path=url.pathname==='/'?'index.html':url.pathname.slice(1)
   const type=types[extname(path)]
   if(!['GET','HEAD'].includes(req.method)||!type||!/^(?:(?:assets|vendor|licenses|downloads)\/)?[a-z0-9_.-]+\.[a-z0-9]+$/i.test(path))throw Error()
   const data=await readFile(new URL('./web/'+path,import.meta.url))
   res.writeHead(200,{'Content-Type':type,'X-Content-Type-Options':'nosniff','Cache-Control':'no-cache','Referrer-Policy':'no-referrer'})
   res.end(req.method==='HEAD'?undefined:data)
 }catch{res.writeHead(404);res.end('Not found')}
})
server.listen(port,'127.0.0.1',()=>console.log('ReplayGuard available at http://127.0.0.1:'+port))
