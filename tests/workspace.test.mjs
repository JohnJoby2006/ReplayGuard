import {test} from 'node:test'
import assert from 'node:assert/strict'
import {sqliteStore} from '../scripts/local-db.mjs'
import {api} from '../worker/api.js'
import {historySamples,beginTrace} from '../web/trace.js'
import {valid,seeds,report} from '../web/core.js'
import {monitorPage} from '../web/monitor.js'
import {summarize,priority,groupKey,classify,insights} from '../web/metrics.js'
import {reportPDF} from '../web/pdf.js'
import {compile,frameworks,minimize} from '../web/generator.js'
import {overview} from '../web/analytics.js'
import {createBench} from '../web/workbench.js'

const user=name=>({id:name,email:name+'@example.test'})
const owner=user('owner'),dev=user('developer'),qa=user('tester'),session=seeds()[0]
function fixture(t,config={}){
 const DB=sqliteStore()
 t.after(()=>DB.close())
 const call=(name,data,usr=owner,origin='http://localhost')=>api(new Request('http://localhost/api/'+name,data?{
   method:'POST',headers:{origin,'x-rg':'studio','content-type':'application/json'},body:JSON.stringify(data)
 }:{}),{DB,...config},usr)
 const start=async()=>{
  assert.equal((await (await call('workspace')).json()).role,'Admin')
  for(const [email,role] of [[dev.email,'Developer'],[qa.email,'Tester']])assert.equal((await call('member',{email,role})).status,200)
 }
 return {DB,call,start}
}
test('role checks, private bootstrap and cross-site requests',async t=>{
 const {start,call}=fixture(t,{RG_OWNER_EMAIL:owner.email})
 assert.equal((await call('workspace',null,qa)).status,403)
 assert.equal((await call('workspace',null,null)).status,401)
 await start()
 assert.equal((await call('workspace',null,user('unknown'))).status,403)
 assert.equal((await call('member',{email:qa.email,role:'Developer'},dev)).status,403)
 assert.equal((await call('member',{email:qa.email,role:'Developer'},owner,'https://other.test')).status,403)
 assert.equal((await call('alerts',{enabled:true})).status,403)
 assert.equal((await call('ask',{session,topic:'test'})).status,503)
})
test('team issue is shared across member identities, testers may only report new issues',async t=>{
 const {start,call}=fixture(t)
 await start()
 const post={session,state:'Open',assignee:'Unassigned'}
 assert.equal((await call('issue',{...post,session:{...session,cookie:'secret'}})).status,400)
 assert.equal((await call('issue',post,qa)).status,200)
 assert.equal((await call('issue',post,qa)).status,403)
 assert.equal((await call('issue',{...post,state:'Resolved',assignee:dev.email},dev)).status,200)
 const {issues}=await (await call('workspace',null,qa)).json()
 assert.equal(issues.length,1)
 assert.equal(issues[0].state,'Resolved')
 assert.equal(issues[0].assignee,dev.email)
 assert.deepEqual(JSON.parse(issues[0].snapshot),session)
})
test('link is tied to its recipient, expires and can be revoked',async t=>{
 const {start,call,DB}=fixture(t)
 await start()
 const share={session,hours:1,recipient:qa.email}
 assert.equal((await call('share',share,qa)).status,403)
 assert.equal((await call('share',{...share,hours:72})).status,400)
 const create=async()=> (await call('share',share,dev)).json()
 const {token}=await create()
 assert.equal((await call('open',{token},owner)).status,403)
 assert.deepEqual((await (await call('open',{token},qa)).json()).session,session)
 const {links}=await (await call('workspace',null,dev)).json()
 assert.equal(links.length,1)
 assert.ok(!JSON.stringify(links).includes(token))
 await call('revoke',{digest:links[0].digest},dev)
 assert.equal((await call('open',{token},qa)).status,403)
 const again=await create()
 await DB.prepare('UPDATE rg_links SET expires=0').run()
 assert.equal((await call('open',again,qa)).status,403)
 const third=await create()
 await call('member',{email:qa.email,role:'Remove'})
 assert.equal((await call('open',third,qa)).status,403)
})
test('Bedrock sends selected facts and alerts require opt-in, mocked providers only',async t=>{
 const {start,call}=fixture(t,{AWS_BEARER_TOKEN_BEDROCK:'example',AWS_REGION:'us-east-1',BEDROCK_MODEL_ID:'model',ALERT_FROM:owner.email,ALERT_TO:dev.email,RESEND_API_KEY:'example'})
 await start()
 const sent=[]
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  sent.push({url,body:JSON.parse(options.body)})
  return Response.json({output:{message:{content:[{text:'Check the service.'}]}}})
 })
 const res=await call('ask',{session,topic:'cause',question:'hidden private text'})
 assert.equal((await res.json()).answer,'Check the service.')
 assert.equal(sent.length,1)
 assert.doesNotMatch(JSON.stringify(sent[0].body),/hidden private text|example.test|created|1048/)
 await call('alerts',{enabled:true})
 for(let n=0;n<2;n++)await call('issue',{session,state:'Open',assignee:'Unassigned'})
 assert.equal(sent.length,2)
 assert.match(sent[1].url,/resend/)
 assert.doesNotMatch(sent[1].body.text,/1048|email|token|card/)
})
test('trace accepts only fixed events, page categories and ordered timestamps',()=>{
 assert.throws(()=>monitorPage(),/consent/)
 const capture=beginTrace('login')
 capture.mark('input','personal text')
 capture.mark('secret')
 capture.mark('request')
 const v=capture.mark('http',503)
 assert.ok(valid(v))
 assert.equal(capture.mark('script'),undefined)
 assert.doesNotMatch(JSON.stringify(v),/personal text|secret/)
 assert.equal(valid({...v,trace:'/login?user=1'}),false)
 assert.equal(valid({...v,status:200}),false)
 assert.equal(valid({...v,events:v.events.map(e=>({...e,value:'raw'}))}),false)
 assert.equal(valid({...v,events:v.events.map(e=>({...e,at:-5}))}),false)
 assert.ok(historySamples().every(valid))
 assert.match(compile(v),/step-/)
 assert.match(report(v),/HTTP 503/)
})
test('grouping separates samples from captures and computes success rates',()=>{
 const duplicate={...session,id:999},own={...session,demo:false}
 const s=summarize([session,duplicate,own,seeds()[2]],{[groupKey(session)]:{state:'Resolved'}},[{ok:true},{ok:false}])
 assert.equal(s.duplicates,1)
 assert.equal(s.bugs,3)
 assert.equal(s.groups.length,2)
 assert.equal(s.resolved,1)
 assert.equal(s.pass,50)
 assert.equal(priority(session),'Critical')
 assert.match(insights(session,classify('What was masked?')),/4 field/)
 assert.match(insights(session,classify('Why did it fail?')),/500/)
})
test('all four test generators use dummy data and distinct assertions',()=>{
 for(const key of Object.keys(frameworks)){
  const code=compile(session,'reproduce',key)
  assert.match(code,/qa@example.test/)
  assert.match(code,/500/)
  assert.match(compile(session,'regression',key),/200/)
 }
 assert.match(compile(session,'reproduce','playwright',true),/getByRole/)
})
test('trial reduction preserves the failure and rejects a mismatched baseline',async()=>{
 const steps=session.events.map(e=>e.key)
 const essential=['email','card','expiry','cvv','pay']
 const result=await minimize(steps,async trial=>essential.every(e=>trial.includes(e))?500:null,500)
 assert.deepEqual(result.steps,essential)
 assert.equal(result.checks,9)
 await assert.rejects(()=>minimize(steps,async()=>200,500),/did not reproduce/)
})
test('PDF reports contain approved event summaries and correct offsets',()=>{
 for(const s of [session,...historySamples()]){
  const pdf=reportPDF(s)
  assert.ok(pdf.startsWith('%PDF-1.4'))
  assert.ok(pdf.endsWith('%%EOF\n'))
  const at=Number(pdf.match(/startxref\n(\d+)/)[1])
  assert.equal(pdf.slice(at,at+4),'xref')
  assert.doesNotMatch(pdf,/qa@example|4242 4242/)
 }
})
test('overview renders grouped records, a local empty state and an investigation menu',()=>{
 const ui=scope=>overview([...seeds(),...historySamples()],{},[],'All groups',scope)
 assert.match(ui('all'),/Checkout payment failed/)
 assert.match(ui('mine'),/No matching issues/)
 let html=''
 const bench=createBench({btn:x=>x,pop:(title,body)=>html=body,sessions:()=>seeds(),pageTitle:x=>x})
 bench.menu(session)
 assert.match(html,/Compare outcomes/)
 assert.match(bench.integrations(),/Chrome extension/)
 assert.match(bench.team(),/Team board/)
})

test('website API needs workspace access and permission, and shares no page text',async t=>{
 const requests=[]
 const {start,call}=fixture(t,{requestPage:async u=>{
   requests.push(u)
   return new Response('<title>Private heading</title>',{headers:{'content-type':'text/html'}})
 }})
 await start()
 const url='https://events.example.org/list',data={url,consent:true}
 assert.equal((await call('page',{url})).status,400)
 assert.equal((await call('page',data,user('unregistered'))).status,403)
 assert.equal((await call('page',data,null)).status,401)
 assert.equal((await call('page',{...data,url:'http://localhost'})).status,400)
 assert.equal(requests.length,0)
 const reply=await call('page',data,qa)
 assert.equal(reply.status,200)
 const body=await reply.json()
 assert.ok(valid(body.session))
 assert.deepEqual(requests,[url])
 assert.doesNotMatch(JSON.stringify(body),/example\.org|Private heading/)
 assert.equal((await (await call('workspace')).json()).issues.length,0)
})
