import {report,idOf,cases,masked} from './core.js'
import {priority,pageOf,latency,inMs} from './metrics.js'
// Standard fonts and ASCII content keep byte offsets deterministic.
export function reportPDF(s){
 const safe=t=>String(t).replaceAll('₹','INR ').replace(/[^\x20-\x7e]/g,' ').replace(/[()\\]/g,'\\$&')
 const ink='.10 .11 .18',grey='.32 .34 .43',accent='.42 .27 .86'
 const line=(x,y,v,size=11,c=ink,font=1)=>`${c} rg BT /F${font} ${size} Tf ${x} ${y} Td (${safe(v)}) Tj ET\n`
 const pages=[],rows=report(s).split('\n').slice(1).flatMap(t=>t.match(/.{1,79}(?:\s|$)|\S{1,79}/g)||[''])
 const timing=latency(s)
 do{
 let page=`.085 .085 .145 rg 0 732 595 110 re f\n${accent} rg 0 728 595 4 re f\n`
 page+=line(40,799,'ReplayGuard    /    '+idOf(s),13,'0.76 0.68 1',2)
 page+=line(40,756,cases[s.scenario].title,23,'1 1 1',2)
 page+=line(40,693,`${priority(s)} severity    |    /${pageOf(s)}    |    ${masked(s)} masked fields    |    API time ${inMs(timing.api)}`,11,accent,2)
 let y=651
 while(rows.length&&y>80){
 const row=rows.shift(),heading=row.startsWith('##')
 page+=line(40,y,row.replace(/^## /,''),heading?14:11,heading?accent:ink,heading?2:1);y-=heading?26:row?18:10
 }
 page+=line(40,36,'ReplayGuard    /    Masked QA report',10,grey)+line(501,36,'Page '+(pages.length+1),10,grey)
 pages.push(page)
 }while(rows.length)
 const objects=['<< /Type /Catalog /Pages 2 0 R >>',`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_,i)=>5+2*i+' 0 R').join(' ')}] >>`,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>']
 pages.forEach((str,i)=>objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6+2*i} 0 R >>`,`<< /Length ${str.length} >>\nstream\n${str}endstream`))
 let pdf='%PDF-1.4\n',xref='0000000000 65535 f \n'
 objects.forEach((o,i)=>{xref+=String(pdf.length).padStart(10,'0')+' 00000 n \n';pdf+=`${i+1} 0 obj\n${o}\nendobj\n`})
 return pdf+`xref\n0 ${objects.length+1}\n${xref}trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${pdf.length}\n%%EOF\n`
}
