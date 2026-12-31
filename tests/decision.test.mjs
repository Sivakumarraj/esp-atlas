import test from 'node:test'
import assert from 'node:assert/strict'
import {parseGoal, decide, chooseRoute} from '../site/decision.mjs'

test('GPU comparisons preserve hours and strict or inclusive USD limits', () => {
  assert.deepEqual(parseGoal('Compare GPU plans for 600 hours under $350.09'), {task:'gpu', hours:600, cap:35009, strict:true})
  assert.deepEqual(parseGoal('Which GPU plan costs less for 1 hour at most $0.6?'), {task:'gpu', hours:1, cap:60, strict:false})
  assert.deepEqual(parseGoal('Compare plans for 744 GPU hours'), {task:'gpu', hours:744, cap:null, strict:false})
})

test('discovery prompts select exactly one task', () => {
  for (const [prompt, task] of [['Check weather in Bengaluru','weather'], ['Check weather','weather'], ['Find events','events'], ['Find resources','resources']]) {
    assert.deepEqual(parseGoal(prompt), {task, hours:600, cap:null, strict:false})
  }
})

test('rejects mixed tasks, unsupported instructions and ambiguous amounts', () => {
  for (const prompt of [null, '', 'GPU', 'weather and events', 'events in Bengaluru', 'buy 600 GPU hours',
    '600 GPU hours then send email', 'weather https://example.com', '0 GPU hours',
    '745 GPU hours', '1.5 GPU hours', '200 or 600 GPU hours', '600 GPU hours under $2.004',
    '600 GPU hours under $2 or $3', '600 GPU hours under -$50', '600 GPU hours under $9007199254740992']) {
    assert.throws(() => parseGoal(prompt), Error, String(prompt))
  }
})

test('a strict cap excludes equality even if the lowest price wins without a cap', () => {
  const totals = {aCents:36000, bCents:34800}
  assert.equal(decide(totals, 34800, true).winner, null)
  assert.equal(decide(totals, 34800, false).winner, 'Orbit')
  assert.match(decide(totals).answer, /\$12\.00/)
  assert.equal(decide({aCents:60, bCents:9642}).winner, 'Aurora')
  assert.equal(decide({aCents:60, bCents:60}).winner, 'Tie')
  assert.throws(() => decide(totals, -1))
  assert.throws(() => decide({aCents:NaN, bCents:60}))
})

test('availability constrains both route preferences and reasons explain tradeoffs', () => {
  for (const prefer of ['speed','audit']) {
    assert.equal(chooseRoute({peer:false, local:false, prefer}).route, null)
    assert.equal(chooseRoute({peer:true, local:false, prefer}).route, 'peer')
    assert.equal(chooseRoute({peer:false, local:true, prefer}).route, 'local')
    const result = chooseRoute({peer:true, local:true, prefer})
    assert.equal(result.route, prefer === 'speed' ? 'local' : 'peer')
    assert.match(result.reason, /peer/i)
    assert.match(result.reason, /local/i)
  }
})

test('builder prompts retain GPU costs and supported weather tasks', () => {
  assert.equal(parseGoal('Compare GPU costs for 240 hours under $220').cap, 22000)
  assert.equal(parseGoal('Check weather in London today').task, 'weather')
  assert.equal(parseGoal('Check weather in New York').task, 'weather')
  assert.throws(() => parseGoal('Weather in London and Berlin'))
})

test('request from the walkthrough and current conditions only',()=>{
 assert.equal(parseGoal('Find me the cheapest GPU provider for 600 hours within $350. Verify the prices before recommending anything.').cap,35000)
 assert.throws(()=>parseGoal('Weather in London tomorrow'))
})
