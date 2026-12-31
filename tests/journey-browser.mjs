import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const {chromium}=createRequire(import.meta.url)('playwright-core')
const b=await chromium.launch({executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe'})
try{
const p=await b.newPage({viewport:{width:1280,height:900}})
const base=process.env.BASE||'http://127.0.0.1:8787'
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.setDefaultTimeout(12000)
await p.goto(base)
const click=s=>p.click(s)
const enter=async text=>{await p.fill('#goal',text);await click('#goMission')}
const result=async(timeout=25000)=>{
 await p.waitForSelector('#stopMission',{state:'hidden',timeout})
 const answer=await p.innerText('#verdict')
 console.log(answer.slice(0,86))
 return answer
}
if(process.env.READS){
 p.on('requestfailed',r=>console.log(new URL(r.url()).hostname,r.failure().errorText))
 for(const id of (process.env.DEVICE?[]:['weather','events','resources'])){
 await click('#pin-'+id);await click('#goMission');await click('#permitOnce')
 if(id!=='weather')await click('#permitOnce')
 await result()
 assert(await p.isVisible('#downloadRun'))
 }
 await p.selectOption('#method','device')
 await enter('Compare GPU plans for 600 hours under $350')
 await click('#permitOnce');await click('#permitOnce')
 assert.match(await result(180000),/Orbit costs/)
}else{
 await p.selectOption('#method','rules')
 await p.selectOption('#routing','speed')
 await enter('Compare GPU plans for 600 hours under $347.77')
 assert.match(await result(),/Neither/)
 const [download]=await Promise.all([p.waitForEvent('download'),click('#downloadRun')])
 const file=await download.path()
 assert(!fs.readFileSync(file,'utf8').includes('347.77'))
 await p.setInputFiles('#receiptInput',file)
 await p.waitForSelector('#verdict:text("Recomputed")')
 assert.equal(await p.locator('#destination').count(),1)
 await click('#buildAgent')
 await p.fill('.atlas-builder [name=goal]','Check weather in London')
 for(const op of ['generate','test','save'])await click('[data-op='+op+']')
 await click('.atlas-builder summary')
 await click('[data-op=export]');await click('[data-op=import]')
 await p.keyboard.press('Escape')
 await p.reload();await click('#myAgents button')
 assert.match(await p.inputValue('#goal'),/London/)
 await click('#goMission');await click('#denyOnce')
 assert.match(await result(),/declined/)
 await p.selectOption('#routing','audit')
 await p.selectOption('#method','byok')
 let count=0
 await p.route('https://api.otari.ai/**',async route=>{
 const req=route.request()
 const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'POST'}
 if(req.method()==='OPTIONS')return route.fulfill({status:204,headers})
 if(req.postData().includes('347.77'))errors.push('private limit')
 const name=['website_verify_offers','offer_audit'][count++]
 const message=name?{tool_calls:[{type:'function',id:'c1',function:{name,arguments:'{"fixture":"gpu600"}'}}]}:{content:JSON.stringify({aCents:36000,bCents:34800,winner:'B',differenceCents:1200})}
 await route.fulfill({headers,json:{choices:[{message,finish_reason:name?'tool_calls':'stop'}]}})
 })
 await enter('Compare GPU plans for 600 hours under $347.77')
 await click('#permitOnce')
 await p.fill('#key','otk_test')
 await click('#start')
 assert.match(await result(),/Neither/)
 assert.equal(count,3)
 assert.match(await p.innerText('#activity'),/Delegated gpu600 to offer_audit/)
 await p.route('http://127.0.0.1:11434/**',r=>r.fulfill({headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},json:r.request().url().endsWith('tags')?{models:[{name:'local',size:42}]}:{done:true,response:'Test summary'}}))
 await click('#ollama');await click('#permitOnce');await click('#permitOnce')
 await p.waitForSelector('#summaryLocal:text("Test summary")')
}
assert.deepEqual(errors,[])
console.log('PASS journey')
}finally{await b.close()}
