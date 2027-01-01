// Helios Core publishes an nsdeploy-actions-v1 browser bridge. Keep its code on its own origin.
const origin='https://labcommons-facility.rajathgadagkar.workers.dev'
const manifestUrl=origin+'/agent-manifest.json'
const bridgePath='./bridge/action-bridge.html'
const protocol='nsdeploy-actions-v1'
const catalogTool='get_facility_catalog',quoteTool='check_slot_quote'
const instrumentId='gpu-h100-node',instrumentName='8x NVIDIA H100 SXM5 Compute Node'

function check(ok,message){if(!ok)throw Error(message)}

async function discover(signal){
 const response=await fetch(manifestUrl,{signal,redirect:'error',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'})
 const error='Unexpected Helios manifest.'
 check(response.ok&&response.url===manifestUrl&&response.headers.get('content-type')?.startsWith('application/json'),error)
 const decoder=new TextDecoder('utf-8',{fatal:true})
 let left=65536,text=''
 for await(const chunk of response.body){
  left-=chunk.length
  check(left>=0,error)
  text+=decoder.decode(chunk,{stream:true})
 }
 const {networks,actions}=JSON.parse(text+decoder.decode())
 check(Array.isArray(networks)&&networks.some(n=>n?.name==='helios_core_facility'&&n.front_man==='facility_coordinator')&&
  actions?.version===1&&actions.bridge===bridgePath&&Array.isArray(actions.agentTools)&&
  [catalogTool,quoteTool].every(name=>actions.agentTools.includes(name)),error)
}

async function withBridge(signal,read){
 signal.throwIfAborted()
 const frame=document.createElement('iframe')
 frame.title='Helios Core read-only price check'
 frame.hidden=true
 frame.sandbox='allow-scripts allow-same-origin'
 frame.referrerPolicy='no-referrer'
 frame.credentialless=true
 frame.src=new URL(bridgePath,origin).href
 const {port1,port2}=new MessageChannel()
 let ready,rejectPending,id=0
 const stop=()=>rejectPending(signal.reason)
 // One dedicated port, one outstanding request, one time budget for the whole read.
 function request(payload){
  signal.throwIfAborted()
  return new Promise((resolve,reject)=>{
   rejectPending=reject
   const sequence=++id
   port1.onmessage=({data})=>{
    if(data?.id!==sequence)return
    if(data.ok!==true)reject(Error('Helios bridge declined a read.'))
    else resolve(data.value)
   }
   port1.postMessage({...payload,id:sequence})
  })
 }
 try{
  await new Promise((resolve,reject)=>{
   rejectPending=reject
   ready=event=>{
    if(event.origin!==origin||event.source!==frame.contentWindow||
      event.data?.protocol!==protocol||event.data.type!=='ready')return
    window.removeEventListener('message',ready)
    try{
     event.source.postMessage({protocol,type:'connect'},origin,[port2])
     resolve()
    }catch(error){reject(error)}
   }
   signal.addEventListener('abort',stop,{once:true})
   window.addEventListener('message',ready)
   document.body.append(frame)
  })
  const definitions=await request({type:'catalog'})
  check(Array.isArray(definitions)&&definitions.length<=100&&[catalogTool,quoteTool].every(name=>{
   const matches=definitions.filter(item=>item?.name===name)
   return matches.length===1&&matches[0].effect==='read'&&matches[0].availability==='bridge'
  }),'Helios read-only actions unavailable.')
  return await read((name,args)=>request({type:'execute',name,args,requestId:crypto.randomUUID()}))
 }finally{
  window.removeEventListener('message',ready)
  signal.removeEventListener('abort',stop)
  port1.close()
  port2.close()
  frame.remove()
 }
}

function cents(value){
 check(Number.isFinite(value)&&value>=0&&value<=1000000&&Math.round(value*100)/100===value,'Invalid Helios price.')
 return Math.round(value*100)
}

export async function independentQuote(hours,consent,log=()=>{},signal){
 check(Number.isInteger(hours)&&hours>=1&&hours<=12,'Helios accepts 1–12 whole node-hours.')
 signal?.throwIfAborted()
 check(await consent({origin,purpose:'Read the Helios demo catalog and compare two H100 quotes.',
  shared:'IP address, site origin, random request IDs, H100 node, demo slot, '+hours+' node-hours and both rate tiers. No budget or key.'})===true,'Permission declined.')
 const timeout=AbortSignal.timeout(20000)
 const limit=signal?AbortSignal.any([signal,timeout]):timeout
 limit.throwIfAborted()
 await discover(limit)
 log('Helios manifest found. Checking the read-only actions in its own frame.')
 return withBridge(limit,async execute=>{
  const catalog=await execute(catalogTool,{})
  const nodes=Array.isArray(catalog?.instruments)?catalog.instruments.filter(item=>item?.id===instrumentId):[]
  const node=nodes[0],slot=node?.openSlots?.[0]
  check(catalog?.facilityName==='Helios Core Facility'&&catalog.currency==='USD'&&nodes.length===1&&
   node.name===instrumentName&&node.category==='Compute'&&Array.isArray(node.openSlots)&&
   typeof slot==='string'&&/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(slot),'Invalid Helios H100 catalog or missing demo slot.')
  log('get_facility_catalog returned one matching 8× H100 node.')
  async function quote(rateTier){
   const result=await execute(quoteTool,{instrumentId,hours,slot,rateTier})
   check(result?.ok===true&&result.instrumentId===instrumentId&&result.instrumentName===instrumentName&&
    result.rateTier===rateTier&&result.slot===slot&&result.hours===hours,'Helios quote terms do not match.')
   const {hourlyRateUsd,setupFeeUsd,totalUsd}=result
   check(hourlyRateUsd===node[rateTier+'RateUsd']&&setupFeeUsd===node.setupFeeUsd&&
    cents(totalUsd)===hours*cents(hourlyRateUsd)+cents(setupFeeUsd),'Helios quote disagrees with the catalog.')
   log('Verified check_slot_quote for the '+rateTier+' tier against the catalog.')
   return {hourlyRateUsd,setupFeeUsd,totalUsd}
  }
  const academic=await quote('academic'),external=await quote('external')
  const evidence={origin,checkedAt:new Date().toISOString(),instrumentId,instrumentName,hours,currency:'USD',
   unit:'node-hour',slot,availability:'demo only',academic,external}
  const line=(tier,q)=>tier+' $'+q.totalUsd.toFixed(2)+' ($'+q.hourlyRateUsd.toFixed(2)+'/node-hour + $'+q.setupFeeUsd.toFixed(2)+' setup)'
  const answer=['Helios Core demo · '+instrumentName+' · '+hours+' h · USD',line('Academic',academic),line('External',external),
   'Example slot '+slot+'. Academic eligibility and real availability are unverified. No booking made.'].join('\n')
  return {answer,sources:[origin+'/',manifestUrl],evidence}
 })
}
