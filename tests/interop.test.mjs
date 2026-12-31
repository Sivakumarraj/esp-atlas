import test from 'node:test'
import assert from 'node:assert/strict'
import {inspect,readNetwork,ORIGIN,NETWORK,screen} from '../site/interop.mjs'
import {providers,offer} from '../site/live.mjs'
const spec={tools:[
 {name:'lead',instructions:'Ask reader',tools:['reader']},
 {name:'reader',instructions:'Read page',tools:[{url:ORIGIN+'/wwaw-content/mcp',tools:['read_homepage']}]}]}
test('validate only the declared delegation path and reject bad networks',()=>{
 assert.deepEqual(inspect(spec,'lead').path,['lead','reader','read_homepage'])
 for (const [edge,pattern] of [['lead',/cycle/i],['missing',/invalid/i],[{url:'https://example.com',tools:['read_homepage']},/origin/i]]){
  const g=structuredClone(spec);g.tools[1].tools=[edge]
  assert.throws(()=>inspect(g,'lead'),pattern)
 }
 assert.throws(()=>inspect({tools:Array(10).fill(spec.tools[0])},'lead'),/budget/i)
})
test('no discovery before permission or outside allowlist',async t=>{
 t.mock.method(globalThis,'fetch',()=>assert.fail())
 await assert.rejects(readNetwork(NETWORK,false),/approve/i)
 await assert.rejects(readNetwork('https://other.example/net',true),/origin/i)
})
test('private ceiling handles equality, rejects bad currency and never enters the receipt',()=>{
 const x=offer(600)
 assert.equal(screen(x,'348').ok,true)
 assert.equal(screen(x,'347.99').ok,false)
 assert.equal(JSON.stringify(screen(x,'349.15')).includes('349.15'),false)
 for(const val of ['-2','9e6','249.423',''])assert.throws(()=>screen(x,val))
 assert.equal(offer(200).winner,'A')
 assert.throws(()=>offer(745))
 assert.deepEqual(providers['https://openrouter.ai/api/v1'],['openrouter/free'])
})
