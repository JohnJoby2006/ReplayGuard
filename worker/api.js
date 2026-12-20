import {checkPage} from './check.js'
import {publicPage} from '../web/audit.js'
import {valid,cases,masked} from '../web/core.js'
import {groupKey,priority,good,states,members,intents,latency,statusOf,pageOf} from '../web/metrics.js'
const reply=(body,status=200)=>Response.json(body,{status,headers:{'cache-control':'private, no-store','x-content-type-options':'nosniff'}})
const emailOk=x=>typeof x==='string'&&x.length<=200&&/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(x)
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('')
export async function api(req,env,user){
 const db=env.DB,path=new URL(req.url).pathname.slice(5),uid=user?.id,email=user?.email?.toLowerCase()
 const error=(message,status=400)=>reply({error:message},status)
 if(!uid||!emailOk(email))return error('Sign in to the private site to use the team workspace.',401)
 if(!db)return error('Workspace database is unavailable.',503)
 const post=req.method==='POST'
 if(post&&(req.headers.get('origin')!==new URL(req.url).origin||req.headers.get('content-type')!=='application/json'||req.headers.get('x-rg')!=='studio'))return error('Request origin or type rejected.',403)
 if(!post&&(req.method!=='GET'||path!=='workspace'))return error('Unsupported method',405)
 const query=(q,...values)=>values.length?db.prepare(q).bind(...values):db.prepare(q)
 const all=async(...args)=>(await query(...args).all()).results
 const first=(...args)=>query(...args).first()
 const run=(...args)=>query(...args).run()
 const text=post?await req.text():'{}'
 if(text.length>20000)return error('Body too large',413)
 let data
 try{data=JSON.parse(text)}catch{return error('Invalid JSON')}
 if(!data||typeof data!=='object')return error('Invalid payload')
 let owner=await first('SELECT * FROM rg_owner WHERE slot=1')
 if(!owner&&path==='workspace'){
   if(env.RG_OWNER_EMAIL&&env.RG_OWNER_EMAIL.toLowerCase()!==email)return error('The owner must finish setup.',403)
   await run('INSERT OR IGNORE INTO rg_owner(slot,uid,email) VALUES(1,?,?)',uid,email)
   owner=await first('SELECT * FROM rg_owner WHERE slot=1')
 }
 const admin=owner?.uid===uid
 const role=admin?'Admin':(await first('SELECT role FROM rg_members WHERE email=?',email))?.role
 if(!role)return error('Ask your workspace admin for a role.',403)
 const developer=admin||role==='Developer'
 const mailReady=!!(env.RESEND_API_KEY&&env.ALERT_TO&&env.ALERT_FROM)
 const aiReady=!!(env.AWS_BEARER_TOKEN_BEDROCK&&env.BEDROCK_MODEL_ID&&/^[a-z0-9-]+$/.test(env.AWS_REGION||''))
 const enabled=async()=>!!(await first("SELECT value FROM rg_flags WHERE name='alerts'"))?.value
 if(path==='workspace'){
   const people=await all('SELECT email,role FROM rg_members ORDER BY email')
   if(!admin)people.unshift({email:owner.email,role:'Admin'})
   const issues=await all('SELECT signature,state,assignee,snapshot,updated FROM rg_issues ORDER BY updated DESC LIMIT 250')
   const links=developer?await all('SELECT digest,title,recipient,expires FROM rg_links WHERE owner=? AND expires>? ORDER BY expires DESC',uid,Date.now()):[]
   return reply({role,email,people,issues,links,mailReady,aiReady,alerts:await enabled(),local:!!env.local})
 }
 if(path==='page'){
   if(data.consent!==true||typeof data.url!=='string')return error('Confirm you have permission to test this website.')
   let url
   try{url=publicPage(data.url)}catch(e){return error(e.message)}
   try{
     const session=await checkPage(url.href,{requestPage:env.requestPage,ownHost:new URL(req.url).hostname})
     return reply({session})
   }catch{
     return error('ReplayGuard could not read this page. Check the address or run a rendered check with the Chrome extension. No result was recorded.',502)
   }
 }
 if(path==='member'){
   if(!admin)return error('Only admins manage roles.',403)
   const mail=String(data.email).trim().toLowerCase()
   if(!emailOk(mail)||mail===owner.email)return error('Use a valid address other than the owner’s.')
   if(data.role==='Remove'){
     await run('DELETE FROM rg_members WHERE email=?',mail)
     await run('DELETE FROM rg_links WHERE recipient=?',mail)
   }else{
     if(!['Developer','Tester'].includes(data.role))return error('Unknown role')
     await run('INSERT OR REPLACE INTO rg_members(email,role) VALUES(?,?)',mail,data.role)
   }
   return reply({ok:true})
 }
 if(path==='alerts'){
   if(!admin||!mailReady)return error('Configure the mail provider as admin first.',403)
   await run("INSERT OR REPLACE INTO rg_flags(name,value) VALUES('alerts',?)",data.enabled===true?1:0)
   return reply({ok:true})
 }
 if(path==='open'){
   if(typeof data.token!=='string'||data.token.length>80)return error('Invalid link')
   const row=await first('SELECT snapshot,expires FROM rg_links WHERE digest=? AND recipient=? AND expires>?',await digest(data.token),email,Date.now())
   return row?reply({session:JSON.parse(row.snapshot),expires:row.expires}):error('This link has expired, was revoked or belongs to another member.',403)
 }
 if(path==='revoke'){
   if(!developer||typeof data.digest!=='string')return error('Permission denied',403)
   await run('DELETE FROM rg_links WHERE owner=? AND digest=?',uid,data.digest)
   return reply({ok:true})
 }
 const s=data.session
 if(!valid(s))return error('Session failed strict privacy validation.')
 if(path==='share'){
   if(!developer)return error('Only admins and developers can share replays.',403)
   const recipient=String(data.recipient).toLowerCase()
   if(![1,24,168].includes(data.hours)||!emailOk(recipient))return error('Check recipient and expiry.')
   if(recipient!==owner.email&&!(await first('SELECT role FROM rg_members WHERE email=?',recipient)))return error('Choose a member of this workspace.')
   const token=crypto.randomUUID()+crypto.randomUUID(),expires=Date.now()+data.hours*3600000
   await run('DELETE FROM rg_links WHERE expires<=?',Date.now())
   await run('INSERT INTO rg_links(digest,owner,recipient,expires,snapshot,title) VALUES(?,?,?,?,?,?)',await digest(token),uid,recipient,expires,JSON.stringify(s),'RG-'+s.id)
   return reply({token,expires})
 }
 if(path==='issue'){
   const key=groupKey(s)
   if(good(s)||!states.includes(data.state)||typeof data.assignee!=='string')return error('Check the selected bug and status.')
   const previous=await first('SELECT state FROM rg_issues WHERE signature=?',key)
   if(!developer&&(previous||data.assignee!=='Unassigned'||data.state!=='Open'))return error('Testers may report new issues. A developer or admin handles assignment and resolution.',403)
   if(!members.includes(data.assignee)&&data.assignee!==owner.email&&!(await first('SELECT email FROM rg_members WHERE email=?',data.assignee)))return error('Unknown team member')
   const result=await run((developer?'INSERT OR REPLACE':'INSERT OR IGNORE')+' INTO rg_issues(signature,state,assignee,snapshot,updated) VALUES(?,?,?,?,?)',key,data.state,data.assignee,JSON.stringify(s),Date.now())
   let alert='off'
   if(!previous&&priority(s)==='Critical'&&mailReady&&await enabled()&&result.meta?.changes){
     try{
       const sent=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'replayguard-'+key},body:JSON.stringify({from:env.ALERT_FROM,to:[env.ALERT_TO],subject:'ReplayGuard · Critical '+(s.demo?'demo ':'')+'issue',text:cases[s.scenario].title+' in '+pageOf(s)+'. Review the masked session in your team workspace.'})})
       alert=sent.ok?'accepted':'failed'
     }catch{alert='unknown'}
   }
   return reply({ok:true,alert})
 }
 if(path==='ask'){
   if(!aiReady||!intents.includes(data.topic))return error('Bedrock is not configured for this workspace.',503)
   const facts={topic:data.topic,scenario:s.scenario,page:pageOf(s),status:statusOf(s),events:s.events.length,masked:masked(s),performance:latency(s),sample:s.demo}
   const endpoint='https://bedrock-runtime.'+env.AWS_REGION+'.amazonaws.com/model/'+encodeURIComponent(env.BEDROCK_MODEL_ID)+'/converse'
   try{
     const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+env.AWS_BEARER_TOKEN_BEDROCK},body:JSON.stringify({messages:[{role:'user',content:[{text:'Answer this QA question topic in up to 80 words from the supplied diagnostic summary. Explain uncertainty. Distinguish observations from possible causes. Suggest a safe next check. Do not assume server logs or a real payment. '+JSON.stringify(facts)}]}],inferenceConfig:{maxTokens:240}})})
     if(!res.ok)return error('Bedrock request failed.',502)
     const answer=(await res.json())?.output?.message?.content?.filter(i=>i.text).map(i=>i.text).join(' ')
     return answer?reply({answer}):error('No answer returned.',502)
   }catch{return error('Bedrock is unavailable.',502)}
 }
 return error('Unknown action',404)
}
