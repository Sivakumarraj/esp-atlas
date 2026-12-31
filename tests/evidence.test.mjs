import test from 'node:test'
import assert from 'node:assert/strict'
import {decision,resolveBill,study,benchmark,replay,receipt,issuer,parseCard} from '../site/evidence.mjs'
const read={hours:'600',rate:'42',fee:'120'}
test('three copies are one source and expire together',()=>{
 const d=decision('stale')
 assert.equal(d.sources,1)
 assert.deepEqual(d.plan,['issuer'])
 assert.equal(decision('missing').plan.length,0)
 assert.equal(decision('current').plan[0],'desk')
})
test('a contradictory current quote cannot pass and a revised fee reverses the winner',()=>{
 assert.equal(resolveBill('conflict','issuer',read).winner,null)
 assert.equal(resolveBill('stale','issuer',read).winner,'Aurora')
 assert.equal(resolveBill('current','desk',{...read,fee:'96'}).winner,'Orbit')
 for(const bad of ['96','USD 120 or 130','120.50','-120'])assert.throws(()=>resolveBill('stale','issuer',{...read,fee:bad}))
 assert.throws(()=>resolveBill('stale','desk',read))
 assert.throws(()=>parseCard({...issuer,fee:96}))
})
test('receipt replays a decision and rejects changed totals or a forged route',()=>{
 const r=receipt('stale',study.id,['issuer'],read)
 assert.deepEqual(replay(JSON.parse(JSON.stringify(r))),r)
 assert.throws(()=>replay({...r,plan:['desk']}))
 assert.throws(()=>replay({...r,winner:'Orbit'}))
})
test('v1 receipts remain readable without permitting new recovery claims',()=>{
 const legacy=r=>{
  const {recovery,...copy}=r
  return {...copy,version:'esp-proof-1',claims:copy.claims.map(({agent,root,quote})=>({agent,root,quote}))}
 }
 const previous=legacy(receipt('stale',study.id,['issuer'],read))
 assert.equal(replay(previous).winner,'Aurora')
 assert.throws(()=>replay({...previous,winner:'Orbit'}))
 assert.throws(()=>replay(legacy(receipt('backup',study.id,['issuer','reserve'],read))))
})
test('five repeatable strategies face the same thousand cases',()=>{
 const b=benchmark()
 assert.deepEqual(b,benchmark())
 assert.equal(b.length,5)
 for(const x of b)assert.equal(x.correct+x.wrong+x.held,1000)
 assert.ok(b[2].wrong>0)
 assert.equal(b[4].wrong,0)
})

import {challenge} from '../site/evidence.mjs'
import * as lab from '../site/evidence.mjs'
test('source ingestion handles different units, rejects conflicts, and deduplicates by upstream ID',async()=>{
 const {collectClaims,catalogs}=await import('../site/evidence-sources.mjs')
 const copy=structuredClone(catalogs)
 const before=collectClaims('distinct',copy)
 assert.deepEqual(before.map(c=>c.quote),[34800,34800,34800])
 copy.broker.distinct.feeCents=12000
 assert.deepEqual(collectClaims('distinct',copy).map(c=>c.quote),[34800,37200,34800])
 assert.deepEqual(decision('distinct',study.id,copy).plan,[])
 copy.broker.distinct.feeCents=9600
 copy.broker.distinct.root=copy.scout.distinct.root
 assert.deepEqual(decision('distinct',study.id,copy).plan,[])
 copy.planner.distinct.blockCents='invalid'
 assert.throws(()=>collectClaims('distinct',copy))
})
test('same prices with copied and distinct upstream records produce different evidence decisions',()=>{
 const copied=decision('echo'),matched=decision('distinct')
 assert.deepEqual(copied.claims.map(c=>c.quote),matched.claims.map(c=>c.quote))
 assert.equal(copied.sources,1)
 assert.deepEqual(copied.plan,[])
 assert.equal(matched.sources,3)
 assert.deepEqual(matched.plan,['desk'])
 assert.equal(new Set(matched.claims.map(c=>c.file)).size,3)
 assert.equal(replay(receipt('distinct',study.id,['desk'],{...read,fee:'96'})).winner,'Orbit')
 assert.throws(()=>receipt('echo',study.id,['desk'],{...read,fee:'96'}))
})
test('observed transport failure can use an authorized reserve, validation failures cannot',async()=>{
 const run=(k,error)=>lab.tryChannels(k,study.id,new AbortController().signal,async step=>{
  if(step==='issuer')throw error
  return step
 })
 const outage=Object.assign(Error('transport failed'),{code:'transport'})
 const recovery=await run('backup',outage)
 assert.deepEqual(recovery.attempts,['issuer','reserve'])
 assert.equal(recovery.value,'reserve')
 const r=receipt('backup',study.id,recovery.attempts,read)
 assert.equal(replay(r).winner,'Aurora')
 assert(challenge(r).canApply)
 await assert.rejects(run('backup',Object.assign(Error('Network host returned HTTP 403.'),{code:'http'})))
 assert.equal((await run('backup',Object.assign(Error('Network host returned HTTP 503.'),{code:'http'}))).value,'reserve')
 await assert.rejects(run('stale',outage))
 for(const code of ['origin','network','cancelled','budget'])await assert.rejects(run('backup',Object.assign(Error('blocked'),{code})))
 await assert.rejects(run('backup',Error('forged source')))
})
test('switching order under changing availability compares matched channels without seeing hidden outcomes',()=>{
 const rows=lab.channelTrial()
 assert.deepEqual(rows,lab.channelTrial())
 assert.equal(rows.length,3)
 for(const row of rows){
  assert.equal(row.correct+row.held,1000)
  assert.equal(row.correct,rows[0].correct)
  assert(row.calls>=1000&&row.calls<=2000)
  assert.equal(row.regimes.reduce((sum,n)=>sum+n,0),row.calls)
 }
 assert(rows[2].calls<rows[0].calls)
})
test('replicate changing availability over seeds 1–100, with identical decisions',()=>{
 const savings=Array.from({length:100},(_,index)=>{
  const [a,b,c]=lab.channelTrial(index+1)
  assert.equal(a.correct,b.correct)
  assert.equal(b.correct,c.correct)
  return Math.min(a.calls,b.calls)-c.calls
 })
 assert.deepEqual([Math.min(...savings),Math.max(...savings),savings.reduce((a,b)=>a+b)/100],[17,79,48.26])
})
test('learning needs an actual completed outage exercise and cannot change the price or weaken a hold',()=>{
 const before=receipt('outage',study.id,['issuer','reserve'],read)
 assert.throws(()=>challenge({...before,scenario:'backup'}))
 const c=challenge(before)
 assert(c.canApply)
 assert.equal(c.after.correct,c.before.correct)
 assert(c.after.calls<c.before.calls)
 const id=c.candidate.id
 assert.deepEqual(decision('outage',id).plan,['reserve','issuer'])
 assert.deepEqual(decision('backup').plan,['issuer','reserve'])
 assert.deepEqual(decision('missing',id).plan,[])
 assert.deepEqual(decision('conflict',id).plan,['issuer'])
 assert.equal(replay(receipt('outage',id,['reserve'],read)).winner,before.winner)
 assert.throws(()=>decision('conflict','fake'))
})
