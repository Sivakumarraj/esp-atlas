import {seal,verify,tariff,evaluate,regions,runMarket,money} from './adaptive.mjs'
import {independentQuote} from './external.mjs'
import {parseGoal,chooseRoute,decide} from './decision.mjs'
import {mountBuilder,readAgents} from './builder.mjs'
import {runService,summarizeLocal} from './services.mjs'
import {bindDevice,offer,loadTariff,loadPeer,newLedger,PEER} from './live.mjs'
import {questions,audit} from './device.mjs'
import {useProvider} from './inference.mjs'
import {makeTerrain} from './terrain.mjs'
const $=id=>document.getElementById(id)
const locations={
 gpu:[18,26,'GPU desk','◆','#83c1ff','Compare GPU plans for 600 hours under $350'],
 peer:[18,73,'Auditor','✓','#cbb1ff','Compare GPU plans for 600 hours'],
 hub:[50,49,'ESP','✦','#67efd0',''],
 events:[80,24,'Events','◷','#ffcd86','Find events'],
 resources:[80,74,'Resources','▤','#81cbff','Find resources'],
 weather:[50,16,'Weather','☼','#ffca78','Check weather in Bengaluru'],
 budget:[50,82,'Budget','＄','#70ddbf','Compare GPU plans for 600 hours at most $348']
}
let privateGoal,current,receipt,publicText,history=[]
let sessionGoal=null,modeId='catalog',suggestion=''
const modes={
 catalog:['Compare GPU plans for 600 hours under $350','Check the fictional GPU catalog against a partner. Then change the hours or budget in a follow-up.'],
 market:['Compare GPU plans for 220 hours under $350','SageMaker training · ml.g5.xlarge · USD on demand. Check regional list prices without a key. Compute only, excluding tax, transfer and storage.'],
 helios:['Compare GPU plans for 3 hours under $250','Read the independent Helios demo. One 8× H100 node, 1–12 hours. Compare both tiers without booking.']
}
const geo={gpu:'Mumbai',peer:'Virginia',events:'Ireland',weather:'Weather',resources:'Resources',budget:'Budget',hub:'ESP'}
function switchMode(id){
 if(current)return
 modeId=id;sessionGoal=null;clear()
 for(const key of Object.keys(modes))$(key+'Mode').setAttribute('aria-pressed',key===id)
 for(const [key,loc] of Object.entries(locations)){
  const label=id==='market'?geo[key]:id==='helios'&&key==='peer'?'Helios':loc[2]
  $('pin-'+key).querySelector('span').textContent=label
  $('pin-'+key).disabled=id==='market'&&['gpu','peer','events'].includes(key)
 }
 $('catalogFields').hidden=id!=='catalog'
 $('marketFields').hidden=id!=='market'
 $('context').textContent=modes[id][1]
 $('goal').value=modes[id][0]
}
for(const id of Object.keys(modes))$(id+'Mode').onclick=()=>switchMode(id)
$('priceOnly').onclick=()=>{select(suggestion);$('priceOnly').hidden=true}
function insight(title,lines){
 const box=$('insight')
 box.hidden=false;box.replaceChildren()
 const heading=document.createElement('b');heading.textContent=title;box.append(heading)
 for(const line of lines){const p=document.createElement('p');p.textContent=line;box.append(p)}
}
function formatRows(rows,hours){
 return rows.map(r=>regions[r.region]+' '+money(r.cents)).join(' · ')+' for '+hours+' h'
}
async function market(goal,signal){
 const limit=Number($('reads').value),strategy=$('stopRule').value
 log('NSGA-II · balance coverage against public reads. Three regions from one publisher. Fixed order breaks ties.')
 const result=await runMarket({...goal,limit,goal:strategy,signal,log,consent,onContact:r=>light({'ap-south-1':'gpu','us-east-1':'peer','eu-west-1':'events'}[r])})
 const {quotes,rows,calls,fit}=result
 light('budget')
 const best=rows[0]
 const base=rows.find(r=>r.region==='ap-south-1')
 const first=base?'Mumbai only · '+money(base.cents):'Mumbai unavailable'
 const diff=base?' · '+money(base.cents-best.cents)+' saved vs Mumbai':''
 const answer=(fit?regions[best.region]+' · '+money(best.cents)+(goal.cap===null?' lowest checked':' meets the limit'):'No checked region meets your limit.')+
  '\n'+calls+' of '+limit+' reads used. '+(calls<limit?'Stopped early. Unchecked regions could cost less. ':'')+'List prices only. Capacity unverified.'
 publicText='AWS SageMaker training · ml.g5.xlarge · '+formatRows(rows,goal.hours)
 insight('Baseline vs adaptive route',[first+diff,...quotes.map(q=>regions[q.region]+' · $'+q.price.replace(/0+$/,'')+'/h · '+money(rows.find(r=>r.region===q.region).cents)+' · '+q.published.slice(0,10)),
  'One publisher · '+quotes.length+' valid region files · '+(3-calls)+' fewer reads than a full scan.'])
 return {answer,quotes,attempted:result.attempted,sources:rows.map(r=>r.source)}
}
async function helios(goal,signal){
 const result=await independentQuote(goal.hours,consent,log,signal)
 light('peer');light('budget')
 const note=({totalUsd})=>goal.cap===null?'No limit':(goal.strict?Math.round(totalUsd*100)<goal.cap:Math.round(totalUsd*100)<=goal.cap)?'Within budget':'Outside budget'
 const {academic,external}=result.evidence
 insight('Helios · independently published example',['Academic · '+note(academic),'External · '+note(external),'A whole node and two eligibility tiers. No direct comparison with a single GPU.'])
 publicText=result.answer
 return result
}

