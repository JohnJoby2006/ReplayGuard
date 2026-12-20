import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inspectHTML} from '../web/inspect.js'
import {pageRecording,auditRows,publicPage,renderedAudit} from '../web/audit.js'
import {checkPage} from '../worker/check.js'
import {routable} from '../scripts/public-fetch.mjs'
import {valid,report} from '../web/core.js'
import {compile} from '../web/generator.js'
import {beginTrace} from '../web/trace.js'
import {groupKey,good,latency} from '../web/metrics.js'
import {reportPDF} from '../web/pdf.js'

const url='https://events.example.org/public'
const sample=readFileSync(new URL('../web/sample.html',import.meta.url),'utf8')
const html=(body,status=200)=>new Response(body,{status,headers:{'content-type':'text/html; charset=utf-8'}})
const redirect=location=>new Response('',{status:302,headers:{location}})
test('public HTML check uses one anonymous GET, returns a usable report and leaves out the page',async()=>{
 const calls=[]
 const s=await checkPage(url,{requestPage:async (u,opts)=>{
  calls.push(u)
  assert.equal(opts.method,'GET')
  assert.equal(opts.credentials,'omit')
  assert.equal(opts.redirect,'manual')
  assert.deepEqual(Object.keys(opts.headers).sort(),['Accept','User-Agent'])
  return html(sample)
 }})
 assert.deepEqual(calls,[url])
 assert.equal(valid(s),true)
 assert.equal(good(s),true)
 assert.equal(s.audit.forms,1)
 assert.equal(s.audit.links,1)
 assert.equal(auditRows(s).filter(r=>r.ok).length,6)
 assert.equal(auditRows(s).at(-1).ok,null)
 assert.match(compile(s),/process.env.REPLAY_TEST_URL/)
 assert.match(report(s),/Pass - Page title/)
 for(const output of [report(s),JSON.stringify(s),Buffer.from(reportPDF(s)).toString(),compile(s)]){
   assert.doesNotMatch(output,/example\.org|checkout\.html|Cove|photography walk|Join event|127\.0\.0\.1/)
 }
})
test('separate sample is runnable on loopback and never treated as a checkout',()=>{
 const s=pageRecording({...inspectHTML(sample),source:'sample'},200,140)
 assert.match(compile(s),/127\.0\.0\.1:4173\/sample\.html/)
 assert.equal(latency(s).api,140)
 assert.equal(s.scenario,'passed')
 assert.doesNotMatch(compile(s),/checkout\.html|payments/)
})
test('HTML flags check missing structure and exclude script, template and comment text',()=>{
 const s=pageRecording(inspectHTML(`<HTML lang="en"><title> </title><!-- <h1> -->
   <script>const a='<h1>'</script><template><img></template>
   <META content='width=device-width' name="Viewport"><IMG ALT=""><img data-alt="alt" src="/private">`),200,100)
 assert.ok(valid(s))
 assert.equal(s.scenario,'review')
 assert.deepEqual(auditRows(s).filter(r=>r.ok===false).map(r=>r.name),['Page title','Main heading','Image descriptions'])
 assert.equal(s.audit.missing,1)
 assert.equal(s.audit.images,2)
 assert.notEqual(groupKey({...s,site:1}),groupKey({...s,site:2}))
 assert.equal(valid({...s,site:'events.example.org'}),false)
 for(const audit of [{...s.audit,html:'private'}, {...s.audit,missing:3}, {...s.audit,extra:''}])assert.equal(valid({...s,audit}),false)
 assert.equal(valid({...s,scenario:'passed'}),false)
})
test('reject invalid targets and prevent a request to the studio itself',async()=>{
 assert.equal(publicPage('events.example.org/public').href,url)
 for(const address of ['http://events.example.org',url+'?key=example',url+'#example','https://me@example.org','https://demo.internal','localhost','https://[::1]/','https://127.0.0.1','https://example.org:8080','file:///tmp','https://example.org/\nmore'])assert.throws(()=>publicPage(address))
 let calls=0
 await assert.rejects(checkPage(url,{ownHost:'events.example.org',requestPage:async()=>{calls++;return html(sample)}}))
 assert.equal(calls,0)
 for(const ip of ['127.0.0.1','169.254.1.2','10.0.0.1','192.168.1.1','172.30.0.1','::1','0.0.0.0','192.0.2.1','224.0.0.1'])assert.equal(routable(ip),false)
 assert.equal(routable('93.184.216.34'),true)
})
test('same-host redirects are capped and other destinations remain unopened',async()=>{
 for(const dest of ['https://other.example.org','http://events.example.org','https://127.0.0.1','/path?q=1']){
   let n=0
   const s=await checkPage(url,{requestPage:async()=>{n++;return redirect(dest)}})
   assert.equal(n,1)
   assert.equal(s.scenario,'redirect')
   assert.ok(valid(s))
 }
 const s=await checkPage(url,{requestPage:async u=>u===url?redirect('/events'):html(sample)})
 assert.equal(s.scenario,'passed')
 assert.equal(s.audit.redirects,1)
 let n=0
 const many=await checkPage(url,{requestPage:async()=>redirect('/r'+ ++n)})
 assert.equal(n,4)
 assert.equal(many.scenario,'redirect')
})
test('incomplete and non-HTML content stay distinguishable from HTTP errors',async()=>{
 const large=await checkPage(url,{requestPage:async()=>html(' '.repeat(524300)+'<h1>Late</h1>')})
 assert.equal(large.audit.partial,true)
 assert.equal(auditRows(large).find(r=>r.name==='Main heading').ok,null)
 assert.equal(large.scenario,'review')
 const json=await checkPage(url,{requestPage:async()=>Response.json({title:'private'})})
 assert.equal(json.audit.html,false)
 assert.equal(auditRows(json).length,2)
 assert.equal(json.scenario,'review')
 const bad=await checkPage(url,{requestPage:async()=>html(sample,404)})
 assert.equal(bad.scenario,'pageError')
 assert.equal(bad.status,404)
 assert.ok(valid(bad))
})
test('rendered document check excludes content and makes no HTTP claim',t=>{
 t.after(()=>{delete globalThis.document})
 globalThis.document={contentType:'text/html',title:'Private title',documentElement:{lang:'en'},
   querySelector:key=>key==='h1'?{}:{content:'width=device-width'},
   querySelectorAll:key=>({length:key==='img'?1:0})}
 const {audit,ms}=renderedAudit()
 const s=pageRecording(audit,0,ms)
 assert.ok(valid(s))
 assert.ok(good(s))
 assert.doesNotMatch(JSON.stringify(s),/Private title|device-width/)
 assert.doesNotMatch(report(s),/HTTP response|HTTP 200/)
 assert.equal(valid({...s,status:200}),false)
})
test('flow tests use reviewed controls with positions and placeholders for older recordings',()=>{
 const capture=beginTrace('other')
 capture.mark('input',0,2)
 capture.mark('click',0,3)
 capture.mark('click')
 const s=capture.mark('clean'),code=compile(s)
 assert.ok(valid(s))
 assert.match(code,/\.nth\(2\)\.fill/)
 assert.match(code,/\.nth\(3\)\.click/)
 assert.match(code,/getByTestId\('step-3'\)/)
 assert.match(code,/REPLAY_ACTIONS_REVIEWED/)
 assert.doesNotMatch(code,/checkout\.html/)
 s.events[1].pos='value'
 assert.equal(valid(s),false)
})

