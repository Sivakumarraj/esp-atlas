import test from 'node:test'
import assert from 'node:assert/strict'
import {ORIGIN} from '../site/interop.mjs'
import {runService,summarizeLocal,findCity} from '../site/services.mjs'

const yes=async()=>true
function requests(t,...replies){
 const calls=[]
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  calls.push({url,options})
  const r=Response.json(replies.shift())
  return Object.defineProperty(r,'url',{value:url})
 })
 return calls
}

test('refusal and cancellation do not contact services',async t=>{
 const calls=requests(t)
 for(const task of ['events','resources','weather']){
  await assert.rejects(runService(task,'London',async()=>false),/declined/i)
  await assert.rejects(runService(task,'London',yes,()=>{},AbortSignal.abort()),{name:'AbortError'})
 }
 await assert.rejects(summarizeLocal('answer',async()=>false),/declined/i)
 assert.equal(calls.length,0)
})

test('weather only shares city coordinates, accepts zero, rejects ambiguous locations',async t=>{
 const calls=requests(t,{current:{temperature_2m:0,wind_speed_10m:5,time:'2026-01-05T04:15'}})
 assert.equal(findCity('in new york?'),'New York')
 assert.equal(findCity('London and Berlin'),null)
 await assert.rejects(runService('weather','Londonderry',yes),/city/i)
 const {answer,sources}=await runService('weather','London private',yes)
 assert.match(answer,/London.*0\s*°C/s)
 assert.deepEqual(sources,[calls[0].url])
 assert.equal(new URL(sources[0]).origin,'https://api.open-meteo.com')
 assert.doesNotMatch(JSON.stringify(calls),/private/)
 assert.equal(calls[0].options.credentials,'omit')
})

const entry={name:'worldwide_agentic_web_widget',front_man:'lead',hocon:'/graph.json'}
const manifest={networks:[entry],linking:{exports:[{network:entry.name,front_man:'lead',url:ORIGIN+'/'+entry.name}]}}
const graph={tools:[{name:'lead',instructions:'read',tools:[{url:ORIGIN+'/wwaw-content/mcp',tools:['read_homepage']}]}]}
const page={source:ORIGIN+'/',text:'Workshop registration closes on Monday.\nBuilder documentation includes quickstart examples.'}
const result={content:[{type:'text',text:JSON.stringify(page)}]}
test('MCP execution requires a second consent',async t=>{
 const calls=requests(t,manifest,graph)
 await assert.rejects(runService('events','',async()=>calls.length===0),/declined/i)
 assert.equal(calls.length,2)
})
for(const [task,expected] of [['events',/Workshop/],['resources',/documentation/]]){
 test(task+' selects publisher passages locally',async t=>{
  const calls=requests(t,manifest,graph,{jsonrpc:'2.0',id:1,result})
  const response=await runService(task,'private',yes)
  assert.match(response.answer,expected)
  assert.deepEqual(response.sources,[ORIGIN+'/'])
  assert.deepEqual(JSON.parse(calls[2].options.body).params,{name:'read_homepage',arguments:{}})
 })
}

test('local model skips cloud entries and uses loopback without redirects',async t=>{
 const calls=requests(t,{models:[{name:'big:cloud'},{name:'alias',remote_host:'example'},{name:'small:latest',size:1000000000}]},{done:true,response:'0'})
 assert.equal(await summarizeLocal('public result',yes),'public result')
 assert.equal(calls[1].url,'http://127.0.0.1:11434/api/generate')
 assert.equal(calls[1].options.redirect,'error')
 assert.equal(JSON.parse(calls[1].options.body).model,'small:latest')
 assert.match(calls[1].options.body,/public result/)
})

test('local summary rejects invented material outside the evidence',async t=>{
 requests(t,{models:[{name:'tiny',size:10}]},{done:true,response:'0 and an unrelated story'})
 await assert.rejects(summarizeLocal('verified terms',yes),/excerpt/)
})
