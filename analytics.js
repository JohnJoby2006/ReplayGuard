import {icon as I,cases,idOf} from './core.js'
import {summarize,good,statusOf,priority,pageOf,latency,inMs} from './metrics.js'
const tone=v=>good(v)?'green':priority(v)==='Critical'?'red':priority(v)==='High'?'amber':'violet'
const colors=['#a183ff','#62ccb5','#63a7ff','#f4bd76','#ef8fd0']
const day=v=>new Date(Math.min(8640000000000000,v+19800000)).toISOString().slice(0,10)
function chart(data){
 const end=data.length?Math.max(...data.map(v=>v.created)):Date.now()
 const points=Array.from({length:7},(_,i)=>{
   const d=end-(6-i)*86400000,items=data.filter(v=>day(d)===day(v.created))
   return {date:new Intl.DateTimeFormat('en-US',{day:'numeric',month:'short',timeZone:'Asia/Kolkata'}).format(d),count:items.length,err:items.filter(v=>!good(v)).length}
 })
 const top=Math.max(4,Math.ceil(Math.max(...points.map(v=>v.count))/4)*4),pos=(i,n)=>[36+i*101,183-164*n/top]
 const line=key=>points.map((v,i)=>{
  const [x,y]=pos(i,v[key]),last=points[i-1]
  return !i?`M${x},${y}`:`C${x-50},${pos(i-1,last[key])[1]} ${x-51},${y} ${x},${y}`
 }).join(' ')
 return `<div class="plot"><svg viewBox="0 0 680 220" role="img" aria-label="Daily sessions and errors over seven days">
 <defs><linearGradient id="wash" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#9567ff" stop-opacity=".32"/><stop offset="1" stop-color="#9567ff" stop-opacity="0"/></linearGradient></defs>
 ${[0,1,2,3,4].map(i=>`<text x="3" y="${188-i*41}">${top*i/4}</text><path d="M36,${183-i*41}h606" stroke="#333341" stroke-dasharray="4 5"/>`).join('')}
 <path d="${line('count')}V183 H36Z" fill="url(#wash)"/>
 ${['count','err'].map((k,j)=>`<path d="${line(k)}" fill="none" stroke="${j?'#ff8694':colors[0]}" stroke-width="3"/>`).join('')}
 ${points.map((v,i)=>`<g><title>${v.date} · ${v.count} sessions · ${v.err} errors</title>
 <text x="${pos(i,0)[0]}" text-anchor="middle" y="214">${v.date}</text>
 ${['count','err'].map((k,j)=>`<circle cx="${pos(i,v[k])[0]}" cy="${pos(i,v[k])[1]}" r="4" fill="#171821" stroke="${j?'#ff8694':colors[0]}" stroke-width="2.6"/>`).join('')}
 <rect x="${i*101+2}" y="4" width="75" height="180" fill="transparent"/></g>`).join('')}</svg></div>`
}
function ring(stats){
 const rows=Object.entries(stats.pages).sort((a,b)=>b[1]-a[1])
 let angle=0
 const bands=rows.map(([page,n],i)=>{const last=angle;angle+=360*n/stats.bugs;return `${colors[i%colors.length]} ${last}deg ${angle-2}deg, #171821 ${angle-2}deg ${angle}deg`})
 return `<div class="breakdown"><div class="ring" style="background:conic-gradient(${bands.join(',')||'#303040 0deg 360deg'})"><div><strong>${stats.bugs}</strong><span>Errors</span></div></div>
 <div class="legend">${rows.map(([p,n],i)=>`<div class="row"><i style="background:${colors[i%colors.length]}"></i><span class="grow">/${p}</span><b>${n}</b></div>`).join('')||'No errors'}</div></div>`
}
export function overview(data,issues,checks,filter,scope,label=()=>null){
 const visible=data.filter(v=>scope==='all'||!v.demo)
 const stats=summarize(visible,issues,checks)
 const focus=visible.find(v=>!good(v))
 const runs=checks.filter(t=>t.mode==='reproduce'&&Number.isFinite(t.ms))
 const meanRun=runs.length?inMs(Math.round(runs.reduce((sum,t)=>sum+t.ms,0)/runs.length)):'No runs'
 const selected=stats.groups.filter(g=>filter==='All groups'||filter==='Duplicates'&&g.items.length>1||filter===g.state||filter===priority(g.latest))
 const kpis=[
  ['Errors detected',stats.bugs,'bug','violet',stats.groups.length+' distinct groups','All groups'],
  ['Critical errors',stats.critical,'circle-alert','red',stats.api+' failed API calls','Critical'],
  ['Resolved groups',stats.resolved,'circle-check','green',stats.duplicates+' duplicate reports','Resolved'],
  ['Fields masked',stats.fields,'shield-check','blue',visible.length+' sessions inspected','privacy']
 ]
 return `<div class="dash-head row spread"><div><h1>Quality overview</h1><p>${scope==='all'?'Demo and local sessions':'Local sessions only'} · ${visible.length} recordings</p></div>
 <div class="actions"><div class="select"><select id="data-scope" aria-label="Data selection"><option value="all">Include demo data</option><option value="mine" ${scope==='mine'?'selected':''}>My recordings</option></select>${I('chevron-down',15)}</div>
 ${focus?`<a class="btn" href="#session/${focus.id}">${I('circle-play',18)}Replay latest error</a>`:''}<a class="btn primary" href="#websites">${I('globe',18)}Test website</a></div></div>
 <div class="kpis">${kpis.map(([label,value,icon,hue,detail,act])=>`<button class="panel kpi" data-act="kpi:${act}"><div class="row spread"><span>${label}</span><span class="largeicon ${hue}">${I(icon,18)}</span></div><strong>${value}</strong><div class="caption">${detail}</div></button>`).join('')}</div>
 <div class="vizgrid"><section class="panel graph"><div class="row spread"><h2>Session activity</h2><div class="series row"><span><i></i>Sessions</span><span><i></i>Errors</span></div></div>
 <div class="caption">7 days ending with latest session · IST</div>${chart(visible)}</section>
 <section class="panel graph"><h2>Most affected pages</h2><div class="caption">Errors grouped by page category</div>${ring(stats)}</section></div>
 <section class="panel grouped" id="groups"><div class="row spread"><div class="row"><h2>Bug groups</h2><span class="count">${selected.length}</span></div><div class="select"><select id="group-filter" aria-label="Filter groups">${['All groups','Duplicates','Critical','Open','In progress','Resolved'].map(t=>`<option ${t===filter?'selected':''}>${t}</option>`).join('')}</select>${I('chevron-down',15)}</div></div>
 <div class="bugrow tablehead"><span>Issue</span><span>Severity</span><span>Events</span><span>Assignee</span><span>Status</span><span></span></div>
 ${selected.map(({latest:v,items,state,assignee})=>`<button data-act="group:${v.id}" class="bugrow">
 <div class="row"><span class="largeicon ${tone(v)}">${I('bug',17)}</span><div><h3>${cases[v.scenario].title}</h3><span class="caption siteCaption">${safe(label(v)||"/"+pageOf(v))} ${statusOf(v)?'· HTTP '+statusOf(v):''} · ${v.demo?'Demo':'Local'}</span></div></div>
 <span class="${tone(v)} severity">${priority(v)}</span><span>${items.length}<span class="mobile"> occurrences</span></span><span class="assignee">${safe(assignee)}</span><span><span class="pill ${state==='Resolved'?'green':state==='Open'?'':'violet'}">${safe(state)}</span></span>${I('chevron-right',17,'muted')}</button>`).join('')||'<div class="empty">No matching issues. Try a different filter or start a new capture.</div>'}</section>
 <section class="panel performance"><div class="row spread"><h2>Performance</h2><button class="text" data-act="performance">View measurements</button></div>
 <div class="perfgrid">${[['Avg. reproduction time',meanRun],['Avg. time to failure',inMs(stats.mean)],['Slow sessions',stats.slow],['Browser checks',checks.length],['Checks passed',stats.pass===null?'No runs':stats.pass+'%']].map(([k,v])=>`<div><span class="caption">${k}</span><b>${v}</b></div>`).join('')}</div></section>`
}
function safe(s){return String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')}
export function performanceTable(data){
 return `<div class="dialogbody"><p class="small">A page ready time over 2 seconds or an API time over 1 second is flagged. A dash indicates missing timing data. Checkout responses are simulated.</p>
 <div class="perfrow muted"><span>Session</span><span>Page ready</span><span>API</span></div>${data.slice().sort((a,b)=>Number(latency(b).slow)-Number(latency(a).slow)).map(v=>{
  const m=latency(v)
  return `<a href="#session/${v.id}" class="perfrow"><span>${idOf(v)} · /${pageOf(v)}</span><span class="${m.ready>2000?'amber':''}">${inMs(m.ready)}</span><span class="${m.api>1000?'amber':''}">${inMs(m.api)}</span></a>`
 }).join('')}</div>`
}
