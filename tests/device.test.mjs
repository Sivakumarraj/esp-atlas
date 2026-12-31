import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {audit,questions} from '../site/device.mjs'
const remote=JSON.parse(await readFile(new URL('../peer/offer_audit.network.json',import.meta.url)))
const terms={rate:'42',fee:'96'}
test('reads the pinned partner question set and uses actual usage',()=>{
 const q=questions(600,remote.metadata.browser_audit)
 assert.equal(q.length,3)
 assert.match(q[0],/600 hours/)
 assert.ok(q[1].endsWith(remote.metadata.browser_audit.rate))
 assert.ok(q[2].endsWith(remote.metadata.browser_audit.fee))
 assert.throws(()=>questions(200,remote.metadata.browser_audit))
})
test('model output drives the audited result for both sides of the crossover',()=>{
 assert.equal(audit(600,{hours:'600',...terms}).winner,'B')
 assert.equal(audit(200,{hours:'200 hours',...terms}).winner,'A')
 assert.equal(audit(720,{hours:'720',...terms}).differenceCents,3360)
})
test('wrong, ambiguous, missing or substituted fields fail closed',()=>{
 for(const bad of [{hours:'500'},{hours:'600 or 700'},{hours:'-600'},{hours:null},{fee:'97'},{rate:'41'},{rate:'42 dollars'},{fee:undefined}]){
 assert.throws(()=>audit(600,{hours:'600',...terms,...bad}))
 }
 for(const h of [0,100000,NaN,'600',-2,2.1])assert.throws(()=>questions(h))
})
