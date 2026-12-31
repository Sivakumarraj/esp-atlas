import { parseGoal } from './decision.mjs'
import { cities, findCity } from './services.mjs'
import { offer } from './live.mjs'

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
  return createAgent(labels[task],task,hours,findCity(text) ?? 'Bengaluru')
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

export function importAgent(raw) {
  if (raw.length > 1024) throw Error('Configuration exceeds 1,024 characters.')
  let value
  try { value = JSON.parse(raw) } catch { throw Error('Paste one valid JSON object.') }
  return validate(value)
}

export function testAgent(value) {
  const {request,task} = validate(value)
  if (task !== 'gpu') return `Local routing check passed. ${labels[task]} → ${request}. No data fetched.`
  const {aCents,bCents} = offer(parseGoal(request).hours)
  return `Local quote · Aurora $${(aCents/100).toFixed(2)} · Orbit $${(bCents/100).toFixed(2)}`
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
        <label>Describe a task<input name="goal" maxlength="300" autocomplete="off" placeholder="Compare plans for 600 GPU hours"></label>
        <button type="button" data-op="generate">Generate</button>
      </div>
      <small>Local templates keep only the task, GPU hours or city. Keep keys and private details out of names and descriptions.</small>
      <div class="build-line">
        <label>Agent name<input name="name" maxlength="40" autocomplete="off"></label>
        <label>Task<select name="task"></select></label>
        <label>GPU hours<input name="hours" type="number" min="1" max="744" value="600"></label>
        <label>City<select name="city"></select></label>
      </div>
      <output aria-live="polite"></output>
      <div class="build-line">
        <button type="button" data-op="test">Test locally</button>
        <button type="button" class="primary" data-op="save">Save agent</button>
      </div>
      <details><summary>Import or export JSON</summary>
        <label>Configuration<textarea rows="5" maxlength="1024" spellcheck="false"></textarea></label>
        <div class="build-line">
          <button type="button" data-op="import">Import JSON</button>
          <button type="button" data-op="export">Export JSON</button>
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
  const draft = ()=>createAgent(name.value,task.value,hours.valueAsNumber,city.value)
  function attempt(action) {
    try { output.textContent = action() }
    catch (error) { output.textContent = error.message }
  }
  function preview() {
    hours.parentElement.hidden = task.value !== 'gpu'
    city.parentElement.hidden = task.value !== 'weather'
    attempt(()=>draft().request)
  }
  function load(agent) {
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
    generate:()=>load(generateAgent(goal.value.trim() || goal.placeholder)),
    test:()=>testAgent(draft()),
    save:()=>{
      const agent = draft()
      saveAgent(agent)
      refresh()
      onChange()
      return 'Saved '+agent.name+' · '+agent.request
    },
    import:()=>load(importAgent(json.value)),
    export:()=>{
      json.value = JSON.stringify(validate(draft()),null,2)
      json.select()
      return 'Configuration selected. Copy it to reuse in another browser.'
    }
  }
  for (const button of element.querySelectorAll('[data-op]'))
    button.onclick = ()=>attempt(operations[button.dataset.op])
  for (const input of [name,task,hours,city]) input.oninput = preview
  load(createAgent(labels.gpu,'gpu'))
  refresh()
}

