// ESP Atlas intentionally supports two reviewed, data-only networks and one fixture.
// Release pins cover the complete graph (instructions, permissions, schemas and
// tool edges). After reviewing a change, SHA-256 the UTF-8 JSON.stringify(graph).
const pins = {
  atlas: '4e4d5c772a38915c112a8b93428c672a934116fca2f5806db08d8b568290c01f',
  offer_audit: '2f7c172e75c73dc3e7b91dd6ce07cba3518f4df8bac56ee53652ec58b810a247'
}
const productionPeer = 'https://esp-atlas-peer.victoriousopal16.chatgpt.site'
const caller = globalThis.location?.origin ?? 'http://127.0.0.1:8787'
export const PEER = caller === 'http://127.0.0.1:8787' ? 'http://127.0.0.1:8788' : productionPeer
export const ROUTER = 'https://api.openai.com/v1'
export const MODELS = Object.freeze(['gpt-4o-mini', 'gpt-4.1-mini'])
export const LIMITS = Object.freeze({ calls: 3, actions: 1, loads: 1, input: 12288, output: 768, elapsedMs: 60000, depth: 2 })
const attempts = new WeakMap()
export function newLedger() {
  const ledger = { calls: 0, actions: 0, loads: 0, input: 0, output: 0, elapsedMs: 0 }
  attempts.set(ledger, { busy: false })
  return ledger
}

class Failure extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}
function requireThat(ok, code, message) {
  if (!ok) throw new Failure(code, message)
}
const valid = ok => requireThat(ok, 'network', 'Network rejected. Check the manifest, capabilities and reviewed graph version.')
const budget = ok => requireThat(ok, 'budget', 'Attempt limit reached. Start a fresh attempt to retry.')
const encoder = new TextEncoder()
const bytes = value => encoder.encode(JSON.stringify(value))

async function within({ consent, ledger, signal }, task) {
  requireThat(consent === true, 'consent', 'Approve this contact before continuing.')
  const state = attempts.get(ledger)
  budget(state && !state.busy && ledger.elapsedMs < LIMITS.elapsedMs)
  const start = performance.now()
  const remaining = LIMITS.elapsedMs - ledger.elapsedMs
  const timer = AbortSignal.timeout(remaining)
  const active = signal ? AbortSignal.any([signal, timer]) : timer
  state.busy = true
  const check = () => {
    requireThat(!signal?.aborted, 'cancelled', 'Attempt cancelled.')
    requireThat(!timer.aborted && performance.now() - start < remaining, 'timeout', 'Attempt timed out. Charges may apply for dispatched requests.')
  }
  try {
    check()
    const result = await task({ state, active, check })
    check()
    return result
  } catch (error) {
    check()
    if (error instanceof Failure) throw error
    throw new Failure('transport', 'Connection failed. Check CORS, blocked redirects and network access.')
  } finally {
    ledger.elapsedMs += Math.ceil(performance.now() - start)
    state.busy = false
  }
}

async function request(url, ctx, init = {}) {
  ctx.check()
  const response = await fetch(url, {
    ...init, signal: ctx.active, credentials: 'omit', redirect: 'error',
    referrerPolicy: 'no-referrer', mode: 'cors', cache: 'no-store'
  })
  requireThat(!response.redirected && response.url === url, 'origin', 'Unexpected response destination.')
  requireThat(response.status === 200 && response.body, 'http',
    (init.body ? 'Model router' : 'Network host') + ' returned HTTP ' + response.status + '.')
  return response
}

async function* read(response, limit, ctx) {
  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  try {
    while (true) {
      const { value, done } = await reader.read()
      ctx.check()
      if (done) break
      limit -= value.byteLength
      budget(limit >= 0)
      yield decoder.decode(value, { stream: true })
    }
    yield decoder.decode()
  } finally {
    reader.cancel().catch(() => {})
  }
}

async function artifact(url, ctx) {
  const response = await request(url, ctx)
  valid(response.headers.get('content-type')?.split(';')[0].trim() === 'application/json')
  let text = ''
  for await (const part of read(response, 32768, ctx)) text += part
  try { return JSON.parse(text) } catch { valid(false) }
}

async function graph(origin, name, front, ctx) {
  const meta = await artifact(origin + '/agent-manifest.json', ctx)
  const entry = meta?.networks?.[0]
  valid(Array.isArray(meta?.networks) && meta.networks.length === 1 &&
    entry?.name === name && entry.front_man === front && entry.hocon === name + '.network.json' &&
    !('coded_tools' in meta) && meta.peer_policy?.mode === 'closed')
  const data = await artifact(new URL(entry.hocon, origin + '/').href, ctx)
  const digest = await crypto.subtle.digest('SHA-256', bytes(data))
  const hash=Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
  // During upgrades the previous reviewed auditor can still serve the API workflow.
  valid(hash === pins[name] || (name==='offer_audit' && hash==='7948ca9c07b476721a93f2c0853bb5556b300638bd46aeabd1f1786eaa9f60a8'))
  return { data, meta }
}