const anchors={}
function light(id){
 $('pin-'+id)?.classList.add('lit')
 $('line-'+id)?.classList.add('lit')
}
function select(request){
 if(current)return
 $('goal').value=request
 $('goal').focus()
}
for(const [id,[x,y,label,glyph,color,request]] of Object.entries(locations)){
 anchors[id]={x,y,color,rx:17,ry:22}
 const pin=document.createElement('button')
 pin.id='pin-'+id
 Object.assign(pin.style,{left:x+'%',top:y+'%'})
 pin.style.setProperty('--accent',color)
 pin.innerHTML='<b aria-hidden="true">'+glyph+'</b><span>'+label+'</span>'
 pin.onclick=()=>{if(current)return;if(modeId==='helios'&&id==='peer'){select(modes.helios[0]);return}switchMode('catalog');if(id==='peer')$('routing').value='audit';select(request)}
 $('places').append(pin)
 if(id!=='hub'){
  const path=document.createElementNS('http://www.w3.org/2000/svg','path')
  path.id='line-'+id
  path.setAttribute('d','M50 49 Q'+(x/2+22)+' '+(y/2+22)+' '+x+' '+y)
  $('routes').append(path)
 }
}
makeTerrain($('ground'),anchors,100,100,false)
light('hub')
function agents(){
 $('myAgents').replaceChildren()
 for(const a of readAgents()){
  const b=document.createElement('button')
  b.textContent=a.name;b.title=a.request
  b.onclick=()=>{switchMode('catalog');select(a.request);light(a.task)}
  $('myAgents').append(b)
 }
}
mountBuilder($('agentStudio'),agents)
agents()
$('buildAgent').onclick=()=>$('workbench').showModal()
$('workbench').querySelector('.close').onclick=()=>$('workbench').close()
function log(message){
 history.push(message)
 const li=document.createElement('li');li.textContent=message
 $('activity').append(li);$('activity').scrollTop=$('activity').scrollHeight
}
$('inspectRun').onclick=()=>{
 if(!receipt||current)return
 $('detailsBody').textContent=JSON.stringify(receipt,null,2)
 $('detailsDialog').showModal()
}
$('detailsDialog').querySelector('.close').onclick=()=>$('detailsDialog').close()
for(const item of document.querySelectorAll('[data-view]'))item.addEventListener('click',()=>document.querySelector('.top').scrollIntoView())
function clear(){
 $('lastRun').hidden=$('inspectRun').hidden=true
 $('detailsBody').replaceChildren()
 suggestion='';$('sessionNote').textContent='';$('insight').hidden=$('priceOnly').hidden=true;privateGoal=null;$('december').hidden=true;history=[];receipt=null;publicText=''
 for(const id of ['activity','verdict','sources','summaryLocal'])$(id).replaceChildren()
 $('ollama').hidden=$('downloadRun').hidden=true
 document.querySelectorAll('#mission .lit').forEach(el=>el.classList.remove('lit'))
 light('hub')
}
$('resetDesk').onclick=()=>{switchMode('catalog');select('');$('routing').value='audit';$('method').value='rules'}
function busy(controller){
 current=controller
 for(const el of document.querySelectorAll('#goalForm :is(button,textarea,select),#atlasBar button,.modes button,#resetDesk,#inspectRun,#december,#replayRun,#ollama'))el.disabled=!!controller
 for(const key of Object.keys(locations))$('pin-'+key).disabled=!!controller||(modeId==='market'&&['gpu','peer','events'].includes(key))
 $('stopMission').hidden=!controller
}
$('stopMission').onclick=()=>current?.abort()
addEventListener('pagehide',()=>current?.abort())
function consent({origin,purpose,shared}){
 const {signal}=current
 signal.throwIfAborted()
 $('purpose').textContent=purpose
 $('contactOrigin').textContent=origin
 $('shared').textContent=shared+' No key or private budget.'
 $('permission').hidden=false
 $('permitOnce').focus()
 return new Promise(resolve=>{
  const finish=ok=>{
   signal.removeEventListener('abort',cancel)
   $('permission').hidden=true
   log((ok?'Allowed':'Declined')+' · '+purpose+' · '+origin+(ok?' · '+shared:''))
   resolve(ok)
  }
  const cancel=()=>finish(false)
  signal.addEventListener('abort',cancel,{once:true})
  $('permitOnce').onclick=()=>finish(true)
  $('denyOnce').onclick=cancel
 })
}
async function onDevice(graph,hours,signal){
 if(!await consent({origin:'cdn.jsdelivr.net · huggingface.co · hf.co',purpose:'Download FLAN-T5 Small and runtime',shared:'About 95 MB. Hosts see IP and public asset requests.'}))throw Error('Download declined.')
 const worker=new Worker('./model-worker.mjs',{type:'module'})
 try{
  return await new Promise((resolve,reject)=>{
   const raw={}
   const fail=()=>reject(Error('On-device verification failed. No model fallback.'))
   signal.addEventListener('abort',fail,{once:true})
   worker.onerror=fail
   worker.onmessage=({data})=>{
    if(data.type==='step')log('Local model · '+(data.index+1)+' of 3')
    if(data.type==='value')raw[['hours','rate','fee'][data.index]]=data.value
    if(data.type==='error')fail()
    if(data.type==='done')resolve(raw)
   }
   worker.postMessage(questions(hours,graph.partner))
  })
 }finally{worker.terminate()}
}
async function gpu(goal,signal){
 const {hours,cap,strict}=goal
 const mode=$('method').value
 const choice=chooseRoute({peer:true,local:true,prefer:$('routing').value})
 log(choice.reason)
 let ledger=newLedger(),peer=null
 if(choice.route==='peer'&&await consent({origin:PEER,purpose:'Load the '+hours+'-hour price auditor?',shared:'Read public manifest and graph. Host sees IP. Agent runs here.'})){
  light('peer')
  try{
   peer=await loadPeer({consent:true,signal,ledger})
   log('Checked price_auditor · second site, same underlying rate card.')
  }catch(e){
   signal.throwIfAborted()
   if(!await consent({origin:'This browser',purpose:'External audit unavailable. Continue locally?',shared:'No peer verification. The local catalog will be used.'}))throw Error('No route approved.')
   ledger=newLedger()
  }
 }
 signal.throwIfAborted()
 log('Offer desk → '+(mode==='rules'?'rate check':peer?'price_auditor':'local_calculator')+' · '+hours+' h')
 let bill
 if(mode==='byok'){
  bill=await new Promise((resolve,reject)=>{
   useProvider({hours,ledger,peer,log,done:resolve,fail:()=>reject(Error('No verified model result. Open a new task to retry.'))})
   signal.addEventListener('abort',()=>$('closeLive').click(),{once:true})
  })
  $('closeLive').click()
 }else{
  const graph=await bindDevice({peer,ledger,signal,hours})
  let totals
  if(mode==='device')totals=audit(hours,await onDevice(graph,hours,signal))
  else{
   log('Arithmetic only · local rate check. No model or partner instructions executed.')
   const aCents=hours*60,bCents=hours*42+9600
   totals={aCents,bCents,winner:aCents<bCents?'A':'B',differenceCents:Math.abs(aCents-bCents)}
  }
  bill=graph.verify(totals)
 }
 signal.throwIfAborted()
 const {aCents,bCents}=bill
 light('budget')
 const outcome=decide(bill,cap,strict)
 log(cap===null?'No private ceiling set.':'Applied private budget locally.')
 publicText='Original demo catalog · '+hours+' h · Aurora $'+(aCents/100).toFixed(2)+' · Orbit $'+(bCents/100).toFixed(2)
 return {answer:outcome.answer+'\n'+publicText,sources:['./atlas.network.json',...(peer?[PEER+'/offer_audit.network.json']:[])],bill:{aCents,bCents},mode}
}

