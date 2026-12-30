import {writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {families,routes,version,run,score,dominates,decide,probe,execute,slot,predict,nominate,gate} from './site/engine.mjs'

const seeds={groups:817,train:51,validation:912,reserve:1024,test:29,search:804,random:238,bootstrap:729}
const counts={train:48,validation:40,reserve:1,test:48}
const protocol={seeds,counts,scorer:version,minimum:5,lower:.50,z:1.96,margin:.05,
  budgets:[1,2,3,4,5,6],probeLimit:1,retries:0,population:48,generations:32,
  bootstrap:1000,latency:'Synthetic milliseconds per issued call',msPerCall:100}
function rng(seed) {
  let s=seed>>>0
  return ()=>((s=(Math.imul(1664525,s)+1013904223)>>>0)/4294967296)
}
const sum=xs=>xs.reduce((a,b)=>a+b,0)
const mean=xs=>sum(xs)/xs.length
const mapping=(keys,fn)=>Object.fromEntries(keys.map((v,i)=>[v,fn(v,i)]))
const range=n=>Array.from({length:n},(_,i)=>i)

function partition() {
  const r=rng(seeds.groups),n=sum(Object.values(counts)),groups=mapping(Object.keys(counts),()=>[])
  for (const f of families) {
    const ids=range(n).map(i=>f+'-'+i)
    for(let i=n-1;i>0;i--) {
      const j=Math.floor(r()*(i+1))
      ;[ids[i],ids[j]]=[ids[j],ids[i]]
    }
    for(const [name,size] of Object.entries(counts)) groups[name].push(...ids.splice(0,size))
  }
  return groups
}

// A source is a synthetic catalog with two related requests, one more complex.
// Keys are derived from latent facts before changing units, order or record format.
function fixture(family,group,complex,r,preview=false) {
  const chance=preview?0:r()
  const format=chance<.025 && !preview?'broken':chance<.045 && !preview?'missing':
    complex && chance>.895?'legacy':complex && chance>.735?'variant':'plain'
  const number=()=>Math.floor(100*r()),prefix=preview?'':group+'-'
  const base={group,complex,capabilities:[family,complex?'normalize':'read']}
  if(family==='calculation') {
    const hours=preview?600:100+10*number()
    const prices=preview?[60,42]:[20+number(),20+number()]
    const names=preview?['Aurora','Orbit']:[prefix+'A',prefix+'B']
    const fees=[0,complex?(preview?9600:number()*100):0]
    if(!preview && number()<8) {
      fees[1]=0
      prices[1]=prices[0]
    }
    const totals=prices.map((rate,i)=>rate*hours+fees[i])
    const key={totals,winner:totals[0]===totals[1]?'Tie':names[totals[0]<totals[1]?0:1],gap:Math.abs(totals[0]-totals[1])}
    const offers=prices.map((rate,i)=>({name:names[i],fee:fees[i],currency:'USD',rate}))
    if(format==='broken') delete offers[1].currency
    if(format!=='plain') delete offers[1].rate
    if(format==='variant') offers[1].day=prices[1]*24
    if(format==='legacy') offers[1].block=prices[1]*10
    return {...base,input:{offers,hours},key:format==='missing'?null:key}
  }
  const research=family==='research',topic=research?'archive':'summarize'
  const days=preview?30:1+number(),region=preview?'EU':['EU','US','IN'][number()%3]
  const matching={topic,id:prefix+(research?'B':'Cedar'),allowed:true,...(research?{days}:{region})}
  const decoy={...matching,id:prefix+(research?'A':'Pine'),allowed:!complex,...(research?{days:days+10}:{region:'other'})}
  const key=research?{claim:days+' days',evidence:[matching.id]}:{id:matching.id}
  if(format==='variant') matching.topic=topic.toUpperCase()
  if(format==='legacy') matching.topic=research?'retention':'digest'
  if(format==='broken') delete matching.topic
  const records=format==='missing'?[decoy]:number()%2?[matching,decoy]:[decoy,matching]
  const input={topic,records,...(research?{days}:{region})}
  return {...base,input,key:format==='missing'?null:key}
}
function dataset(groups,name) {
  const r=rng(seeds[name])
  return groups[name].flatMap((group,i)=>{
    const family=group.split('-')[0]
    return [false,true].map(complex=>{
      const t=fixture(family,group,complex,r)
      return {family,t,k:slot(family,t),budget:1+(i+3*Number(complex))%6,limited:i%5===0}
    })
  })
}
function previews() {
  const copy=[
    ['Which GPU plan costs less for 600 hours?','Include one month of fees. Compare both plans in USD.',
      ['Aurora · $0.60/hour · $0 fee','Orbit · $0.42/hour · $96 fee']],
    ['Which source confirms a 30-day archive?','Use a permitted record and return its evidence ID.',
      ['A · 40 days · restricted','B · 30 days · public']],
    ['Which endpoint can summarize EU data?','Match the capability, region and access policy.',
      ['Pine · other region · restricted','Cedar · EU · permitted']]
  ]
  return mapping(families,(f,i)=>{
    const [title,prompt,sources]=copy[i]
    return {title,prompt,sources,...fixture(f,'example',true,rng(1),true)}
  })
}

function observe(data,ids) {
  return range(6).map(k=>{
    const cases=data.filter(row=>row.k===k)
    return mapping(ids,(id,i)=>{
      const results=cases.map(({family,t})=>{
        const r=run(family,t.input,id)
        return {pass:Number(score(family,t.key,r.output)),calls:r.calls,handed:r.calls>=2,complete:!!r.output}
      })
      const n=results.length,wins=sum(results.map(r=>r.pass))
      const components=['handed','complete'].map(key=>({n,wins:results.filter(r=>r[key]).length}))
      return {n,wins,p:(wins+1)/(n+2),expected:mean(results.map(r=>r.calls)),components,
        limited:{n:4,wins:sum(results.slice(0,4).map(r=>r.pass))}}
    })
  })
}
function validate(data,model) {
  const validation=observe(data,routes)
  const errors=[]
  for(const [k,cell] of validation.entries()) {
    const singles=[cell.fast,cell.careful].filter(c=>gate(c.wins,c.n))
    cell.pair.advantage=cell.pair.wins/cell.pair.n-Math.max(0,...singles.map(c=>c.wins/c.n))
    for(const id of routes) {
      const {wins,n}=cell[id],p=model[k][id].p
      errors.push({p,observed:wins/n,brier:(wins*(1-p)**2+(n-wins)*p*p)/n})
    }
  }
  return {validation,calibration:{cells:errors,brier:mean(errors.map(e=>e.brier)),meanAbsoluteGap:mean(errors.map(e=>Math.abs(e.p-e.observed)))}}
}

// NSGA-II, maximizing predicted success and minimizing expected consumption.
function sortFronts(pool) {
  const dominated=pool.map(()=>[]),degree=pool.map(()=>0)
  for(let i=0;i<pool.length;i++) for(let j=0;j<pool.length;j++)
    if(dominates(pool[i],pool[j])) { dominated[i].push(j); degree[j]++ }
  let ids=range(pool.length).filter(i=>degree[i]===0)
  const fronts=[]
  while(ids.length) {
    const next=[],front=ids.map(i=>pool[i])
    for(const i of ids) {
      Object.assign(pool[i],{rank:fronts.length,distance:0})
      for(const j of dominated[i]) if(!--degree[j]) next.push(j)
    }
    for(const key of ['p','calls']) {
      front.sort((a,b)=>a[key]-b[key])
      const spread=front.at(-1)[key]-front[0][key]
      if(!spread) continue
      front[0].distance=front.at(-1).distance=Infinity
      for(let j=1;j<front.length-1;j++) front[j].distance+=(front[j+1][key]-front[j-1][key])/spread
    }
    fronts.push(front.sort((a,b)=>b.distance-a.distance || a.id.localeCompare(b.id)))
    ids=next
  }
  return fronts
}
function evolve(size,width,maxRoute,evaluate,seed,initial=[]) {
  const random=rng(seed),pick=arr=>arr[Math.floor(random()*arr.length)]
  const gene=()=>Math.floor(random()*(maxRoute+1))
  function make(seq,threshold) {
    const genes=seq.map(x=>Math.max(0,Math.min(maxRoute,x))).join('')
    const policy={id:'P'+genes+'-'+Math.round(100*threshold),genes,threshold}
    return {...policy,...evaluate(policy)}
  }
  const thresholds=[.5,.8,1.1]
  const unique=rows=>[...new Map(rows.map(p=>[p.id,p])).values()]
  let population=unique([...initial.map(seq=>make(seq,.5)),...range(size).map(()=>make(range(width).map(gene),pick(thresholds)))])
  const history=[]
  for(let g=0;g<=protocol.generations;g++) {
    population=sortFronts(population).flat().slice(0,size)
    const front=population.filter(p=>!p.rank)
    history.push([g,front.length,Math.max(...front.map(p=>p.p)),Math.min(...front.map(p=>p.calls))])
    if(g===protocol.generations)
      return {history,policies:front.map(({rank,distance,...rest})=>rest)}
    function tournament() {
      const a=pick(population),b=pick(population)
      return a.rank<b.rank || a.rank===b.rank && a.distance>b.distance?a:b
    }
    const offspring=range(size).map(()=>{
      const a=tournament(),b=tournament(),cut=Math.floor(random()*width)
      const seq=range(width).map(i=>random()<.17?gene():Number((i<cut?a:b).genes[i]))
      return make(seq,random()<.15?pick(thresholds):pick([a,b]).threshold)
    })
    population=unique([...population,...offspring])
  }
}
export function tinyCheck() {
  const all=range(9).map(i=>[Math.floor(i/3),i%3])
  const fn=({genes})=>({p:mean([...genes].map(x=>[.5,.8,.92][x])),calls:mean([...genes].map(x=>+x+1))})
  const rows=all.map(genes=>fn({genes}))
  const unique=front=>[...new Set(front.map(p=>p.calls+'/'+p.p))].sort()
  return {exact:unique(rows.filter(p=>!rows.some(q=>dominates(q,p)))),search:unique(evolve(12,2,2,fn,111).policies)}
}
function optimize(train,model,limit) {
  // Use only training estimates. Sparse contexts approximate a decisive
  // four-pass history. A failed probe avoids the execution charge.
  return evolve(protocol.population,6,limit,policy=>{
    let p=0,calls=0
    for(const {family,t,k,budget,limited} of train) {
      const id=nominate(policy,k,budget)
      const estimates=predict(model,family,t,id,budget)
      if(limited) {
        if(policy.threshold>1 || id==='pair' || 2*(routes.indexOf(id)+1)>budget) continue
        p+=estimates.p**2
        calls+=estimates.expected*(1+estimates.p)
      } else {
        p+=estimates.p
        calls+=estimates.expected
      }
    }
    return {p:p/train.length,calls:calls/train.length}
  },seeds.search,range(limit+1).map(i=>Array(6).fill(i)))
}

function paired(rows,ref) {
  const groups=new Map()
  let changes=0,improved=0,worse=0
  rows.forEach((row,i)=>{
    const change=Number(ref[i].ok)-Number(row.ok)
    changes+=Number(row.id!==ref[i].id)
    if(change>0) improved++
    if(change<0) worse++
    groups.set(row.group,(groups.get(row.group)??0)+change)
  })
  const diffs=[...groups.values()],r=rng(seeds.bootstrap)
  const draws=range(protocol.bootstrap).map(()=>sum(diffs.map(()=>diffs[Math.floor(r()*diffs.length)]))/rows.length).sort((a,b)=>a-b)
  return {changes,improved,worse,delta:(improved-worse)/rows.length,ci:[draws[25],draws[974]]}
}
function evaluate(study,test) {
  const results=[]
  for(const priority of ['balanced','economy','quality']) for(const probes of [true,false]) {
    let ref
    for(const method of ['esp','single','direct','fixed','random']) {
      const random=rng(seeds.random)
      const rows=test.map(({family,t,limited,budget})=>{
        const s={...study,tasks:{[family]:t}},opts={task:family,priority,budget,limited,probes,method}
        if(method==='random') {
          const pool=decide(s,{...opts,method:'direct'}).candidates.filter(c=>c.eligible||c.mayProbe)
          opts.random=pool[Math.floor(random()*pool.length)]?.id??'none'
        }
        const first=decide(s,opts)
        if(first.probe) {
          opts.probe=probe(s,opts)
          opts.spent=opts.probe.calls
        }
        const id=opts.probe?decide(s,opts).recommended:first.recommended
        const result=id?execute(s,opts,id):{id:null,calls:0,status:'abstained',ok:false}
        return {...result,group:t.group,calls:result.calls+(opts.spent??0),probeCalls:opts.spent??0}
      })
      ref??=rows
      const n=rows.length,runs=rows.filter(row=>row.id).length,wins=rows.filter(row=>row.ok).length
      const failures={}
      for(const row of rows) if(!row.ok) failures[row.status]=(failures[row.status]??0)+1
      const calls=sum(rows.map(row=>row.calls))
      results.push({method,priority,probes,n,runs,wins,calls,probeCalls:sum(rows.map(row=>row.probeCalls)),failures,
        coverage:runs/n,accuracy:runs?wins/runs:null,meanSyntheticMs:calls*protocol.msPerCall/n,...paired(rows,ref)})
    }
  }
  return results
}
export function build() {
  const groups=partition(),train=dataset(groups,'train')
  const model=observe(train,routes),withoutPair=observe(train,routes.slice(0,2))
  const fixed=mapping(families,f=>routes.slice().sort((a,b)=>{
    const cases=train.filter(row=>row.family===f)
    const expected=id=>sum(cases.map(({t,budget})=>predict(model,f,t,id,budget).p))
    return expected(b)-expected(a)
  })[0])
  const full=optimize(train,model,2),single=optimize(train,withoutPair,1)
  const reserve=dataset(groups,'reserve').map(({t})=>({caseId:t.group+'-'+Number(t.complex),input:t.input,key:t.key}))
  const study={version,protocol,groups,model,fixed,reserve,tasks:previews(),tiny:tinyCheck(),
    frontiers:{esp:full.policies,single:single.policies},history:{esp:full.history,single:single.history},
    ...validate(dataset(groups,'validation'),model)}
  study.results=evaluate(study,dataset(groups,'test'))
  return study
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const study=build()
  writeFileSync(new URL('./site/study.json',import.meta.url),JSON.stringify(study)+'\n')
  console.table(study.results.slice(0,5).map(({method,n,runs,wins,calls,changes,delta})=>({method,n,runs,wins,calls,changes,delta})))
}
