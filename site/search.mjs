import {dominates} from './engine.mjs'
const range=n=>Array.from({length:n},(_,i)=>i)
export function rng(seed) {
  let s=seed>>>0
  return ()=>((s=(Math.imul(1664525,s)+1013904223)>>>0)/4294967296)
}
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
export function evolve(size,width,maxRoute,evaluate,seed,initial=[],generations=32) {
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
  for(let g=0;g<=generations;g++) {
    population=sortFronts(population).flat().slice(0,size)
    const front=population.filter(p=>!p.rank)
    history.push([g,front.length,Math.max(...front.map(p=>p.p)),Math.min(...front.map(p=>p.calls))])
    if(g===generations)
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
