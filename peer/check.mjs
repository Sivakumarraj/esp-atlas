import {checkEvidence} from './verify-client.mjs'
const out=document.querySelector('#bridgeResult')
document.querySelector('#testVerifier').onclick=async()=>{
 out.textContent='Checking…'
 try{
  const card=await (await fetch('./tariff.json')).json()
  const bill=await checkEvidence({hours:220,card},()=>true)
  if(bill.aCents!==220*60||bill.bCents!==220*card.rate+100*card.fee)throw Error()
  out.textContent='Verified · Aurora $'+(bill.aCents/100).toFixed(2)+' · Orbit $'+(bill.bCents/100).toFixed(2)+' · 220 hours'
 }catch{out.textContent='No verified response.'}
}
