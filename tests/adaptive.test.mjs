import test from 'node:test'
import assert from 'node:assert/strict'
import {evaluate,tariff,seal,verify,readPrice,plan,runMarket} from '../site/adaptive.mjs'
const hour=220, region='ap-south-1', now=new Date().toISOString()
function feed(r,rate) {
 const sku='1234567890123456'
 return {publicationDate:now,products:{[sku]:{sku,attributes:{servicecode:'AmazonSageMaker',component:'Training',regionCode:r,instanceType:'ml.g5.xlarge-Training',operation:'RunInstance',gpu:'1'}}},
 terms:{OnDemand:{[sku]:{id:{sku,effectiveDate:now,priceDimensions:{dim:{unit:'Hrs',beginRange:'0',endRange:'Inf',pricePerUnit:{USD:rate}}}}}}}}
}
const mock=(r,rate='1.6900000000')=>readPrice(feed(r,rate),r)
test('unseen and malformed tariffs',()=>{
 assert.equal(tariff({root:'orbit-dec',month:12,rate:42,fee:121},500).bCents,33100)
 assert.throws(()=>tariff({root:'orbit-dec',month:12,rate:-1,fee:121},500))
})
test('same publisher, distinct regions, no double voting',()=>{
 const a=mock(region), b=mock('us-east-1','1.408')
 const out=evaluate([a,b],hour)
 assert.equal(out.rows[0].cents,30976)
 assert.equal(out.roots,1)
 assert.throws(()=>evaluate([a,a],hour))
 assert.throws(()=>evaluate([{...a,price:'1e3'}],hour))
 assert.throws(()=>readPrice(feed(region,'1.6'),'us-east-1'))
 const old=feed(region,'1.2');old.publicationDate='2010-01-01T00:00:00Z'
 assert.throws(()=>readPrice(old,region))
})
test('stop on first fit, switch after miss, strict cap, fail closed',async()=>{
 const ctx={hours:hour,cap:35000,strict:true,limit:3,goal:'fit',log:()=>{},consent:async()=>true,signal:new AbortController().signal}
 let n=0
 const load=async r=>{n++;return mock(r,r===region?'1.69':'1.408')}
 let result=await runMarket({...ctx,load})
 assert.equal(n,2);assert.equal(result.rows[0].cents,30976);assert.equal(result.fit,true)
 n=0;await runMarket({...ctx,load,cap:38000});assert.equal(n,1)
 n=0;result=await runMarket({...ctx,load,limit:1,cap:37180});assert.equal(result.fit,false);assert.equal(n,1)
 n=0;await assert.rejects(runMarket({...ctx,load,consent:async()=>false}));assert.equal(n,0)
 result=await runMarket({...ctx,load:async r=>{if(r===region)throw Error('offline');return mock(r,'1')}})
 assert.equal(result.calls,2);assert.equal(result.quotes.length,1)
 assert.equal(plan([],1,false).length,1)
})
test('tampering fails the detached receipt verification',async()=>{
 const data=await seal({hours:220,quotes:[mock(region)]})
 assert(await verify(JSON.parse(JSON.stringify(data))))
 data.hours=221
 assert(!await verify(data))
})
