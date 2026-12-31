// Three separately published fictional documents. Distinct declared provenance
// is an experimental control. These are not independent organizations.
import scout from './evidence-scout.json' with {type:'json'}
import broker from './evidence-broker.json' with {type:'json'}
import planner from './evidence-planner.json' with {type:'json'}
export const catalogs={scout,broker,planner}
const units=value=>{
 if(!Number.isSafeInteger(value)||value<0||value>1000000)throw Error('Invalid price field.')
 return value
}
export function collectClaims(k,records=catalogs){
 const edition=k==='distinct'?'distinct':['current','echo','conflict'].includes(k)?'current':'archive'
 const total=(agent,read)=>{
  const row=records[agent.toLowerCase()][edition]
  const {root,month}=row
  if(typeof root!=='string'||!/^[a-z-]{1,32}$/.test(root)||![11,12].includes(month))throw Error('Invalid citation.')
  return {agent,root,month,quote:units(read(row)),file:'evidence-'+agent.toLowerCase()+'.json'}
 }
 return [
  total('Scout',r=>600*units(r.centsPerHour)+100*units(r.monthlyUSD)),
  total('Broker',r=>25*units(r.dailyCents)+units(r.feeCents)),
  total('Planner',r=>{
   if(!units(r.blockHours)||600%r.blockHours)throw Error('Invalid billing period.')
   return 600/r.blockHours*units(r.blockCents)+100*units(r.fixedUSD)
  })
 ]
}
