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
 pin.onclick=()=>{if(current)return;if(id==='peer')$('routing').value='audit';select(request)}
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
  b.onclick=()=>{select(a.request);light(a.task)}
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
function clear(){
 privateGoal=null;$('december').hidden=true;history=[];receipt=null;publicText=''
 for(const id of ['activity','verdict','sources','summaryLocal'])$(id).replaceChildren()
 $('ollama').hidden=$('downloadRun').hidden=true
 document.querySelectorAll('#mission .lit').forEach(el=>el.classList.remove('lit'))
 light('hub')
}
$('resetDesk').onclick=()=>{clear();select('');$('routing').value='audit';$('method').value='rules'}
function busy(controller){
 current=controller
 for(const el of document.querySelectorAll('#goalForm :is(button,textarea,select),#atlasBar button,#places button,#resetDesk,#december,#replayRun,#ollama'))el.disabled=!!controller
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
   log((ok?'Allowed':'Declined')+' · '+purpose+' · '+origin)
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
 const choice=chooseRoute({peer:hours===600,local:true,prefer:$('routing').value})
 log(choice.reason)
 let ledger=newLedger(),peer=null
 if(choice.route==='peer'&&await consent({origin:PEER,purpose:'Load the 600-hour price auditor?',shared:'Read public manifest and graph. Host sees IP. Agent runs here.'})){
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
 $('downloadRun').hidden=false
 $('ollama').hidden=!publicText
}
$('goalForm').onsubmit=async e=>{
 e.preventDefault()
 if(current)return
 clear()
 busy(new AbortController())
 const {signal}=current
 try{
  const request=$('goal').value
  const goal=parseGoal(request)
  if(/tomorrow|forecast/i.test(request))throw Error('Only current conditions are available.')
  light(goal.task)
  const result=goal.task==='gpu'?await gpu(goal,signal):await runService(goal.task,request,consent,log,signal)
  signal.throwIfAborted()
  publicText||=result.answer
  receipt={version:1,at:new Date().toISOString(),task:goal.task,hours:goal.hours,...result,answer:result.bill?publicText:result.answer,history:[...history]}
  show(result)
  if(result.bill&&goal.hours===600){privateGoal=goal;$('december').hidden=false}
 }catch(error){
  $('verdict').textContent=signal.aborted?'Task cancelled.':(error instanceof TypeError?'Service unreachable. Check browser access or try the public HTTPS site. No result verified.':error.message)
 }finally{busy(null)}
}
$('ollama').onclick=async()=>{
 busy(new AbortController())
 try{
  $('summaryLocal').textContent='Checking Ollama…'
  const result=await summarizeLocal(publicText,consent,current.signal)
  $('summaryLocal').textContent='Local model · unverified summary · '+result
 }catch(e){$('summaryLocal').textContent='No summary. '+e.message+' Check local Ollama and browser origin access.'}
 finally{busy(null)}
}
$('downloadRun').onclick=()=>{
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(receipt,null,2)],{type:'application/json'}))
 a.download='esp-run.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
$('replayRun').onclick=()=>$('receiptInput').click()
$('receiptInput').onchange=async e=>{
 const file=e.target.files[0];e.target.value=''
 if(!file||current)return
 clear()
 busy(new AbortController())
 try{
  if(file.size>64000)throw Error()
  const data=JSON.parse(await file.text())
  if(data.version!==1||!['events','resources','weather','gpu'].includes(data.task)||!Array.isArray(data.history)||data.history.length>50||typeof data.answer!=='string')throw Error()
  light(data.task)
  if(data.task==='gpu'){
   const b=data.edition==='december'&&data.hours===600?{aCents:36000,bCents:37200}:offer(data.hours)
   if(b.aCents!==data.bill.aCents||b.bCents!==data.bill.bCents)throw Error()
   $('verdict').textContent=(data.edition==='december'?'Recomputed December · ':'Recomputed catalog · ')+decide(b).answer+' Private ceiling omitted. Prior consent and decisions are not reused.'
  }else $('verdict').textContent='Archived excerpt · unverified, no new requests.\n'+data.answer
  for(const line of data.history)log('Archive · '+String(line).slice(0,300))
 }catch{$('verdict').textContent='Invalid receipt or inconsistent prices.'}
 finally{busy(null)}
}

$('december').onclick=async()=>{
 if(current||!privateGoal)return
 const {cap,strict}=privateGoal
 busy(new AbortController())
 const {signal}=current
 try{
  const {decision,parseCard}=await import('./evidence.mjs')
  const {claims,sources}=decision('stale')
  log(claims.length+' reports trace to '+sources+' expired source. Checking the December issuer.')
  if(!await consent({origin:PEER,purpose:'Verify December pricing for the previous 600 h?',shared:'One public tariff request and your IP. No model call.'})){
   log('December not checked. Existing result covers the original catalog only.')
   return
  }
  light('peer')
  const card=parseCard(await loadTariff(AbortSignal.any([signal,AbortSignal.timeout(15000)])))
  signal.throwIfAborted()
  const bill={aCents:36000,bCents:600*card.rate+100*card.fee}
  const outcome=decide(bill,cap,strict)
  publicText='December demo · 600 h · Aurora $360 · Orbit $'+bill.bCents/100+' · monthly fee changed from $96 to $120.'
  log('Validated the December tariff. Reapplied the original private limit.')
  receipt={version:1,at:new Date().toISOString(),task:'gpu',hours:600,edition:'december',answer:publicText,bill,history:[...history],sources:[PEER+'/tariff.json','./evidence.html']}
  $('sources').replaceChildren()
  $('summaryLocal').textContent=''
  $('december').hidden=true
  show({...receipt,answer:outcome.answer+'\n'+publicText})
 }catch{
  clear()
  $('verdict').textContent='December tariff unavailable or invalid. No recommendation.'
 }finally{busy(null)}
}
