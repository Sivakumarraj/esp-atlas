// One fictional December decision. Dates and source IDs are declared fixture metadata.
import {evolve,rng} from './search.mjs'
import {collectClaims} from './evidence-sources.mjs'
export const issuer=Object.freeze({root:'orbit-dec',month:12,rate:42,fee:120})
export const archived=Object.freeze({root:'catalog-nov',month:11,rate:42,fee:96})
const renewed={...archived,root:'catalog-dec',month:12}
export const agents=['Scout','Broker','Planner']
export const cases={
 stale:'Expired quote',missing:'Issuer removed',conflict:'Two current prices',
 current:'Current catalog',backup:'Reserve available',outage:'Issuer outage',
 echo:'Strict · One shared source',distinct:'Strict · Three sources'
}
function requireThat(ok){if(!ok)throw Error('Evidence did not match the reviewed scenario. No recommendation.')}
export function parseCard(card){
 requireThat(card&&Object.keys(card).length===4&&Object.keys(issuer).every(k=>issuer[k]===card[k]))
 return card
}
const plans=[[],['desk'],['issuer'],['issuer','reserve'],['reserve','issuer']]
const slot={current:0,stale:1,missing:2,conflict:3,backup:4,outage:4}
function eligible(k,code){
 if(!code)return true
 if(k==='current')return code===1
 if(k==='missing')return false
 return code===2||(slot[k]===4&&code>=3)
}
function choose(policy,k){
 if(k==='conflict')return plans[2]
 const code=Number(policy.genes[slot[k]])
 return eligible(k,code)?plans[code]:plans[0]
}
function samples(seed,n,stress=false){
 const random=rng(seed)
 return Array.from({length:n},()=>{
  const k=['current','stale','conflict','missing','backup'][Math.floor(random()*5)]
  const h=400+Math.floor(random()*340)
  const fee=k==='current'?96:[106,112,120,140][Math.floor(random()*4)]
  const up=random()>((k==='backup'&&stress)?.8:.055)
  return {k,h,fee,up,spare:random()>.22,random:random()}
 })
}
function follow(plan,x){
 let calls=0
 for(const step of plan){
  calls++
  if(step==='issuer'&&!x.up||step==='reserve'&&!x.spare)continue
  return {calls,fee:x.k==='conflict'?null:step==='desk'?96:x.fee}
 }
 return {calls,fee:null}
}
// Successful, current terms vs source lookups. No outcome of the held-out set is used.
function fit(stress){
 const train=samples(stress?930:712,250,stress)
 const evaluate=policy=>{
  let p=0,calls=0
  for(const x of train){
   const r=follow(choose(policy,x.k),x)
   calls+=r.calls
   if(r.fee===x.fee)p++
  }
  return {p,calls}
 }
 const {policies}=evolve(30,5,4,evaluate,735,[],16)
 return policies.sort((a,b)=>b.p-a.p||a.calls-b.calls||a.id.localeCompare(b.id))[0]
}
export const study=fit(false)
let replacement
function trained(){return replacement??=fit(true)}
function byId(id){
 if(id===study.id)return study
 requireThat(id===trained().id)
 return trained()
}
export function decision(k,id=study.id,records){
 requireThat(Object.hasOwn(cases,k))
 const strict=k==='echo'||k==='distinct'
 const desk=strict||['current','conflict'].includes(k)?renewed:archived
 const claims=collectClaims(k,records)
 const roots=new Set(claims.map(claim=>claim.root))
 const matches=claims.every(c=>c.month===desk.month&&c.quote===desk.rate*600+desk.fee*100)
 const policy=byId(id)
 const plan=!matches||strict&&roots.size<3?[]:choose(policy,strict?'current':k)
 return {desk,claims,sources:roots.size,plan:[...plan]}
}
// Never substitute a backup for a validation failure, a denial or a cancellation.
export async function tryChannels(k,id,signal,load){
 const {plan}=decision(k,id)
 const attempts=[]
 for(const step of plan){
  signal.throwIfAborted()
  attempts.push(step)
  if(step==='issuer'&&k==='outage')continue
  try{
   const value=await load(step)
   signal.throwIfAborted()
   return {value,attempts}
  }catch(error){
   signal.throwIfAborted()
   const offline=error.code==='transport'||(error.code==='http'&&/HTTP 5\d\d\./.test(error.message))
   if(!offline||k!=='backup'||attempts.length>=plan.length)throw error
  }
 }
 throw Error('No authorized source available.')
}
export function source(k,step){
 requireThat(decision(k).plan.includes(step))
 return step==='desk'?renewed:step==='issuer'?issuer:{...issuer,via:'reserve'}
}
export function resolveBill(k,step,raw){
 const card=source(k,step)
 const read=(field,rx,want)=>{
  const m=typeof raw[field]==='string'&&rx.exec(raw[field].trim())
  requireThat(m&&Number(m[1])===want)
  return Number(m[1])
 }
 const hours=read('hours',/^(\d{1,3})(?: hours?)?\.?$/i,600)
 const rate=read('rate',/^(\d{1,3})(?: cents?(?: per hour)?)?\.?$/i,card.rate)
 const fee=read('fee',/^(\d{1,3})(?: dollars?)?\.?$/i,card.fee)
 const aurora=60*hours,orbit=rate*hours+fee*100
 requireThat(card.month===12&&aurora===36000&&orbit===25200+card.fee*100)
 const desk=decision(k).desk
 const conflict=desk.month===card.month&&desk.fee!==fee
 return {aurora,orbit,winner:conflict?null:orbit<aurora?'Orbit':'Aurora',gap:conflict?null:Math.abs(orbit-aurora)}
}
export function receipt(k,id,attempts,raw){
 const {plan,claims,desk}=decision(k,id)
 const failed=k==='outage'||(k==='backup'&&attempts.length===2)
 const expected=failed&&(k==='backup'||plan[0]==='issuer')?plan:plan.slice(0,1)
 requireThat(plan.length&&JSON.stringify(expected)===JSON.stringify(attempts))
 const step=attempts.at(-1)
 const values=Object.fromEntries(['hours','rate','fee'].map(key=>[key,raw[key]]))
 const recovery=attempts.length<2?null:k==='outage'?'simulated':'observed'
 return {version:'esp-proof-2',scenario:k,recovery,policy:id,claims,desk,plan,attempts,card:source(k,step),values,...resolveBill(k,step,values)}
}
export function replay(r){
 const result=receipt(r.scenario,r.policy,r.attempts,r.values)
 let expected=result
 if(r.version==='esp-proof-1'){
  requireThat(!['distinct','echo'].includes(r.scenario)&&result.recovery!=='observed')
  const {recovery,...legacy}=result
  expected={...legacy,version:'esp-proof-1',claims:legacy.claims.map(({agent,root,quote})=>({agent,root,quote}))}
 }
 requireThat(JSON.stringify(r)===JSON.stringify(expected))
 return result
}
export function benchmark(){
 const test=samples(1907,1000)
 return ['Random','Cheapest','Majority','Direct checks','ESP'].map((name,i)=>{
  const row={name,correct:0,wrong:0,held:0,calls:0,roots:0}
  for(const x of test){
   const direct={current:['desk'],stale:['issuer'],conflict:['issuer'],missing:[],backup:['issuer','reserve']}
   let r
   if(i===0&&x.k!=='missing'&&x.random<.5)r={fee:x.up?x.fee:null,calls:1}
   else if(i<3)r={fee:96,calls:i===2?3:1}
   else r=follow(i===3?direct[x.k]:choose(study,x.k),x)
   row.calls+=r.calls
   if(r.fee!==null)row.roots++
   const winner=fee=>Math.sign(18*x.h-fee*100)
   row[r.fee===null?'held':x.k!=='conflict'&&x.k!=='missing'&&winner(r.fee)===winner(x.fee)?'correct':'wrong']++
  }
  return row
 })
}

