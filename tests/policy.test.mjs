import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {initSync} from '../web/vendor/cedar_wasm.js'
import {seeds, valid} from '../web/core.js'

// Load the same bytes as the browser without an HTTP server.
initSync({module:await readFile(new URL('../web/vendor/cedar_wasm_bg.wasm',import.meta.url))})
const {allowed,boot}=await import('../web/policy.js')
const {createCheckoutCapture}=await import('../web/integration.js')
test('Cedar engine executes locally',async()=>assert.equal(await boot,'4.16.0'))
test('only configured actions may operate on a safe shape',()=>{
  for(const action of ['save','export','test','replay'])assert.equal(allowed(seeds()[0],action),true)
  assert.equal(allowed(seeds()[0],'other'),false)
})
test('Cedar denies recording with unexpected content',()=>{
  for(const change of [
    s=>s.events[2].value='example',
    s=>s.events[2].key='card=sample',
    s=>s.events[4].at='secret',
    s=>s.scenario='constructor',
    s=>s.metadata={headers:['fake']},
    s=>s.events.pop(),
    s=>s.integrated='sensitive'
  ]){
    const s=seeds()[0];change(s)
    assert.equal(allowed(s,'save'),false)
    assert.equal(allowed(s,'export'),false)
  }
})
test('forbid overrides permit while the switch is off',()=>{
  const s=seeds()[1]
  assert.equal(allowed(s,'test',false),false)
  assert.equal(allowed(s,'export',false),false)
  assert.equal(allowed(s,'save',false),true)
})
test('opt-in adapter rejects missing consent and cancellation',async()=>{
  assert.throws(()=>createCheckoutCapture())
  const cap=createCheckoutCapture({consent:true})
  cap.cancel()
  await assert.rejects(()=>cap.finish(200))
})
test('adapter only emits named milestones with approved outcomes',async()=>{
  const cap=createCheckoutCapture({consent:true})
  assert.equal(cap.field('unregistered'),false)
  for (const f of ['email','expiry','card','cvv'])assert.ok(cap.field(f))
  cap.pay();cap.request()
  const s=JSON.parse(await cap.finish(504))
  assert.equal(s.scenario,'timeout')
  assert.equal(s.integrated,true)
  assert.ok(valid(s))
  assert.ok(allowed(s,'export'))
})

test('Cedar accepts structured website reports and control positions, blocks extra text',async()=>{
 const {pageRecording}=await import('../web/audit.js')
 const {inspectHTML}=await import('../web/inspect.js')
 const {beginTrace}=await import('../web/trace.js')
 const s={...pageRecording(inspectHTML('<title>Page</title>'),200,50),site:902}
 for(const action of ['save','export','test','replay'])assert.equal(allowed(s,action),true)
 assert.equal(allowed(s,'test',false),false)
 s.audit.text='page contents'
 assert.equal(allowed(s,'export'),false)
 const flow=beginTrace('profile')
 flow.mark('input',0,0)
 const log=flow.mark('clean')
 assert.equal(allowed(log,'save'),true)
 log.events[1].value='private'
 assert.equal(allowed(log,'save'),false)
})
