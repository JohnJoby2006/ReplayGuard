import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import path from 'node:path'
import os from 'node:os'
const out=fs.mkdtempSync(path.join(os.tmpdir(),'rg-ext-'))
fs.cpSync('extension',out,{recursive:true})
for(const f of ['core.js','audit.js','trace.js','generator.js'])fs.copyFileSync('web/'+f,out+'/'+f)
fs.copyFileSync('web/assets/logo.svg',out+'/logo.svg')
const src=['audit','trace','monitor'].map(f=>fs.readFileSync('web/'+f+'.js','utf8').replace(/^import .*$/gm,'').replaceAll('export ','')).join('\n')
fs.writeFileSync(out+'/monitor-bundle.js',`(()=>{
${src}
window.__rgStart=page=>{
  window.__rgSession?.cancel()
  window.__rgSession=monitorPage({consent:true,page,onReport:record=>window.postMessage({rgEvent:'rg-finished',record},location.origin)})
}
})()`)
fs.mkdirSync('web/downloads',{recursive:true})
const archive=path.resolve('web/downloads/ReplayGuard-Chrome.zip')
fs.rmSync(archive,{force:true})
execFileSync('zip',['-q','-r',archive,'.'],{cwd:out})
fs.rmSync(out,{recursive:true})
