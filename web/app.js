import {websiteView,websiteLabel,again,auditPanel,forgetSite} from './websites.js'
import {historySamples} from './trace.js'
import {overview,performanceTable} from './analytics.js'
import {createBench,refreshTeam,access,issueMap} from './workbench.js'
import {good,insights,pageOf} from './metrics.js'
import {compile,frameworks} from './generator.js'
import {seeds,valid,stamp,icon as I,cases,fieldNames,fields,idOf,masked,duration,price,eventDetail,isField,recorder,makeCode,report} from './core.js'
import {boot,allowed,policy} from './policy.js'
import {paintReplay,mountCheckout} from './checkout.js'

const $=selector=>document.querySelector(selector)
const app=$('#app'), modal=$('#modal')
let memory=false
function read(key,fallback){
  try{return JSON.parse(localStorage.getItem('rg.'+key))??fallback}catch{return fallback}
}
function write(key,data){
  try{localStorage.setItem('rg.'+key,JSON.stringify(data))}
  catch{memory=true;toast('Storage unavailable. Changes apply to this tab only.')}
}
let userSessions=read('sessions',[])
userSessions=Array.isArray(userSessions)?userSessions.filter(s=>valid(s)&&(!s.demo||s.audit?.source==='sample')&&s.id>1048):[]
const sessions=()=>[...userSessions,...seeds(),...historySamples()]
let selectedFramework='playwright',heal=false,groupFilter='All groups',scope='all'
let checks=read('runs',[])
checks=Array.isArray(checks)?checks.filter(t=>typeof t?.ok==='boolean'&&typeof t.demo==='boolean'):[]
function logCheck(v,ok,mode,ms){checks=[{id:v.id,ms,ok,mode,demo:v.demo,at:Date.now()},...checks].slice(0,200);write('runs',checks)}
function showOverview(){
  app.innerHTML=overview(sessions(),issueMap(),checks.filter(t=>scope==='all'||!t.demo),groupFilter,scope,websiteLabel)
  $('#data-scope').onchange=e=>{scope=e.target.value;groupFilter='All groups';showOverview()}
  $('#group-filter').onchange=e=>{groupFilter=e.target.value;showOverview()}
}
let tests=read('tests',[])
tests=Array.isArray(tests)?tests.filter(t=>t&&sessions().some(s=>!s.trace&&s.id===t.id)&&['reproduce','regression'].includes(t.mode)).map(t=>({...t,framework:Object.hasOwn(frameworks,t.framework)?t.framework:'playwright',heal:t.heal===true})):[]
let exportsEnabled=read('exports',true)===true
let s=sessions()[0],ts=0,index=-1,playing=false,lastTime=0,speed=1,frame=0,tab='console',filter='All events'
let cedar=null,toastTimer,runId=0,codeMode='reproduce',captureScenario='failure'
let locationKey=''
boot.then(version=>{
  cedar=version
  document.querySelectorAll('[data-engine]').forEach(el=>el.textContent=version?'Cedar '+version:'Cedar unavailable')
  if($('#policy-checks'))policyChecks()
  if(!version)toast('Cedar could not load. Saving and exporting are blocked.')
})
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const btn=(label,icon,act,cls='',attrs='')=>`<button class="btn ${cls}" data-act="${act}" ${attrs}>${icon?I(icon,18):''}${label}</button>`
const ib=(label,icon,act,size=18,cls='')=>`<button class="iconbtn ${cls}" title="${label}" aria-label="${label}" data-act="${act}">${I(icon,size)}</button>`
const pill=session=>session.audit&&['review','redirect'].includes(session.scenario)?'<span class="pill amber"><i></i>Review</span>':good(session)?'<span class="pill green"><i></i>Success</span>':'<span class="pill red"><i></i>Error</span>'
const fmt=s=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'}).format(s.created)
const sample=s=>websiteLabel(s)?esc(websiteLabel(s)):s.demo?'Sample':s.integrated?'Imported':'Local'
const chrome=`<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="#f65d50" d="M1.6 6A12 12 0 0 1 22.4 6H12L7 15z"/><path fill="#ffcb49" d="M22.4 6A12 12 0 0 1 12 24l5.2-9-5.2-9Z"/><path fill="#51c78c" d="M12 24A12 12 0 0 1 1.6 6l5.2 9h10.4z"/><circle cx="12" cy="12" r="5.5" fill="#5797f5" stroke="#fff" stroke-width="1.6"/></svg>`
const windows=`<svg viewBox="0 0 16 16" width="14" height="14" fill="#59adfb" aria-hidden="true"><path d="M0 0h7.5v7.5H0zM8.5 0H16v7.5H8.5zM0 8.5h7.5V16H0zM8.5 8.5H16V16H8.5z"/></svg>`
function toast(msg){
  $('#toast').textContent=msg;$('#toast').classList.add('show');clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3200)
}
function notify(msg){
  if(modal.open){
    let f=$('#feedback')
    if(!f){f=document.createElement('div');f.id='feedback';f.setAttribute('role','status');modal.append(f)}
    f.textContent=msg
  }else toast(msg)
}
async function copy(text){
  try{await navigator.clipboard.writeText(text);notify('Copied to clipboard')}
  catch{
    const el=document.createElement('textarea')
    el.value=text;el.readOnly=true;el.style.position='fixed';el.style.opacity=0
    ;(modal.open?modal:document.body).append(el);el.select()
    const ok=document.execCommand('copy');el.remove()
    notify(ok?'Copied to clipboard':'Clipboard unavailable. Select the text to copy it.')
  }
}
function download(name,text,mime){
  const url=URL.createObjectURL(new Blob([text],{type:mime+';charset=utf-8'}))
  const a=document.createElement('a');a.href=url;a.download=name
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000)
}
function gate(session,action){
  if(allowed(session,action,exportsEnabled))return true
  notify(!cedar?'Waiting for Cedar. Saving and exporting require the local policy engine.':!exportsEnabled?'Exports and test generation are disabled in Privacy.':'Cedar blocked this action. Check the session format.')
  return false
}
function pop(title,body,cls=''){
  pause();dismissMenu();runId++
  modal.className=cls
  modal.innerHTML=`<div class="dialoghead row spread"><h2 id="modal-title">${title}</h2>${ib('Close','x','close',20)}</div>${body}`
  modal.setAttribute('aria-labelledby','modal-title')
  if(!modal.open)modal.showModal()
  modal.scrollTop=0
}
modal.addEventListener('close',()=>{runId++;modal.innerHTML=''})
modal.addEventListener('click',e=>{
  if(e.target!==modal)return
  const r=modal.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()
})
function dismissMenu(){ $('#popup')?.remove() }
function popover(anchor,rows){
  const existing=$('#popup')?.dataset.source
  dismissMenu()
  if(existing===anchor.dataset.act)return
  const p=document.createElement('div');p.id='popup';p.dataset.source=anchor.dataset.act
  p.className='panel'
  p.innerHTML=rows.map(([action,ic,label,on])=>`<button data-act="${action}">${ic?I(ic,17):''}${label}${on?I('check',16,'violet'):''}</button>`).join('')
  document.body.append(p)
  const r=anchor.getBoundingClientRect()
  p.style.left=Math.max(8,Math.min(innerWidth-p.offsetWidth-12,r.right-p.offsetWidth))+'px'
  p.style.top=(r.bottom+p.offsetHeight+12>innerHeight?r.top-p.offsetHeight-6:r.bottom+6)+'px'
  p.querySelector('button').focus({preventScroll:true})
}
function header(page){
  $('#top').innerHTML=`<div class="wrap">
  <a href="#overview" class="brand"><img src="./assets/logo.svg" alt="">ReplayGuard</a>
  <nav class="navset" aria-label="Main navigation">${[['overview','layout-grid','Overview'],['websites','globe','Websites'],['sessions','layers','Sessions'],['tests','flask-conical','Test suite'],['privacy','shield-check','Privacy'],['team','users-round','Team'],['tools','puzzle','Tools']].map(([id,ic,name])=>`<a href="#${id}" class="navitem ${page===id?'active':''}" ${page===id?'aria-current="page"':''}>${I(ic,18)}${name}</a>`).join('')}</nav>
  <div class="navright">${btn('New capture','plus','capture')}<div class="divider"></div>${ib('Help and documentation','circle-help','help',21)}
  <button class="avatar" aria-label="Workspace settings" data-act="profile">${access.role==='Admin'?'JJ':I('user-round',17)}</button></div></div>`
}
function route(){
  pause();dismissMenu()
  if(modal.open)modal.close()
  const parts=location.hash.slice(1).split('/')
  locationKey=parts[0]||'overview'
  window.scrollTo(0,0)
  if(locationKey==='websites'){
    header('websites')
    document.title='Test a website · ReplayGuard'
    websiteView({app,sessions,boot,add:v=>addSession({...v,id:nextId()})})
    return
  }
  if(['overview','team','tools','shared'].includes(locationKey)){
    header(locationKey==='shared'?'team':locationKey)
    document.title=({overview:'Overview',team:'Team',tools:'Developer tools',shared:'Shared replay'})[locationKey]+' · ReplayGuard'
    if(locationKey==='overview')return showOverview()
    app.innerHTML=locationKey==='tools'?bench.integrations():bench.team()
    if(locationKey==='shared')bench.shared(parts[1])
    return
  }
  if(['sessions','tests','privacy'].includes(locationKey)){
    header(locationKey)
    document.title=({sessions:'Sessions',tests:'Test suite',privacy:'Privacy'})[locationKey]+' · ReplayGuard'
    return ({sessions:showList,tests:showTests,privacy:showPrivacy})[locationKey]()
  }
  s=sessions().find(v=>v.id===Number(parts[1]))||sessions()[0]
  header('sessions')
  document.title=idOf(s)+' · ReplayGuard'
  tab='console';filter='All events';index=-1
  showReplay()
}
function showReplay(){
  const c=cases[s.scenario]
  app.innerHTML=`<div class="crumb"><a href="#sessions">Sessions</a>${I('chevron-right',15)}<span class="sid mono">${idOf(s)}</span>${ib('Copy session ID','copy','copy-id',14)}</div>
  <div class="page-head">
    <div><div class="titleline"><h1>${c.title}</h1>${pill(s)}</div>
    <div class="meta">${s.site||s.audit?`<span>${I('globe',16)}${esc(websiteLabel(s)||'Website check')}</span><i></i>`:s.demo?`<span>${chrome}Chrome 131</span><i></i><span>${windows}Windows 11</span><i></i>`:`<span>${I('monitor',16)}${s.integrated?'Imported recording':'Local browser'}</span><i></i>`}<span title="India Standard Time">${I('clock',16)}${fmt(s)}</span>${s.demo?'<span class="sample">Demo</span>':''}</div></div>
    <div class="actions">${btn('Investigate','sparkles','investigate')}<button class="btn" data-act="export">${I('download',17)}Export ${I('chevron-down',15)}</button>${btn(s.audit?'Page test':s.trace?'Playwright test':'Generate test','code-xml','generate','primary')}</div>
  </div>
  ${s.audit?auditPanel(s):''}
  <div class="studio ${s.trace?'traceview':''}"><section class="panel player" aria-label="Session player">
    <div class="browser"><div class="dots" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="row url">${I('lock-keyhole',13)}${s.trace?"/"+s.trace+" · Masked events":"shop.forma.test/checkout"}</div>
      <button class="safety" title="Review masked fields" data-act="masked">${I('shield-check',16)}${masked(s)} masked</button>
    </div>
    <div id="screen" class="shopbox" aria-label="Masked replay"></div>
    <div class="controls">
      <div class="track"><div class="trackLine"><div id="progress"></div>${s.events.slice(1).map(e=>`<i class="tick ${e.key==='result'&&c.status!==200?'err':''}" style="left:${e.at/duration(s)*100}%"></i>`).join('')}<div id="knob"></div></div>
      <input type="range" id="seek" aria-label="Seek recording" min="0" max="${duration(s)}" step="1" value="0"></div>
      <div class="row" id="rail">${ib('Play','play','play',21)}${ib('Previous event','skip-back','prev',17,'step')}${ib('Next event','skip-forward','next',17,'step')}
      <div class="time-label"><b id="clock"></b><span>/</span><span>${stamp(duration(s))}</span></div>
      <div class="grow"></div>${ib('Restart replay','rotate-ccw','restart',17)}<button id="speed" aria-label="Playback speed" data-act="speed">${speed}× ${I('chevron-down',13)}</button>
      ${ib('Expand replay','maximize','expand',18)}</div>
    </div>
  </section>
  <section class="panel timeline">
    <div class="sectionhead row spread"><div class="row"><h2>Event timeline</h2><span class="count" id="total">${s.events.length}</span></div>
      ${ib('Filter events','list-filter','filter',18)}</div>
    <div class="events" id="events"></div>
  </section></div>
  <section class="panel inspector"><div class="tabbar" role="tablist" aria-label="Session diagnostics"></div><div id="contents" role="tabpanel"></div></section>`
  $('.crumb').insertAdjacentHTML('beforeend',`<span class="grow"></span><button class="mini-ask row" data-act="ask">${I('sparkles',15)} Ask ReplayGuard</button>`)
  if(s.site||s.audit) $('.crumb .grow').insertAdjacentHTML('afterend',btn(s.audit?.source==='public'?'Check again':'Test a website','globe','again','compact'))
  eventsView()
  inspect()
  seek(s.demo?s.events.at(-1).at+550:s.events.at(-1).at)
  $('#seek').oninput=e=>{pause();seek(+e.target.value)}
  $('#seek').onkeydown=e=>{
    if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();pause();seek(ts+(e.key==='ArrowRight'?1000:-1000))}
  }
}
function eventsView(){
  const filtered=filter!=='All events'
  $('#events').classList.toggle('filtered',filtered)
  const chosen=s.events.map((e,i)=>({...e,...eventDetail(s,e.key),...(e.pos!==undefined?{sub:'Control index '+e.pos}:{}),i})).filter(e=>!filtered||e.type===filter)
  $('#total').textContent=filtered?filter+' · '+chosen.length:chosen.length
  $('[data-act="filter"]').classList.toggle('selected',filtered)
  $('#events').innerHTML=chosen.map(e=>`
    <button data-act="jump:${e.i}" class="event ${e.type==='Error'?'failed':e.type==='Success'?'ok':''} ${e.i===index?'on':''}">
      <span class="event-icon ${e.color}">${I(e.icon,17)}</span>
      <span><span class="event-title">${e.label}</span>${e.sub?`<small>${e.sub}</small>`:''}</span>
      ${isField(e.key)?I('eye-off',14,'lock'):''}
      ${e.status?`<span class="status-code ${e.status<300?'green':e.status<400?'amber':'red'}">${e.status}</span>`:''}
      <time>${stamp(e.at)}</time>
    </button>`).join('')
}
function inspect(){
  if(s.trace){
    $('.tabbar').innerHTML=['console','network','privacy','details'].map((k,i)=>`<button role="tab" class="tab ${tab===k?'active':''}" data-act="tab:${k}">${['Diagnostics','Performance','Privacy log','Session info'][i]}</button>`).join('')
    $('#contents').innerHTML=`<p class="small">${tab==='console'?insights(s,'cause'):tab==='network'?insights(s,'speed'):tab==='privacy'?insights(s,'privacy'):insights(s,'summary')}</p>`
    return
  }
  const c=cases[s.scenario], bad=c.status!==200
  $('.tabbar').innerHTML=[['console','square-terminal','Console',1],['network','network','Network',1],['privacy','shield-check','Privacy log',4],['details','info','Session info']].map(([k,ic,label,n])=>`
    <button role="tab" aria-selected="${tab===k}" class="tab ${tab===k?'active':''}" data-act="tab:${k}">${I(ic,17)}${label} ${n?`<span class="count ${k==='console'&&bad?'bad':''}">${n}</span>`:''}</button>`).join('')
  const log=`${bad?'PaymentError':'Payment'}: POST /api/payments ${c.status} (${c.reason})`
  $('#contents').innerHTML=tab==='console'?`<div class="row log ${bad?'red':'green'}">${I(bad?'circle-x':'circle-check',18)}<div class="grow"><code>${log}</code><p>${c.hint}</p></div><time class="timestamp">${stamp(s.events.at(-1).at)}</time>${ib('Copy log','copy','copy-log',16)}</div>`:
  tab==='network'?`<div class="row net"><span class="pill amber">POST</span><code>/api/payments</code><span class="${bad?'red':'green'}">${c.status} ${c.reason}</span><span class="muted">Simulated response</span></div><p class="small">Request bodies and headers are excluded from recordings.</p>`:
  tab==='privacy'?`<div class="data">${fieldNames.map(k=>`<div><p>${fields[k].label}</p><span class="green">${I('shield-check',15)}Value omitted</span></div>`).join('')}</div>`:
  `<div class="data"><div><p>Session</p><span>${idOf(s)} · ${sample(s)}</span></div><div><p>Application</p><span>Forma checkout</span></div><div><p>Recorded (IST)</p><span>${fmt(s)}</span></div><div><p>Event policy</p><span data-engine>${cedar?'Cedar '+cedar:'Checking Cedar…'}</span></div></div>`
}
function renderReplay(){
  if(!s.trace)return paintReplay($('#screen'),s,index)
  const e=s.events[index],detail=eventDetail(s,e.key)
  $('#screen').innerHTML=`<div class="signal"><span class="caption">Event ${index+1} of ${s.events.length} · ${stamp(e.at)}</span>
   <span class="largeicon ${detail.color}">${I(detail.icon,32)}</span>
   <h2>${detail.label}</h2><p>${detail.status?'HTTP '+detail.status+' · ':''}/${pageOf(s)}</p>
   <div class="meters">${s.events.map((it,n)=>`<i class="${eventDetail(s,it.key).color}" style="opacity:${n<=index?1:.2};height:${n===index?54:24}px"></i>`).join('')}</div><small class="muted">Event replay · Page contents omitted</small></div>`
}
function seek(ms,exact=-1){
  ts=Math.max(0,Math.min(Math.round(ms),duration(s)))
  const i=exact>=0?exact:s.events.findLastIndex(e=>e.at<=ts)
  if(i!==index){
    index=i
    renderReplay()
    document.querySelectorAll('.event').forEach(el=>el.classList.toggle('on',el.dataset.act==='jump:'+i))
    if(s.trace&&playing&&$('.event.on'))$('#events').scrollTop=$('.event.on').offsetTop-55
  }
  const pct=100*ts/duration(s)+'%'
  $('#progress').style.width=pct;$('#knob').style.left=pct
  $('#clock').textContent=stamp(ts)
  $('#seek').value=ts
  $('#seek').setAttribute('aria-valuetext',stamp(ts)+' of '+stamp(duration(s)))
  const play=$('[data-act="play"]'),label=playing?'Pause':'Play'
  if(play.dataset.label!==label){
    play.innerHTML=I(playing?'pause':'play',21,'solid');play.title=label
    play.setAttribute('aria-label',label);play.dataset.label=label
  }
}
function pause(){
  if(!playing)return
  playing=false;cancelAnimationFrame(frame)
  if($('#screen'))seek(ts)
}
function tick(now){
  if(!playing)return
  const elapsed=Math.max(0,now-lastTime);lastTime=now
  seek(ts+elapsed*speed)
  if(ts>=duration(s)){pause();return}
  frame=requestAnimationFrame(tick)
}
function play(reset=false){
  if(playing&&!reset)return pause()
  pause()
  if(reset||ts>=s.events.at(-1).at)seek(0)
  playing=true;lastTime=performance.now();frame=requestAnimationFrame(tick)
}
function jump(i){
  pause();i=Math.min(s.events.length-1,Math.max(0,i))
  seek(s.events[i].at,i)
}
function expand(){
  const on=$('.player').classList.toggle('theater')
  const toggle=$('[data-act="expand"]')
  toggle.innerHTML=I(on?'minimize':'maximize',18)
  toggle.title=on?'Exit expanded replay':'Expand replay'
  toggle.setAttribute('aria-label',toggle.title)
  renderReplay()
}
window.addEventListener('hashchange',route)
function pageTitle(title,desc,action=''){
  return `<div class="page-head other"><div><h1>${title}</h1><p>${desc}</p></div>${action}</div>`
}
function showList(){
  app.innerHTML=pageTitle('Sessions','Open a recording to replay events and inspect the result.',btn('Import JSON','upload','import'))+`
  <section class="panel list">
  <div class="row spread listhead">
    <label class="search">${I('search',18)}<input type="search" placeholder="Search by ID, website or title" aria-label="Search sessions" id="search"></label>
    <div class="select"><select aria-label="Filter by result" id="status"><option>All results</option><option>Errors</option><option>Successes</option></select>${I('chevron-down',16)}</div>
  </div>
  <div id="listing"></div></section>
  <p class="small note">Demo sessions use sample data. Recordings stay local unless you share a snapshot. Times are shown in IST.</p>
  <input type="file" accept=".json,application/json" hidden id="file">`
  $('#search').oninput=rows;$('#status').onchange=rows
  $('#file').onchange=importFile
  rows()
}
function rows(){
  const q=$('#search').value.trim().toLowerCase(),stat=$('#status').value
  const found=sessions().filter(v=>[idOf(v),cases[v.scenario].title,websiteLabel(v)].join(' ').toLowerCase().includes(q)&&
    (stat==='All results'||(stat==='Successes')===(good(v))))
  $('#listing').innerHTML=found.map(v=>`<div class="row listing">
    <a class="entry-link row grow" href="#session/${v.id}">
    <span class="largeicon ${good(v)?'green':'violet'}">${I('circle-play',22)}</span>
    <div class="grow"><h3>${cases[v.scenario].title}</h3><p>${idOf(v)} · ${sample(v)} · ${stamp(duration(v))}</p></div>
    ${pill(v)}<span class="muted small date">${fmt(v)}</span>${I('chevron-right',17,'muted')}</a>
    ${v.demo&&v.id<=1048?'<span class="spacer"></span>':ib('Delete '+idOf(v),'trash-2','delete:'+v.id,17)}</div>`).join('')||
    '<div class="empty"><h2>No sessions found</h2><p>Try a different search or filter.</p><button data-act="clear" class="text">Clear filters</button></div>'
}
function nextId(){return Math.max(...sessions().map(s=>s.id))+1}
function addSession(session){
  if(!gate(session,'save'))return
  userSessions=[session,...userSessions];write('sessions',userSessions)
  if(modal.open)modal.close()
  location.hash='session/'+session.id
}
async function importFile(e){
  const file=e.target.files[0];if(!file)return
  e.target.value=''
  try{
    if(file.size>16384)throw Error()
    const parsed=JSON.parse(await file.text())
    await boot
    if(!gate(parsed,'save'))return
    const v={...parsed,id:nextId(),demo:parsed.audit?.source==='sample'}
    if(v.trace&&!v.demo)v.site=crypto.getRandomValues(new Uint32Array(1))[0]%99999999+1
    addSession(v)
    toast('Imported a masked recording')
  }catch{toast('Select a ReplayGuard session JSON file under 16 KB.')}
}
function startCapture(){
  pop('New capture',`<div class="dialogbody">
    <div class="row spread choice"><label for="scenario">Simulated response</label>
      <div class="select"><select id="scenario">${Object.entries(cases).filter(([key])=>['success','timeout','failure'].includes(key)).map(([key,c])=>`<option value="${key}" ${captureScenario===key?'selected':''}>${c.status} · ${c.reason}</option>`).join('')}</select>${I('chevron-down',15)}</div>
    </div>
    <p class="small">Try a checkout with synthetic data. The recorder saves field names and timing. No payment is sent.</p>
    <div class="capturebar row spread"><span class="row small green" id="capture-state"><i class="dot"></i> Recording locally</span>
    ${btn('Fill test data','wand-sparkles','fill','compact')}</div>
    <div class="shopbox" id="capture-shop"></div>
    <div class="row spread capturefoot"><span class="small muted" id="counting" aria-live="polite">1 event recorded</span><span class="small muted" id="callout">Select Pay to open the replay.</span></div>
  </div>`,'wide')
  $('#scenario').onchange=e=>{captureScenario=e.target.value;startCapture()}
  const scenario=captureScenario,rec=recorder(),rid=runId
  let n=1
  const store=mountCheckout($('#capture-shop'),scenario,key=>{
    if(rec.record(key))n++
    $('#counting').textContent=n+' events recorded'
    if(key==='pay'){$('[data-act="fill"]').disabled=true;$('#scenario').disabled=true}
  },async()=>{
    const capture=rec.finish(nextId(),scenario)
    await boot
    if(!modal.open||runId!==rid)return
    $('#capture-state').textContent='Capture complete'
    $('#callout').textContent='Checking recording…'
    addSession(capture)
  })
  $('[data-act="fill"]').onclick=async e=>{
    e.currentTarget.disabled=true
    for(const k of fieldNames){
      if(rid!==runId)return
      store.fill(k);await new Promise(r=>setTimeout(r,280))
    }
  }
}
function showTests(){
  const pages=sessions().filter(v=>v.trace&&v.id>1048)
  app.innerHTML=pageTitle('Test suite','Automated tests generated from masked recordings.',btn('Generate test','code-xml','pick','primary'))+
  (pages.length?`<section class="panel list pageTests"><h2>Website tests</h2>${pages.map(v=>`<div class="row listing test-row"><span class="largeicon blue">${I('globe',18)}</span><div class="grow"><h3>${esc(websiteLabel(v)||'Website')}</h3><p><a class="link" href="#session/${v.id}">${idOf(v)}</a> · ${v.audit?'Page checks':'Recorded flow'} · Playwright</p></div>${btn('View code','code-xml','choose:'+v.id,'compact')}</div>`).join('')}</section>`:'')+
  (tests.length?`<section class="panel list">${tests.map((t,i)=>{
    const v=sessions().find(v=>v.id===t.id)
    return `<div class="row listing test-row"><div class="largeicon violet">${I('file-code',22)}</div>
    <div class="grow"><h3>${cases[v.scenario].title}</h3><p><a class="link" href="#session/${t.id}">${idOf(v)}</a> · ${t.mode==='regression'?'Check the fix':'Reproduce result'} · ${frameworks[t.framework][0]}${t.heal?' · Repaired locator':''}</p></div>
    <div class="row">${btn('View code','code-xml','view:'+i,'compact')}${btn('Run check','play','run:'+i,'compact primary')}${ib('Remove test','trash-2','remove:'+i,17)}</div></div>`
  }).join('')}</section>`:pages.length?'':`<section class="panel empty"><div class="largeicon violet">${I('flask-conical',25)}</div><h2>Create your first test</h2><p>Start from a website report, a browser recording or the Forma checkout example.</p><a href="#websites" class="btn primary">Test a website</a> ${btn('Use demo session','circle-play','demo-code')}</section>`)+
  `<p class="small note">Website tests use REPLAY_TEST_URL in Playwright. Run check uses the built-in checkout only.</p>`
}
function chooseTest(){
  pop('Choose a session',`<div class="dialogbody chooser">${sessions().map(v=>`<button data-act="choose:${v.id}" class="row spread"><span>${cases[v.scenario].title}<small>${idOf(v)} · ${sample(v)}</small></span>${pill(v)}</button>`).join('')}</div>`)
}
function rememberTest(){
  const repaired=selectedFramework==='playwright'&&heal
  if(!tests.some(t=>t.id===s.id&&t.mode===codeMode&&t.framework===selectedFramework&&t.heal===repaired)){
    tests.unshift({id:s.id,mode:codeMode,framework:selectedFramework,heal:repaired});write('tests',tests)
    if(locationKey==='tests')showTests()
  }
}
function generate(mode='reproduce'){
  if(s.trace)return bench.review(s,'trace')
  if(!gate(s,'test'))return
  codeMode=mode
  rememberTest()
  const fix=mode==='regression'
  pop(frameworks[selectedFramework][0]+' test',`<div class="dialogbody">
    <div class="row spread modebar"><div class="segmented">
      <button data-act="mode:reproduce" class="${fix?'':'on'}">Reproduce result</button>
      <button data-act="mode:regression" class="${fix?'on':''}">Check the fix</button></div>
    <span class="row green small">${I('shield-check',16)} Synthetic values</span></div>
    <p class="small">${fix?'This test expects a successful payment. It fails on a broken checkout.':'The test passes when the checkout returns the recorded '+cases[s.scenario].status+' response.'}</p>
    <div class="row spread frameworkbar"><label for="framework">Test framework</label><div class="select"><select id="framework">${Object.entries(frameworks).map(([k,f])=>`<option value="${k}" ${k===selectedFramework?'selected':''}>${f[0]}</option>`).join('')}</select>${I('chevron-down',15)}</div></div>
    <div class="codecard"><div class="row spread"><span class="row">${I('file-code',16,'violet')}${specName()}</span>${ib('Copy code','copy','copy-code',16)}</div>
    <pre><code id="code"></code></pre></div>
    <div class="row spread foot"><span class="row small muted">${I('check',15,'green')} Saved to Test suite</span>
    <div class="row">${btn('Run check','play','verify')}${btn('Download .'+frameworks[selectedFramework][1].split('.').at(-1),'download','download-code','primary')}</div></div>
    <details><summary>Run with Playwright</summary><p>Place this file in the project’s tests folder. After installing the project dependencies and Chromium, run <code>npx playwright test tests/${specName()}</code>. For a fixed response, set <code>REPLAY_SCENARIO</code> to <code>success</code>.</p></details>
  </div>`,'wide')
  $('#code').textContent=compile(s,codeMode,selectedFramework,heal)
  $('#framework').onchange=e=>{selectedFramework=e.target.value;generate(codeMode)}
  if(selectedFramework!=='playwright')$('#modal details').innerHTML=`<summary>Run with ${frameworks[selectedFramework][0]}</summary><p>Start the local checkout with npm start. Install ${frameworks[selectedFramework][0]} in your test environment. ${selectedFramework==='cypress'?'Place the file under cypress/e2e and run npx cypress run.':selectedFramework==='selenium'?'Use Python with the selenium package and Chrome to run this file.':'Run node followed by the file name after installing puppeteer.'} The built-in check uses the local checkout.</p>`
  if(heal&&selectedFramework==='playwright')$('#code').closest('.codecard').insertAdjacentHTML('beforebegin','<p class="small green">Accessible payment button locator applied to this export.</p>')
}
function specName(){return idOf(s).toLowerCase()+'-'+codeMode+'.'+frameworks[selectedFramework][1]}
function verify(fixed=false){
  if(!gate(s,'test'))return
  const scenario=fixed?'success':s.scenario, actual=cases[scenario],expected=cases[codeMode==='regression'?'success':s.scenario]
  pop('Run check',`<div class="dialogbody">
    <div class="row spread"><h3>${idOf(s)} · ${codeMode==='regression'?'Check the fix':'Reproduce result'}</h3><span class="pill violet">Browser check</span></div>
    <p class="small note">The built-in checkout runs the recorded steps with synthetic inputs. Download the test to run it with its own framework.</p>
    <div class="row spread results"><span>Expected <b class="mono">${expected.status}</b></span><span>Response <b id="actual" class="mono">…</b></span></div>
    <div class="runlist">${s.events.map(e=>`<div id="r-${e.key}" class="row"><span>${I('circle-dot',16)}</span>${e.key==='result'?'Verify response':eventDetail(s,e.key).label}</div>`).join('')}</div>
    <div class="checkout-run" id="runner" inert aria-hidden="true"></div>
    <div id="verdict" class="small" role="status">Running checkout…</div>
    <div class="row spread foot">${btn('View code','code-xml','back-code')}<span id="retry"></span></div>
  </div>`)
  const rid=runId,start=performance.now()
  const mark=(key,ok=true)=>{
    const node=$('#r-'+key+' span')
    if(node)node.innerHTML=I(ok?'circle-check':'circle-x',16,ok?'green':'red')
  }
  const shop=mountCheckout($('#runner'),scenario,key=>{if(key!=='result')mark(key)},status=>{
    if(runId!==rid)return
    const ok=status===expected.status && $('#runner .response').textContent===expected.message
    mark('result',ok)
    logCheck(s,ok,codeMode,Math.round(performance.now()-start))
    $('#actual').textContent=status
    $('#verdict').className=ok?'green':'red'
    $('#verdict').textContent=(ok?'Passed · ':'Failed · ')+actual.message
    $('#retry').innerHTML=codeMode==='regression' && !ok?btn('Try fixed response','refresh-cw','fixed','primary'):btn('Run again','rotate-ccw','verify','primary')
  })
  mark('load')
  ;(async()=>{
    for(const e of s.events.filter(e=>isField(e.key))){
      await new Promise(r=>setTimeout(r,210))
      if(rid!==runId)return
      shop.fill(e.key)
    }
    if(rid===runId)shop.submit()
  })()
}
function showPrivacy(){
  app.innerHTML=pageTitle('Privacy','Inspect the capture rules and test the local Cedar policy.')+
  `<div class="privacy-grid">
    <section class="panel settings-card">
      <div class="row spread"><h2>Capture rules</h2><span class="pill green">${I('shield-check',15)}Always on</span></div>
      ${[['eye-off','Input values','All input values are excluded, including email, passwords, phone, Aadhaar, PAN, bank and card details. The checkout shows fixed masks.'],['network','Network metadata','The recorder keeps event names, timing and result codes. Headers, bodies, cookies and page URLs are excluded.'],['hard-drive','Local storage','The website checker sends your chosen URL to the server. Remembered addresses stay on this device. Team reports and links store snapshots on the server. Optional Bedrock analysis sends a masked session for summarization.']].map(([ic,t,p])=>`<div class="rule row"><span class="largeicon violet">${I(ic,19)}</span><div><h3>${t}</h3><p>${p}</p></div></div>`).join('')}
      <div class="row spread rule"><div><h3>Allow exports and generated tests</h3><p>Apply this setting to the workspace in this browser.</p></div><button role="switch" aria-checked="${exportsEnabled}" aria-label="Allow exports and generated tests" data-act="toggle" class="switch"></button></div>
    </section>
    <section class="panel settings-card">
      <div class="row spread"><h2>Policy checks</h2><span class="pill violet" data-engine>${cedar?'Cedar '+cedar:'Loading Cedar…'}</span></div>
      <p class="note">AWS open-source Cedar runs locally through WebAssembly. Each row below is an authorization request evaluated by the engine.</p>
      <div id="policy-checks" role="status"></div>
      <details><summary>View Cedar policy</summary><pre>${esc(policy)}</pre></details>
      ${btn('Run checks','rotate-ccw','rerun','compact')}
    </section></div>
    <p class="small note">This policy runs in the client. It helps prevent accidental disclosure in the demo. A production service must also authorize requests on the server.</p>`
  policyChecks()
}
function policyChecks(){
  const good=seeds()[0],bad=structuredClone(good)
  bad.events[1].value='synthetic example'
  $('#policy-checks').innerHTML=[['Save masked recording',good,'save'],['Save raw field value',bad,'save'],['Export masked recording',good,'export'],['Generate Playwright test',good,'test']].map(([label,v,act])=>{
    const yes=allowed(v,act,exportsEnabled)
    return `<div class="row spread"><span>${label}</span><span class="pill ${yes?'green':'red'}">${cedar?(yes?'Allow':'Deny'):'Unavailable'}</span></div>`
  }).join('')
}
function help(){
  pop('Using ReplayGuard',`<div class="dialogbody help">
    <h3>Explore a session</h3><p>Press Space to play or pause. Use the left and right arrow keys to jump between events. Select an event to see the checkout at that moment.</p>
    <h3>Test another website</h3><p>Open Websites to check a public HTTPS page or import a rendered page report or recording from Chrome.</p>
    <h3>Record a demo checkout</h3><p>Select New capture, open Forma demo, choose a simulated payment response, fill the synthetic data and select Pay. The new recording opens automatically.</p>
    <h3>Reproduce a failure</h3><p>Generate a test and run the browser check. Choose Check the fix to require a successful response. The same steps can run with the simulated fix.</p>
    <h3>Keep data local</h3><p>The player uses Forma to reconstruct checkout steps. Extension files show a timeline of events. It does not record other tabs or send payment requests. See Privacy to inspect Cedar decisions.</p>
    <a class="link sandbox-link" href="./checkout.html?scenario=failure">Open test checkout ${I('external-link',14)}</a>
  </div>`)
}
function confirmRemove(kind,n){
  const item=kind==='remove'?tests[n]:userSessions.find(v=>v.id===n)
  if(!item)return
  pop(kind==='remove'?'Remove test?':'Delete '+idOf(item)+'?',`<div class="dialogbody"><p>${kind==='remove'?'Remove this test from your suite. Its recording will stay available.':'This removes the local recording and its saved tests from this browser.'}</p><div class="row foot">${btn('Cancel','','close')}${btn(kind==='remove'?'Remove test':'Delete recording','trash-2','confirm-'+kind+':'+n,'danger')}</div></div>`)
}
function profile(){
  pop('Workspace',`<div class="dialogbody help"><div class="row"><span class="avatar">JJ</span><div><h3>${access.role==='Admin'?'John Joby C':esc(access.role)}</h3><p>Team culprits · Winter Hacks</p></div></div>
    <h3>Browser workspace</h3><p>${userSessions.length} local recordings · ${tests.length} saved tests</p>
    <p>${memory?'Persistent storage is unavailable. Changes last until you close this tab.':'Recordings and tests are saved on this device. Use Export to move a session to another browser.'}</p>
    <div class="row foot">${btn('Privacy settings','shield-check','settings')}</div></div>`)
}
document.addEventListener('click',async e=>{
  const anchor=e.target.closest('[data-act]')
  const [act,arg]=anchor?.dataset.act.split(':')??[]
  if(!['filter','speed','export'].includes(act))dismissMenu()
  if(!anchor)return
  const n=Number(arg)
  if(act.startsWith('bench-')){
    if(anchor.disabled)return
    anchor.disabled=true
    try{await bench.command(act.slice(6),arg)}catch(err){notify(err.message)}finally{anchor.disabled=false}
    return
  }
  switch(act){
    case 'kpi':
      if(arg==='privacy')location.hash='privacy'
      else {groupFilter=arg;showOverview();$('#groups').scrollIntoView({behavior:'smooth'})}
      break
    case 'performance':pop('Performance measurements',performanceTable(sessions().filter(v=>scope==='all'||!v.demo)),'wide');break
    case 'group':bench.group(sessions().find(v=>v.id===n));break
    case 'investigate':bench.menu(s);break
    case 'ask':bench.ask(s);break
    case 'close':modal.close();break
    case 'profile':profile();break
    case 'help':help();break
    case 'settings':modal.close();location.hash='privacy';break
    case 'play':play();break
    case 'restart':play(true);break
    case 'prev':jump(index-1);break
    case 'next':jump(index+1);break
    case 'jump':jump(n);break
    case 'expand':expand();break
    case 'speed':popover(anchor,[.5,1,1.5,2,4].map(x=>['set-speed:'+x,'',x+'×',x===speed]));break
    case 'set-speed':speed=n;$('#speed').innerHTML=n+'× '+I('chevron-down',13);break
    case 'filter':popover(anchor,['All events',...new Set(s.events.map(e=>eventDetail(s,e.key).type))].map(x=>['show:'+x,'',x,x===filter]));break
    case 'show':filter=arg;eventsView();break
    case 'tab':tab=arg;inspect();break
    case 'masked':
      if($('.theater'))expand()
      tab='privacy';inspect();$('.inspector').scrollIntoView({block:'nearest',behavior:'smooth'});break
    case 'copy-id':copy(idOf(s));break
    case 'copy-log':if(gate(s,'export'))copy($('.log code').textContent);break
    case 'export':
      await boot
      if(gate(s,'export'))popover(anchor,[['pdf','file-down','PDF report'],['json','file-json','Session JSON'],['report','file-text','Bug report (.md)'],['share','share-2','Share replay'],['issue','git-branch','Issue draft']]);break
    case 'pdf':case 'json':case 'report':case 'share':case 'issue':bench.review(s,act);break
    case 'capture':if(locationKey==='websites')document.getElementById('siteURL').focus();else location.hash='websites';break
    case 'forma':startCapture();break
    case 'again':again(s);break
    case 'import':$('#file').click();break
    case 'clear':showList();break
    case 'generate':await boot;heal=false;selectedFramework='playwright';generate();break
    case 'mode':generate(arg);break
    case 'pick':chooseTest();break
    case 'demo-code':heal=false;selectedFramework='playwright';s=seeds()[0];generate();break
    case 'choose':heal=false;selectedFramework='playwright';s=sessions().find(v=>v.id===n);generate();break
    case 'copy-code':if(gate(s,'test'))copy($('#code').textContent);break
    case 'download-code':if(gate(s,'test'))download(specName(),$('#code').textContent,'text/plain');break
    case 'back-code':generate(codeMode);break
    case 'view':
    case 'run':{
      const t=tests[n];s=sessions().find(v=>v.id===t.id);codeMode=t.mode
      selectedFramework=t.framework;heal=t.heal;if(act==='run')verify();else generate(t.mode)
      break
    }
    case 'verify':verify();break
    case 'fixed':verify(true);break
    case 'toggle':exportsEnabled=!exportsEnabled;write('exports',exportsEnabled);anchor.setAttribute('aria-checked',exportsEnabled);policyChecks();break
    case 'rerun':policyChecks();toast(cedar?'Cedar evaluated 4 policy checks':'Policy engine unavailable');break
    case 'delete':
    case 'remove':confirmRemove(act,n);break
    case 'confirm-remove':tests.splice(n,1);write('tests',tests);modal.close();showTests();toast('Removed test');break
    case 'confirm-delete':{
      const key=userSessions.find(v=>v.id===n)?.site
      if(key&&!userSessions.some(v=>v.id!==n&&v.site===key))forgetSite(key)
    }
      userSessions=userSessions.filter(v=>v.id!==n);tests=tests.filter(v=>v.id!==n)
      write('sessions',userSessions);write('tests',tests)
      if(s.id===n)s=sessions()[0]
      modal.close();header('sessions');rows();toast('Deleted recording');break
  }
})
document.addEventListener('keydown',e=>{
  if(modal.open)return
  if(e.key==='Escape'){
    if($('#popup'))return dismissMenu()
    if($('.theater'))expand()
    return
  }
  if(!$('#screen')||e.altKey||e.metaKey||e.ctrlKey||e.target.closest('input,select,textarea'))return
  if(e.code==='Space'&&!e.target.closest('button,a')){e.preventDefault();play()}
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();jump(index+(e.key==='ArrowLeft'?-1:1))}
})
window.addEventListener('resize',()=>{dismissMenu();if($('#screen'))renderReplay()})
window.addEventListener('scroll',dismissMenu)
const bench=createBench({btn,pop,notify,copy,download,gate,sessions,reload:route,pageTitle,log:logCheck,generate(v,useFallback){s=v;heal=useFallback;selectedFramework='playwright';generate()}})
route()
refreshTeam().then(()=>{
  if(['overview','tools','team'].includes(locationKey)&&!modal.open)route()
  else if(access.role==='Admin')$('.avatar').textContent='JJ'
}).catch(()=>{if(locationKey==='team')toast('Team service unavailable. Check sign-in and refresh.')})
