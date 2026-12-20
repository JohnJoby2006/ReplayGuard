import fs from 'node:fs'
import path from 'node:path'
import {gzipSync} from 'node:zlib'
import {types} from './types.mjs'
const read=file=>fs.readFileSync(file,'utf8')
const files={}
for(const f of fs.readdirSync('web',{recursive:true})){
 const file=path.join('web',f)
 if(!fs.statSync(file).isFile())continue
 const type=types[path.extname(f)]
 if(!type)throw Error('Unknown asset '+f)
 files['/'+f.replaceAll('\\','/')]=[type,gzipSync(fs.readFileSync(file),{level:9}).toString('base64')]
}
const modules=['web/audit.js','web/trace.js','web/core.js','web/metrics.js','web/inspect.js','worker/check.js','worker/api.js','worker/index.js']
const js=modules.map(f=>read(f).replace(/^import .*$/gm,'').replace(/^export (?!default)/gm,'')).join('\n\n').replace('__RG_FILES__',()=>JSON.stringify(files))
fs.mkdirSync('dist/server',{recursive:true})
fs.mkdirSync('dist/.openai',{recursive:true})
if(fs.existsSync('.openai/hosting.json'))fs.copyFileSync('.openai/hosting.json','dist/.openai/hosting.json')
fs.writeFileSync('dist/server/index.js',js)
console.log('Built '+Object.keys(files).length+' resources.')