function show(result){
 $('verdict').textContent=result.answer
 for(const [i,url] of result.sources.entries()){
  const a=document.createElement('a')
  a.href=url;a.rel='noreferrer';a.target='_blank';a.textContent='Source '+(i+1)+' ↗'
  $('sources').append(a)
 }
 $('lastRun').hidden=true; $('inspectRun').hidden=$('downloadRun').hidden=false
 $('ollama').hidden=!publicText
 $('verdict').focus({preventScroll:true});$('verdict').scrollIntoView({block:'nearest'})
}
$('goalForm').onsubmit=async e=>{
 e.preventDefault()
 if(current)return
 clear()
 busy(new AbortController())
 const {signal}=current
 try{
  const request=$('goal').value
  const goal=parseGoal(request,sessionGoal)
  if(goal.task!=='gpu'&&modeId!=='catalog')throw Error('Switch to the auditor demo to ask about weather, events or resources.')
  if(/tomorrow|forecast/i.test(request))throw Error('Only current conditions are available.')
  if(modeId==='catalog')light(goal.task)
  const result=modeId==='market'?await market(goal,signal):modeId==='helios'?await helios(goal,signal):goal.task==='gpu'?await gpu(goal,signal):await runService(goal.task,request,consent,log,signal)
  signal.throwIfAborted()
  publicText||=result.answer
  sessionGoal=goal.task==='gpu'?goal:null
  if(sessionGoal)$('sessionNote').textContent=goal.hours+' h · '+(goal.cap===null?'No private limit':(goal.strict?'Under ':'Up to ')+money(goal.cap))+' · Try “What if I need '+(modeId==='helios'?4:500)+' hours instead?”'
  receipt={version:2,at:new Date().toISOString(),task:modeId==='catalog'?goal.task:modeId,hours:goal.hours,...result,answer:publicText,history:[...history]}
  show(result)
  if(result.bill){privateGoal=goal;$('december').hidden=false}
 }catch(error){
  if(error.suggestion){suggestion=error.suggestion;$('priceOnly').hidden=false}
  $('verdict').textContent=signal.aborted?'Task cancelled.':(error instanceof TypeError?'Service unreachable. Check browser access or try the public HTTPS site. No result verified.':error.message)
 }finally{busy(null)}
}
$('ollama').onclick=async()=>{
 busy(new AbortController())
 try{
  $('summaryLocal').textContent='Checking Ollama…'
  const result=await summarizeLocal(publicText,consent,current.signal)
  $('summaryLocal').textContent='Local model · selected excerpt · '+result
 }catch(e){$('summaryLocal').textContent='No summary. '+e.message+' Check local Ollama and browser origin access.'}
 finally{busy(null)}
}
$('downloadRun').onclick=async()=>{
 if(current||!receipt)return
 const signed=await seal(receipt)
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(signed,null,2)],{type:'application/json'}))
 a.download='esp-run.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
