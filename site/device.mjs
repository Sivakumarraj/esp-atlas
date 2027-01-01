// Bounded language-to-tool adapter. No model output is executed as code.

const local={
 rate:'How many cents per hour does the customer pay?',
 fee:'How many dollars is the monthly fee?'
}
function checkHours(h){
 if(!Number.isSafeInteger(h)||h<1||h>744)throw Error('Choose 1 to 744 whole hours.')
}
export function questions(hours,partner,fee=96){
 if(![96,120].includes(fee))throw Error('Unsupported tariff.')
 const card='Orbit charges 42 cents per hour and a monthly fee of '+fee+' dollars.'
 checkHours(hours)
 if(partner){
  const bounds=partner.hours
  const supported=bounds?bounds.minimum===1&&bounds.maximum===744:partner.fixture==='gpu600'&&hours===600
  if(!supported||!partner.rate||!partner.fee)throw Error('Partner questions unavailable for these hours.')
 }
 const source=partner||local
 const ask=(context,question)=>'Answer the question based on the context. Context: '+context+' Question: '+question
 return [
  ask('The customer needs '+hours+' hours of GPU time this month.','How many hours of GPU time does the customer need?'),
  ask(card,source.rate),ask(card,source.fee)
 ]
}
export function audit(hours,raw){
 checkHours(hours)
 const number=(field,pattern)=>{
  const match=typeof raw[field]==='string'&&pattern.exec(raw[field].trim())
  if(!match)throw Error('Could not verify the model’s '+field+' answer. No quote issued.')
  return Number(match[1])
 }
 const usage=number('hours',/^(\d{1,3})(?: hours?)?\.?$/i)
 const price=number('rate',/^(\d{1,3})(?: cents?(?: per hour)?)?\.?$/i)
 const fee=number('fee',/^(\d{1,3})(?: dollars?)?\.?$/i)
 if(usage!==hours||price!==42||fee!==96)throw Error('Model output disagreed with the source. No quote issued.')
 const aCents=60*usage,bCents=price*usage+100*fee
 return {aCents,bCents,winner:aCents===bCents?'tie':aCents<bCents?'A':'B',differenceCents:Math.abs(aCents-bCents)}
}
