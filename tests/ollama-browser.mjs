import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)('playwright-core')
const browser=await chromium.launch({executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe'})
try{
 const page=await browser.newPage()
 page.on('requestfailed',r=>console.log(new URL(r.url()).origin,r.failure().errorText))
 // An HTTPS caller needs explicit browser permission to reach the local daemon.
 if(process.env.BASE?.startsWith('https://'))await page.context().grantPermissions(['local-network-access'],{origin:process.env.BASE})
 page.setDefaultTimeout(100000)
 await page.goto(process.env.BASE||'http://127.0.0.1:8787')
 await page.selectOption('#method','rules')
 await page.selectOption('#routing','speed')
 await page.click('#goMission')
 await page.click('#ollama')
 await page.click('#permitOnce')
 await page.waitForSelector('#purpose:text("Summarize with"), #summaryLocal:text("No summary")')
 assert.doesNotMatch(await page.innerText('#summaryLocal'),/No summary/)
 const model=await page.innerText('#purpose')
 await page.click('#permitOnce')
 await page.waitForSelector('#summaryLocal:text("Local model"), #summaryLocal:text("No summary")')
 const answer=await page.innerText('#summaryLocal')
 assert.match(answer,/Local model · selected excerpt · Original demo catalog .+Orbit \$348\.00$/)
 console.log(model,answer.slice(0,200))
}finally{await browser.close()}
