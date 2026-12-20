import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
const types={'.js':'text/javascript', '.html':'text/html', '.css':'text/css', '.woff2':'font/woff2', '.wasm':'application/wasm', '.webp':'image/webp', '.svg':'image/svg+xml', '.txt':'text/plain'}
const port=Number(process.env.PORT||4173)
createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost')
    const path=url.pathname==='/'?'index.html':url.pathname.slice(1)
    const type=types[extname(path)]
    if(!['GET','HEAD'].includes(req.method)||!type||!/^(?:(?:assets|vendor|licenses)\/)?[a-z0-9_.-]+\.[a-z0-9]+$/i.test(path))throw Error()
    const data=await readFile(new URL('./dist/'+path,import.meta.url))
    res.writeHead(200,{'Content-Type':type,'X-Content-Type-Options':'nosniff','Cache-Control':'no-cache','Referrer-Policy':'no-referrer'})
    res.end(req.method==='HEAD'?undefined:data)
  } catch {res.writeHead(404);res.end('Not found')}
}).listen(port,'127.0.0.1',()=>console.log('ReplayGuard available at http://127.0.0.1:'+port))