$('replayRun').onclick=()=>$('receiptInput').click()
$('receiptInput').onchange=async e=>{
 const file=e.target.files[0];e.target.value=''
 if(!file||current)return
 clear();sessionGoal=null
 busy(new AbortController())
 try{
  if(file.size>64000)throw Error()
  const data=JSON.parse(await file.text())
  if(data.version!==2||!['market','helios','gpu','events','resources','weather'].includes(data.task)||!Array.isArray(data.history)||data.history.length>60||typeof data.answer!=='string'||!await verify(data))throw Error()
  light(data.task)
  let answer
  if(data.task==='gpu'){
   const b=data.edition==='december'?tariff(data.card,data.hours):offer(data.hours)
   if(b.aCents!==data.bill.aCents||b.bCents!==data.bill.bCents)throw Error()
   answer='Recomputed '+(data.edition==='december'?'December':'catalog')+' · '+decide(b).answer
  }else if(data.task==='market'){
   const {rows}=evaluate(data.quotes,data.hours,Date.parse(data.at))
   answer='Recomputed regional list prices · '+formatRows(rows,data.hours)
  }else if(data.task==='helios'){
   const {academic,external,hours}=data.evidence
   if(data.hours!==hours||![academic,external].every(q=>Math.round(100*q.totalUsd)===hours*Math.round(100*q.hourlyRateUsd)+Math.round(100*q.setupFeeUsd)))throw Error()
   answer='Recomputed Helios demo · '+money(Math.round(100*academic.totalUsd))+' academic · '+money(Math.round(100*external.totalUsd))+' external'
  }else answer='Archived excerpt · '+data.answer
  $('verdict').textContent=answer+'\nFile integrity checked against the enclosed key. Issuer identity unverified. Private limit omitted.'
  for(const line of data.history)log('Archive · '+String(line).slice(0,300))
 }catch{$('verdict').textContent='Invalid receipt, legacy format or inconsistent evidence.'}
 finally{busy(null)}
}

