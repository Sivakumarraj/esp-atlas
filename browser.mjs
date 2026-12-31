import {createRequire} from 'node:module'
import {strict as assert} from 'node:assert'
import fs from 'node:fs'
const {chromium}=createRequire(import.meta.url)('playwright-core')
const valid = { aCents: 36000, bCents: 34800, winner: 'B', differenceCents: 1200 }
const key = 'otk_'+'visitor-only-credential'
const fixture = { fixture: 'gpu600' }

function stream(tool, args = fixture) {
  const value = JSON.stringify(args)
  const deltas = tool ? [
    { tool_calls: [{ index: 0, id: 'call_1', type: 'function', function: { name: tool, arguments: value.slice(0, 8) } }] },
    { tool_calls: [{ index: 0, function: { arguments: value.slice(8) } }] }
  ] : [{ content: value }]
  const event = choice => 'data: ' + JSON.stringify({ choices: [choice] }) + '\r\n\r\n'
  return deltas.map(delta => event({ index: 0, delta })).join('') +
    event({ index: 0, delta: {}, finish_reason: tool ? 'tool_calls' : 'stop' }) + 'data: [DONE]\r\n\r\n'
}

const base=process.env.BASE||'http://127.0.0.1:8787'
const out=process.env.SHOTS||'../launch/screens'
fs.mkdirSync(out,{recursive:true})
const br=await chromium.launch({executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true})
try{
 for(const width of [1440,390,858,320]){
 const p=await br.newPage({viewport:{width,height:width===1440?900:844}})
 const errors=[],external=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('request',r=>{if(!r.url().startsWith(base))external.push(r.url())})
 p.setDefaultTimeout(18000)
 const click=s=>p.locator(s).first().click()
 const snap=n=>p.screenshot({path:out+'/'+n+'-'+width+'.png',fullPage:true})
 const fit=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' overflow')
 await p.goto(base)
 await p.waitForSelector('#run')
 await fit()
 await snap('map')
 await click('#plus');assert.notEqual(await p.textContent('#factor'),'1×')
 await click('#fit')
 await click('[data-view="lab"]')
 await fit();await snap('lab')
 await click('#plot [data-route]:not([disabled])')
 const chosen=await p.locator('.option[aria-pressed=true]').getAttribute('data-route')
 await click('[data-view="trail"]')
 assert.equal(await p.locator('.option[aria-pressed=true]').getAttribute('data-route'),chosen)
 await snap('trail');await fit()
 await click('#run')
 assert.match(await p.innerText('dialog[open]'),/348/)
 await p.keyboard.press('Escape')
 for(const task of ['research','discovery']){
 await p.selectOption('#task',task); if(task==='discovery'){assert.match(await p.innerText('#choices'),/Manual only/);assert.match(await p.innerText('.why'),/nominees/)} await click('#run');await p.waitForSelector('dialog[open]');await p.keyboard.press('Escape')
 }
 await click('#reset');await p.selectOption('#evidence','limited')
 assert(await p.isDisabled('#run'))
 assert(await p.isVisible('#probe'));await click('#probe');assert(await p.isEnabled('#run'))
 await p.selectOption('#budget','1')
 await click('#reset')
 await click('#inputs');await p.keyboard.press('Escape');await click('#review');await p.keyboard.press('Escape');await click('#study');await click('#switchProbe');await click('#switchProbe');await fit();await snap('results');await p.keyboard.press('Escape')
 assert.deepEqual(external,[])
 await click('#live');await fit()
 await click('#load');await click('#decline')
 assert.deepEqual(external,[])
 await click('#load');await click('#allow')
 await p.waitForSelector('#peer-ok')
 await snap('live')
 if(width===1440){
 await click('#start');assert.match(await p.innerText('#events'),/required/)
 const replies=[stream('website_verify_offers'),stream('offer_audit'),stream(null,valid)]
 await p.route('https://api.otari.ai/**',async route=>{
 assert.equal(route.request().headers().authorization,'Bearer '+key)
 assert(!route.request().postData().includes(key))
 await route.fulfill({contentType:'text/event-stream',body:replies.shift(),headers:{'Access-Control-Allow-Origin':'*'}})
 })
 await p.fill('#key',key);await click('#save');await click('#start')
 await p.waitForFunction(()=>document.querySelector('#events').textContent.includes('3 model requests'))
 assert.match(await p.innerText('#events'),/Verified/)
 assert.equal(await p.inputValue('#key'),'')
 assert.equal(replies.length,0)
 await click('#closeLive');await click('#live')
 await p.unroute('https://api.otari.ai/**')
 let sent=0, release
 const paused=new Promise(resolve=>{release=resolve})
 await p.route('https://api.otari.ai/**',async route=>{
 sent++
 await paused
 await route.fulfill({contentType:'text/event-stream',body:stream('website_verify_offers'),headers:{'Access-Control-Allow-Origin':'*'}}).catch(()=>{})
 })
 await p.fill('#key',key);await click('#save');await Promise.all([p.waitForRequest('https://api.otari.ai/**'),click('#start')])
 await click('#clear');release();await p.waitForTimeout(430);assert.equal(sent,1);assert.match(await p.innerText('#events'),/Cancelled/)
 await click('#closeLive');await click('#live')
 await p.route('**/links.json',async r=>{await new Promise(resolve=>setTimeout(resolve,250));await r.continue().catch(()=>{})})
 await click('#load');await click('#allow');await click('#closeLive');await click('#live')
 await p.waitForTimeout(380);assert.equal(await p.innerText('#peerInfo'),'')
 }
 await click('#closeLive')
 await p.locator('[data-view=map]').focus();await p.keyboard.press('Enter')
 assert(await p.isVisible('#world'))
 assert.deepEqual(errors,[])
 console.log(width,'passed, including live consent and discovery')
 await p.close()
 }
}finally{await br.close()}
