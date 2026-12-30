import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gate, dominates, decide, execute, probe, score, run, rank} from '../site/engine.mjs'
import {build, tinyCheck} from '../research.mjs'

const study = build()
test('split groups never appear across partitions or expose answers to routes',()=>{
  const groups=Object.values(study.groups).flat()
  assert.equal(groups.length,new Set(groups).size)
  for (const {input} of Object.values(study.tasks)) assert.equal('key' in input,false)
})
test('seeded training through paired evaluation is repeatable',()=>{
  assert.deepEqual(build(),study)
  assert.equal(study.results.length,30)
  for(const r of study.results) {
    assert.ok(r.wins<=r.runs && r.runs<=r.n && r.calls>=r.runs)
    assert.equal(r.n-r.wins,Object.values(r.failures).reduce((a,b)=>a+b,0))
    assert.ok(r.ci[0]<=r.delta && r.delta<=r.ci[1])
  }
})
test('cost and accuracy must both be no worse with a strict advantage',()=>{
  const a={calls:1,p:.7}
  assert.ok(dominates(a,{calls:2,p:.7}))
  assert.ok(!dominates(a,a))
  assert.ok(!dominates(a,{calls:2,p:.8}))
  assert.deepEqual(tinyCheck().search,tinyCheck().exact)
})
test('95% Wilson and minimum sample size both constrain eligibility',()=>{
  assert.equal(gate(4,4),false)
  assert.equal(gate(4,5),false)
  assert.equal(gate(5,5),true)
  assert.equal(gate(8,10),false)
  assert.equal(gate(9,10),true)
})
test('ties use support, then ID. Balanced includes a five point boundary',()=>{
  const rows=[{id:'e',p:.95,n:8,calls:3},{id:'f',p:.90,n:6,calls:1},{id:'d',p:.9,n:6,calls:1},{id:'a',p:.9,n:5,calls:1}]
  assert.equal(rank(rows,'balanced').id,'d')
  assert.equal(rank(rows,'quality').id,'e')
})
test('probe needs a reservation for a run and cannot be repeated',()=>{
  const opts={task:'calculation',limited:true,budget:1}
  assert.equal(decide(study,opts).recommended,null)
  assert.equal(probe(study,opts),null)
  opts.budget=4
  const p=probe(study,opts)
  assert.ok(p.ok)
  opts.probe=p
  opts.spent=p.calls
  assert.equal(probe(study,opts),null)
  assert.equal(decide(study,opts).recommended,p.id)
  assert.equal(execute(study,opts,p.id).ok,true)
  assert.equal(execute(study,{...opts,spent:4},p.id).status,'blocked')
})
test('invalid budgets, simulated confidence in live mode and unsafe overrides are blocked',()=>{
  for(const opts of [{budget:2},{budget:-1},{budget:NaN},{budget:Infinity},{spent:-1},{mode:'live'}])
    assert.equal(execute(study,opts,'pair').status,'blocked')
})
test('integer totals, cheaper plan, difference and ties must all match',()=>{
  const key={totals:[36000,34800],winner:'Orbit',gap:1200}
  assert.ok(score('calculation',key,key))
  assert.ok(!score('calculation',key,{...key,gap:12}))
  assert.ok(!score('calculation',key,{...key,winner:'Aurora'}))
  const input=structuredClone(study.tasks.calculation.input)
  input.offers[1].fee=10800
  assert.equal(run('calculation',input,'pair').output.winner,'Tie')
  delete input.offers[1].currency
  const r=run('calculation',input,'pair')
  assert.equal(r.calls,1)
  assert.equal(r.status,'malformed')
})
test('research requires the exact supporting IDs and claim. Discovery checks the locked ID',()=>{
  const key={claim:'30 days',evidence:['B']}
  assert.ok(score('research',key,key))
  assert.ok(!score('research',key,{claim:'30 days',evidence:['A']}))
  assert.ok(!score('research',key,{claim:'60 days',evidence:['B']}))
  assert.ok(!score('discovery',{id:'A'},{id:'B'}))
  for(const family of Object.keys(study.tasks)) {
    assert.ok(!score(family,null,null))
    assert.ok(!score(family,key,null))
    const pick=decide(study,{task:family}).recommended
    assert.ok(execute(study,{task:family},pick).ok)
  }
})

test('a supported pair still needs a five-point matched advantage and support at every step',()=>{
  const s=structuredClone(study),e=s.validation[1].pair
  e.advantage=.049
  assert.equal(execute(s,{},'pair').status,'blocked')
  e.advantage=.05
  assert.equal(execute(s,{},'pair').status,'verified')
  e.components[0]={n:4,wins:4}
  assert.equal(execute(s,{},'pair').status,'blocked')
  e.components=[]
  assert.equal(execute(s,{},'pair').status,'blocked')
})
test('insufficient or failed independent probes cannot qualify a route',()=>{
  const opts={task:'research',limited:true,budget:2}
  const trial=probe(study,opts)
  assert.equal(trial.ok,false)
  const updated={...opts,probe:trial,spent:trial.calls}
  assert.equal(decide(study,updated).recommended,null)
  assert.equal(probe(study,updated),null)
  assert.equal(decide(study,{...updated,probe:{...trial,ok:true}}).recommended,null)
  assert.equal(decide(study,{...updated,probe:{...trial,ok:true,caseId:'wrong'}}).recommended,null)
})
test('an eligible comparison remains manually available but only nominated routes are ranked',()=>{
  const s=structuredClone(study)
  s.frontiers.esp=[]
  assert.equal(decide(s,{}).recommended,null)
  assert.equal(execute(s,{},'fast').ok,true)
  s.version='other'
  assert.equal(execute(s,{},'fast').ok,false)
})
test('preview keys for both documents and services are independent of altered input',()=>{
  const s=structuredClone(study)
  for(const task of ['research','discovery']) {
    const t=s.tasks[task]
    const record=t.input.records.find(r=>r.allowed)
    record.id='wrong'
    const result=execute(s,{task},'careful')
    assert.equal(result.status,'incorrect')
  }
})

