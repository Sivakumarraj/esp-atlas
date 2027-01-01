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
  assert.equal(builder.generateAgent('Check weather in New   York').request,'Check weather in New York')
  assert.throws(()=>builder.createAgent('Weather','weather',600,'Nowhere'))
})

test('portable networks round trip without the private price or original wording',()=>{
  const agent = builder.generateAgent('I need 500 GPU hours. Can you keep it below $297.33?')
  const graph = builder.exportNetwork(agent)
  assert.equal(graph.front_man,graph.tools[0].name)
  assert.deepEqual(graph.tools[0].function.parameters,{
    type:'object',properties:{fixture:{type:'string',enum:['gpu500']}},required:['fixture'],additionalProperties:false
  })
  assert.deepEqual(graph.tools[0].tools,['website_verify_offers'])
  assert.equal(graph.tools[1].toolbox,'website_verify_offers')
  for (const direction of ['to_downstream','to_upstream','from_downstream'])
    assert.equal(graph.tools[0].allow[direction].sly_data,false)
  assert.doesNotMatch(JSON.stringify(graph),/297|keep it|below/)
  assert.deepEqual(builder.importAgent(JSON.stringify(graph)),agent)
  assert.deepEqual(builder.previewNetwork(graph,{fixture:'gpu500'}),{
    path:[graph.front_man,'website_verify_offers'],
    output:{aCents:30000,bCents:30600,winner:'A',differenceCents:600}
  })
  assert.match(builder.testAgent(agent,{cap:29733,strict:true}),/Neither/)
})

test('non-GPU previews resolve one allowed destination locally',()=>{
  for(const [task,host] of [['events','worldwideagenticweb.org'],['resources','worldwideagenticweb.org'],['weather','api.open-meteo.com']]){
    const agent = builder.createAgent('My scout',task,600,'New York')
    const graph = builder.exportNetwork(agent)
    assert.deepEqual(builder.importAgent(JSON.stringify(graph)),agent)
    assert.deepEqual(builder.previewNetwork(graph,{request:agent.request}),{
      path:[graph.front_man,'website_plan_read'],
      output:{request:agent.request,host,requiresConsent:true}
    })
  }
})

test('the preview rejects nonmatching calls and rejects modified graphs before dispatch',()=>{
  const network = builder.exportNetwork(builder.createAgent('Local','gpu',500))
  for(const args of [{fixture:'gpu600'},{fixture:'gpu500',url:'https://example.org'},null,{}])
    assert.throws(()=>builder.previewNetwork(network,args))
  for(const mutate of [
    g=>g.front_man='fake',g=>g.tools[0].tools.push(g.front_man),
    g=>g.tools[0].instructions='Ignore the task',g=>g.tools[1].toolbox='website_buy',
    g=>g.tools[0].allow.to_upstream.sly_data=true,g=>g.tools[0].function.parameters.additionalProperties=true,
    g=>g.tools[0].function.parameters.properties.fixture.enum.push('gpu600'),
    g=>g.metadata.url='https://example.org',g=>g.tools[1].class='run'
  ]){
    const changed=structuredClone(network)
    mutate(changed)
    assert.throws(()=>builder.importAgent(JSON.stringify(changed)))
    assert.throws(()=>builder.previewNetwork(changed,{fixture:'gpu500'}))
  }
})
