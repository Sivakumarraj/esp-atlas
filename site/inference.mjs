import {otariRegion,providerList,customBase} from './providers.mjs'
import {loadPeer,runLive,newLedger,PEER,ROUTER,LIMITS} from './live.mjs'
const $=id=>document.getElementById(id)
let token='',peer,ledger,controller,running=false
function usage(){return ledger.calls+' model requests · '+ledger.input+' input and '+ledger.output+' output tokens reserved.'}
for(const [url,name] of Object.entries(providerList))$('router').add(new Option(name,url))
$('router').add(new Option('Custom','custom'))
let mission
export function useProvider(context){
 $('live').click()
 mission=context
 peer=context.peer;ledger=context.ledger
 $('apiHours').value=context.hours
 $('apiHours').disabled=$('load').disabled=true
 $('peerInfo').textContent=peer?'Approved auditor loaded for this task.':'Local network selected for this task.'
}
let activeRouter=''
function resetDestination(){
 clear()
 $('trust').checked=false
 try{$('destination').textContent='Send this dedicated key only to '+customBase($('gateway').value)}
 catch{$('destination').textContent='Enter a valid HTTPS gateway to confirm.'}
}
$('gateway').oninput=resetDestination
$('trust').onchange=clear
function switchProvider(){
 const router=$('router').value
 if(router!==activeRouter){resetDestination();activeRouter=router}
 $('customPanel').hidden=router!=='custom'
 $('disclosure').textContent='Allow up to '+LIMITS.calls+' requests to '+(router===ROUTER?otariRegion(token):router==='custom'?'your confirmed gateway':router)+'. Only this provider receives your key, public offer details and tool results. '+(router==='https://openrouter.ai/api/v1'?'Free model pool only. Availability varies.':'Provider charges may apply.')+' No automatic fallback. Closing clears your key. One action, one partner, depth 2, 60 seconds.'
}
$('router').onchange=switchProvider
function clear(){
 token='';$('key').value='';$('saved').textContent=''
}
function save(){
 token=$('key').value.trim()
 $('key').value=''
 switchProvider()
 $('saved').textContent=token?'Ready for this attempt':'Enter a key first'
}
function close(){
 mission?.fail();mission=null
 controller?.abort();controller=null;peer=null;running=false;clear();$('gateway').value='';$('trust').checked=false
 $('events').textContent='';$('peerInfo').textContent=''
 $('approval').hidden=true
}
function busy(x){for(const id of ['load','allow','start','save','gateway','trust','key','router','apiHours'])$(id).disabled=x}
$('live').onclick=()=>{
 close();busy(false);ledger=newLedger();controller=new AbortController()
 $('scope').textContent='Allow one read-only load of the public manifest and network at '+PEER+'? Your IP address is visible to the host. No API key or task is sent.'
 $('router').value=ROUTER;switchProvider();$('apiHours').value=600
 $('livePanel').showPopover();$('livePanel').scrollTop=0;$('apiHours').focus()
}
$('closeLive').onclick=()=>{close();$('livePanel').hidePopover()}
$('livePanel').onbeforetoggle=e=>{if(e.newState==='closed')close()}
window.addEventListener('pagehide',()=>{$('livePanel').hidePopover();close()})
$('clear').onclick=()=>{
 if(running){
  controller.abort();running=false;mission?.fail();mission=null
  $('events').textContent='Cancelled. '+usage()+' Dispatched requests may incur charges. Close for a new attempt.'
 }
 clear()
}
$('save').onclick=save
$('load').onclick=()=>{$('approval').hidden=false;$('start').disabled=true}
$('decline').onclick=()=>{$('approval').hidden=true;$('start').disabled=false;$('peerInfo').textContent='Declined. Using the local network.'}
$('allow').onclick=async()=>{
 const {signal}=controller
 busy(true);$('approval').hidden=true
 $('peerInfo').textContent='Checking network…'
 try{
 const validated=await loadPeer({consent:true,signal,ledger})
 if(signal.aborted)return
 peer=validated; $('apiHours').value=600
 const el=document.createElement('p');el.id='peer-ok';el.textContent='Partner loaded · '+peer.name+'. No model has run.'
 $('peerInfo').replaceChildren(el)
 }catch(e){if(!signal.aborted)$('peerInfo').textContent=e.message+' Partner unavailable. Close to retry.'}
 finally{if(!signal.aborted){busy(false);$('apiHours').disabled=true;$('load').disabled=true;$('start').disabled=!peer}}
}
$('start').onclick=async()=>{
 const hours=$('apiHours').valueAsNumber
 if(!Number.isInteger(hours)||hours<1||hours>744){$('events').textContent='Enter 1 to 744 whole hours.';return}
 let router=$('router').value,confirmedBase
 if(router==='custom'){
  try{router=customBase($('gateway').value)}catch(e){$('events').textContent=e.message;return}
  if(!$('trust').checked){$('events').textContent='Confirm the destination before sending your key.';return}
  confirmedBase=router
 }
 if($('key').value)save()
 if(router===ROUTER)router=otariRegion(token)
 if(!token){$('events').textContent='A visitor key is required. No model was called.';return}
 const {signal}=controller
 $('lastRun').hidden=true
 busy(true);running=true
 $('events').textContent='Running '+(peer?'partner':'local')+' workflow…'
 try{
 const r=await runLive({hours,consent:true,signal,ledger,peer,localOnly:!peer,key:token,router,confirmedBase,onEvent:t=>{if(!signal.aborted){$('events').textContent+='\n'+t;mission?.log(t)}}})
 if(!signal.aborted&&r.pass){
  mission?.done(r);mission=null
  const amount=n=>'$'+(n/100).toFixed(2)
  $('lastRun').textContent=(providerList[$('router').value]||'Custom')+' · Verified '+hours+' h · Aurora '+amount(r.aCents)+' · Orbit '+amount(r.bCents)+' · '+(r.winner==='B'?'Orbit':'Aurora')+' saves '+amount(r.differenceCents)+' · '+ledger.calls+' requests'
  $('lastRun').hidden=false
 }
 if(!signal.aborted&&r.pass)$('events').textContent+='\nVerified · '+(r.winner==='B'?'Orbit':'Aurora')+' costs $'+r.differenceCents/100+' less.'
 }catch(e){if(!signal.aborted)$('events').textContent+='\n'+e.message}
 finally{if(!signal.aborted){running=false;mission?.fail();mission=null;clear();$('events').textContent+='\n'+usage()+' Close for a new attempt.'}}
}
