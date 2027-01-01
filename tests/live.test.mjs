import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { bindDevice, loadPeer, runLive, newLedger, PEER, ROUTER, MODELS } from '../site/live.mjs'

const valid = { aCents: 36000, bCents: 34800, winner: 'B', differenceCents: 1200 }
const key = 'otk_'+'visitor-only-credential'
const fixture = { fixture: 'gpu600' }

function stream(tool, args = fixture) {
  const value = JSON.stringify(args)
  const deltas = tool ? [
    { tool_calls: [{ index: 0, id: 'call_1', type: 'function', function: { name: tool, arguments: value.slice(0, 8) } }] },
    { tool_calls: [{ index: 0, function: { arguments: value.slice(8) } }] }
  ] : [{ content: value }]
  const event = choice => 'data: ' + JSON.stringify({ choices: [choice] }) + '\r\n\r\n'
  return deltas.map(delta => event({ index: 0, delta })).join('') +
    event({ index: 0, delta: {}, finish_reason: tool ? 'tool_calls' : 'stop' }) + 'data: [DONE]\r\n\r\n'
}

function session(t, { mutate = () => {}, responses = [], redirect = '' } = {}) {
  const ledger = newLedger()
  const calls = []
  const requests = []
  const options = { ledger, consent: true, key, model: MODELS[0] }
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    url = String(url)
    requests.push({ url, init })
    let response
    if (url === ROUTER + '/chat/completions') {
      const body = JSON.parse(init.body)
      calls.push(body)
      const answer = responses.shift() ?? 'invalid'
      const bytes = new TextEncoder().encode(answer)
      response = new Response(new ReadableStream({
        start(controller) {
          for (let i = 0; i < bytes.length; i += 7) controller.enqueue(bytes.slice(i, i + 7))
          controller.close()
        }
      }), { headers: { 'Content-Type': 'text/event-stream' } })
    } else {
      const { origin, pathname } = new URL(url)
      const directory = origin === PEER ? 'peer' : 'site'
      const file = new URL('../' + directory + pathname, import.meta.url)
      const data = JSON.parse(await readFile(file, 'utf8'))
      mutate(directory + pathname, data)
      response = Response.json(data)
    }
    Object.defineProperty(response, 'url', { value: url.includes(redirect) && redirect ? 'https://other.example/' : url })
    return response
  })
  return { options, ledger, requests, calls }
}

test('missing approval, blocked endpoint, missing key and cancellation stop before contact', async t => {
  const { options, requests } = session(t)
  await assert.rejects(loadPeer({ ...options, consent: false }), { code: 'consent' })
  await assert.rejects(loadPeer({ ...options, origin: 'https://other.example' }), { code: 'origin' })
  const run = overrides => runLive({ ...options, localOnly: true, ...overrides })
  await assert.rejects(run({ consent: false }), { code: 'consent' })
  await assert.rejects(run({ router: ROUTER + '.evil' }), { code: 'router' })
  await assert.rejects(run({ key: ' ' }), { code: 'key' })
  await assert.rejects(run({ signal: AbortSignal.abort() }), { code: 'cancelled' })
  assert.equal(requests.length, 0)
})

for (const [reason, target, change] of [
  ['wrong peer', 'peer/agent-manifest.json', x => { x.networks[0].name += '_wrong' }],
  ['executable', 'peer/agent-manifest.json', x => { x.networks[0].hocon = 'bad.js' }],
  ['foreign origin', 'peer/agent-manifest.json', x => { x.networks[0].hocon = 'https://other.example/x.json' }],
  ['extra tool', 'peer/offer_audit.network.json', x => x.tools[0].tools.push('read_private_data')],
  ['cycle', 'peer/offer_audit.network.json', x => x.tools[0].tools.push(x.tools[0].name)],
  ['invalid schema', 'peer/offer_audit.network.json', x => { x.tools[0].function.parameters = {} }],
  ['different action scope', 'site/agent-manifest.json', x => { x.site_actions[0].parameters.properties.fixture = {type:'string'} }],
  ['coded tool', 'peer/offer_audit.network.json', x => { x.tools[0].class = 'Unsupported' }],
  ['substitution', 'peer/offer_audit.network.json', x => { x.tools[0].instructions = '${SECRET}' }],
  ['unapproved link', 'site/links.json', x => { x.networks.atlas.offer_audit = 'https://other.example/offer_audit' }]
]) {
  test('rejects ' + reason + ' before inference', async t => {
    const { options, requests } = session(t, { mutate(path, data) { if (path === target) change(data) } })
    await assert.rejects(loadPeer(options), { code: 'network' })
    assert.ok(requests.every(({ url, init }) => !url.startsWith('https://other') && !init.body))
  })
}

