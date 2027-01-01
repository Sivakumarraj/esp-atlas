import {evaluate,tariff} from './adaptive.mjs'
// Stateless verifier. Never use caller strings as URLs, instructions or HTML.
addEventListener('message',event=>{
 if(event.source!==parent||event.source===window||event.data?.type!=='esp-evidence-v1'||event.ports.length!==1)return
 const [port]=event.ports
 try{
  const {hours,card,quotes}=event.data
  const result=card?tariff(card,hours):evaluate(quotes,hours)
  port.postMessage({ok:true,result})
 }catch{port.postMessage({ok:false,error:'Invalid public evidence'})}
 finally{port.close()}
})
