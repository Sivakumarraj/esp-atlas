import {createRequire} from 'node:module'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)('playwright-core')
const base=process.env.BASE||'http://127.0.0.1:8787'
const dir=process.env.SHOTS||'../launch/contest/screens'
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true})
try{
 const context=await browser.newContext({viewport:{width:390,height:844}})
 const page=await context.newPage()
 const providers={'Mozilla Otari':'api.otari.ai','Otari EU':'eu.api.otari.ai','OpenRouter':'openrouter.ai','OpenAI':'api.openai.com','Gemini':'generativelanguage.googleapis.com','Anthropic':'api.anthropic.com','Custom':'gateway.example'}
 let token='test-only-visitor'
 let current='',calls=0
 let partner=false
 const peerOrigin=base==='http://127.0.0.1:8787'?'http://127.0.0.1:8788':'https://esp-atlas-peer.lonecrumb16.chatgpt.site'
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await context.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url())
  if(url.origin===base)return route.continue()
  if(partner&&url.origin===peerOrigin&&['/agent-manifest.json','/offer_audit.network.json'].includes(url.pathname)&&req.method()==='GET'&&!req.headers().authorization)return route.continue()
  if(url.hostname!==providers[current]){errors.push(url.hostname);return route.abort()}
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'POST'}})
  const native=current==='Anthropic'
  const body=req.postDataJSON()
  if(current.includes('Otari')&&body.stream)errors.push('Otari must request a complete JSON reply')
  const key=native?req.headers()['x-api-key']:req.headers().authorization
  if(key!==(native?token:'Bearer '+token)||req.postData().includes(token))errors.push('key scope')
  const name=['website_verify_offers',partner?'offer_audit':'local_calculator'][calls++]
  const input={fixture:'gpu200'}
  const answer=JSON.stringify({aCents:12000,bCents:18000,winner:'A',differenceCents:6000})
  const content=name?{tool_calls:[{index:0,type:'function',id:'c1',function:{name,arguments:JSON.stringify(input)}}]}:{content:answer}
  const finish_reason=name?'tool_calls':'stop'
  const headers={'access-control-allow-origin':'*'}
  if(body.stream){
   const delta=JSON.stringify({choices:[{index:0,delta:content,finish_reason}]})
   return route.fulfill({contentType:'text/event-stream',headers,body:'data: '+delta+'\n\ndata: [DONE]\n\n'})
  }
  const json=native?{stop_reason:name?'tool_use':'end_turn',content:[name?{type:'tool_use',name,id:'c1',input}:{type:'text',text:answer}]}:{choices:[{message:content,finish_reason}]}
  return route.fulfill({json,headers})
 })
 await page.goto(base)
 for(const [name,withPartner] of [...Object.keys(providers).map(name=>[name,false]),['Mozilla Otari',true]]){
  partner=withPartner
  current=name;calls=0;token=name==='Otari EU'?'otk_v1_eu_'+'test':name==='Mozilla Otari'?'otk_'+'test':'test-only-visitor'
  await page.click('#live')
  assert.equal(await page.locator('#model').count(),0)
  assert.equal(await page.inputValue('#router'),'https://api.otari.ai/api/v1')
  await page.selectOption('#router',{label:name==='Otari EU'?'Mozilla Otari':name})
  await page.fill('#apiHours','200')
  if(partner){
   await page.click('#load')
   await page.click('#allow')
   await page.waitForSelector('#peer-ok',{timeout:10000})
   assert.equal(await page.inputValue('#apiHours'),'200')
   assert(await page.isEnabled('#apiHours'))
  }
  if(name==='Custom'){
   await page.fill('#gateway','https://gateway.example/v1')
   await page.click('#start')
   assert.match(await page.innerText('#events'),/Confirm/)
   await page.check('#trust')
  }
  assert(await page.evaluate(()=>document.querySelector('#livePanel').scrollWidth<=document.querySelector('#livePanel').clientWidth+1))
  if(name==='Mozilla Otari')await page.screenshot({path:dir+'/byok.png'})
  await page.fill('#key',token)
  await page.click('#save')
  await page.click('#start')
  await page.waitForFunction(()=>document.querySelector('#events').textContent.includes('Close for a new attempt.'),null,{timeout:15000})
  const result=await page.innerText('#events')
  assert.match(result,/Aurora costs \$60 less/)
  if(partner)assert.match(result,/Delegated gpu200 to offer_audit/)
  assert(!result.includes(token))
  assert.equal(calls,3)
  assert.equal(await page.inputValue('#key'),'')
  await page.click('#closeLive')
  assert.match(await page.innerText('#lastRun'),/Verified 200 h.*Aurora saves/)
  assert(!(await page.innerText('#lastRun')).includes(token))
  console.log('PASS intercepted',name,partner?'partner':'local','3 calls · 200 hours')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
