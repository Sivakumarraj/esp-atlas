import {loadPeer,runLive,newLedger,PEER,ROUTER,MODELS,LIMITS} from './live.mjs'
const $=id=>document.getElementById(id)
let token='',peer,ledger,controller,running=false
function usage(){return ledger.calls+' model requests · '+ledger.input+' input and '+ledger.output+' output tokens reserved.'}
$('router').add(new Option(ROUTER,ROUTER))
for (const m of MODELS) $('model').add(new Option(m,m))
function clear(){
 token='';$('key').value='';$('saved').textContent=''
}
function save(){
 token=$('key').value.trim()
 $('key').value=''
 $('saved').textContent=token?'Ready for this attempt':'Enter a key first'
}
function close(){
 controller?.abort();controller=null;peer=null;running=false;clear()
 $('events').textContent='';$('peerInfo').textContent=''
 $('approval').hidden=true
}
function busy(x){for(const id of ['load','allow','start','save','model','key'])$(id).disabled=x}
$('live').onclick=()=>{
 close();busy(false);ledger=newLedger();controller=new AbortController()
 $('scope').textContent='Allow one read-only load of the public manifest and network at '+PEER+'? Your IP address is visible to the host. No API key or task is sent.'
 $('disclosure').textContent='Allow up to '+LIMITS.calls+' model requests to '+ROUTER+' for this attempt. The provider receives your API key, public agent instructions, the fictional 600-hour GPU task and tool results. Price unknown. Provider charges may apply. Limits per attempt are '+LIMITS.input+' input and '+LIMITS.output+' output tokens reserved, '+LIMITS.actions+' local action, '+LIMITS.loads+' partner load, depth '+LIMITS.depth+' and '+(LIMITS.elapsedMs/1000)+' active seconds. Close to cancel and clear the key.'
 $('livePanel').showModal()
}
$('closeLive').onclick=()=>{close();$('livePanel').close()}
$('livePanel').oncancel=close
$('livePanel').onclose=close
window.addEventListener('pagehide',()=>{$('livePanel').close();close()})
$('clear').onclick=()=>{
 if(running){
  controller.abort();running=false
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
 peer=validated
 const el=document.createElement('p');el.id='peer-ok';el.textContent='Partner loaded · '+peer.name+'. No model has run.'
 $('peerInfo').replaceChildren(el)
 }catch(e){if(!signal.aborted)$('peerInfo').textContent=e.message+' Partner unavailable. Close to retry.'}
 finally{if(!signal.aborted){busy(false);$('load').disabled=true;$('start').disabled=!peer}}
}
$('start').onclick=async()=>{
 if($('key').value)save()
 if(!token){$('events').textContent='A visitor key is required. No model was called.';return}
 const {signal}=controller
 busy(true);running=true
 $('events').textContent='Running '+(peer?'partner':'local')+' workflow…'
 try{
 const r=await runLive({consent:true,signal,ledger,peer,localOnly:!peer,key:token,router:$('router').value,model:$('model').value,onEvent:t=>{if(!signal.aborted)$('events').textContent+='\n'+t}})
 if(!signal.aborted&&r.pass)$('events').textContent+='\nVerified · Orbit costs $12 less.'
 }catch(e){if(!signal.aborted)$('events').textContent+='\n'+e.message}
 finally{if(!signal.aborted){running=false;clear();$('events').textContent+='\n'+usage()+' Close for a new attempt.'}}
}