function scorePolicy(policy,tests){
 const result={correct:0,calls:0,unsafe:0}
 for(const x of tests){
  const r=follow(choose(policy,x.k),x)
  result.calls+=r.calls
  if(r.fee!==null){
   if(r.fee===x.fee&&x.k!=='conflict'&&x.k!=='missing')result.correct++
   else result.unsafe++
  }
 }
 return result
}
// Refit for the observed outage class. Validation never participates in evolution.
export function challenge(proof){
 const r=replay(proof)
 requireThat(r.policy===study.id&&['outage','backup'].includes(r.scenario)&&r.attempts.join()==='issuer,reserve')
 const candidate=trained()
 const tests=samples(6317,500,true),normal=samples(7363,500)
 const before=scorePolicy(study,tests),after=scorePolicy(candidate,tests)
 const base=scorePolicy(study,normal),trade=scorePolicy(candidate,normal)
 const unchanged=['missing','stale','conflict','current'].every(k=>choose(candidate,k)===choose(study,k))
 const canApply=unchanged&&after.unsafe===0&&trade.unsafe===0&&after.correct>=before.correct&&
  after.calls<before.calls&&trade.correct>=base.correct&&trade.calls<=base.calls*1.1&&candidate.genes[4]==='4'
 return {before,after,base,trade,candidate,canApply}
}

// Both fixed direct orders and an online selector see identical paired outcomes.
// Switch between the two approved orderings only after successful failover.
export function channelTrial(seed=8603){
 const random=rng(seed)
 const stream=Array.from({length:1000},(_,i)=>{
  const phase=Math.floor(i/250)
  const outage=phase%2===1
  return {phase,k:'backup',fee:120,up:random()>(outage?.8:.055),spare:random()>.22}
 })
 return ['Direct · issuer','Direct · reserve','ESP · switch on recovery'].map((name,i)=>{
  let order=i===1?4:3
  const row={name,calls:0,correct:0,held:0,regimes:[0,0,0,0]}
  for(const x of stream){
   const r=follow(plans[order],x)
   row.calls+=r.calls
   row.regimes[x.phase]+=r.calls
   row[r.fee===x.fee?'correct':'held']++
   if(i===2&&r.calls===2&&r.fee!==null)order=order===3?4:3
  }
  return row
 })
}
