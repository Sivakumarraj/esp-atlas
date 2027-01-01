import {evolve} from './search.mjs'

export const regions={'ap-south-1':'Mumbai','us-east-1':'Virginia','eu-west-1':'Ireland'}
const ids=Object.keys(regions)
const publisher='https://pricing.us-east-1.amazonaws.com'
export const priceURL=r=>publisher+'/offers/v1.0/aws/AmazonSageMaker/current/'+r+'/index.json'
export const money=n=>'$'+(n/100).toFixed(2)
function check(ok){if(!ok)throw Error('Invalid, stale or incompatible pricing evidence.')}
const count=h=>check(Number.isInteger(h)&&h>=1&&h<=744)
const only=items=>{check(items.length===1);return items[0]}
export function tariff(card,hours){
 count(hours)
 check(card?.month===12&&card.root==='orbit-dec'&&Object.keys(card).length===4&&
 [card.rate,card.fee].every(x=>Number.isInteger(x)&&x>=0&&x<=1e6)&&card.rate>0)
 return {aCents:hours*60,bCents:hours*card.rate+card.fee*100}
}
export function readPrice(doc,region){
 const product=only(Object.values(doc.products).filter(({attributes:a})=>
  a.servicecode==='AmazonSageMaker'&&a.regionCode===region&&a.operation==='RunInstance'&&a.gpu==='1'&&
  a.component==='Training'&&a.instanceType==='ml.g5.xlarge-Training'))
 const {sku}=product
 const term=only(Object.values(doc.terms.OnDemand[sku]))
 const dim=only(Object.values(term.priceDimensions))
 check(term.sku===sku&&dim.unit==='Hrs'&&dim.beginRange==='0'&&dim.endRange==='Inf'&&!dim.appliesTo?.length)
 const quote={region,sku,price:dim.pricePerUnit.USD,published:doc.publicationDate,effective:term.effectiveDate}
 evaluate([quote],1)
 return quote
}
export function evaluate(quotes,hours,asOf=Date.now()){
 count(hours)
 check(Array.isArray(quotes)&&quotes.length>0&&quotes.length<=ids.length)
 const seen=new Set()
 const rows=quotes.map(q=>{
  const {region,sku,price,published,effective}=q
  check(ids.includes(region)&&!seen.has(region)&&typeof sku==='string'&&/^[A-Z0-9]{16}$/.test(sku))
  seen.add(region)
  check(typeof price==='string'&&/^\d{1,4}(?:\.\d{1,10})?$/.test(price)&&Number(price)>0)
  const age=asOf-Date.parse(published)
  check(age>=-300000&&age<=60*86400000&&Date.parse(effective)<=asOf)
  // Round upwards at the end, never round hourly rates before multiplying.
  const [usd,fraction='']=price.split('.')
  const units=BigInt(usd+fraction.padEnd(10,'0'))*BigInt(hours)
  return {region,cents:Number((units+99999999n)/100000000n),source:priceURL(region)}
 }).sort((a,b)=>a.cents-b.cents)
 return {rows,roots:1}
}

// Each gene enables one candidate lookup. Coverage is a count, not a probability.
export function plan(attempted,limit,done){
 const candidates=ids.filter(r=>!attempted.includes(r))
 if(done||limit<=0||!candidates.length)return []
 const width=candidates.length
 const seeds=Array.from({length:1<<width},(_,i)=>candidates.map((_,j)=>i>>j&1))
 const {policies}=evolve(18,width,1,policy=>{
  const calls=[...policy.genes].filter(x=>x==='1').length
  return {p:calls/width,calls}
 },71,seeds,4)
 const best=policies.filter(p=>p.calls<=limit).sort((a,b)=>b.p-a.p||b.genes.localeCompare(a.genes))[0]
 return candidates.filter((_,i)=>best.genes[i]==='1')
}
async function fetchPrice(region,signal){
 const response=await fetch(priceURL(region),{cache:'no-store',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',
  signal:AbortSignal.any([signal,AbortSignal.timeout(25000)])})
 check(response.ok&&Number(response.headers.get('content-length'))<12e6)
 const reader=response.body.getReader(),decoder=new TextDecoder()
 let size=0,text=''
 for(;;){
  const {value,done}=await reader.read()
  if(done)break
  size+=value.length
  if(size>12e6){await reader.cancel();throw Error('Price list too large.')}
  text+=decoder.decode(value,{stream:true})
 }
 return readPrice(JSON.parse(text+decoder.decode()),region)
}
export async function runMarket({hours,cap,strict,goal,limit,log,consent,signal,load=fetchPrice,onContact=()=>{}}){
 count(hours)
 check(cap===null||Number.isSafeInteger(cap)&&cap>=0)
 check(Number.isInteger(limit)&&limit>=1&&limit<=3&&['fit','lowest'].includes(goal))
 const fits=n=>cap===null||(strict?n<cap:n<=cap)
 const quotes=[],attempted=[]
 const origin=publisher
 while(attempted.length<limit){
  signal.throwIfAborted()
  const stop=goal==='fit'&&cap!==null&&quotes.length&&fits(evaluate(quotes,hours).rows[0].cents)
  const next=plan(attempted,limit-attempted.length,stop)
  if(!next.length){log('Stopped after a qualifying quote. Further reads cannot change feasibility.');break}
  const region=next[0]
  log('Planned reads · '+next.map(r=>regions[r]).join(' → ')+'. Reassess after each result.')
  if(!await consent({origin,purpose:'Check '+regions[region]+' training rates?',shared:'One public regional file (~4–6 MB). Host sees IP and region only. No model call.'})){
   if(!quotes.length)throw Error('Read declined. No verified price.')
   log('Stopped on request. Only completed checks count.');break
  }
  signal.throwIfAborted()
  attempted.push(region)
  onContact(region)
  try{
   const q=await load(region,signal)
   signal.throwIfAborted()
   check(q.region===region)
   const {rows}=evaluate([q],hours)
   quotes.push(q)
   log(regions[region]+' · '+money(rows[0].cents)+' · '+q.sku+' · published '+q.published.slice(0,10))
  }catch{
   signal.throwIfAborted()
   log(regions[region]+' unavailable or invalid. Excluded from comparison.')
  }
 }
 if(!quotes.length)throw Error('No current rate could be verified. No recommendation.')
 const {rows,roots}=evaluate(quotes,hours)
 return {rows,roots,quotes,calls:attempted.length,fit:fits(rows[0].cents),attempted}
}
const codec=new TextEncoder()
const params={name:'ECDSA',hash:'SHA-256'}
const alg={name:'ECDSA',namedCurve:'P-256'}
export async function seal(payload){
 const pair=await crypto.subtle.generateKey(alg,false,['sign','verify'])
 const key=await crypto.subtle.exportKey('jwk',pair.publicKey)
 const bytes=await crypto.subtle.sign(params,pair.privateKey,codec.encode(JSON.stringify(payload)))
 return {...payload,proof:{key,signature:btoa(String.fromCharCode(...new Uint8Array(bytes)))}}
}
export async function verify({proof,...payload}){
 try{
  const key=await crypto.subtle.importKey('jwk',proof.key,alg,false,['verify'])
  return await crypto.subtle.verify(params,key,Uint8Array.from(atob(proof.signature),x=>x.charCodeAt(0)),codec.encode(JSON.stringify(payload)))
 }catch{return false}
}
