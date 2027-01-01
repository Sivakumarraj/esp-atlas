import test from 'node:test'
import assert from 'node:assert/strict'
import {checkEvidence} from '../site/verify-client.mjs'
test('reject invalid evidence before opening a frame or disclosing extra fields',async()=>{
 globalThis.location={origin:'https://caller.example'}
 try{
  const card={month:12,root:'orbit-dec',rate:42,fee:120}
  for(const input of [{hours:{cap:100},card},{hours:10,card:{...card,fee:{key:'private'}}},{hours:2,quotes:Array(4).fill({})},{hours:1,quotes:[{region:'us-east-1',effective:{cap:5}}]}]){
   await assert.rejects(checkEvidence(input,()=>true),/Invalid evidence/)
  }
 }finally{delete globalThis.location}
})
