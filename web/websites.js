import {icon as I,valid,idOf,cases} from './core.js'
import {auditRows,publicPage,pageRecording} from './audit.js'
import {inspectHTML} from './inspect.js'
import {inMs} from './metrics.js'
import {rpc} from './workbench.js'
const $=q=>document.querySelector(q)
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const sites=new Map()
const sampleURL=new URL('./sample.html',location.href).href
let address='',remember=false,selectedMode='public'
try{
 const data=JSON.parse(localStorage.getItem('rg.siteAddresses')||'{}')
 for(const [num,raw] of Object.entries(data)){
   try{if(/^[1-9]\d{0,7}$/.test(num))sites.set(+num,{href:publicPage(raw).href,keep:true})}catch{}
 }
}catch{}
function storeSites(){
 try{localStorage.setItem('rg.siteAddresses',JSON.stringify(Object.fromEntries([...sites].filter(([,v])=>v.keep).map(([k,v])=>[k,v.href]))))}
 catch{/* Local address persistence is optional. */}
}
function assignSite(href,keep=false){
 const tag=[...sites].find(([,v])=>v.href===href)?.[0]
 let id=tag
 while(!id||(!tag&&sites.has(id)))id=crypto.getRandomValues(new Uint32Array(1))[0]%99999999+1
 sites.set(id,{href,keep:keep??sites.get(id)?.keep??false})
 storeSites()
 return id
}
export function forgetSite(id){
 if(sites.get(id)?.href===address){address='';remember=false}
 sites.delete(id);storeSites()
}
export function websiteLabel(s){
 if(s.audit?.source==='sample')return 'Cove events · Sample'
 if(!s.site)return ''
 const saved=sites.get(s.site)
 if(!saved)return 'Website '+s.site
 const url=new URL(saved.href)
 return url.host+(url.pathname==='/'?'':url.pathname.length>44?url.pathname.slice(0,29)+'…'+url.pathname.slice(-14):url.pathname)
}
export function again(s){
 const saved=sites.get(s.site)
 address=saved?.href||''
 remember=!!saved?.keep
 selectedMode=s.audit&&s.audit.source!=='browser'?'public':'record'
 location.hash='websites'
}
export function auditPanel(s){
 const rows=auditRows(s),a=s.audit
 const source=a.source==='browser'?'Rendered in Chrome':a.source==='sample'?'Sample page':'Initial HTML'
 const ms=s.events.at(-1).at
 const count=(n,word)=>n+' '+word+(n===1?'':'s')
 return `<section class="panel pageReport"><div class="row spread"><div><h2>Website report</h2><p>${source} · ${a.source==='browser'?'DOM ready':'Request and read'} ${inMs(ms||null)} · ${count(a.links,'link')} · ${count(a.forms,'form')} · ${count(a.images,'image')}</p></div>
 <span class="pill ${s.scenario==='passed'?'green':'amber'}">${rows.filter(r=>r.ok).length} passed · ${rows.filter(r=>r.ok===false).length} to review</span></div>
 <div class="auditChecks">${rows.map(r=>`<div class="row">${I(r.ok===null?'circle-dot':r.ok?'circle-check':'circle-alert',19,r.ok===null?'muted':r.ok?'green':'amber')}<div><h3>${r.name}</h3><p>${r.detail}</p></div></div>`).join('')}</div>
 <p>${a.source==='browser'?'This checks the current rendered document. HTTP status is unavailable in this mode.':'The page check inspects the first 512 KiB of HTML. JavaScript may change the result. Use the Chrome recorder to check the rendered page.'}</p>
 </section>`
}
function urlForTab(raw){
 const v=raw.trim()
 if(/^[a-z][a-z0-9+.-]*:/i.test(v)&&!/^https?:\/\//i.test(v)&&!/^([a-z0-9.-]+):[0-9]{1,5}(?:\/|$)/i.test(v))throw Error('Enter a valid HTTP or HTTPS address.')
 if(!v||v.length>1800||/[?#@\\\s]/.test(v))throw Error('Use a website address without a query, fragment or login details.')
 let url
 try{url=new URL(/^https?:\/\//i.test(v)?v:/^localhost(?:[:/]|$)/i.test(v)?'http://'+v:'https://'+v)}catch{throw Error('Enter a valid HTTP or HTTPS address.')}
 if(!['http:','https:'].includes(url.protocol)||url.username||url.password||(/^[a-z][\w+.-]*:\/\//i.test(v)&&!/^https?:\/\//i.test(v)))throw Error('Enter a valid HTTP or HTTPS address.')
 return url
}
export function websiteView({app,sessions,add,boot}){
 const previous=sessions().filter(t=>t.audit||t.site)
 app.innerHTML=`<div class="page-head other"><div><h1>Test a website</h1><p>Check a public page or record a flow in your own browser.</p></div>
 <button class="btn" data-act="forma">${I('shopping-bag',17)}Forma demo</button></div>
 <div class="webGrid"><section class="panel webStart">
 <div class="webModes"><button id="quickMode">${I('globe',19)}Page check</button><button id="recordMode">${I('puzzle',18)}Browser recording</button></div>
 <form id="websiteForm" autocomplete="off" novalidate>
 <label for="siteURL">Website URL</label>
 <div class="siteInput row">${I('globe',19,'muted')}<input id="siteURL" name="website" placeholder="https://your-site.com/about" inputmode="url" type="text" maxlength="1800" spellcheck="false" autocomplete="off"></div>
 <p id="urlHelp"></p>
 <div id="pageFlags"><label class="checkline"><input type="checkbox" id="remember">Remember this address on this device</label></div>
 <label class="checkline"><input type="checkbox" id="consent">I have permission to test this website.</label>
 <div class="row webActions"><button class="btn primary" id="checkWeb" type="submit"></button><button class="btn" id="trySample" type="button">${I('circle-play',17)}Try sample page</button></div>
 <div id="webNotice" role="status" aria-live="polite"></div>
 </form>
 <div id="recorderPanel" hidden>
 <h3>Bring back your recording</h3><p>Inspect the JSON in the extension, then import it here. Enter an optional address above to label this recording in the current tab.</p>
 <div class="row webActions"><button class="btn primary" id="importWeb">${I('upload',18)}Import recording</button>
 <a class="btn" href="./downloads/ReplayGuard-Chrome.zip" download>${I('download',18)}Chrome extension</a></div>
 <input type="file" hidden id="webFile" accept="application/json,.json"></div></section>
 <aside class="panel webAside" id="webGuide"></aside></div>
 <section class="panel webHistory"><div class="row spread"><h2>Website history</h2><a class="text" href="#sessions">All sessions</a></div>
 ${previous.length?previous.slice(0,12).map(v=>`<a class="webHistoryItem row" href="#session/${v.id}"><span class="largeicon ${v.scenario==='passed'||v.scenario==='clean'?'green':'amber'}">${I(v.audit?'globe':'puzzle',19)}</span>
 <div class="grow"><h3>${safe(websiteLabel(v)||'Imported page')}</h3><p>${idOf(v)} · ${cases[v.scenario].title} · ${new Date(v.created).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata'})}</p></div>
 ${v.status?`<span class="pill">HTTP ${v.status}</span>`:''}${I('chevron-right',17,'muted')}</a>`).join(''):'<p class="webEmpty">Your page checks and imported browser recordings will appear here.</p>'}</section>`
 const input=$('#siteURL'),consent=$('#consent'),save=$('#remember'),notice=$('#webNotice'),submit=$('#checkWeb'),sample=$('#trySample'),form=$('#websiteForm')
 input.value=address;save.checked=remember
 function message(t,bad=false){notice.className=bad?'red':'muted';notice.textContent=t}
 const guide=(icon,title,desc)=>`<div class="webTip row"><span class="largeicon violet">${I(icon,19)}</span><div><h3>${title}</h3><p>${desc}</p></div></div>`
 function mode(next){
   selectedMode=next
   const browser=next==='record'
   $('#recordMode').setAttribute('aria-pressed',String(browser))
   $('#quickMode').setAttribute('aria-pressed',String(!browser))
   sample.hidden=browser;$('#recorderPanel').hidden=!browser;$('#pageFlags').hidden=browser
   $('#urlHelp').textContent=browser?'Open a page in Chrome, including localhost. You can also switch to an existing test tab.':'Use a public HTTPS page. Leave out sign-in details, secret paths, query strings and fragments.'
   submit.innerHTML=browser?I('external-link',17)+'Open website':I('play',16)+'Run page check'
   $('#webGuide').innerHTML=browser?`<h2>Record with Chrome</h2>
   ${guide('download','1. Install once','Extract the ZIP. In Chrome, open Manage extensions, enable Developer mode and choose Load unpacked.')}
   ${guide('puzzle','2. Check or record','On the authorized tab, open ReplayGuard and consent. Check the rendered page or start recording and interact with it.')}
   ${guide('upload','3. Review and import','Stop on the same page. Review the masked events, download JSON and import it here for replay and a Playwright test.')}<a class="btn compact sampleOpen" href="./sample.html" target="_blank" rel="noopener noreferrer">Open practice site ${I('external-link',16)}</a>`:
   `<h2>What gets checked</h2>
   ${guide('network','Website response','HTTP status, request time and up to three same-site redirects.')}
   ${guide('layout-grid','Page structure','Title, language, mobile viewport, main heading and missing image alt attributes.')}
   ${guide('shield-check','Privacy','The check sends the public URL to ReplayGuard. It saves counts and flags. URLs and page text stay out of exported reports.')}
   <button class="text" id="toRecord">Testing a signed-in page? Use Chrome →</button>`
   if(!browser)$('#toRecord').onclick=()=>mode('record')
   consent.checked=false;message('')
 }
 $('#quickMode').onclick=()=>mode('public');$('#recordMode').onclick=()=>mode('record')
 mode(selectedMode)
 input.oninput=()=>{address=input.value;consent.checked=false;remember=save.checked=false;message('')}
 save.onchange=()=>{remember=save.checked}
 const busy=flag=>{app.querySelector('.webStart').setAttribute('aria-busy',String(flag));for(const el of app.querySelectorAll('.webStart button,.webStart input,#toRecord'))el.disabled=flag}
 async function finish(session,href,keep){
   if(!valid(session)||!session.trace)throw Error('Choose a valid ReplayGuard browser recording or page report.')
   if(!await boot)throw Error('The privacy engine has not loaded. Refresh and try again.')
   if(!form.isConnected)return
   const v={...session,demo:session.audit?.source==='sample'}
   delete v.site
   if(href&&href!==sampleURL&&!v.demo)v.site=assignSite(href,keep)
   else if(!v.demo)v.site=crypto.getRandomValues(new Uint32Array(1))[0]%99999999+1

   address='';remember=false
   add(v)
 }
 async function run(isSample){
   if(!isSample&&!input.value.trim()){message('Enter the website address first.',true);input.focus();return}
   if(!isSample&&!consent.checked){message('Confirm permission to test this page.',true);consent.focus();return}
   try{
     if(!isSample&&selectedMode==='record'){
       const url=urlForTab(input.value)
       window.open(url.href,'_blank','noopener,noreferrer')
       message('Use the ReplayGuard extension in the website tab. If the tab did not open, allow pop-ups or open it manually.')
       return
     }
     const href=isSample?sampleURL:publicPage(input.value).href
     busy(true);message('Checking the response and page structure…')
     if(isSample){
       const start=performance.now(),res=await fetch(sampleURL,{cache:'no-store'})
       if(!res.ok)throw Error('The sample page could not load.')
       const audit=inspectHTML(await res.text());audit.source='sample'
       await finish(pageRecording(audit,res.status,performance.now()-start),href,false)
     }else{
       const {session}=await rpc('page',{url:href,consent:true})
       await finish(session,href,save.checked)
     }
   }catch(e){message(e instanceof SyntaxError?'The service returned an unreadable response.':e.message,true)}
   finally{if(form.isConnected)busy(false)}
 }
 form.onsubmit=e=>{e.preventDefault();run(false)}
 sample.onclick=()=>run(true)
 $('#importWeb').onclick=()=>$('#webFile').click()
 $('#webFile').onchange=async e=>{
   const file=e.target.files[0];e.target.value=''
   if(!file)return
   try{
     if(file.size>16384)throw Error('Choose a recording smaller than 16 KB.')
     const href=input.value.trim()?urlForTab(input.value).href:''
     await finish(JSON.parse(await file.text()),href,null)
   }catch(e){message(e instanceof SyntaxError?'Select a valid JSON recording.':e.message,true)}
 }
}
