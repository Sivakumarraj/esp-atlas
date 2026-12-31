// Manual browser suite. All external traffic is denied, no model required.
import {createRequire} from 'node:module'
import {strict as assert} from 'node:assert'
const {chromium}=createRequire(import.meta.url)('playwright-core')
const base=process.env.BASE||'http://127.0.0.1:8787'
const browser=await chromium.launch({executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true})
try{
 const ctx=await browser.newContext({viewport:{width:390,height:844}})
 const hits=[]
 await ctx.route('**/*',r=>{
   const u=new URL(r.request().url())
   if(u.origin===base)return r.continue()
   hits.push(u.hostname)
   return r.abort()
 })
 const p=await ctx.newPage()
 p.setDefaultTimeout(12000)
 await p.goto(base)
 await p.click('#judge')
 await p.click('#runFree')
 await p.waitForSelector('#freeResult[data-state=error]')
 assert.match(await p.innerText('#freeResult'),/unavailable/i)
 assert.equal(hits.filter(h=>h==='api.openai.com').length,0)
 assert(hits.includes('cdn.jsdelivr.net'))
 await p.check('#withPeer')
 await p.click('#runFree')
 await p.waitForSelector('#freeResult[data-state=error]')
 assert(!/saves/.test(await p.innerText('#freeResult')))
 assert(!hits.includes('api.openai.com'))
 await p.click('#closeFree')
 await p.click('#run')
 await p.waitForSelector('dialog[open]')
 console.log('Blocked model and partner both stopped. Benchmark remained usable.')
}finally{await browser.close()}