async function home(ctx) {
  const { data, meta } = await graph(caller, 'atlas', 'offer_desk', ctx)
  valid(meta.allowed_peers?.length === 1 && meta.allowed_peers[0] === productionPeer &&
    meta.actions?.agentTools?.[0] === 'verify_offers' && meta.llm_router?.base_url === ROUTER)
  return data
}

export async function loadTariff(signal){
  const ctx={active:signal,check:()=>signal.throwIfAborted()}
  return artifact(PEER+'/tariff.json',ctx)
}

export async function loadPeer(options) {
  const { ledger, origin = PEER } = options
  return within(options, async ctx => {
    requireThat(origin === PEER, 'origin', 'Peer origin blocked.')
    budget(ledger.loads < LIMITS.loads)
    ledger.loads++
    const local = await home(ctx)
    const links = await artifact(caller + '/links.json', ctx)
    const link = links?.networks?.atlas?.offer_audit
    valid(links?.version === 1 && link === productionPeer + '/offer_audit')
    // Loopback uses the same reviewed binding, rewritten to the local peer only.
    const target = new URL(new URL(link).pathname, PEER)
    const { data } = await graph(target.origin, target.pathname.slice(1), 'price_auditor', ctx)
    const peer = { ...data, description: data.metadata.description }
    Object.assign(ctx.state, { local, peer, remote: structuredClone(data) })
    return peer
  })
}

function streamValid(ok) {
  requireThat(ok, 'stream', 'Invalid or interrupted model stream. No answer verified.')
}
async function completion(response, ctx, tool) {
  streamValid(response.headers.get('content-type')?.split(';')[0].trim() === 'text/event-stream')
  let buffer = '', content = '', name = '', args = '', id = '', finish = null
  for await (const chunk of read(response, 131072, ctx)) {
    buffer += chunk
    let pos
    while ((pos = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, pos).trim()
      buffer = buffer.slice(pos + 1)
      if (!line || line.startsWith(':')) continue
      streamValid(line.startsWith('data:'))
      const payload = line.slice(5).trim()
      if (payload === '[DONE]') {
        streamValid(finish === (tool ? 'tool_calls' : 'stop'))
        if (!tool) {
          streamValid(!name && !args && !id && content)
          return content
        }
        let parsed
        try { parsed = JSON.parse(args) } catch {}
        requireThat(name === tool.name && /^[a-zA-Z0-9_-]{1,128}$/.test(id) &&
          parsed?.fixture === 'gpu600' && Object.keys(parsed).length === 1,
          'tool', 'Unexpected tool or invalid offer arguments.')
        return { id, type: 'function', function: { name, arguments: JSON.stringify(parsed) } }
      }
      let event
      try { event = JSON.parse(payload) } catch { streamValid(false) }
      streamValid(!event?.error && Array.isArray(event?.choices))
      if (event.choices.length === 0 && event.usage) continue
      const choice = event.choices[0]
      streamValid(!finish && event.choices.length === 1 && (choice?.index ?? 0) === 0)
      const delta = choice?.delta
      streamValid(delta && typeof delta === 'object' && !Array.isArray(delta) && delta.function_call == null)
      requireThat(!delta.refusal && choice.finish_reason !== 'content_filter', 'refusal', 'The model declined this request.')
      if (delta.content != null) {
        streamValid(typeof delta.content === 'string')
        content += delta.content
      }
      if (delta.tool_calls != null) {
        const call = delta.tool_calls[0]
        streamValid(tool && Array.isArray(delta.tool_calls) && delta.tool_calls.length === 1 &&
          call && (call.index ?? 0) === 0 && (call.type == null || call.type === 'function') &&
          (call.id == null || (!id && typeof call.id === 'string')) &&
          typeof (call.function?.name ?? '') === 'string' && typeof (call.function?.arguments ?? '') === 'string')
        id += call.id ?? ''
        name += call.function?.name ?? ''
        args += call.function?.arguments ?? ''
      }
      finish = choice.finish_reason
    }
  }
  streamValid(false)
}

const action = {
  name: 'website_verify_offers',
  description: 'Read the fixed GPU rate cards and calculate both totals and savings in USD cents.',
  parameters: { type: 'object', properties: { fixture: { type: 'string', enum: ['gpu600'] } },
    required: ['fixture'], additionalProperties: false },
  effect: 'read',
  handler({ fixture }) {
    valid(fixture === 'gpu600')
    const aCents = 60 * 600
    const bCents = 42 * 600 + 9600
    return { aCents, bCents, winner: aCents < bCents ? 'A' : aCents === bCents ? 'tie' : 'B',
      differenceCents: Math.abs(aCents - bCents) }
  }
}
const task = 'Which GPU plan costs less for 600 hours? Include one month of fees. Compare both plans in USD. Fixture gpu600. A: Aurora $0.60/hour, $0 fee. B: Orbit $0.42/hour, $96 fee.'

