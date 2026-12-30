// Pure ES module shared by the offline experiment and the browser.
export const version = 'atlas-sim-1'
export const families = ['calculation','research','discovery']
export const routes = ['fast','careful','pair']
const names = {
  calculation:['Quick quote','Rate desk','Checked quote','Normalizer','Calculator'],
  research:['First match','Archive desk','Checked source','Indexer','Fact checker'],
  discovery:['First service','Policy desk','Checked service','Resolver','Policy checker']
}
const money = n => '$' + (n/100).toFixed(2).replace(/\.00$/,'')
const valid = v => Number.isSafeInteger(v) && v >= 0

export function score(family,key,out) {
  if (!key || !out) return false
  if (family==='calculation') return Array.isArray(out.totals) && out.totals.length===2 &&
    [0,1].every(i=>valid(out.totals[i]) && out.totals[i]===key.totals?.[i]) &&
    valid(out.gap) && key.gap===out.gap && typeof out.winner==='string' && out.winner===key.winner
  if (family==='research') return typeof out.claim==='string' && key.claim===out.claim &&
    Array.isArray(out.evidence) && out.evidence.length===1 && typeof out.evidence[0]==='string' &&
    out.evidence[0]===key.evidence?.[0]
  return family==='discovery' && typeof out.id==='string' && out.id===key.id
}

// Fast reads canonical fields. Careful also parses alternative units or case.
// The pair canonicalizes legacy aliases and validates the handoff before step two.
export function run(family,input,id) {
  const trace=[], pair=id==='pair', careful=id!=='fast'
  let calls=1
  const fail=(message,status='malformed')=>({status,calls,trace:[...trace,message]})
  const done=(output,answer)=>({calls,output,answer,trace:[...trace,answer]})
  if (!routes.includes(id) || !input) return fail('Unknown input or route.')
  if (family==='calculation') {
    const {offers,hours}=input
    if (!valid(hours) || offers?.length!==2 || !offers.every(o=>o?.currency==='USD' && valid(o.fee)))
      return fail('Expected two USD offers with complete fees and hours.')
    const rates=offers.map(o=>o.rate ?? (careful && valid(o.day) ? o.day/24 :
      pair && valid(o.block) ? o.block/10 : null))
    if (!rates.every(valid)) return fail('Cannot extract both hourly prices.','missing')
    trace.push('USD cents per hour · '+rates.join(' and '))
    if (pair) calls++
    const totals=rates.map((r,i)=>hours*r+offers[i].fee)
    if (!totals.every(valid)) return fail('Invalid price total.')
    offers.forEach((o,i)=>trace.push(o.name+' · '+hours+' × '+money(rates[i])+' + '+money(o.fee)+' = '+money(totals[i])))
    if (careful) calls++
    const gap=Math.abs(totals[0]-totals[1]), winner=gap===0?'Tie':offers[Number(totals[0]>totals[1])].name
    return done({totals,winner,gap},gap ? winner+' costs '+money(gap)+' less.' : 'Both offers cost the same.')
  }
  if (!Array.isArray(input.records) || !input.records.every(r=>r && typeof r.id==='string' && typeof r.topic==='string'))
    return fail('A source record is malformed.')
  const records=input.records.map(r=>({...r,topic:careful?r.topic.toLowerCase():r.topic}))
  if (pair) {
    for (const r of records) r.topic=({retention:'archive',digest:'summarize'})[r.topic]??r.topic
    if (records.some(r=>typeof r.allowed!=='boolean')) return fail('Missing policy field.')
    calls++
  }
  const matches=records.filter(r=>r.topic===input.topic)
  trace.push(matches.length+' matching records for '+input.topic+'.')
  if (careful) calls++
  const chosen=matches.find(r=>r.allowed===true && (family==='research'?
    r.days===input.days : r.region===input.region))
  if (!chosen) return fail('No qualifying record found.','missing')
  if (family==='research') return done({claim:chosen.days+' days',evidence:[chosen.id]},
    chosen.id+' confirms a '+chosen.days+'-day archive.')
  return done({id:chosen.id},chosen.id+' permits '+chosen.topic+' in '+chosen.region+'.')
}

function interval(w,n) {
  if (!n) return [0,1]
  const z=1.96,p=w/n,d=1+z*z/n,m=(p+z*z/(2*n))/d,h=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d
  return [Math.max(0,m-h),Math.min(1,m+h)]
}
export const gate=(w,n)=>valid(w)&&valid(n)&&n>=5&&w<=n&&interval(w,n)[0]>=.5
export const dominates=(a,b)=>a.p>=b.p && a.calls<=b.calls && (a.p>b.p || a.calls<b.calls)
export function rank(rows,priority) {
  const best=Math.max(...rows.map(r=>r.p))
  const cost=r=>r.expected??r.calls
  return rows.filter(r=>priority!=='balanced'||best-r.p<=.0500000001)
    .sort((a,b)=>(priority==='quality'?b.p-a.p:cost(a)-cost(b))||b.n-a.n||a.id.localeCompare(b.id))[0]
}

