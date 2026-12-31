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
test('five repeatable strategies face the same thousand cases',()=>{
 const b=benchmark()
 assert.deepEqual(b,benchmark())
 assert.equal(b.length,5)
 for(const x of b)assert.equal(x.correct+x.wrong+x.held,1000)
 assert.ok(b[2].wrong>0)
 assert.equal(b[4].wrong,0)
})

import {challenge} from '../site/evidence.mjs'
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
