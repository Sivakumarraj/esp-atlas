import test from 'node:test'
import assert from 'node:assert/strict'
import {customBase,providerList,nativeRequest,parseReply} from '../site/providers.mjs'
test('provider-only chooser, scoped HTTPS custom endpoints',()=>{
 assert.deepEqual(Object.values(providerList).sort(),['Anthropic','Gemini','Mozilla Otari','OpenAI','OpenRouter'])
 assert.equal(customBase('https://gateway.example/v1/'),'https://gateway.example/v1')
 for(const value of ['http://host.com','https://x:y@evil.com','https://localhost','https://192.168.1.3/v1','https://x.com/v1?k=1','https://x.com/#key','https://esp-atlas-peer.victoriousopal16.chatgpt.site'])assert.throws(()=>customBase(value))
})
test('native messages mapping keeps tool call and result paired',()=>{
 const req=nativeRequest({messages:[{role:'system',content:'Do math'},{role:'user',content:'Q'},{role:'assistant',tool_calls:[{id:'abc',function:{name:'check',arguments:'{}'}}]},{role:'tool',tool_call_id:'abc',content:'3'}],model:'test',max_tokens:256,tools:[{function:{name:'delegate',parameters:{type:'object'}}}]})
 assert.equal(req.messages[2].content[0].tool_use_id,'abc')
 assert.equal(req.tools[0].name,'delegate')
 assert.equal(req.system,'Do math')
 assert.deepEqual(parseReply({stop_reason:'tool_use',content:[{type:'tool_use',id:'id',name:'test',input:{fixture:'gpu200'}}]},true,true).name,'test')
 assert.throws(()=>parseReply({stop_reason:'max_tokens',content:[]},true,false))
})