// The caller binds the same pinned network and read-only action used by API inference.
// Questions come from the immutable graph, never from a visitor-edited peer object.
export async function bindDevice({peer,ledger,signal,hours}){
  const state=attempts.get(ledger)
  valid(state && !state.busy && !state.bound && !signal?.aborted)
  valid(Number.isSafeInteger(hours) && hours>=1 && hours<=744)
  valid(peer ? state.peer===peer && hours===600 : !state.peer)
  state.bound=true
  const local=state.local??await home({active:signal,check:()=>signal?.throwIfAborted()})
  const [desk,calculator]=local.tools
  const network=peer?state.remote:local
  const delegate=peer?network.tools[0]:calculator
  valid(desk.tools.includes(peer?network.name:delegate.name) && desk.tools.includes(action.name))
  const partner=peer?network.metadata.browser_audit:null
  valid(!peer||partner?.fixture==='gpu600')
  return {
    partner,agent:delegate.name,
    verify(result){
      signal?.throwIfAborted()
      budget(ledger.actions===0)
      ledger.actions++
      const reference=hours===600?action.handler({fixture:'gpu600'}):{
        aCents:hours*60,bCents:hours*42+9600,winner:18*hours<9600?'A':'B',differenceCents:Math.abs(9600-18*hours)
      }
      valid(delegate.output_schema.required.every(field=>reference[field]===result[field]))
      return result
    }
  }
}

export async function runLive(options) {
  const { ledger, key, peer, model = MODELS[0], router = ROUTER, localOnly = false, onEvent } = options
  return within(options, async ctx => {
    requireThat(router === ROUTER && MODELS.includes(model), 'router', 'Select a permitted router and model.')
    requireThat(typeof key === 'string' && /^[!-~]{1,512}$/.test(key.trim()), 'key', 'Provide a valid OpenAI API key.')
    budget(!ledger.calls && !ledger.actions && !ledger.input && !ledger.output)
    valid(localOnly === true || (localOnly === false && peer && ctx.state.peer === peer))
    const local = ctx.state.local ?? await home(ctx)
    const [desk, calculator] = local.tools
    const delegate = localOnly ? calculator : ctx.state.remote.tools[0]
    const name = localOnly ? calculator.name : ctx.state.remote.name
    valid(desk.tools.includes(name) && desk.tools.includes(action.name) && !delegate.tools.length)
    const trace = []
    function record(text) {
      trace.push(text)
      onEvent?.(text)
      ctx.check()
    }
    async function modelStep(messages, tool) {
      const body = { model, messages, max_tokens: 256, stream: true }
      if (tool) {
        const { name, description, parameters } = tool
        body.tools = [{ type: 'function', function: { name, description, parameters } }]
        body.tool_choice = { type: 'function', function: { name } }
        body.parallel_tool_calls = false
      } else {
        body.response_format = { type: 'json_schema', json_schema: {
          name: 'offer_totals', strict: true, schema: delegate.output_schema
        } }
      }
      // Bound input by UTF-8 bytes plus 1,024 units of framing allowance.
      // Charge the full reservation, including on ambiguous transport failures.
      budget(ledger.calls < LIMITS.calls && bytes(body).length <= 3072 &&
        ledger.input + 4096 <= LIMITS.input && ledger.output + 256 <= LIMITS.output)
      ctx.check()
      ledger.calls++
      ledger.input += 4096
      ledger.output += 256
      const result = await request(router + '/chat/completions', ctx, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key.trim() },
        body: JSON.stringify(body)
      })
      const reply = await completion(result, ctx, tool)
      requireThat(!tool || !reply.id.includes(key.trim()), 'tool', 'Unsafe tool identifier.')
      return reply
    }

    record('Approved ' + model + ' at ' + router + '.')
    const messages = [{ role: 'system', content: desk.instructions }, { role: 'user', content: task }]
    const proposal = await modelStep(messages, action)
    ctx.check()
    budget(ledger.actions < LIMITS.actions)
    ledger.actions++
    const receipt = action.handler(JSON.parse(proposal.function.arguments))
    record('Read-only action checked gpu600. Aurora $360, Orbit $348.')
    messages.push({ role: 'assistant', content: null, tool_calls: [proposal] },
      { role: 'tool', tool_call_id: proposal.id, content: JSON.stringify(receipt) })
    const call = await modelStep(messages, { name, ...delegate.function })
    record('Delegated ' + JSON.parse(call.function.arguments).fixture + ' to ' + name + '.')
    // The child sees the public fixture only. No caller history, action output
    // or private context enters its independent calculation.
    const answer = await modelStep([{ role: 'system', content: delegate.instructions }, { role: 'user', content: task }])
    let result
    try { result = JSON.parse(answer) } catch {}
    requireThat(result && Object.keys(result).length === Object.keys(receipt).length &&
      Object.entries(receipt).every(([k, v]) => result[k] === v), 'answer',
      'The delegated answer did not match the local check. No result verified.')
    record('Both totals, winner and difference agree.')
    return { ...receipt, pass: true, trace }
  })
}
