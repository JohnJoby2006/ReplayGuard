import {lookup} from 'node:dns/promises'
import {BlockList,isIPv4} from 'node:net'
import {request} from 'node:https'
import {Readable} from 'node:stream'
import {publicPage} from '../web/audit.js'
const blocked=new BlockList()
for(const subnet of ['0.0.0.0/8','10.0.0.0/8','100.64.0.0/10','127.0.0.0/8','169.254.0.0/16','172.16.0.0/12','192.0.0.0/24','192.0.2.0/24','192.88.99.0/24','192.168.0.0/16','198.18.0.0/15','198.51.100.0/24','203.0.113.0/24','224.0.0.0/3']){
 const [ip,bits]=subnet.split('/')
 blocked.addSubnet(ip,Number(bits))
}
export const routable=address=>isIPv4(address)&&!blocked.check(address)
export async function requestPage(address,{headers,signal}){
 const url=publicPage(address)
 const ips=await lookup(url.hostname,{all:true,family:4})
 if(!ips.length||!ips.every(x=>routable(x.address)))throw Error('Public address required')
 signal.throwIfAborted()
 // Pin the connection to the validated IP. TLS still verifies the requested hostname.
 return new Promise((resolve,reject)=>{
   const req=request(url,{agent:false,family:4,signal,headers,lookup:(_name,_options,cb)=>cb(null,ips[0].address,4)},msg=>{
     const empty=[204,205,304].includes(msg.statusCode)
     if(empty)msg.resume()
     if(msg.headers['content-encoding']&&!['identity'].includes(msg.headers['content-encoding'])){
       msg.destroy();reject(Error('Unsupported content encoding'));return
     }
     resolve(new Response(empty?null:Readable.toWeb(msg),{status:msg.statusCode,headers:msg.headers}))
   })
   req.on('error',reject)
   req.end()
 })
}
