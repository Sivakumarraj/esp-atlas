import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)('playwright-core')
const b=await chromium.launch({executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe'})
try{
 const page=await b.newPage({viewport:{width:390,height:844}})
 const click=id=>page.click('#'+id)
 const wait=async id=>page.waitForSelector('#'+id,{timeout:40000})
 await page.goto(process.env.BASE||'http://127.0.0.1:8787')
 await click('marketMode')
 const logs=[]
 let calls=0
 page.on('pageerror',e=>logs.push(e.message))
 await page.route('**/AmazonSageMaker/current/*/index.json',async r=>{
  const region=r.request().url().split('/').at(-2)
  ++calls
  if(region==='ap-south-1')return r.fulfill({status:503,headers:{'access-control-allow-origin':'*'}})
  const sku='ABCD1234ABCD1234'
  const now=new Date().toISOString()
  const price=region==='us-east-1'?'1.408':'1.10'
  return r.fulfill({headers:{'access-control-allow-origin':'*'},json:{publicationDate:now,products:{[sku]:{sku,attributes:{instanceType:'ml.g5.xlarge-Training',gpu:'1',regionCode:region,operation:'RunInstance',component:'Training',servicecode:'AmazonSageMaker'}}},terms:{OnDemand:{[sku]:{id:{sku,effectiveDate:now,priceDimensions:{id:{beginRange:'0',endRange:'Inf',unit:'Hrs',pricePerUnit:{USD:price}}}}}}}}})
 })
 await page.selectOption('#stopRule','lowest')
 await click('goMission')
 for(const region of ['Mumbai','Virginia','Ireland']){
  await wait('purpose:text("'+region+'")')
  await page.focus('#permitOnce')
  await page.keyboard.press('Enter')
 }
 await wait('downloadRun')
 assert.match(await page.innerText('#verdict'),/Ireland.*242/)
 assert.equal(calls,3)
 await click('goMission');await click('denyOnce');assert.equal(calls,3)
 await click('goMission');await click('stopMission')
 assert.equal(calls,3)
 await click('catalogMode')
 await page.fill('#goal','Find me the cheapest reliable GPU provider for 600 hours under $350')
 await click('goMission');await click('priceOnly')
 assert.doesNotMatch(await page.inputValue('#goal'),/reliable/)
 await page.selectOption('#method','rules')
 await page.fill('#goal','Compare GPU plans for 500 hours under $350')
 await click('goMission');await click('permitOnce');await wait('downloadRun')
 await page.route('**/tariff.json',r=>r.fulfill({headers:{'access-control-allow-origin':'*'},json:{month:12,root:'orbit-dec',rate:42,fee:121}}))
 await click('december');await click('permitOnce')
 await wait('verdict:text("331.00")')
 await click('inspectRun')
 assert(!((await page.innerText('#detailsBody')).includes('35000')))
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 assert.deepEqual(logs,[])
 console.log('PASS 503 fallback, three-read lowest price, decline, cancellation, keyboard, clarification, 500 h new $121 monthly rate, inspector')
}finally{await b.close()}
