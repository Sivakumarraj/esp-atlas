import {test} from 'node:test'
import assert from 'node:assert/strict'
import {getEventListeners} from 'node:events'
import {independentQuote} from '../site/external.mjs'

const origin='https://labcommons-facility.rajathgadagkar.workers.dev'
const instrumentId='gpu-h100-node',instrumentName='8x NVIDIA H100 SXM5 Compute Node'
const slot='2026-12-10 00:00'
const tools=['get_facility_catalog','check_slot_quote']
const permit=async()=>true

// Keep the application and MessageChannel real. Simulate just the network and foreign window.
function publisher(t){
 const f={requests:[],actions:tools.map(name=>({name,effect:'read',availability:'bridge'})),
  manifest:{networks:[{name:'helios_core_facility',front_man:'facility_coordinator'}],
   actions:{version:1,bridge:'./bridge/action-bridge.html',agentTools:tools}},
  catalog:{facilityName:'Helios Core Facility',currency:'USD',version:1,reservationCount:0,
   instruments:[{id:instrumentId,name:instrumentName,category:'Compute',academicRateUsd:32.5,externalRateUsd:88,
    setupFeeUsd:1.25,openSlots:[slot],certificationRequired:'HPC Slurm Orientation'}]},
  quotes:{}}
 for(const [rateTier,hourlyRateUsd,totalUsd] of [['academic',32.5,98.75],['external',88,265.25]])
  f.quotes[rateTier]={ok:true,instrumentId,instrumentName,slot,rateTier,hours:3,hourlyRateUsd,setupFeeUsd:1.25,totalUsd}
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  f.fetch={url,options}
  const response=Response.json(f.manifest)
  Object.defineProperty(response,'url',{value:url})
  return response
 })
 const peer={postMessage(message,target,[port]){
  f.target=target
  if(message.protocol!=='nsdeploy-actions-v1'||message.type!=='connect')return
  port.onmessage=({data})=>{
   f.requests.push(data)
   const value=data.type==='catalog'?f.actions:data.name===tools[0]?f.catalog:f.quotes[data.args.rateTier]
   port.postMessage({id:data.id,ok:true,value})
  }
  t.after(()=>port.close())
 }}
 const win=new EventTarget()
 globalThis.window=win
 globalThis.document={createElement:()=>({contentWindow:peer,remove(){f.removed=true}}),
  body:{append(frame){
   f.frame=frame
   if(f.blocked)throw Error('Blocked')
   const ready=source=>win.dispatchEvent(Object.assign(new Event('message'),{origin,source,data:{protocol:'nsdeploy-actions-v1',type:'ready'}}))
   queueMicrotask(()=>{ready({}); if(!f.unready)ready(peer);f.onLoad?.()})
  }}}
 t.after(()=>{delete globalThis.window;delete globalThis.document})
 return f
}

test('denial and invalid durations do not contact Helios',async t=>{
 const f=publisher(t)
 for(const hours of [0,-2,1.5,13,600,'3',NaN])await assert.rejects(independentQuote(hours,permit),/1.*12/)
 for(const approval of [false,'yes'])await assert.rejects(independentQuote(3,async()=>approval),/declined/)
 assert.equal(f.fetch,undefined)
 assert.equal(f.frame,undefined)
})

test('consented bridge sends only three bounded reads, verifies totals and labels demo terms',async t=>{
 const f=publisher(t)
 const {answer,sources,evidence}=await independentQuote(3,async request=>{
  assert.equal(f.fetch,undefined)
  assert.equal(request.origin,origin)
  assert.match(request.shared,/3/)
  return true
 })
 assert.equal(f.fetch.url,origin+'/agent-manifest.json')
 assert.equal(f.fetch.options.redirect,'error')
 assert.equal(f.fetch.options.credentials,'omit')
 assert.equal(f.frame.src,origin+'/bridge/action-bridge.html')
 assert.equal(f.frame.sandbox,'allow-scripts allow-same-origin')
 assert.equal(f.frame.referrerPolicy,'no-referrer')
 assert.equal(f.target,origin)
 assert.equal(f.requests[0].type,'catalog')
 const reads=f.requests.slice(1)
 assert.deepEqual(reads.map(r=>[r.type,r.name,r.args]),[
  ['execute','get_facility_catalog',{}],
  ['execute','check_slot_quote',{instrumentId,hours:3,slot,rateTier:'academic'}],
  ['execute','check_slot_quote',{instrumentId,hours:3,slot,rateTier:'external'}]
 ])
 assert.equal(new Set(reads.map(r=>r.requestId)).size,3)
 assert.ok(f.removed)
 assert.match(answer,/demo/i)
 assert.match(answer,/98\.75/)
 assert.match(answer,/265\.25/)
 assert.ok(sources.includes(origin+'/agent-manifest.json'))
 assert.ok(Number.isFinite(Date.parse(evidence.checkedAt)))
 assert.equal(evidence.unit,'node-hour')
 assert.equal(evidence.availability,'demo only')
 assert.equal(evidence.slot,slot)
 assert.deepEqual(evidence.academic,{hourlyRateUsd:32.5,setupFeeUsd:1.25,totalUsd:98.75})
 assert.deepEqual(evidence.external,{hourlyRateUsd:88,setupFeeUsd:1.25,totalUsd:265.25})
})

test('manifest cannot redirect the frame',async t=>{
 const f=publisher(t)
 f.manifest.actions.bridge='https://example.com/bridge'
 await assert.rejects(independentQuote(3,permit),/manifest/i)
 assert.equal(f.frame,undefined)
})

test('blocked frame leaves no message listener behind',async t=>{
 const f=publisher(t)
 f.blocked=true
 await assert.rejects(independentQuote(3,permit),/Blocked/)
 assert.equal(getEventListeners(window,'message').length,0)
 assert.ok(f.removed)
})

test('bridge discovery blocks mutation before executing any action',async t=>{
 const f=publisher(t)
 f.actions[1].effect='irreversible'
 await assert.rejects(independentQuote(3,permit),/read/i)
 assert.equal(f.requests.length,1)
 assert.ok(f.removed)
})

test('cancellation while waiting for the expected sender removes the iframe',async t=>{
 const f=publisher(t),controller=new AbortController()
 f.unready=true
 f.onLoad=()=>controller.abort()
 await assert.rejects(independentQuote(3,permit,undefined,controller.signal),{name:'AbortError'})
 assert.ok(f.removed)
 assert.equal(f.target,undefined)
})

for(const invalid of [{ok:false},{hours:2},{rateTier:'academic'},{slot:'different'},{instrumentId:'other'},
 {totalUsd:265.26},{hourlyRateUsd:87,totalUsd:262.25},{setupFeeUsd:-1,totalUsd:263},{totalUsd:'265.25'}]){
 test('refuses inconsistent quote '+JSON.stringify(invalid),async t=>{
  const f=publisher(t)
  Object.assign(f.quotes.external,invalid)
  await assert.rejects(independentQuote(3,permit),/quote|price/i)
  assert.ok(f.removed)
 })
}
