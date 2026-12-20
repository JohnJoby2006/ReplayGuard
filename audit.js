// Shared, structured results. Never include HTML, URLs, selectors or page text.
export function publicPage(value){
 const raw=String(value??'').trim()
 if(!raw||raw.length>1800||/[\s\\\u0000-\u001f]/.test(raw))throw Error('Enter a public website address without spaces.')
 if(/[?#]/.test(raw))throw Error('Remove query parameters and fragments to keep private data out of the check.')
 const clean=/^https:\/\//i.test(raw)?raw:'https://'+raw
 if(!/^https:\/\//i.test(raw)&&/^[a-z][a-z0-9+.-]*:/i.test(raw))throw Error('Use HTTPS for public checks. For local sites, use the Chrome recorder.')
 let url
 try{url=new URL(clean)}catch{throw Error('Check the website address and try again.')}
 const host=url.hostname
 if(url.protocol!=='https:'||url.username||url.password||url.port||raw.includes('@')||host.length>253||
  !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/i.test(host)||
  /(?:^|\.)(localhost|local|home|internal|lan|test|invalid|onion|arpa|example)$/i.test(host))
   throw Error('Use a public HTTPS domain without credentials or custom ports. For a local or private page, use the Chrome recorder.')
 return url
}
export const auditKinds={
  passed:['Page checks passed','The checks passed for the inspected document. Test interactions separately with the recorder.'],
  review:['Page needs review','Inspect the items marked for review. A site that builds its page with JavaScript may need a rendered check.'],
  pageError:['Website request failed','The website returned an error to this request. Check the URL and any sign-in or automated access requirements in a browser.'],
  redirect:['Redirect needs review','This redirect was left unopened. Test the final public address separately if you have permission.']
}
export function auditRows(s){
 const a=s.audit
 if(!a)return []
 const out=[]
 const add=(name,ok,detail)=>out.push({name,ok,detail})
 const browser=a.source==='browser'
 if(!browser)add('HTTP response',s.status>=200&&s.status<300,'HTTP '+s.status+(a.redirects?' · '+a.redirects+(a.redirects===1?' redirect':' redirects'):''))
 add('HTML document',a.html,a.html?(browser?'Rendered page':a.partial?'First 512 KiB':'Initial HTML'):'No HTML to inspect')
 if(!a.html)return out
 const present=(name,flag,yes,no)=>add(name,flag?true:a.partial?null:false,flag?yes:a.partial?'Incomplete sample':no)
 present('Page title',a.title,'Non-empty title','Add a descriptive title')
 present('Page language',a.lang,'Language declared','Set the HTML lang attribute')
 present('Mobile viewport',a.viewport,'Viewport configured','Set a viewport meta tag')
 present('Main heading',a.h1,'H1 found','Check the main heading')
 add('Image descriptions',a.missing?false:a.partial||!a.images?null:true,a.missing?a.missing+' of '+a.images+(a.images===1?' image lacks':' images lack')+' an alt attribute':!a.images?'No images found':a.partial?'Partial count only':a.images===1?'Alt attribute present':'Alt attributes on all '+a.images+' images')
 return out
}
export function auditKind(status,audit){
 if(status>=400)return 'pageError'
 if(status>=300)return 'redirect'
 return audit.partial||auditRows({status,audit}).some(row=>row.ok===false)?'review':'passed'
}
export function pageRecording(audit,status,ms){
 const time=Math.min(3600000,Math.max(0,Math.round(ms)))
 const scenario=auditKind(status,audit)
 return {id:1,demo:false,created:Date.now(),trace:'website',scenario,status,audit,
   events:audit.source==='browser'?[{key:'load',at:0},{key:'ready',at:time},{key:scenario,at:time}]:
    [{key:'load',at:0},{key:'request',at:0},{key:'response',at:time},{key:scenario,at:time}]}
}
export function validAudit(s){
 const a=s.audit,flags=['html','title','lang','viewport','h1','partial'],counts=['images','missing','forms','links','redirects']
 if(!a||typeof a!=='object'||Array.isArray(a)||Object.keys(a).length!==flags.length+counts.length+1||
   !['public','browser','sample'].includes(a.source)||!flags.every(k=>typeof a[k]==='boolean')||
   !counts.every(k=>Number.isSafeInteger(a[k])&&a[k]>=0&&a[k]<=99999)||a.missing>a.images||a.redirects>3||
   !Number.isInteger(s.status)||(a.source==='browser'?s.status!==0:s.status<200||s.status>599))return false
 if(a.source==='browser'&&(a.redirects||a.partial))return false
 if(!a.html&&(a.title||a.lang||a.viewport||a.h1||a.partial||a.forms||a.links||a.images))return false
 const canonical=pageRecording(a,s.status,s.events.at(-1)?.at)
 return s.scenario===canonical.scenario&&canonical.events.length===s.events.length&&canonical.events.every((e,i)=>s.events[i]?.key===e.key&&s.events[i]?.at===e.at)
}
// Runs in an isolated extension context. Results contain counts and booleans only.
export function renderedAudit(){
 const count=selector=>Math.min(99999,document.querySelectorAll(selector).length)
 const html=document.contentType==='text/html'||document.contentType==='application/xhtml+xml'
 const nav=performance.getEntriesByType('navigation')[0]
 return {ms:nav?.domContentLoadedEventEnd||0,audit:{source:'browser',html,
   title:html&&!!document.title.trim(),lang:html&&!!document.documentElement.lang?.trim(),
   viewport:html&&!!document.querySelector('meta[name="viewport" i]')?.content?.trim(),h1:html&&!!document.querySelector('h1'),
   images:html?count('img'):0,missing:html?count('img:not([alt])'):0,forms:html?count('form'):0,links:html?count('a[href]'):0,partial:false,redirects:0}}
}
