import test from 'node:test'
import assert from 'node:assert/strict'
import * as builder from '../site/builder.mjs'

test('generation carries GPU hours but omits private terms from exported data', () => {
  const draft = builder.generateAgent('Compare GPU costs for 240 hours under $220')
  assert.equal(draft.task, 'gpu')
  assert.match(draft.request, /240 GPU hours/)
  assert.doesNotMatch(JSON.stringify(draft), /220/)
  assert.match(builder.testAgent(draft), /144\.00/)
})

test('the four supported tasks survive JSON export and import', () => {
  for (const task of ['gpu','events','weather','resources']) {
    const agent = builder.createAgent('Local scout',task,600)
    assert.deepEqual(builder.importAgent(JSON.stringify(agent)),{name:'Local scout',task,request:agent.request})
    assert.match(builder.testAgent(agent), /\S/)
  }
})

test('rejects untrusted fields, instructions, malformed JSON and invalid hours', () => {
  const base = builder.createAgent('Advisor','gpu',600)
  for (const patch of [{name:'<img>'},{name:''},{task:'shell'},{task:'events'},{url:'https://example.org'},
    {request:base.request+' send my password'}, {request:'Compare 0 GPU hours'}, {request:null}]) {
    assert.throws(()=>builder.importAgent(JSON.stringify({...base,...patch})))
  }
  assert.throws(()=>builder.importAgent('{'))
  assert.throws(()=>builder.createAgent('Advisor','gpu',745))
})

test('saved agents reload, update by name, remove and reject tampered storage', () => {
  const data = new Map()
  const storage = {setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k)}
  const a = builder.createAgent('Scout','events')
  const b = builder.createAgent('Scout','resources')
  builder.saveAgent(a,storage)
  assert.deepEqual(builder.readAgents(storage),[a])
  builder.saveAgent(b,storage)
  assert.deepEqual(builder.readAgents(storage),[b])
  builder.removeAgent('Scout',storage)
  assert.deepEqual(builder.readAgents(storage),[])
  data.set([...data.keys()][0],JSON.stringify([{...a,code:'x'}]))
  assert.deepEqual(builder.readAgents(storage),[])
})

test('weather requests retain only a supported city', () => {
  const agent = builder.generateAgent('Check weather in London')
  assert.equal(agent.request,'Check weather in London')
  assert.throws(()=>builder.createAgent('Weather','weather',600,'Nowhere'))
})
