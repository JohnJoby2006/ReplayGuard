import {cases,masked} from './core.js'
export const good=v=>v.scenario==='success'||v.scenario==='clean'||v.scenario==='passed'
export const pageOf=v=>v.trace||'checkout'
export const statusOf=v=>v.trace?v.status:cases[v.scenario].status
export const groupKey=v=>[v.demo?'demo':'capture',pageOf(v),v.scenario,statusOf(v),...(v.site?[v.site]:[])].join('-')
export const priority=v=>good(v)?'None':(['failure','crash'].includes(v.scenario)||v.status>=500?'Critical':['script','timeout','http','unexpected'].includes(v.scenario)?'High':'Medium')
export const elapsed=v=>v.events.at(-1).at
export const members=['Unassigned','John Joby C','Daniel J','Kavin M']
export const states=['Open','In progress','Resolved']
export const inMs=n=>n==null?'—':n<1000?n+' ms':(n/1000).toFixed(2)+' s'
export function latency(v){
 const ready=v.events.find(e=>e.key==='ready')?.at??null,pairs=[]
 let begin=null
 for(const e of v.events){
  if(e.key==='request')begin=e.at
  if(['result','response','http'].includes(e.key)&&begin!=null){pairs.push(e.at-begin);begin=null}
 }
 const api=pairs.length?Math.max(...pairs):null
 return {api,ready,slow:ready>2000||api>1000}
}
export function summarize(data,issues={},checks=[]){
 const groups=new Map(),pages={}
 let bugs=0,fields=0,critical=0,api=0,span=0,slow=0
 for(const v of data){
   fields+=masked(v)
   if(latency(v).slow)slow++
   if(good(v))continue
   bugs++;span+=elapsed(v)
   const sig=groupKey(v),meta=issues[sig]||{}
   if(priority(v)==='Critical')critical++
   if(!v.audit&&statusOf(v)>=400)api++
   pages[pageOf(v)]=(pages[pageOf(v)]||0)+1
   if(!groups.has(sig))groups.set(sig,{sig,latest:v,state:meta.state||'Open',assignee:meta.assignee||'Unassigned',items:[]})
   const g=groups.get(sig);g.items.push(v)
   if(v.created>g.latest.created)g.latest=v
 }
 const all=[...groups.values()].sort((a,b)=>b.items.length-a.items.length||b.latest.created-a.latest.created)
 return {bugs,fields,critical,api,slow,pages,groups:all,duplicates:bugs-all.length,resolved:all.filter(g=>g.state==='Resolved').length,mean:bugs?Math.round(span/bugs):null,pass:checks.length?Math.round(100*checks.filter(t=>t.ok).length/checks.length):null}
}
export const intents=['cause','fix','privacy','speed','test','summary']
export function classify(q){
 if(/privacy|secret|recorded|personal|mask|field|pii|sensitive|data/i.test(q))return 'privacy'
 if(/slow|time|speed|long|latency|performance/i.test(q))return 'speed'
 if(/test|playwright|reproduc|verify|replay|steps/i.test(q))return 'test'
 if(/fix|investigat|repair|solv|do next/i.test(q))return 'fix'
 if(/why|cause|fail|error|wrong/i.test(q))return 'cause'
 return 'summary'
}
export function insights(v,topic){
 const c=cases[v.scenario],n=latency(v),status=statusOf(v)
 const brief=c.title+'. '+(status?'HTTP '+status+'. ':'')+'The '+pageOf(v)+' session has '+v.events.length+' events over '+inMs(elapsed(v))+'.'
 if(v.audit){
   if(topic==='speed')return (v.audit.source==='browser'?'Time to DOM ready ':'Request and sample time ')+inMs(elapsed(v)||null)+'. The measurement applies to this run only.'
   if(topic==='test')return 'Generate the Playwright page test and set REPLAY_TEST_URL to your authorized test page. Review the checks before running it.'
   if(topic==='privacy')return 'This report contains counts, flags, timing and response status. The website address, page contents and account data are excluded.'
   return brief+' '+c.hint
 }
 const answers={
  summary:brief,cause:brief+' '+c.hint+(good(v)?'':' The recording alone cannot confirm the root cause.'),
  fix:c.hint+' '+(v.trace?'Repeat the failing path in an isolated test build and verify the expected state.':'Run Check the fix to require a 200 and a confirmation.'),
  privacy:masked(v)+' field events were masked. The file contains timing, event identifiers and an outcome. Values, URL strings, headers, cookies and DOM text are excluded.',
  speed:'Page ready time '+inMs(n.ready)+'. Longest measured API time '+inMs(n.api)+'. '+(n.slow?'A measurement exceeded the threshold. Inspect the slow step in staging.':'No observed sample crossed the threshold. A dash means no measurement.'),
  test:v.trace?'Add reviewed selectors to the exported Playwright scaffold and run on an isolated staging build.':'Generate a test in Reproduce result mode. The expected status is '+status+'. Then use Check the fix to verify a successful payment.'
 }
 return answers[topic]||brief
}