export const slot=(task,t)=>2*families.indexOf(task)+Number(t.complex)
export function predict(model,task,t,id,cap) {
  const m=model[slot(task,t)][id]
  return cap<routes.indexOf(id)+1 ? {p:0,expected:0} : {p:m.p,expected:m.expected}
}
export const nominate=(policy,k,cap)=>routes[Math.min(Number(policy.genes[k]),cap-1)]
const pct=p=>Math.round(p*100)+'%'
// An in-memory receipt ties a completed probe to the actual calibration pool.
const receipts=new WeakMap()

export function decide(study,options={}) {
  const {task='calculation',priority='balanced',budget=4,spent=0,limited=false,probe:trial,
    method='esp',probes=true}=options
  const t=study.tasks[task],k=slot(task,t)
  const permitted=study.version===version && options.mode!=='live' && valid(budget) && budget<=6 && valid(spent)
  const remaining=permitted?Math.max(0,budget-spent):0
  const policies=study.frontiers[method==='single'?'single':'esp']
  const chosen=method==='fixed'?study.fixed[task]:method==='random'?options.random:null
  const ref=study.reserve[k]
  const candidates=routes.map((id,i)=>{
    const calls=i+1, pair=id==='pair', labels=names[task],label=labels[i]
    const supporters=policies.filter(p=>nominate(p,k,remaining)===id)
    const nominated=chosen?chosen===id:method==='direct'||supporters.length>0
    const evidence=study.validation[k][id]
    let {wins,n}=limited?evidence.limited:evidence
    if (trial && receipts.get(trial)===ref && trial.id===id && trial.caseId===ref.caseId && valid(trial.calls) && trial.calls>0 &&
        trial.calls<=spent && trial.calls<=calls && limited) {
      n++
      if (trial.ok===true) wins++
    }
    const [low,high]=interval(wins,n)
    const {p,expected}=predict(study.model,task,t,id,6)
    let reason=''
    if (calls>remaining) reason='Needs '+calls+' calls with '+remaining+' left.'
    else if (pair && (method==='single'||limited||evidence.components?.length!==2||!evidence.components.every(c=>gate(c.wins,c.n))))
      reason='The two steps and their handoff need independent support.'
    else if (pair && !(evidence.advantage>=.05-1e-10))
      reason='The pair gained less than five points on matched cases.'
    const mayProbe=!reason && !gate(wins,n) && probes && !trial && gate(wins+1,n+1) &&
      calls*2<=remaining && (chosen||method==='direct'||supporters.some(p=>p.threshold<=wins/n))
    if (!reason && !gate(wins,n)) reason=n<5?'Only '+n+' of 5 required observations.':'Wilson lower bound below 50%.'
    return {id,label,calls,steps:pair?labels.slice(3):[label],wins,n,low,high,p,expected,eligible:!reason,nominated,
      mayProbe:Boolean(mayProbe),reason:reason||(nominated?'Cleared the evidence and budget checks.':'Eligible for manual selection.')}
  })
  const allowed=candidates.filter(c=>c.eligible)
  for (const c of candidates) c.frontier=c.eligible&&!allowed.some(other=>dominates(other,c))
  const winner=rank(allowed.filter(c=>c.nominated),priority)
  const probeRoute=!winner && rank(candidates.filter(c=>c.nominated&&c.mayProbe),priority)
  const probe=probeRoute?{id:probeRoute.id,calls:probeRoute.calls,needed:2*probeRoute.calls}:null
  const why={economy:'Lowest expected call count',quality:'Highest predicted pass rate',balanced:'Lowest expected cost within five points of the best prediction'}
  const reason=winner?(method==='esp'?'Among ESP nominees · ':'')+why[priority]+' · '+pct(winner.p)+' predicted, '+winner.calls+' call'+(winner.calls===1?'':'s')+' reserved.':
    probe?'One more checked case could unlock a route.':'No nominated route clears both the budget and the evidence checks.'
  return {recommended:winner?.id??null,remaining,candidates,probe,reason}
}

export function probe(study,options={}) {
  const {probe}=decide(study,options)
  if (!probe) return null
  const task=options.task??'calculation', ref=study.reserve[slot(task,study.tasks[task])]
  const r=run(task,ref.input,probe.id)
  const receipt=Object.freeze({id:probe.id,calls:r.calls,caseId:ref.caseId,ok:score(task,ref.key,r.output)})
  receipts.set(receipt,ref)
  return receipt
}

export function execute(study,options,id) {
  const decision=decide(study,options)
  if (!decision.candidates.some(c=>c.id===id&&c.eligible))
    return {id,ok:false,status:'blocked',calls:0,answer:'Route blocked.',trace:[]}
  const task=options.task??'calculation',t=study.tasks[task],r=run(task,t.input,id)
  const ok=score(task,t.key,r.output)
  return {id,ok,calls:r.calls,status:ok?'verified':r.status??'incorrect',answer:r.answer??'No answer.',
    trace:[...r.trace,ok?'Matched the locked answer.':'Verification failed.']}
}
