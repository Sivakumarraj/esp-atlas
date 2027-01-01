// Vendor this file in the caller. Only a hidden, origin-isolated frame sees public terms.
export async function checkEvidence(input,approve){
 const origin=location.origin==='http://127.0.0.1:8788'?'http://127.0.0.1:8787':'https://esp-atlas.lonecrumb16.chatgpt.site'
 if(!input||typeof approve!=='function'||await approve(origin)!==true)throw Error('Permission required')
 const {hours,card,quotes}=input
 const valid=ok=>{if(!ok)throw Error('Invalid evidence')}
 valid(Number.isInteger(hours)&&hours>=1&&hours<=744)
 const data={type:'esp-evidence-v1',hours}
 if(card){
  const {month,fee,rate,root}=card
  valid(month===12&&root==='orbit-dec'&&Number.isInteger(fee)&&Number.isInteger(rate))
  data.card={month,fee,rate,root}
 }else{
  valid(Array.isArray(quotes)&&quotes.length>=1&&quotes.length<=3)
  data.quotes=quotes.map(q=>{
   const {region,price,sku,effective,published}=q||{}
   valid(['ap-south-1','us-east-1','eu-west-1'].includes(region)&&[price,sku,effective,published].every(x=>typeof x==='string'&&x.length<=40))
   valid(/^[A-Z0-9]{16}$/.test(sku)&&/^[0-9.]+$/.test(price)&&[effective,published].every(t=>/^[-0-9T:.+Z]+$/.test(t)&&Number.isFinite(Date.parse(t))))
   return {region,price,sku,effective,published}
  })
 }
 const frame=document.createElement('iframe')
 frame.hidden=true;frame.referrerPolicy='no-referrer';frame.title='ESP evidence check'
 frame.sandbox='allow-scripts allow-same-origin'
 const {port1,port2}=new MessageChannel()
 let timer
 try{
  return await new Promise((resolve,reject)=>{
   timer=setTimeout(()=>reject(Error('Verifier unavailable')),15000)
   port1.onmessage=({data:d})=>d?.ok===true?resolve(d.result):reject(Error('Unverified evidence'))
   frame.onload=()=>frame.contentWindow.postMessage(data,origin,[port2])
   frame.src=origin+'/verify.html'
   document.body.append(frame)
  })
 }finally{clearTimeout(timer);port1.close();frame.remove()}
}
