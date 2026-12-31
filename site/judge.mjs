import {screen} from './interop.mjs'
import {bindDevice,loadPeer,newLedger,PEER} from './live.mjs'
import {questions,audit} from './device.mjs'

const $=id=>document.getElementById(id)
const panel=$('freePanel'), result=$('freeResult'), hours=$('hours'), usePeer=$('withPeer')
const fields=['hours','rate','fee']
const money=c=>'$'+(c/100).toFixed(2).replace(/\.00$/,'')
let worker,attempt
function status(state,text){
 result.dataset.state=state
 result.textContent=text
}
function line(tag,text){
 const el=document.createElement(tag)
 el.textContent=text
 result.append(el)
}
function options(busy){
 for(const e of panel.querySelectorAll('input,[data-hours]'))e.disabled=busy
 $('stopFree').hidden=!busy
 $('runFree').hidden=busy
 const standard=hours.valueAsNumber===600
 usePeer.disabled=busy||!standard
 if(!standard)usePeer.checked=false
 $('peerNotice').textContent=standard?'Optional · '+PEER+' receives two public file requests including your IP. No key or task is sent.':'Other usage levels run locally. The partner is scoped to 600 hours.'
}
function resetInput(){options(false);status('idle','')}
function stop(message){
 $('ceiling').disabled=false
 attempt?.abort()
 worker?.terminate()
 worker=null;attempt=null
 $('runFree').textContent='Allow download & run free AI'
 options(false)
 status('idle',message)
}
function cancel(){stop('Cancelled. No result was issued.')}
$('closeFree').onclick=()=>{stop('');panel.close()}
panel.oncancel=()=>stop('')
panel.onclose=()=>{stop('');$('ceiling').value='350'}
window.addEventListener('pagehide',()=>{stop('');panel.close()})
$('stopFree').onclick=cancel
$('judge').onclick=()=>{
 hours.value=600;usePeer.checked=false
 resetInput();panel.showModal();panel.scrollTop=0
}
$('ceiling').oninput=resetInput
hours.oninput=resetInput
usePeer.onchange=resetInput
for(const b of panel.querySelectorAll('[data-hours]')) b.onclick=()=>{hours.value=b.dataset.hours;resetInput()}
function generate(prompts,signal){
 return new Promise((resolve,reject)=>{
  worker??=new Worker('./model-worker.mjs',{type:'module'})
  const values={}
  const unavailable=()=>reject(Error('Model unavailable. Check your connection and WebAssembly support, then try again. No fallback was used.'))
  worker.onerror=unavailable
  worker.onmessage=({data})=>{
   if(signal.aborted)return
   switch(data.type){
    case 'download':status('loading','Loading model weights · '+data.mb+' / 95 MB');break
    case 'step':status('loading','Running FLAN-T5 Small on this device · '+(data.index+1)+' of 3');break
    case 'value':values[fields[data.index]]=data.value;break
    case 'done':resolve({values,ms:data.ms});break
    default:unavailable()
   }
  }
  signal.addEventListener('abort',()=>reject(Error('Cancelled.')),{once:true})
  worker.postMessage(prompts)
 })
}
$('runFree').onclick=async()=>{
 if(attempt)return
 const h=hours.valueAsNumber,remote=usePeer.checked
 if(!Number.isInteger(h)||h<1||h>744){status('error','Choose 1 to 744 whole hours.');return}
 const limit=$('ceiling').value
 if(!/^\d{1,6}(?:\.\d{1,2})?$/.test(limit)){status('error','Enter a private limit in dollars and cents.');return}
 $('ceiling').disabled=true
 const run=new AbortController(),ledger=newLedger()
 const {signal}=run
 attempt=run
 options(true)
 status('loading',remote?'Checking partner manifest and graph…':'Checking the published network…')
 result.scrollIntoView({block:'nearest'})
 const timer=setTimeout(()=>{if(attempt===run){stop('');status('error','Time limit reached. Check your connection and try again.')}},180000)
 try{
  const peer=remote?await loadPeer({consent:true,signal,ledger}):null
  const graph=await bindDevice({peer,ledger,signal,hours:h})
  signal.throwIfAborted()
  status('loading','Preparing FLAN-T5 Small. The first download may take a minute…')
  const {values,ms}=await generate(questions(h,graph.partner),signal)
  signal.throwIfAborted()
  const bill=graph.verify(audit(h,values))
  const choice=screen(bill,limit)
  status('pass','')
  line('strong',choice.ok?'Within budget · awaiting approval':'Over budget · no deal')
  if(choice.ok){
   const approve=document.createElement('button')
   approve.id='approveQuote';approve.textContent='Approve local quote'
   approve.onclick=()=>{
    approve.replaceWith(document.createTextNode('Approved in this tab · no purchase'))
    const link=document.createElement('a')
    link.textContent='Download approved quote'
    link.download='esp-quote.json'
    link.href=URL.createObjectURL(new Blob([JSON.stringify({hours:h,...choice,terms:'Original GPU catalog · demonstration only',purchase:false})],{type:'application/json'}))
    link.onclick=()=>setTimeout(()=>{URL.revokeObjectURL(link.href);link.remove()},1000)
    result.append(link)
   }
   result.append(approve)
  }
  line('h3',(bill.winner==='B'?'Orbit':'Aurora')+' saves '+money(bill.differenceCents))
  line('p','Aurora '+money(bill.aCents)+' · Orbit '+money(bill.bCents)+' · '+h+' hours')
  line('code','Model read '+parseInt(values.hours,10)+' h · '+parseInt(values.rate,10)+' ¢/h · $'+parseInt(values.fee,10)+' fee')
  const log=document.createElement('details')
  const title=document.createElement('summary')
  title.textContent='Inspect model outputs'
  log.append(title)
  for(const [i,prompt] of questions(h,graph.partner).entries()){
   const row=document.createElement('p')
   row.textContent=prompt.split(' Question: ').at(-1)+' → '+values[fields[i]]
   log.append(row)
  }
  result.append(log)
  line('p','Verified by '+graph.agent+' · FLAN-T5 Small · 3 generations in '+(ms/1000).toFixed(2)+' s, excluding loading.')
  line('p',h===600?'Both totals match the website action.':'Both totals match the independent rate calculation.')
 }catch(e){
  if(!signal.aborted){
   worker?.terminate();worker=null
   status('error',e.message)
  }
 }finally{
  clearTimeout(timer)
  if(attempt===run){
   $('ceiling').disabled=false;attempt=null;options(false)
   $('runFree').textContent=worker?'Run free AI again':'Allow download & run free AI'
   result.scrollIntoView({block:'nearest'})
  }
 }
}
