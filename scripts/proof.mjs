// Repeat the two local checks in the Winter Hacks recording with Node.js 24.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {initSync} from '../web/vendor/cedar_wasm.js'
import {seeds, valid} from '../web/core.js'
import {inspectHTML} from '../web/inspect.js'
import {auditRows, pageRecording} from '../web/audit.js'
import {compile} from '../web/generator.js'

const localFile = path => readFile(new URL('../web/' + path, import.meta.url))
initSync({module: await localFile('vendor/cedar_wasm_bg.wasm')})
const {allowed, boot} = await import('../web/policy.js')
const version = await boot
assert.ok(version, 'Cedar failed to load')
const clean = seeds()[0]
const invalid = structuredClone(clean)
invalid.events[1].value = 'synthetic extra field'
console.log('Cedar ' + version + '  /  WebAssembly')
const verdicts = [
  ['Save masked recording', clean, 'save', true, true],
  ['Save a raw field', invalid, 'save', true, false],
  ['Export with exports on', clean, 'export', true, true],
  ['Export with exports off', clean, 'export', false, false],
  ['Generate test with exports off', clean, 'test', false, false],
  ['Save with exports off', clean, 'save', false, true]
]
for (const [label, record, action, enabled, expected] of verdicts) {
  const result = allowed(record, action, enabled)
  assert.equal(result, expected, label)
  console.log(label.padEnd(39) + (result ? 'ALLOW' : 'DENY'))
}

console.log('\nCove events  /  local HTML fixture')
const markup = (await localFile('sample.html')).toString()
const audit = {...inspectHTML(markup), source:'sample'}
// This fixture supplies 200 as test data. Only report the HTML checks here.
const sample = {...pageRecording(audit, 200, 0), demo:true}
assert.ok(valid(sample))
const checks = auditRows(sample).filter(row => row.name !== 'HTTP response')
for(const row of checks) {
  console.log(row.name.padEnd(25) + row.detail)
  assert.notEqual(row.ok, false)
}
assert.ok(allowed(sample, 'test'))
const spec = compile(sample)
assert.match(spec, /REPLAY_TEST_URL/)
assert.doesNotMatch(spec, /checkout\.html|photography walk|Cove/)
console.log('Playwright page test     Generated')
console.log('Sample text in test      Omitted')