test('page monitor records only event types, indexes and timing on a different app',async t=>{
 const {monitorPage}=await import('../web/monitor.js')
 const {flowSelectors}=await import('../web/trace.js')
 const listeners={},nativeFetch=async()=>new Response('{}')
 let seen
 const input={value:'private content'},link={textContent:'Private label',closest(){return link},matches(){return true}}
 t.after(()=>{delete globalThis.window;delete globalThis.document;delete globalThis.MutationObserver})
 globalThis.window={fetch:nativeFetch,addEventListener:(key,fn)=>{listeners[key]=fn}}
 globalThis.document={documentElement:{},querySelectorAll:sel=>sel===flowSelectors.click?[{},link]:[input]}
 globalThis.MutationObserver=class{observe(){}disconnect(){}}
 const monitor=monitorPage({consent:true,page:'other',onReport:s=>{seen=s}})
 listeners.input({target:input})
 listeners.input({target:input})
 listeners.click({target:link})
 await window.fetch('/private?raw=hidden')
 monitor.stop()
 assert.equal(window.fetch,nativeFetch)
 assert.ok(valid(seen))
 assert.deepEqual(seen.events.map(e=>e.key),['load','input','click','request','response','clean'])
 assert.equal(seen.events[1].pos,0)
 assert.equal(seen.events[2].pos,1)
 assert.doesNotMatch(JSON.stringify(seen)+compile(seen),/private content|Private label|raw=hidden/)
})
