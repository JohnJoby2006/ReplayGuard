import {test} from 'node:test'
import assert from 'node:assert/strict'
import {seeds,valid,makeCode,report,recorder,masked,stamp,fields} from '../dist/core.js'
test('all examples have four protected fields and valid timing',()=>{
  for(const s of seeds()){
    assert.ok(valid(s))
    assert.equal(masked(s),4)
    assert.equal(s.events[0].at,0)
  }
  assert.equal(stamp(63015),'01:03')
})
test('record only the first occurrence of a named field',()=>{
  let now=5
  const rec=recorder(()=>now++)
  assert.equal(rec.record('pay'),false)
  assert.equal(rec.record('unknown'),false)
  for(const k of ['cvv','email','email','card','expiry','pay','request','result'])rec.record(k)
  const s=rec.finish(1234,'failure')
  assert.ok(valid(s))
  const code=makeCode(s)
  assert.ok(code.indexOf("'cvv'")<code.indexOf("'email'"))
  assert.equal(s.events.length,8)
  assert.equal(s.events[1].at,1)
})
test('reject unsafe recordings before rendering any export',()=>{
  const s=seeds()[0];s.events[2].value='dummy'
  assert.throws(()=>makeCode(s))
  assert.throws(()=>report(s))
})
test('recording and bug report exclude synthetic values',()=>{
  for(const v of Object.values(fields)){
    const s=seeds()[0]
    assert.ok(!JSON.stringify(s).includes(JSON.stringify(v.fake)))
    for(const e of s.events)assert.deepEqual(Object.keys(e).sort(),['at','key'])
    const body=report(s).replace(new Date(s.created).toISOString(),'')
    assert.ok(!body.includes(v.fake))
    assert.ok(makeCode(s).includes(v.fake))
  }
})
test('failure reproduction and fix verification have different assertions',()=>{
  assert.match(makeCode(seeds()[0]),/data-status', '500'/)
  assert.match(makeCode(seeds()[1]),/data-status', '504'/)
  assert.match(makeCode(seeds()[0],'regression'),/data-status', '200'/)
})
