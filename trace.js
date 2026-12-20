import {auditKinds,validAudit} from './audit.js'
export const routes=['checkout','login','profile','other']
export const kinds={
 ...auditKinds,
 script:['JavaScript exception','An error or rejected promise was observed. Check the source map and last interaction in the test build.'],
 http:['API request failed','Check upstream logs and the response code. Confirm retries are safe.'],
 crash:['Page crash','The browser runner reported a page crash. Inspect memory usage in a test build.'],
 unresponsive:['Button did not respond','No observable change followed a button click. Verify the listener and delayed work. This is a heuristic.'],
 form:['Form submission blocked','Check required fields, validation and the submission handler.'],
 unexpected:['Unexpected page state','A monitored assertion or network operation failed. Compare the observed state to the intended state.'],
 clean:['Recording completed','No error signal was observed.']
}
const actions={load:['Page opened','globe','blue','Navigation'],ready:['Page ready','clock','green','Performance'],input:['Field edited · masked','eye-off','violet','Input'],click:['Control clicked','mouse-pointer-2','violet','Click'],submit:['Form submitted','send','violet','Submit'],request:['Request started','network','amber','Network'],response:['Request completed','network','green','Network'],change:['View changed','monitor','blue','Navigation']}
export const flowSelectors={click:'button,[role="button"],input[type="submit"],input[type="button"],a[href]',input:'input:not([type]),input[type="text"],input[type="email"],input[type="search"],input[type="tel"],input[type="url"],textarea'}
export const traceKeys=[...Object.keys(actions),...Object.keys(kinds)]
export const isTrace=s=>typeof s?.trace==='string'
export function validTrace(s){
 if(s.trace==='website'){
   return Array.isArray(s.events)&&s.events.length>=3&&s.events.length<=4&&s.events.every(e=>e&&typeof e==='object'&&!Array.isArray(e)&&Object.keys(e).length===2&&Object.hasOwn(e,'key')&&Object.hasOwn(e,'at')&&Number.isInteger(e.at)&&e.at>=0)&&validAudit(s)
 }
 if(Object.hasOwn(auditKinds,s.scenario)||!routes.includes(s.trace)||!Object.hasOwn(kinds,s.scenario)||typeof s.scenario!=='string'||!Array.isArray(s.events)||s.events.length<2||s.events.length>150||s.events[0]?.key!=='load'||s.events.at(-1)?.key!==s.scenario||!Number.isInteger(s.status)||(s.scenario==='http'?s.status<400||s.status>599:s.status!==0))return false
 return s.events.every((e,i)=>e&&typeof e==='object'&&(Object.keys(e).length===2||(['input','click'].includes(e.key)&&Object.keys(e).length===3&&Number.isInteger(e.pos)&&e.pos>=0&&e.pos<10000))&&traceKeys.includes(e.key)&&(!i||e.key!=='load')&&(i===s.events.length-1||!Object.hasOwn(kinds,e.key))&&Number.isInteger(e.at)&&e.at<=3600000&&(i?e.at>=s.events[i-1].at:e.at===0))
}
export function traceInfo(s,k){
 if(s.audit){
   if(k==='load')return {label:s.audit.source==='browser'?'Navigation started':'Page check started',color:'blue',icon:'globe',type:'Navigation'}
   if(k==='response')return {label:'Website response',icon:'network',color:s.status>=400?'red':'blue',type:'Network',status:s.status}
   if(k===s.scenario)return {label:auditKinds[k][0],color:k==='passed'?'green':'amber',icon:k==='passed'?'circle-check':'circle-alert',type:k==='passed'?'Success':'Error'}
 }
 const [label,icon,color,type]=actions[k]||[kinds[k]?.[0],k==='clean'?'circle-check':'circle-x',k==='clean'?'green':'red',k==='clean'?'Success':'Error']
 return {label,icon,color,type,status:k==='http'?s.status:0}
}
export function historySamples(){
 const days=['success script failure','form clean success timeout script','success failure success','http failure script clean success timeout','unresponsive script failure success','success unexpected crash http form script failure','success failure clean form']
 return days.flatMap((group,d)=>group.split(' ').map((scenario,i)=>{
   const created=Date.UTC(2026,11,13+d,2+i,4+i*5),id=800+10*d+i
   if(['success','timeout','failure'].includes(scenario)){
     const keys=['load','email','card','expiry','cvv','pay','request','result'],pay=6100+(d+i)*860
     const timing=[0,1050,2700,4020,5240,pay,pay+220,pay+220+(scenario==='timeout'?3800:280+d*137+i*80)]
     return {id,scenario,created,demo:true,events:keys.map((key,n)=>({key,at:timing[n]}))}
   }
   const trace={script:'login',form:'profile',unexpected:'profile',crash:'checkout',http:'login',unresponsive:'profile',clean:'login'}[scenario]
   const keys=['load','ready','input','click',...(['form','http'].includes(scenario)?['submit']:[]),...(scenario==='http'?['request']:[]),scenario]
   return {id,created,demo:true,trace,scenario,status:scenario==='http'?503:0,events:keys.map((key,n)=>({key,at:n===1?300+d*145:n*1110+(n?d*110:0)}))}
 })).reverse()
}
export function beginTrace(page='other',onEnd=()=>{}){
 if(!routes.includes(page))throw Error('Unknown page category')
 const start=performance.now(),events=[{key:'load',at:0}]
 let closed=false
 function mark(key,status=0,pos){
   if(closed||Object.hasOwn(auditKinds,key)||!traceKeys.includes(key)||key==='load')return
   const end=Object.hasOwn(kinds,key)
   if(!end&&events.length>=149)return
   if(key==='http'&&(!Number.isInteger(status)||status<400||status>599))return
   events.push({key,...(['input','click'].includes(key)&&Number.isInteger(pos)&&pos>=0&&pos<10000?{pos}:{}),at:Math.min(3600000,Math.round(performance.now()-start))})
   if(end){
     closed=true
     const snapshot={trace:page,scenario:key,status:key==='http'?status:0,created:Date.now(),demo:false,id:1,events}
     onEnd(snapshot)
     return snapshot
   }
 }
 return {mark,cancel(){closed=true}}
}