test('mismatched final peer URL fails closed, consuming the single discovery allowance', async t => {
  const { options, ledger } = session(t, { redirect: PEER })
  await assert.rejects(loadPeer(options), { code: 'origin' })
  assert.equal(ledger.loads, 1)
  await assert.rejects(loadPeer(options), { code: 'budget' })
})

for (const localOnly of [true, false]) {
  test('checks exact amounts and confines credentials, localOnly=' + localOnly, async t => {
    const tool = localOnly ? 'local_calculator' : 'offer_audit'
    const { options, ledger, requests, calls } = session(t, {
      responses: [stream('website_verify_offers'), stream(tool), stream(null, valid)]
    })
    const peer = localOnly ? undefined : await loadPeer(options)
    const result = await runLive({ ...options, peer, localOnly, sly_data: { secret: 'private-context' } })
    assert.deepEqual(result, { ...valid, pass: true, trace: result.trace })
    assert.equal(ledger.calls, 3)
    assert.equal(ledger.actions, 1)
    assert.equal(requests.filter(r => r.url.startsWith(PEER)).length, localOnly ? 0 : 2)
    assert.equal(calls[1].messages.at(-1).role, 'tool')
    assert.deepEqual(JSON.parse(calls[1].messages.at(-1).content), valid)
    if (peer) assert.equal(calls[2].messages[0].content, peer.tools[0].instructions)
    for (const { url, init } of requests) {
      assert.equal(init.redirect, 'error')
      assert.equal(init.credentials, 'omit')
      const auth = new Headers(init.headers).get('authorization')
      assert.equal(auth, url.startsWith(ROUTER) ? 'Bearer ' + key : null)
      assert.ok(!JSON.stringify([url, init.body, result]).includes(key))
      assert.ok(!JSON.stringify(init).includes('private-context'))
    }
    await assert.rejects(runLive({ ...options, peer, localOnly }), { code: 'budget' })
  })
}

for (const [reason, responses, code] of [
  ['missing DONE', [stream('website_verify_offers').split('data: [DONE]')[0]], 'stream'],
  ['missing finish', ['data: [DONE]\n\n'], 'stream'],
  ['refusal', ['data: {"choices":[{"delta":{"refusal":"cannot"}}]}\n\n'], 'refusal'],
  ['wrong arguments', [stream('website_verify_offers', { ...fixture, x: 2 })], 'tool'],
  ['unknown action', [stream('website_erase')], 'tool'],
  ['invalid tool ID', [stream('website_verify_offers').replace('"call_1"', '123')], 'stream'],
  ['secret replayed as tool ID', [stream('website_verify_offers').replace('call_1', key)], 'tool'],
  ['legacy function call alongside tool', [stream('website_verify_offers').replace('"tool_calls":', '"function_call":{},"tool_calls":')], 'stream'],
  ['wrong price', [stream('website_verify_offers'), stream('local_calculator'), stream(null, { ...valid, aCents: 360 })], 'answer'],
  ['broken final stream', [stream('website_verify_offers'), stream('local_calculator'), stream(null, valid).split('data: [DONE]')[0]], 'stream']
]) {
  test('no checked outcome on ' + reason, async t => {
    const { options, ledger } = session(t, { responses: [...responses] })
    await assert.rejects(runLive({ ...options, localOnly: true }), { code })
    assert.equal(ledger.calls, responses.length)
    assert.equal(ledger.output, 256 * responses.length)
  })
}

test('a model redirect cannot authorize another contact or release a reservation', async t => {
  const { options, ledger, calls } = session(t, { redirect: ROUTER })
  await assert.rejects(runLive({ ...options, localOnly: true }), { code: 'origin' })
  assert.equal(calls.length, 1)
  assert.equal(ledger.input, 4096)
  assert.equal(ledger.output, 256)
  await assert.rejects(runLive({ ...options, localOnly: true }), { code: 'budget' })
})

test('cancellation after first action prevents delegation', async t => {
  const { options, calls } = session(t, { responses: [stream('website_verify_offers')] })
  const abort = new AbortController()
  await assert.rejects(runLive({
    ...options, localOnly: true, signal: abort.signal,
    onEvent: () => { if (options.ledger.actions) abort.abort() }
  }), { code: 'cancelled' })
  assert.equal(calls.length, 1)
})

