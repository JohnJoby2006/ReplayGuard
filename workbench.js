import {icon as I,cases,eventDetail,valid,stamp,masked,report,idOf,isField} from './core.js'
import {compile,minimize} from './generator.js'
import {priority,groupKey,statusOf,good,pageOf,insights,classify,members,states} from './metrics.js'
import {reportPDF} from './pdf.js'
import {mountCheckout} from './checkout.js'
let demoIssues=[]
export async function rpc(path,payload){
 if(path==='issue'){
  const {session,state,assignee}=payload
  if(!valid(session)||!states.includes(state)||!members.includes(assignee))throw Error('Check the recording and assignment.')
  const signature=groupKey(session)
  const row={signature,state,assignee,snapshot:JSON.stringify(session),updated:Date.now()}
  demoIssues=[row,...demoIssues.filter(item=>item.signature!==signature)].slice(0,100)
  access.issues=demoIssues
  return {alert:'off'}
 }
 // All recordings, issue assignments and replay data stay in this browser.
 if(path==='workspace')return {role:'Guest',publicDemo:true,people:[],links:[],issues:demoIssues,mailReady:false,alerts:false,aiReady:false,local:false}
 if(path!=='page')throw Error('Sharing and member management require a private workspace.')
 if(payload?.consent!==true||typeof payload.url!=='string')throw Error('Confirm you have permission to test this website.')
 let res,data
 try{
  res=await fetch('https://replayguard.statelyglint8.chatgpt.site/api/page',{
   method:'POST',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',
   headers:{'Content-Type':'application/json','X-RG':'studio'},
   body:JSON.stringify({url:payload.url,consent:true}),signal:AbortSignal.timeout(20000)
  })
  data=await res.json()
 }catch{
  throw Error('The page checker is unavailable. Try again or use Browser recording to check the page in Chrome.')
 }
 if(!res.ok)throw Error(data.error||'Workspace request failed')
 return data
}
export const access={role:'Offline',people:[],links:[],issues:[],local:false}
export const issueMap=()=>Object.fromEntries(access.issues.map(t=>[t.signature,t]))
export async function refreshTeam(){Object.assign(access,await rpc('workspace'),{issues:demoIssues})}
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const select=(id,rows,active,label)=>`<div class="select"><select id="${id}" aria-label="${label}">${rows.map(v=>`<option ${active===v?'selected':''}>${esc(v)}</option>`).join('')}</select>${I('chevron-down',15)}</div>`
const $=q=>document.querySelector(q)
const who=()=>access.people.map(p=>p.email)
const tag=(text,color='')=>`<span class="pill ${color}">${text}</span>`
const link=(text,icon,file)=>`<a download href="./downloads/${file}" class="btn compact">${I(icon,16)}${text}</a>`
const info=(ic,title,body,buttons)=>`<section class="panel toolcard"><div class="row"><span class="largeicon violet">${I(ic,20)}</span><h2>${title}</h2></div><p>${body}</p><div class="row">${buttons}</div></section>`
const listEvents=v=>v.events.map(e=>`<div class="row stepline"><time>${stamp(e.at)}</time><span>${eventDetail(v,e.key).label}</span></div>`).join('')
export function createBench(ui){
 const {btn,pop,notify,copy,download,gate,sessions,reload,pageTitle}=ui
 let target,lastShare=null
 const item=()=>target
 const b=(label,ic,act,cls='compact')=>btn(label,ic,'bench-'+act,cls)
 const dialog=(title,body,wide=false)=>pop(title,'<div class="dialogbody workshop">'+body+'</div>',wide?'wide':'')
 const tools=[
  ['compare','columns-2','Compare outcomes','Run both checkout versions.'],
  ['min','shrink','Minimize steps','Try shorter paths in the test form.'],
  ['ask','sparkles','Ask ReplayGuard','Investigate the likely cause.'],
  ['selectors','scan','Repair a selector','Check a suggested fallback.'],
  ['group','users-round','Assign & track','Manage matching occurrences.'],
  ['issue','git-branch','Create an issue','Review a GitHub or Jira draft.'],
  ['email','mail','Email report','Review an email draft.']
 ]
 function menu(v){
  target=v
  dialog('Investigate '+idOf(v),`<p>${cases[v.scenario].title} · ${priority(v)} severity</p><div class="toolpicker">${tools.filter(([id])=>!(v.trace&&['compare','min','selectors'].includes(id))&&!(good(v)&&['min','group'].includes(id))).map(([act,ic,name,hint])=>`<button data-act="bench-${act}">${I(ic,20,'violet')}<div><h3>${name}</h3><p>${hint}</p></div></button>`).join('')}</div>`,true)
 }
 function group(v){
  target=v
  const sig=groupKey(v),g=issueMap()[sig]||{},items=sessions().filter(x=>groupKey(x)===sig)
  const tester=access.role==='Tester'
  dialog(cases[v.scenario].title,`<div class="row">${tag(priority(v),priority(v)==='Critical'?'red':'amber')}${tag('/'+pageOf(v))}${tag(items.length+' occurrences')}</div>
  <p>Matching page, error type and status are grouped together. Demo data stays separate.</p>
  <div class="formrow"><label>Assignee${select('who',[...new Set([...members,...who()])],g.assignee,'Assignee')}</label><label>Status${select('state',states,g.state,'Status')}</label></div>
  <p class="small">This demo keeps your assignment in this tab until you reload the page.${access.alerts&&priority(v)==='Critical'?' New critical reports also notify the configured mailbox.':''}</p>
  <div class="row wrapbtn">${tester&&g.state?'':b(tester?'Report to team':'Save to board','check','save','primary')}${b('Ask ReplayGuard','sparkles','ask')}${b('Issue draft','git-branch','issue')}</div>
  <h3>Matching sessions</h3><div class="related">${items.map(t=>`<button data-act="bench-open:${t.id}" class="row spread"><span>${idOf(t)} · ${new Date(t.created).toLocaleDateString('en-IN')}</span><span class="row">${stamp(t.events.at(-1).at)} ${I('circle-play',18,'violet')}</span></button>`).join('')||'View the saved snapshot on the team board.'}</div>`)
  if(tester)$('#who').disabled=$('#state').disabled=true
 }
 function team(){
  const admin=access.role==='Admin'
  return pageTitle('Team workspace','Try assigning a bug, updating its status and reviewing its replay.',b('Refresh','refresh-cw','refresh'))+`
  <div class="teaminfo row">${tag(access.role,'violet')}<span>${access.local?'Local workspace · single-user preview':access.role==='Offline'?'Server unavailable. Local tools are still available.':'Public demo · Assignments stay in this tab until you reload the page.'}</span></div>
  <section class="panel teamboard"><h2>Team board</h2>
   ${access.issues.map((g,i)=>`<div class="teamrow row spread"><div><h3>${esc(cases[JSON.parse(g.snapshot).scenario].title)}</h3><p>${esc(g.assignee)} · ${JSON.parse(g.snapshot).demo?'Demo':'Capture'}</p></div>${tag(esc(g.state),g.state==='Resolved'?'green':'')}<div class="row">${b('Review','pencil','edit:'+i)}${b('View','circle-play','view:'+i)}</div></div>`).join('')||`<p class="small">Choose a bug group in Overview and save an assignment. Your changes are visible only to you.</p><a class="link" href="#overview">Browse bug groups</a>`}
  </section>
  <div class="privacy-grid">
    <section class="panel teamboard"><h2>Roles & access</h2><p class="small">Admins manage roles and alerts. Developers assign, resolve and share. Testers report and review bugs.</p>
    <p class="small">${access.local?'This local server uses a single admin. Hosted sites use signed-in member identities.':'Role management is available in private workspaces. The public demo uses sample assignees.'}</p>
    ${access.people.map((p,i)=>`<div class="row spread teamrow"><span>${esc(p.email)}</span>${tag(p.role)}${admin?b('Remove','x','remove:'+i):''}</div>`).join('')}
    ${admin?`<label class="field">Member email<input id="memberMail" type="email" placeholder="name@example.com" autocomplete="off"></label><div class="row wrapbtn">${select('role',['Developer','Tester'],'Developer','Role')}${b('Save role','user-round-plus','role','compact primary')}</div>`:''}
    </section>
    <div>
    <section class="panel teamboard"><div class="row spread"><h2>Critical alerts</h2>${tag(access.mailReady?(access.alerts?'Enabled':'Disabled'):'Draft only',access.alerts?'green':'')}</div>
    <p class="small">${access.mailReady?'Send an email to the configured alert mailbox on the first report in a critical group.':'Use a reviewed email draft. Automatic delivery requires a server mail key, sender and destination.'}</p>
    ${admin&&access.mailReady?b(access.alerts?'Disable email alerts':'Enable email alerts','bell','alerts'):b('Prepare email','mail','prepare')}</section>
    <section class="panel teamboard"><h2>My active links</h2>
    ${access.links.map((r,i)=>`<div class="row spread teamrow"><div><h3>${esc(r.title)} · ${esc(r.recipient)}</h3><p>Expires ${new Date(r.expires).toLocaleString()}</p></div>${b('Revoke','lock','revoke:'+i)}</div>`).join('')||'<p class="small">Member links are disabled in this public demo. Export a masked session from the replay to share it yourself.</p>'}</section></div>
  </div>`
 }
 function integrations(){
  return pageTitle('Developer tools','Connect a test page, automate browser checks or prepare a bug report.')+`<div class="toolsgrid">
    ${info('puzzle','Chrome extension','Check a rendered page or record interactions on an authorized website. Unzip the package and load the folder in Chrome’s extension developer mode.',link('Download ZIP','download','ReplayGuard-Chrome.zip')+'<a href="#sessions" class="link">Import capture</a>')}
    ${info('monitor-smartphone','Browser matrix','Run the Playwright suite on Chrome, Edge, Firefox, WebKit, Pixel 7 and iPhone 13 profiles with npm run test:matrix.',link('Browser config','download','matrix.config.ts')+b('Setup','book-open','matrix'))}
    ${info('git-branch','Continuous integration','The GitHub Actions workflow runs unit tests and browser checks on pushes and pull requests. Install it in the source repository.',link('Workflow YAML','download','replayguard.yml'))}
    ${info('bug','GitHub & Jira','Create a ticket with masked steps, the response, investigation tips and a Playwright test. Review it before submitting.',b('Prepare issue','file-text','pick-issue'))}
    ${info('sparkles','Diagnosis & chat',access.aiReady?'Amazon Bedrock is configured. Only approved diagnostic facts and a question category are sent on request.':'Local answers use recorded facts and troubleshooting rules. Configure Amazon Bedrock on the server for model-generated explanations.',b('Ask about a bug','messages-square','pick-ask'))}
    ${info('shield-check','Privacy & alerts','Cedar checks the session shape before export. Inspect the recording or prepare an email draft in Team.','<a class="btn compact" href="#privacy">Privacy</a><a class="btn compact" href="#team">Team settings</a>')}
    </div>`
 }
 function review(v,purpose){
  target=v
  if(!gate(v,purpose==='trace'?'test':'export'))return
  const labels={pdf:'Download PDF',json:'Download JSON',report:'Download Markdown',share:'Choose recipient',email:'Review email',issue:'Review issue',trace:'View Playwright test'}
  dialog('Privacy inspection',`<div class="row spread"><h3>${idOf(v)} · ${cases[v.scenario].title}</h3>${tag('Cedar allowed','green')}</div>
  <p>No typed values, page text, cookies, request headers, tokens or bodies are included. Personal, bank and ID numbers are omitted along with all input values.</p>
  <div class="results row spread"><span>${v.events.length} events</span><span>${masked(v)} masked</span><span>0 raw fields</span></div>
  <details open><summary>Exact session metadata</summary><pre>${esc(JSON.stringify(v,null,2))}</pre></details><p class="small">Event timing and outcome can still be sensitive. Review before sharing.</p>
  <div class="row wrapbtn">${b('Cancel','x','cancel')}${b(labels[purpose],'shield-check','review:'+purpose,'primary')}</div>`)
 }
 function draft(v,email=false){
  const title=`[${priority(v)}] ${cases[v.scenario].title} · ${idOf(v)}`
  const link=lastShare?.session===v&&lastShare.expires>Date.now()?lastShare.url:null
  const body=`${priority(v)} severity\n${report(v)}\n\n${link?'Replay: '+link:'Attach the reviewed session JSON for replay.'}\n\nPlaywright ${v.trace&&!v.audit?'flow test':'test'}\n\n~~~ts\n${compile(v)}\n~~~`
  dialog(email?'Review email':'Review issue',`<h3>${title}</h3><p class="small">Check the destination and submit in your chosen service. Only the content below is prepared.</p>
  ${email?'':`<div class="formrow"><label class="field">GitHub owner/repo<input id="repo" placeholder="owner/project"></label><label class="field">Jira Cloud site<input id="jira" placeholder="your-team.atlassian.net"></label></div>`}
  <textarea id="draft" rows="12" aria-label="Draft content" readonly>${esc(body)}</textarea><div class="row wrapbtn">${b('Copy draft','copy','copy-draft')}${email?b('Open email','mail','mail','primary'):b('Open GitHub','git-branch','github','primary')+b('Copy & open Jira','external-link','jira')}</div>`,true)
  $('#draft').dataset.title=title
 }
 function share(v){
  if(!['Admin','Developer'].includes(access.role))return notify('Only an admin or developer can share recordings.')
  dialog('Share a read-only replay',`<p>This creates a masked snapshot. Only the selected signed-in member can view it. Revoke it from Team.</p>
   <label>Recipient${select('recipient',[...new Set([access.email,...who()])],access.email,'Recipient')}</label><label>Expires after${select('ttl',['1 hour','24 hours','168 hours'],'24 hours','Expiry')}</label>
   ${access.local?'<p>Local links work only on this machine under the local admin identity.</p>':'<p>Recipients also need access to this private site.</p>'}
   ${b('Create link','link','create-link','primary')}<div id="linkout"></div>`)
 }
 function ask(v){
  dialog('Ask ReplayGuard',`<div class="row spread"><h3>${idOf(v)} · ${cases[v.scenario].title}</h3>${tag('Local analysis','violet')}</div>
  <div id="messages" aria-live="polite"><p>${insights(v,'cause')}</p></div>
  <div class="row wrapbtn">${['How do I fix it?','What was masked?','Was it slow?','How do I test it?'].map((q,i)=>b(q,'','quick:'+i)).join('')}</div>
  <form id="askform" class="row"><input id="question" maxlength="300" placeholder="Ask about this recording" aria-label="Question" required><button class="btn primary">${I('send',17)}Ask</button></form>
  ${access.aiReady?'<label><input id="model" type="checkbox"> Use Amazon Bedrock for this conversation</label><p class="small">Only a question category and a summary are sent. Typed questions stay in your browser.</p>':'<p class="small">Offline mode uses session facts and rules for diagnosis, privacy, timing and testing questions. Bedrock is unconfigured.</p>'}`,true)
  $('#askform').onsubmit=async e=>{
    e.preventDefault()
    const q=$('#question').value.trim()
    if(!q)return
    $('#question').value=''
    const topic=classify(q),box=$('#messages'),bubble=document.createElement('p')
    box.insertAdjacentHTML('beforeend',`<p class="question">${esc(q)}</p>`)
    box.append(bubble)
    if($('#model')?.checked&&gate(v,'export')){
      bubble.textContent='Consulting Amazon Bedrock…'
      try{bubble.textContent='Bedrock · '+(await rpc('ask',{topic,session:v})).answer}catch{bubble.textContent='Bedrock unavailable. Local analysis · '+insights(v,topic)}
    }else bubble.textContent='Local analysis · '+insights(v,topic)
    box.scrollTop=box.scrollHeight
  }
 }

 function sandbox(v,mode){
  const node=document.createElement('div')
  node.className='checkout-run';node.inert=true;node.setAttribute('aria-hidden','true')
  $('#modal').append(node)
  return node
 }
 async function compare(v){
   dialog('Compare checkout outcomes',`<p>Both test forms use the same synthetic inputs. The regression check requires a 200 and a confirmation. The second checkout simulates the fix.</p>
   <div class="compare">${['Original response','Simulated fix'].map((label,i)=>`<section><h3>${label}</h3><div id="form-${i}" class="shopbox"></div><div id="res-${i}" class="row spread">Checking…</div></section>`).join('')}</div>
   <p class="small">A successful simulation does not change the team’s issue status.</p>
   <div class="row wrapbtn">${b('Run again','refresh-cw','compare')}${good(v)?'':b('Manage issue','bug','group')}</div>`,true)
   for(const [i,scenario] of [v.scenario,'success'].entries()){
    const host=$('#form-'+i),result=$('#res-'+i)
    const start=performance.now();const shop=mountCheckout(host,scenario,()=>{},status=>{
     const ok=status===200&&host.querySelector('.response').textContent===cases.success.message
     result.innerHTML=`<code>HTTP ${status}</code>${tag(ok?'Passed':'Failed',ok?'green':'red')}`
     ui.log(v,ok,'comparison',Math.round(performance.now()-start))
    })
    v.events.filter(e=>isField(e.key)).forEach(e=>shop.fill(e.key))
    shop.submit()
   }
 }
 async function shorten(v){
  dialog('Minimize reproduction steps',`<p>Try removing each step in a fresh checkout. Keep a step only when removing it prevents the recorded failure.</p><div id="reduction" role="status">Running form checks…</div>`)
  const root=$('#reduction'),node=sandbox(v)
  const goal=statusOf(v)
  const output=await minimize(v.events.map(e=>e.key),steps=>new Promise(resolve=>{
    if(!root.isConnected){resolve(null);return}
    const shop=mountCheckout(node,v.scenario,()=>{},resolve)
    for(const k of steps)if(isField(k))shop.fill(k)
    if(!steps.includes('pay')||!node.querySelector('form').checkValidity())resolve(null)
    else shop.submit()
  }),goal)
  if(root.isConnected)root.innerHTML=`<div class="results row spread"><b>${v.events.length} events</b><b class="green">${output.steps.length} required actions</b></div>
    <p>${output.checks} sandbox trials · HTTP ${goal} reproduced. Page load, request and response are observations. None of the four required fields or the submit action could be removed.</p>
    ${output.steps.map(k=>`<div class="row stepline">${I('circle-check',16,'green')}${eventDetail(v,k).label}</div>`).join('')}
    <div class="foot">${b('Generate test','code-xml','code','primary')}</div>`
 }
 function suggest(v){
   dialog('Repair a selector',`<p>Try a checkout variant where the payment button’s test ID has changed. ReplayGuard checks for a unique accessible button before suggesting a replacement.</p><div id="locator"></div>`)
   const node=sandbox(v)
   mountCheckout(node,'success')
   node.querySelector('[data-testid="pay"]').dataset.testid='confirm-payment'
   const missing=!node.querySelector('[data-testid="pay"]')
   const candidates=[...node.querySelectorAll('button')].filter(el=>/^Pay /.test(el.textContent.trim()))
   $('#locator').innerHTML=`<p class="red mono">getByTestId('pay') · ${missing?'missing':'found'}</p>${candidates.length===1?`<p class="green mono">getByRole('button', { name: /^Pay / })</p><p>One matching button. Review the replacement before using it on a different page.</p>${b('Use in Playwright test','check','heal','primary')}`:'No unique candidate found.'}`
 }
 function view(v,expires){
  if(!valid(v))throw Error('Unexpected replay data')
  const player=`<div class="row spread"><h3>${idOf(v)} · ${cases[v.scenario].title}</h3>${tag('Read only','green')}</div><p class="small">${expires?'Expires '+new Date(expires).toLocaleString():'Snapshot saved to the team board'}</p><div class="related" id="saved-steps">${listEvents(v)}</div>
  <input id="saved-slider" type="range" min="0" max="${v.events.length-1}" value="${v.events.length-1}" aria-label="Replay recorded steps" style="width:100%;accent-color:#ac83ff"><p id="active-step"></p>${b('Play steps','play','walk')}`
  dialog('Masked replay',player,true)
  const slider=$('#saved-slider'),steps=[...$('#saved-steps').children]
  slider.oninput=()=>{
    const i=Number(slider.value)
    steps.forEach((el,n)=>el.style.opacity=n>i?'.3':'1')
    $('#active-step').textContent=stamp(v.events[i].at)+' · '+eventDetail(v,v.events[i].key).label
    steps[i]?.scrollIntoView({block:'nearest'})
  }
  slider.oninput()
  const walk=$('[data-act="bench-walk"]')
  walk.onclick=async()=>{
    walk.disabled=true
    for(let i=0;i<v.events.length&&slider.isConnected;i++){
      slider.value=i;slider.oninput()
      await new Promise(r=>setTimeout(r,Math.min(1300,Math.max(280,(v.events[i+1]?.at||0)-v.events[i].at))))
    }
    walk.disabled=false
  }
  if(expires){
    function expire(){
      if(!slider.isConnected)return
      if(Date.now()>=expires){$('#modal').close();notify('Replay link expired.');return}
      setTimeout(expire,Math.min(60000,expires-Date.now()+10))
    }
    expire()
  }
 }
 async function shared(token){
  try{
    const row=await rpc('open',{token})
    if(location.hash==='#shared/'+token)view(row.session,row.expires)
  }catch(err){dialog('Replay unavailable',`<p>${esc(err.message)}</p>`)}
 }
 function pick(act){
  const list=sessions().filter(x=>!good(x))
  dialog('Choose a bug',`<div class="related">${list.map(v=>`<button data-act="bench-choose-${act}:${v.id}" class="row spread"><span>${cases[v.scenario].title}</span><span>${idOf(v)}</span></button>`).join('')}</div>`)
 }
 async function command(act,arg){
  const v=item()
  const selected=i=>sessions().find(a=>a.id===Number(i))
  const close=()=>$('#modal').close()
  if(act.startsWith('choose-')){
   target=selected(arg)
   return command(act.slice(7))
  }
  switch(act){
   case 'cancel':close();break
   case 'open':{
    const next='#session/'+arg
    close();if(location.hash!==next)location.hash=next
    break
   }
   case 'edit':group(JSON.parse(access.issues[+arg].snapshot));break
   case 'view':view(JSON.parse(access.issues[+arg].snapshot));break
   case 'save':{
    if(!gate(v,'export'))return
    const result=await rpc('issue',{session:v,state:$('#state').value,assignee:$('#who').value})
    close();await refreshTeam();reload()
    notify('Saved to team board'+(result.alert==='off'?'':' · Mail delivery '+result.alert));break
   }
   case 'refresh':await refreshTeam();reload();notify('Workspace refreshed');break
   case 'alerts':await rpc('alerts',{enabled:!access.alerts});await refreshTeam();reload();break
   case 'role':await rpc('member',{email:$('#memberMail').value,role:$('#role').value});await refreshTeam();reload();notify('Member role saved');break
   case 'remove':if(confirm('Remove this member’s role and revoke their received links?')){await rpc('member',{email:access.people[+arg].email,role:'Remove'});await refreshTeam();reload()}break
   case 'revoke':await rpc('revoke',{digest:access.links[+arg].digest});lastShare=null;await refreshTeam();reload();notify('Revoked replay link');break
   case 'group':group(v);break
   case 'compare':compare(v);break
   case 'min':await shorten(v);break
   case 'selectors':suggest(v);break
   case 'heal':case 'code':ui.generate(v,act==='heal');break
   case 'quick':$('#question').value=document.querySelector('[data-act="bench-quick:'+arg+'"]').textContent;$('#askform').requestSubmit();break
   case 'ask':ask(v);break
   case 'pick-ask':pick('ask');break
   case 'prepare':pick('email');break
   case 'pick-issue':pick('issue');break
   case 'share':case 'email':case 'issue':case 'trace':review(v,act);break
   case 'create-link':{
    if(!gate(v,'export'))break
    const ttl=parseInt($('#ttl').value)
    const data=await rpc('share',{session:v,recipient:$('#recipient').value,hours:ttl})
    const url=location.origin+location.pathname+'#shared/'+data.token
    lastShare={url,expires:data.expires,session:v}
    $('#linkout').innerHTML=`<label class="field">Expires ${new Date(data.expires).toLocaleString()}<input readonly value="${esc(url)}" id="linkurl"></label><div class="row">${b('Copy link','copy','copy-url')}<a class="link" href="${esc(url)}">View replay</a></div>`
    await refreshTeam();break
   }
   case 'copy-url':copy($('#linkurl').value);break
   case 'review':{
    if(!gate(v,arg==='trace'?'test':'export'))return
    if(arg==='share')return share(v)
    if(arg==='issue'||arg==='email')return draft(v,arg==='email')
    if(arg==='trace')return dialog('Playwright website test',`<p>${v.audit?(v.audit.source==='sample'?'Run against the included events page with npm start.':'Set REPLAY_TEST_URL to your authorized website. This test checks the rendered document in a fresh browser.'):'Review recorded control positions, replace any step-* placeholders and add an end-state assertion. Set REPLAY_TEST_URL and REPLAY_ACTIONS_REVIEWED=1 only on an isolated test build.'}</p><div class="codecard"><pre>${esc(compile(v))}</pre></div>${b('Download .spec.ts','download','scaffold','primary')}`,true)
    if(arg==='json')download(idOf(v)+'.json',JSON.stringify(v,null,2),'application/json')
    if(arg==='report')download(idOf(v)+'.md',report(v),'text/markdown')
    if(arg==='pdf')download(idOf(v)+'.pdf',reportPDF(v),'application/pdf')
    close();break
   }
   case 'scaffold':if(gate(v,'test'))download(idOf(v)+'.spec.ts',compile(v),'text/plain');break
   case 'copy-draft':copy($('#draft').value);break
   case 'mail':location.href='mailto:?subject='+encodeURIComponent($('#draft').dataset.title)+'&body='+encodeURIComponent($('#draft').value);break
   case 'github':{
     const r=$('#repo').value.trim()
     if(!/^[a-z0-9_-]+\/[a-z0-9][\w.-]*$/i.test(r))throw Error('Enter owner/repository.')
     const params=new URLSearchParams({title:$('#draft').dataset.title,body:$('#draft').value})
     window.open('https://github.com/'+r+'/issues/new?'+params,'_blank','noopener,noreferrer');break
   }
   case 'jira':{
     const host=$('#jira').value.trim()
     if(!/^[a-z0-9-]+\.atlassian\.net$/i.test(host))throw Error('Enter a Jira Cloud address ending in .atlassian.net.')
     copy($('#draft').dataset.title+'\n\n'+$('#draft').value)
     window.open('https://'+host+'/secure/CreateIssue!default.jspa','_blank','noopener,noreferrer');break
   }
   case 'matrix':dialog('Browser matrix',`<p>Extract the project and run these commands from its directory with Node.js 24. Use an isolated runner with Chrome and Edge installed.</p><div class="codecard"><pre>npm ci\nnpx playwright install chromium firefox webkit\nnpm run test:matrix</pre></div><p>Open the resulting Playwright HTML report to review each browser. The browser checks in ReplayGuard only exercise the local checkout.</p>`);break
  }
 }
 return {team,integrations,menu,group,command,review,shared,ask}
}
