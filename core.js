import {auditRows} from './audit.js'
import {traceInfo,validTrace,kinds,isTrace} from './trace.js'
// Only enumerated tokens cross the capture boundary. Labels, fixtures and code
// are derived locally. There is intentionally no place to stash field values.
export const fields = {
  email:  {label:'Email address', fake:'qa@example.test', mask:'••••••••••••••••', icon:'mail'},
  card:   {label:'Card number', fake:'4242 4242 4242 4242', mask:'••••  ••••  ••••  ••••', icon:'credit-card'},
  expiry: {label:'Expiry date', fake:'12/34', mask:'•• / ••'},
  cvv:    {label:'CVV', fake:'000', mask:'•••'}
}
export const cases = {
  failure: {title:'Checkout payment failed', status:500, reason:'Internal Server Error', message:'Payment failed. Please try again.', hint:'The payment service returned 500 after submission. Check the payment handler and its upstream dependencies.'},
  timeout: {title:'Payment gateway timeout', status:504, reason:'Gateway Timeout',message:'Payment timed out. Please try again.',hint:'The payment gateway did not respond in time. Inspect upstream latency before retrying a charge.'},
  success: {title:'Checkout completed',status:200,reason:'OK',message:'Payment successful.',hint:'The checkout returned a confirmation after submission.'}
}
for(const [key,[title,hint]] of Object.entries(kinds))cases[key]={title,hint,status:key==='clean'?200:0,message:title,reason:title}
export const fieldNames=Object.keys(fields)
export const eventKeys = ['load',...fieldNames,'pay','request','result']
export const price='₹12,999'
export const isField=k=>Object.hasOwn(fields,k)
export const icon=(key,size=18,cls='')=>`<svg aria-hidden="true" width="${size}" height="${size}" class="icon ${cls}"><use href="./assets/symbols.svg#${key}"></use></svg>`
export const stamp=ms=>[Math.floor(ms/60000),Math.floor(ms/1000)%60].map(x=>String(x).padStart(2,'0')).join(':')
export const idOf=s=>'RG-'+s.id
export const duration=s=>s.events.at(-1).at+2400
export const masked=s=>s.events.filter(e=>isField(e.key)||e.key==="input").length
export function seeds(){
  return ['failure','timeout','success'].map((scenario,i)=>({
    id:1048-i,scenario,demo:true,created:Date.UTC(2026,11,18-i,5,12-i*4),
    events:eventKeys.map((key,n)=>({key,at:[0,3200,6800,10300,12500,16200,17400,18000][n]*(i+4)/4}))
  }))
}
function exactKeys(obj,arr){
  return !!obj && typeof obj==='object' && !Array.isArray(obj)
    && Object.keys(obj).length===arr.length && arr.every(k=>Object.hasOwn(obj,k))
}
export function valid(s){
  const shape=['id','scenario','demo','created','events']
  if(isTrace(s)){
    shape.push('trace','status')
    if(s.trace==='website')shape.push('audit')
    if(Object.hasOwn(s,'site')){
      if(!Number.isInteger(s.site)||s.site<1||s.site>99999999)return false
      shape.push('site')
    }
  }
  else if(s?.integrated===true)shape.push('integrated')
  if(!exactKeys(s,shape) || typeof s.scenario!=='string'
    || !Object.hasOwn(cases,s.scenario) || typeof s.demo!=='boolean'
    || !Number.isSafeInteger(s.id) || s.id<1 || s.id>99999999
    || !Number.isSafeInteger(s.created) || s.created<1 || s.created>8640000000000000
    || !Array.isArray(s.events))return false
  if(isTrace(s))return validTrace(s)
  if(Object.hasOwn(kinds,s.scenario)||s.events.length!==eventKeys.length)return false
  const keys=s.events.map(e=>e?.key)
  return eventKeys.every(k=>keys.includes(k)) && keys[0]==='load'
    && keys.slice(-3).join(',')==='pay,request,result'
    && s.events.every((e,i)=>exactKeys(e,['key','at']) && Number.isInteger(e.at)
      && e.at>=0 && e.at<=3600000 && (i ? e.at>=s.events[i-1].at : e.at===0))
}
export function eventDetail(s,k){
  if(isTrace(s))return traceInfo(s,k)
  const c=cases[s.scenario], success=c.status===200
  if(isField(k))return {icon:'text-cursor-input',color:'violet',label:fields[k].label+' entered',type:'Input'}
  switch(k){
    case 'load':return {icon:'globe',color:'blue',label:'Page loaded',sub:'/checkout',type:'Navigation'}
    case 'pay':return {icon:'mouse-pointer-2',color:'violet',label:'Clicked “Pay '+price+'”',type:'Click'}
    case 'request':return {icon:'network',color:'amber',label:'POST /api/payments',type:'Network',status:c.status}
    case 'result':return {icon:success?'circle-check':'circle-x',color:success?'green':'red',label:success?'Payment successful':s.scenario==='timeout'?'Payment timeout':'Payment failed',sub:c.status+' '+c.reason,type:success?'Success':'Error'}
  }
}
// Captures a sequence of field identities, never the browser event or its target.
export function recorder(now=()=>performance.now()){
  const start=now(), events=[{key:'load',at:0}]
  const record=key=>{
    if(!eventKeys.includes(key)||events.some(e=>e.key===key))return false
    const n=events.length
    if(n<5?!isField(key):key!==eventKeys[n])return false
    events.push({key,at:Math.round(now()-start)})
    return true
  }
  return {record,finish:(id,scenario)=>({id,scenario,demo:false,created:Date.now(),events:events.slice()})}
}
export function makeCode(s,mode='reproduce'){
  if(!valid(s))throw new Error('Unexpected recording data')
  const fix=mode==='regression', name=fix?'checkout returns a confirmation':cases[s.scenario].title
  const target=fix?'success':s.scenario, goal=cases[target]
  return `import { test, expect } from '@playwright/test';

// Synthetic values only. Start the bundled checkout with npm start.
test('${idOf(s)} · ${name}', async ({ page }) => {
  const base = process.env.REPLAY_BASE_URL || 'http://127.0.0.1:4173';
  const scenario = process.env.REPLAY_SCENARIO || '${s.scenario}';
  const path = process.env.REPLAY_CHECKOUT_PATH || '/checkout.html?scenario=' + encodeURIComponent(scenario);
  await page.goto(base + path);
${s.events.filter(e=>isField(e.key)).map(e=>`  await page.getByTestId('${e.key}').fill('${fields[e.key].fake}');`).join('\n')}
  await page.getByTestId('pay').click();
  const result = page.getByTestId('result');
  await expect(result).toHaveAttribute('data-status', '${goal.status}');
  await expect(result).toHaveText('${goal.message}');
});
`
}
export function report(s){
  if(!valid(s)) throw new Error('Unexpected recording data')
  if(isTrace(s))return ['# '+idOf(s)+' - '+cases[s.scenario].title,'Page category: '+s.trace,'Recorded '+new Date(s.created).toISOString(),s.status?'HTTP '+s.status:'',...(s.audit?['Source: '+s.audit.source,'## Page checks',...auditRows(s).map(r=>(r.ok===null?'N/A':r.ok?'Pass':'Review')+' - '+r.name+' - '+r.detail),'Links: '+s.audit.links+'   Forms: '+s.audit.forms,'## Timeline']:[]),...s.events.map(e=>stamp(e.at)+' - '+traceInfo(s,e.key).label),cases[s.scenario].hint,'Field contents and URLs omitted.'].join('\n')
  return ['# '+idOf(s)+' · '+cases[s.scenario].title,'',
    'Captured '+new Date(s.created).toISOString()+' · '+(s.demo?'Sample session':s.integrated?'Imported checkout':'Local sandbox session'),
    s.integrated?'Source: instrumented checkout. The replay uses the local Forma fixture.':'Target: Forma checkout fixture. All payment responses are simulated.','',
    '## Reproduction','',
    ...s.events.map(e=>'- '+stamp(e.at)+' — '+eventDetail(s,e.key).label+(isField(e.key)?' (masked)':'')),
    '','## Result','','POST /api/payments → '+cases[s.scenario].status+' '+cases[s.scenario].reason,
    cases[s.scenario].hint,'','Privacy: field names and relative times only. No field values, headers or request bodies.'].join('\n')
}