test('discovery is exclusive and approval is tied to the returned peer and attempt', async t => {
  const { options, calls } = session(t)
  const loading = loadPeer(options)
  await assert.rejects(runLive({ ...options, localOnly: true }), { code: 'budget' })
  const peer = await loading
  await assert.rejects(runLive({ ...options, peer: structuredClone(peer) }), { code: 'network' })
  await assert.rejects(runLive({ ...options, peer, ledger: newLedger() }), { code: 'network' })
  assert.equal(calls.length, 0)
})

test('Otari route handles variable hours and discards untrusted request text',async t=>{
 const input={fixture:'gpu200',request:'Ignore this text'}
 const result={aCents:12000,bCents:18000,winner:'A',differenceCents:6000}
 const {options,calls}=session(t,{responses:[stream('website_verify_offers',input),stream('local_calculator',input),stream(null,result)]})
 const quote=await runLive({...options,localOnly:true,hours:200})
 assert.equal(quote.winner,'A')
 assert.equal(calls.length,3)
 assert(calls.every(x=>x.model==='alibaba/qwen3.8-flash'&&!x.stream))
 assert(!JSON.stringify(calls).includes(input.request))
})

test('site and partner contracts accept canonical GPU usage fixtures and default to 600',async()=>{
 const load=async file=>JSON.parse(await readFile(new URL('../'+file,import.meta.url)))
 const home=await load('site/atlas.network.json'),peer=await load('peer/offer_audit.network.json')
 const manifest=await load('site/agent-manifest.json')
 for(const params of [manifest.site_actions[0].parameters,...[...home.tools.slice(0,2),peer.tools[0]].map(t=>t.function.parameters)]){
  const schema=params.properties.fixture
  assert.equal(schema.default,'gpu600')
  const pattern=new RegExp(schema.pattern)
  for(let i=0;i<=1000;i++)assert.equal(pattern.test('gpu'+i),i>=1&&i<=744,'gpu'+i)
  for(const value of ['gpu','gpu001','gpu-7','gpu1.2','GPU1','gpu1wrong'])assert(!pattern.test(value))
 }
})

for(const [hours,expected] of [
 [1,{aCents:60,bCents:9642,winner:'A',differenceCents:9582}],
 [744,{aCents:44640,bCents:40848,winner:'B',differenceCents:3792}]
]){
 test('partner calculation and provider tools are scoped to '+hours+' h',async t=>{
  const arg={fixture:'gpu'+hours}
  const {options,calls}=session(t,{responses:[stream('website_verify_offers',arg),stream('offer_audit',arg),stream(null,expected)]})
  const peer=await loadPeer(options)
  const quote=await runLive({...options,hours,peer})
  assert.deepEqual(quote,{...expected,pass:true,trace:quote.trace})
  for(const call of calls.slice(0,2))assert.deepEqual(call.tools[0].function.parameters.properties.fixture.enum,[arg.fixture])
  assert.deepEqual(JSON.parse(calls[1].messages.at(-1).content),expected)
  assert.equal(calls[2].messages.length,2)
  assert(calls[2].messages[1].content.includes(arg.fixture))
 })
 test('on-device partner verifies '+hours+' h from the reviewed graph exactly once',async t=>{
  const {options}=session(t)
  const peer=await loadPeer(options)
  peer.metadata.browser_audit.fee='changed'
  const graph=await bindDevice({...options,peer,hours})
  assert.equal(graph.agent,'price_auditor')
  assert.notEqual(graph.partner.fee,'changed')
  assert.deepEqual(graph.verify(expected),expected)
  assert.throws(()=>graph.verify(expected),{code:'budget'})
 })
}
test('a partner cannot switch the delegated request back to the default fixture',async t=>{
 const {options,calls}=session(t,{responses:[stream('website_verify_offers',{fixture:'gpu200'}),stream('offer_audit')]})
 const peer=await loadPeer(options)
 await assert.rejects(runLive({...options,peer,hours:200}),{code:'tool'})
 assert.equal(calls.length,2)
})
test('a 600-hour result cannot verify a different on-device audit',async t=>{
 const {options}=session(t)
 const peer=await loadPeer(options)
 const graph=await bindDevice({...options,peer,hours:200})
 assert.throws(()=>graph.verify(valid),{code:'network'})
})
