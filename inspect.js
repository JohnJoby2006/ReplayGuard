// A bounded scan of the initial document. Scripts, CSS and links are never executed.
export function inspectHTML(markup,partial=false,redirects=0,html=true){
 const a={source:'public',html,partial:html&&partial,redirects,title:false,lang:false,viewport:false,h1:false,forms:0,links:0,images:0,missing:0}
 if(!html)return a
 const text=markup.replace(/<!--[\s\S]*?(?:-->|$)|<(script|style|textarea|template)\b[^<>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi,' ')
 const tags=/<(html|title|meta|h1|img|a|form)(?=[\s/>])((?:[^<>"']|"[^"<]*"|'[^'<]*')*)>/gi
 for(const m of text.matchAll(tags)){
   const tag=m[1].toLowerCase(),attrs=Object.create(null)
   for(const pair of m[2].matchAll(/([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+)))?/g)){
     const attr=pair[1].toLowerCase()
     if(!Object.hasOwn(attrs,attr))attrs[attr]=(pair[2]??pair[3]??pair[4]??'').trim()
   }
   if(tag==='html')a.lang=!!attrs.lang
   if(tag==='title'&&text.slice(m.index+m[0].length,m.index+m[0].length+512).split('<')[0].trim())a.title=true
   if(tag==='meta'&&attrs.name?.toLowerCase()==='viewport'&&attrs.content)a.viewport=true
   if(tag==='h1')a.h1=true
   if(tag==='img'){a.images++;if(!Object.hasOwn(attrs,'alt'))a.missing++}
   if(tag==='a'&&Object.hasOwn(attrs,'href'))a.links++
   if(tag==='form')a.forms++
 }
 for(const k of ['links','images','missing','forms'])a[k]=Math.min(99999,a[k])
 return a
}
