import { parseGoal, decide } from './decision.mjs'
import { cities, findCity } from './services.mjs'
import { offer } from './live.mjs'
import { ORIGIN } from './interop.mjs'

const storageKey = 'atlas.agents.v1'
const labels = {gpu:'GPU adviser', events:'Event scout', resources:'Resource guide', weather:'Weather scout'}

export function createAgent(name, task, hours = 600, city = 'Bengaluru') {
  if (typeof name !== 'string' || !/^[\p{L}\p{N}][\p{L}\p{N} .'-]{0,39}$/u.test(name.trim()))
    throw Error('Use a short name with letters, numbers or spaces (up to 40 characters).')
  if (typeof task !== 'string' || !Object.hasOwn(labels,task)) throw Error('Choose a supported task.')
  if (task === 'gpu' && (!Number.isInteger(hours) || hours < 1 || hours > 744))
    throw Error('Enter 1 to 744 whole GPU hours.')
  if (task === 'weather' && !cities.includes(city)) throw Error('Choose one supported city.')
  const request = {
    gpu: `Compare plans for ${hours} GPU hours`,
    events: 'Find events',
    resources: 'Find resources',
    weather: `Check weather in ${city}`
  }[task]
  return {name:name.trim(),task,request}
}

export function generateAgent(text) {
  const {task,hours} = parseGoal(text)
  return createAgent(labels[task],task,hours,findCity(text.replace(/\s+/g,' ')) ?? 'Bengaluru')
}

function validate(value) {
  if (!value || typeof value !== 'object' || Object.keys(value).length !== 3 ||
      !['name','task','request'].every(k=>Object.hasOwn(value,k) && typeof value[k] === 'string'))
    throw Error('Expected exactly three text fields — name, task and request.')
  const {name,task,request} = value
  const parsed = parseGoal(request)
  const agent = createAgent(name,task,parsed.hours,findCity(request) ?? 'Bengaluru')
  if (agent.request !== request || parsed.task !== task)
    throw Error('Use an exported request matching the selected task.')
  return agent
}

function schema(properties) {
  return {type:'object',properties,required:Object.keys(properties),additionalProperties:false}
}

function invocation(agent) {
  return agent.task === 'gpu'
    ? {fixture:'gpu'+parseGoal(agent.request).hours}
    : {request:agent.request}
}

export function exportNetwork(value) {
  const agent = validate(value)
  const gpu = agent.task === 'gpu'
  const action = gpu ? 'website_verify_offers' : 'website_plan_read'
  const front = agent.task+'_desk'
  const description = gpu ? 'Compare two fictional monthly GPU bills in USD cents.' :
    'Plan a '+agent.task+' lookup. Return the destination and require consent before any read.'
  const [key,input] = Object.entries(invocation(agent))[0]
  const parameters = schema({[key]:{type:'string',enum:[input]}})
  const output_schema = gpu ? schema({
    aCents:{type:'integer'},bCents:{type:'integer'},winner:{type:'string',enum:['A','B','tie']},differenceCents:{type:'integer'}
  }) : schema({request:{type:'string'},host:{type:'string'},requiresConsent:{type:'boolean',enum:[true]}})
  return {
    name:'atlas_'+agent.task, front_man:front,
    metadata:{description,atlas:agent},
    tools:[{
      name:front, function:{description,parameters},output_schema,
      instructions:'Call '+action+' once with '+JSON.stringify({[key]:input})+'. Return only its result. Stop if unavailable.',
      tools:[action], max_steps:2,
      allow:{to_downstream:{sly_data:false},to_upstream:{sly_data:false},from_downstream:{sly_data:false}}
    },{name:action,toolbox:action,function:{description,parameters},output_schema}]
  }
}

// Compare the complete graph to a freshly built allowlisted graph. Object key order is irrelevant.
function matches(value,expected) {
  if (value === expected) return true
  if (!value || !expected || typeof value !== 'object' || typeof expected !== 'object' ||
      Array.isArray(value) !== Array.isArray(expected)) return false
  const keys = Object.keys(expected)
  return keys.length === Object.keys(value).length &&
    keys.every(key=>Object.hasOwn(value,key) && matches(value[key],expected[key]))
}

function checkedNetwork(graph) {
  const trusted = exportNetwork(graph?.metadata?.atlas)
  if (!matches(graph,trusted)) throw Error('Network changed. Import an unmodified Atlas network.')
  return trusted
}

export function importAgent(raw) {
  if (typeof raw !== 'string' || raw.length > 8192) throw Error('Use up to 8,192 characters of network JSON.')
  let value
  try { value = JSON.parse(raw) } catch { throw Error('Paste one valid JSON object.') }
  if (value?.tools) return checkedNetwork(value).metadata.atlas
  return validate(value)
}

export function previewNetwork(graph,args) {
  const network = checkedNetwork(graph)
  const agent = network.metadata.atlas
  const input = invocation(agent)
  if (!matches(args,input)) throw Error('The arguments must match the exported request exactly.')
  const [action] = network.tools[0].tools
  const path = [network.front_man,action]
  if (action === 'website_verify_offers') return {path,output:offer(Number(input.fixture.slice(3)))}
  if (action === 'website_plan_read') {
    const host = agent.task === 'weather' ? 'api.open-meteo.com' : new URL(ORIGIN).host
    return {path,output:{request:input.request,host,requiresConsent:true}}
  }
  throw Error('Unsupported preview action.')
}

export function testAgent(value,limit = {}) {
  const graph = exportNetwork(value)
  const {path,output} = previewNetwork(graph,invocation(graph.metadata.atlas))
  const trace = path.join(' → ')+' · '
  if (output.requiresConsent) return trace+output.request+' via '+output.host+'. Consent required. No data fetched.'
  const {aCents,bCents} = output
  return trace+`Aurora $${(aCents/100).toFixed(2)} · Orbit $${(bCents/100).toFixed(2)} · `+
    decide(output,limit.cap,limit.strict).answer
}

export function readAgents(storage) {
  try {
    const raw = (storage ?? globalThis.localStorage).getItem(storageKey)
    if (!raw || raw.length > 16384) return []
    const items = JSON.parse(raw)
    if (!Array.isArray(items) || items.length > 12) return []
    return items.map(validate)
  } catch { return [] }
}

function writeAgents(items,storage) {
  if (items.length > 12) throw Error('Remove an agent before saving more than 12.')
  try { (storage ?? globalThis.localStorage).setItem(storageKey,JSON.stringify(items)) }
  catch { throw Error('Browser storage unavailable. Export the configuration to keep it.') }
}
export function removeAgent(name,storage) {
  writeAgents(readAgents(storage).filter(item=>item.name !== name),storage)
}
export function saveAgent(value,storage) {
  const agent = validate(value)
  const others = readAgents(storage).filter(item=>item.name !== agent.name)
  writeAgents([...others,agent],storage)
}

export function mountBuilder(element,onChange = ()=>{}) {
  element.innerHTML = `
    <style>
      .atlas-builder{color-scheme:light;background:#fffdf6;color:#153e39;border:1px solid #c9d9ce;border-radius:18px;padding:clamp(14px,3vw,24px);display:grid;gap:12px;min-width:0;font:15px/1.5 system-ui}
      .atlas-builder :is(label,details){display:grid;gap:5px;min-width:0;font-weight:600}
      .atlas-builder :is(input,select,textarea,button){background:white;color:#143e39;border:1px solid #a5c0b7;border-radius:9px;padding:10px;font:inherit;min-width:0;max-width:100%;height:auto}
      .atlas-builder :is(input,select,textarea){width:100%;font-weight:400}
      .atlas-builder button,.atlas-builder summary{cursor:pointer}
      .atlas-builder button:hover{background:#d7f0e7;color:#12332d}
      .atlas-builder button.primary{background:#116459;color:white}
      .atlas-builder button:disabled{cursor:default;opacity:.55}
      .atlas-builder,.atlas-builder *{box-sizing:border-box}
      .atlas-builder .build-line{display:flex;gap:8px;align-items:end;flex-wrap:wrap}
      .atlas-builder .build-line label{flex:1 1 140px}
      .atlas-builder [hidden]{display:none}
      .atlas-builder output{overflow-wrap:anywhere;background:#ecf5ef;border-radius:8px;padding:10px}
      .atlas-builder small{color:#466159}
      .atlas-builder .build-item{display:flex;align-items:center;gap:8px;border-top:1px solid #c9d9ce;padding-top:8px;margin-top:8px;flex-wrap:wrap}
      .atlas-builder .build-item span{flex:1 1 130px;overflow-wrap:anywhere}
    </style>
    <div class="atlas-builder">
      <strong>Build an agent</strong>
      <div class="build-line">
        <label>Describe a task<input name="goal" maxlength="256" autocomplete="off" placeholder="Compare plans for 600 GPU hours"></label>
        <button type="button" data-op="generate">Generate</button>
      </div>
      <small>Run one action offline. Compare fictional bills or preview a service destination. Keep private details out of agent names.</small>
      <div class="build-line">
        <label>Agent name<input name="name" maxlength="40" autocomplete="off"></label>
        <label>Task<select name="task"></select></label>
        <label>GPU hours<input name="hours" type="number" min="1" max="744" value="600"></label>
        <label>City<select name="city"></select></label>
      </div>
      <output aria-live="polite"></output>
      <small data-private hidden>Price limit applied to local tests only. Saved and exported agents have no limit. Add it again before running on the map.</small>
      <div class="build-line">
        <button type="button" data-op="test">Test locally</button>
        <button type="button" class="primary" data-op="save">Save agent</button>
      </div>
      <details><summary>Import or export network JSON</summary>
        <label>Network definition<textarea rows="5" maxlength="8192" spellcheck="false"></textarea></label>
        <div class="build-line">
          <button type="button" data-op="import">Import JSON</button>
          <button type="button" data-op="export">Export JSON</button>
          <button type="button" data-op="download">Download .network.json</button>
        </div>
      </details>
      <small>Saved in this browser only. Saving the same name updates that agent. Select a saved agent on the map to run it.</small>
      <div data-list></div>
    </div>`
  const get = selector=>element.querySelector(selector)
  const [goal,name,task,hours,city] = element.querySelectorAll('[name]')
  for (const [value,label] of Object.entries(labels)) task.add(new Option(label,value))
  for (const place of cities) city.add(new Option(place,place))
  const output = get('output')
  const json = get('textarea')
  const notice = get('[data-private]')
  let privateLimit = {}
  function lockDraft(locked) {
    for (const op of ['test','save','export','download']) get('[data-op='+op+']').disabled = locked
  }
  const draft = ()=>createAgent(name.value,task.value,hours.valueAsNumber,city.value)
  function attempt(action) {
    try { output.textContent = action() }
    catch (error) { output.textContent = error.message }
  }
  function preview() {
    hours.parentElement.hidden = task.value !== 'gpu'
    city.parentElement.hidden = task.value !== 'weather'
    if (task.value !== 'gpu') privateLimit = {}
    notice.hidden = privateLimit.cap == null
    lockDraft(false)
    attempt(()=>draft().request)
  }
  function load(agent,limit = {}) {
    privateLimit = limit
    goal.value = ''
    name.value = agent.name
    task.value = agent.task
    hours.value = parseGoal(agent.request).hours ?? 600
    city.value = findCity(agent.request) ?? 'Bengaluru'
    preview()
    return agent.request
  }
  function refresh() {
    const list = get('[data-list]')
    list.replaceChildren()
    for (const agent of readAgents()) {
      const row = document.createElement('div')
      row.className = 'build-item'
      const title = document.createElement('span')
      title.textContent = agent.name+' · '+agent.request
      row.append(title)
      for (const label of ['Edit','Remove']) {
        const button = document.createElement('button')
        button.type = 'button'
        button.textContent = label
        button.onclick = ()=>attempt(()=>{
          if (label === 'Edit') return load(agent)
          removeAgent(agent.name)
          refresh()
          onChange()
          return 'Removed '+agent.name
        })
        row.append(button)
      }
      list.append(row)
    }
  }
  const operations = {
    generate:()=>{
      const text = goal.value.trim() || goal.placeholder
      lockDraft(true)
      return load(generateAgent(text),parseGoal(text))
    },
    test:()=>testAgent(draft(),privateLimit),
    save:()=>{
      const agent = draft()
      saveAgent(agent)
      refresh()
      onChange()
      return 'Saved '+agent.name+' · '+agent.request
    },
    import:()=>{
      lockDraft(true)
      return load(importAgent(json.value))
    },
    export:()=>{
      json.value = JSON.stringify(exportNetwork(draft()),null,2)
      json.select()
      return 'Network selected. Copy it to reuse in another browser.'
    },
    download:()=>{
      const graph = exportNetwork(draft())
      json.value = JSON.stringify(graph,null,2)
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([json.value],{type:'application/json'}))
      link.download = graph.name+'.network.json'
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),1000)
      return 'Prepared '+link.download
    }
  }
  for (const button of element.querySelectorAll('[data-op]'))
    button.onclick = ()=>attempt(operations[button.dataset.op])
  goal.oninput = ()=>{
    if (!goal.value.trim()) return preview()
    lockDraft(true)
    output.textContent = 'Choose Generate to update the draft.'
  }
  for (const input of [name,task,hours,city]) input.oninput = ()=>{
    if (goal.value.trim()) return
    preview()
  }
  load(createAgent(labels.gpu,'gpu'))
  refresh()
}