$('december').onclick=async()=>{
 if(current||!privateGoal)return
 const {hours,cap,strict}=privateGoal
 busy(new AbortController())
 const {signal}=current
 try{
  const {decision}=await import('./evidence.mjs')
  const {claims,sources}=decision('stale')
  log(claims.length+' demo reports trace to '+sources+' expired source. Checking the December issuer.')
  if(!await consent({origin:PEER,purpose:'Verify December pricing for '+hours+' h?',shared:'One public tariff request and your IP. No model call.'})){
   log('December not checked. Existing result covers the original catalog only.')
   return
  }
  light('peer')
  const card=await loadTariff(AbortSignal.any([signal,AbortSignal.timeout(15000)]))
  signal.throwIfAborted()
  const bill=tariff(card,hours)
  const outcome=decide(bill,cap,strict)
  publicText='December demo · '+hours+' h · Aurora '+money(bill.aCents)+' · Orbit '+money(bill.bCents)+' · fee '+money(100*card.fee)
  log('Validated the December tariff and recalculated both totals locally.')
  insight('Original vs December',['Original Orbit '+money(receipt.bill.bCents)+' → '+money(bill.bCents),'Hourly rate '+money(card.rate)+' · monthly fee '+money(card.fee*100)])
  receipt={version:2,at:new Date().toISOString(),task:'gpu',hours,edition:'december',card,answer:publicText,bill,history:[...history],sources:[PEER+'/tariff.json','./evidence.html']}
  $('sources').replaceChildren()
  $('summaryLocal').textContent=''
  $('december').hidden=true
  show({...receipt,answer:outcome.answer+'\n'+publicText})
 }catch{
  clear()
  $('verdict').textContent='December tariff unavailable or invalid. No recommendation.'
 }finally{busy(null)}
}
