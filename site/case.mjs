import {PEER,newLedger,loadPeer,loadTariff,bindDevice} from './live.mjs'
import {questions} from './device.mjs'
import {makeTerrain} from './terrain.mjs'
const $=id=>document.getElementById(id),land=document.querySelector('.land')
try{
 initialize(await import('./evidence.mjs'))
}catch{
 $('verdict').dataset.state='hold'
 $('verdict').textContent='Source unavailable or invalid. Reload to retry. No recommendation.'
 for(const el of document.querySelectorAll('button,select'))el.disabled=true
}
function initialize({challenge,cases,source,decision,study,benchmark,receipt,replay,parseCard,tryChannels,channelTrial}){
const anchors=[[130,240,320,330,'#386ea4'],[455,260,237,187,'#7a594c'],[695,135,310,211,'#2b8274'],[680,485,260,265,'#575385']]
makeTerrain($('relief'),anchors.map(([x,y,rx,ry,color])=>({x,y,rx,ry,color})),840,620,false)
let policy=study.id,task,worker,record
const select=$('scenario')
for(const [k,name] of Object.entries(cases))select.add(new Option(name,k))
const names={desk:'Catalog',issuer:'Issuer',reserve:'Reserve'}
const current=()=>decision(select.value,policy)
function show(state,msg){$('verdict').dataset.state=state;$('verdict').textContent=msg}
function inspect(i){
 const {desk,claims,sources}=current()
 const notes=claims.map(c=>c.agent+' cites '+c.root+' in '+c.file+'. Orbit $'+c.quote/100+' vs Aurora $360.')
 notes.push(sources===1?'One catalog · '+desk.root+' · Orbit at 42¢/h plus $96. '+(desk.month===11?'This card expired in November.':'Valid in this scenario.'):'Three declared roots · '+claims.map(c=>c.root).join(' / ')+'. All records are fictional.',
 'The issuer publishes a separate December fee. The network is contacted only with permission.',
 'A local copy of the December bulletin can replace an unavailable issuer. It adds no independent vote.')
 $('inspect').textContent=notes[i]
 document.querySelectorAll('.pin').forEach((p,j)=>p.setAttribute('aria-pressed',i===j))
}
document.querySelectorAll('.pin').forEach((p,i)=>p.onclick=()=>inspect(i))
function reset(){
 const k=select.value,{plan,desk,sources}=current()
 $('nextLab').hidden=true;record=null;$('save').disabled=true;$('record').textContent='Save a completed verification or replay a receipt locally. No network access is needed for replay.'
 $('phase').textContent='ESP · '+policy
 $('counts').textContent='3 quotes / '+sources+' source'+(sources===1?'':'s')
 $('hub').textContent=sources>1?'Match':'Catalog'
 for(const [i,c] of current().claims.entries()){
  document.querySelector('[data-node="'+i+'"] small').textContent=c.quote<36000?'Orbit':c.quote>36000?'Aurora':'Tie'
 }
 $('age').textContent=desk.month===11?'Expired':'Current'
 $('channel').textContent=k==='outage'?'Offline':plan.includes('issuer')?'December':'Unused'
 land.classList.toggle('backup',plan.includes('reserve'))
 land.classList.toggle('off',!plan.includes('issuer')||k==='outage')
 land.classList.remove('verified')
 $('headline').textContent=({stale:'One expired source',missing:'No current evidence',conflict:'Check both current cards',current:'One current source',backup:'Two paths to one bulletin',outage:'Rehearse an outage',echo:'One source, three copies',distinct:'Three matching sources'})[k]
 $('explain').textContent=({stale:'Three agents read the November catalog. Ask the issuer for December terms before choosing a plan.',missing:'The catalog expired. With the issuer removed, three copies cannot justify a decision.',conflict:'The catalog now claims December validity. Compare both fees. Any disagreement blocks the quote.',current:'In this alternate case the catalog was renewed. The model can read it locally without asking a partner.',backup:'If a source is offline, a second channel can supply the same terms. Duplicate copies count once.',outage:'Simulated network loss. The issuer is disabled. A local reserve holds the December bulletin.'})[k]
 if(k==='echo'||k==='distinct')$('explain').textContent='Strict mode requires three distinct current source IDs and matching prices. '+(plan.length?'The catalog, contract and invoice agree.':'Three copies of the same catalog count once. Try “Strict · Three sources”.')
 $('path').textContent=plan.length?plan.map(x=>names[x]).join(' → if offline, ' )+' → AI reader → Calculator':'Catalog → Stop'
 $('run').disabled=!plan.length
 $('notice').textContent=plan.length?'FLAN-T5 Small runs here. First load ≈120 MB from Hugging Face and jsDelivr. No account or paid calls. '+(plan.includes('issuer')&&k!=='outage'?'May read the project’s peer site at '+PEER+'. Your IP is visible to download hosts.':'No peer request.'):'Choose another case to verify a price.'
 show(plan.length?'idle':'hold',plan.length?'':'No recommendation')
 inspect(3)
}
select.onchange=reset
function busy(on){
 select.disabled=on;$('stop').hidden=!on;$('run').hidden=on;$('replay').disabled=on
 for(const e of document.querySelectorAll('[data-policy]'))e.disabled=on
}
function cancel(){
 task?.abort();task=null;worker?.terminate();worker=null;busy(false)
 show('hold','Cancelled. No recommendation.')
}
$('stop').onclick=cancel
window.addEventListener('pagehide',()=>{if(task)cancel();worker?.terminate();worker=null})
function read(prompts,signal){
 return new Promise((resolve,reject)=>{
  worker??=new Worker('./model-worker.mjs',{type:'module'})
  const values={}
  function fail(){reject(Error('Model unavailable'))}
  worker.onerror=fail
  worker.onmessage=({data})=>{
   if(signal.aborted)return
   if(data.type==='download')show('loading','Weights · '+data.mb+' / 95 MB')
   else if(data.type==='step')show('loading','Reading field '+(data.index+1)+' of 3…')
   else if(data.type==='value')values[['hours','rate','fee'][data.index]]=data.value
   else if(data.type==='done')resolve(values)
   else fail()
  }
  signal.addEventListener('abort',fail,{once:true})
  worker.postMessage(prompts)
 })
}
function describe(r){
 return (r.winner?r.winner+' saves $'+r.gap/100:'Conflicting fees · No recommendation')+'\nAurora $'+r.aurora/100+' · Orbit $'+r.orbit/100
}
async function fetchPrice(request){
 try{return await request()}
 catch(e){
  if(e instanceof TypeError)throw Object.assign(Error('Price host unavailable.'),{code:'transport'})
  throw e
 }
}
async function reservePrice(signal){
 const response=await fetchPrice(()=>fetch('./evidence-reserve.json',{credentials:'omit',redirect:'error',cache:'no-store',signal}))
 if(response.status!==200)throw Object.assign(Error('Reserve returned HTTP '+response.status+'.'),{code:'http'})
 return parseCard(await response.json())
}
$('run').onclick=async()=>{
 if(task)return
 reset()
 const k=select.value,{plan}=current()
 if(!plan.length)return
 const control=new AbortController(),signal=control.signal
 task=control;busy(true)
 const timer=setTimeout(()=>{if(task===control){cancel();show('hold','Timed out. No recommendation.')}},180000)
 try{
  const {attempts,value:{card,graph}}=await tryChannels(k,policy,signal,async step=>{
   const ledger=newLedger()
   show('loading','Checking the network…')
   const peer=step==='issuer'?await loadPeer({signal,ledger,consent:true}):null
   const graph=await bindDevice({peer,ledger,signal,hours:600})
   const card=peer?parseCard(await fetchPrice(()=>loadTariff(signal))):step==='reserve'?await reservePrice(signal):source(k,step)
   return {card,graph}
  })
  signal.throwIfAborted()
  // The registered action reads the original catalog. Never apply it to a revised tariff.
  const original=current().claims[0].quote
  graph.verify({aCents:36000,bCents:original,winner:'B',differenceCents:36000-original})
  const prompts=questions(600,graph.partner,card.fee)
  show('loading','Preparing the on-device model…')
  const raw=await read(prompts,signal)
  signal.throwIfAborted()
  const r=receipt(k,policy,attempts,raw)
  record=r
  if(attempts.join()==='issuer,reserve'&&policy===study.id){
   exerciseProof=r; $('nextLab').hidden=false
   $('train').hidden=false
   $('advice').textContent=(k==='outage'?'Simulated outage.':'Issuer request failed.')+' The reserve worked. Train a policy for this failure pattern.'
  }
  $('save').disabled=false
  const recovery=r.recovery==='observed'?'First channel unavailable · ':r.recovery==='simulated'?'Simulated outage · ':''
  $('record').textContent=attempts.map(x=>names[x]).join(' → ')+' · '+recovery+card.root+' · Model read '+raw.hours+' / '+raw.rate+' / '+raw.fee+' (hours, cents per hour, monthly USD).'
  land.classList.toggle('verified',attempts.at(-1)==='issuer')
  $('inspect').textContent=r.winner==='Aurora'?'The $24 fee increase reverses the $12 lead. The three original votes shared one catalog.':r.winner?'The renewed catalog validates the original price.':'Both cards claim December. The catalog says $96 and the issuer says $120. Resolve the discrepancy first.'
  show(r.winner?'pass':'hold',describe(r))
 }catch(e){
  if(task===control){worker?.terminate();worker=null;show('hold','Verification failed. No recommendation. '+e.message)}
 }finally{clearTimeout(timer);if(task===control){task=null;busy(false)}}
}
function download(data,name){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
 a.download=name+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
}
$('save').onclick=()=>{if(record)download(record,'esp-receipt')}
$('replay').onclick=()=>$('file').click()
$('file').onchange=async()=>{
 const f=$('file').files[0];$('file').value=''
 if(!f||task)return
 try{
  if(f.size>8192)throw Error()
  const r=replay(JSON.parse(await f.text()))
  $('record').textContent='Local replay · '+cases[r.scenario]+' · '+describe(r)+' · Recomputed from file. Origin and model execution are unverified.'
 }catch{$('record').textContent='Receipt rejected. Check the file and version.'}
}
let exerciseProof,proposal
function reveal(){
 select.value='outage';reset()
 document.querySelector('.scene').scrollIntoView()
}
$('exercise').onclick=reveal
$('train').onclick=()=>{
 if(!exerciseProof)return
 proposal=challenge(exerciseProof)
 const {before,after,base,trade,candidate,canApply}=proposal
 $('comparison').hidden=false
 $('metrics').replaceChildren()
 for(const [name,a,b] of [['Frequent outages',before,after],['Normal traffic',base,trade]]){
  const tr=$('metrics').insertRow()
  tr.insertCell().textContent=name
  for(const k of ['correct','unsafe','calls'])tr.insertCell().textContent=a[k]+' → '+b[k]
 }
 $('advice').textContent=candidate.id+(canApply?' passed. Try the reserve first when available. Check the cost under normal traffic before applying.':' failed the safety or performance test. No change.')
 $('apply').hidden=!canApply
 $('train').hidden=true
}
$('apply').onclick=()=>{
 if(!proposal?.canApply)return
 policy=proposal.candidate.id
 $('apply').hidden=true
 $('undo').hidden=false
 $('advice').textContent='Reserve first is active in this tab. Rerun the case to see one lookup. Reload or roll back to restore the original policy.'
 reveal()
}
$('undo').onclick=()=>{
 policy=study.id
 $('undo').hidden=true
 $('apply').hidden=!proposal?.canApply
 $('advice').textContent='Restored the original policy. The issuer goes first.'
 reveal()
}
const rows=benchmark()
for(const x of rows){
 const tr=$('rows').insertRow()
 for(const v of [x.name,x.correct,x.wrong,x.held,x.calls])tr.insertCell().textContent=v
}
$('baseline').textContent='ESP and direct checks tie in this study. Shared safety rules account for much of the difference from majority voting.'
$('fit').textContent='NSGA-II searches 16 generations on 250 training cases for correct quotes and fewer lookups. The map uses '+study.id+'. The conflict check is mandatory.'
const channels=channelTrial()
for(const x of channels){
 const tr=$('channels').insertRow()
 for(const v of [x.name,x.correct,x.held,x.calls])tr.insertCell().textContent=v
}
const fixed=Math.min(channels[0].calls,channels[1].calls)
$('saving').textContent=(fixed-channels[2].calls)+' fewer lookups than the better fixed order in this simulation. All three routes reach the same decisions.'
$('export').onclick=()=>download({testSeed:1907,policy:study,rows,channelSeed:8603,channels},'esp-study')
reset()
}
