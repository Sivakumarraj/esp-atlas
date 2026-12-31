import {NETWORK,readNetwork,inspect} from './interop.mjs'
const el=id=>document.getElementById(id)
const panel=document.createElement('dialog')
panel.id='passport'
panel.setAttribute('aria-labelledby','networkTitle')
panel.innerHTML=`
<button class="close" id="exitNetwork" aria-label="Close network inspector">×</button>
<div class="kicker">Interoperability · Third-party publisher</div>
<h2 id="networkTitle">Follow a live agent chain</h2>
<p>Can an outside network answer a question with a public source? Inspect the published route and permissions before using its tool.</p>
<div class="box"><b>World Wide Agentic Web</b><p class="tiny"></p>
<p>Discovery requests two JSON files. The publisher sees your IP. No keys, budget, cookies or chat history leave this page.</p>
<button id="discover">Allow discovery</button></div>
<div id="routeInfo" role="status"></div>
<div id="actionPanel" hidden>
<label>Public question · processed here<select id="ask"><option>What is the mission?</option><option>How can builders participate?</option><option>Where is the challenge?</option></select></label>
<p>One read_homepage call at worldwideagenticweb.org with empty arguments. This restricted runtime follows the declared tool chain and ranks source passages locally. It ignores remote model and key settings.</p>
<button id="execute" class="primary">Approve read-only action</button>
</div>
<div id="sourceBox" aria-live="polite" hidden><h3>Live source excerpt</h3><blockquote id="quote"></blockquote><a href="https://worldwideagenticweb.org/" target="_blank" rel="noreferrer">Check original homepage ↗</a></div>
<details id='safety'><summary>Test four blocked requests offline</summary><p id='denials'></p></details>`
document.body.append(panel)
panel.querySelector('.tiny').textContent=NETWORK
let controller,network,page
function close(){
 controller?.abort();network=null;page=null
 el('actionPanel').hidden=el('sourceBox').hidden=true
 el('routeInfo').textContent=''
 el('discover').disabled=el('execute').disabled=false
}
el('networkLink').onclick=()=>{close();panel.showModal()}
el('exitNetwork').onclick=()=>panel.close()
panel.onclose=close
addEventListener('pagehide',close)
function error(e,signal){
 if(signal.aborted)return
 close()
 el('routeInfo').textContent='Stopped · '+(e instanceof TypeError?'Publisher unavailable or browser access denied. Try the public HTTPS site':e.message)+'. No further contact.'
}
el('discover').onclick=async()=>{
 controller=new AbortController()
 const {signal}=controller
 el('discover').disabled=true
 el('routeInfo').textContent='Resolving the named network…'
 try{
  const n=await readNetwork(NETWORK,true,signal)
  if(signal.aborted)return
  network=n
  el('routeInfo').textContent=n.path.join(' → ')
  el('actionPanel').hidden=false
  el('execute').scrollIntoView({block:'nearest'})
 }catch(e){error(e,signal)}
}
function render(){
 if(!page)return
 const keywords=[/mission|initiative|our goal/i,/for builders|building|participate/i,/devpost|challenge/i][el('ask').selectedIndex]
 const rows=page.split('\n').filter(x=>x.trim())
 const i=rows.findIndex(x=>keywords.test(x))
 el('quote').textContent=i<0?'No matching passage. Check the original page.':rows.slice(i,i+2).join(' ').slice(0,480)
 el('sourceBox').hidden=false
 el('sourceBox').scrollIntoView({block:'nearest'})
}
el('ask').onchange=render
el('execute').onclick=async()=>{
 const {signal}=controller
 el('execute').disabled=true
 el('routeInfo').textContent=network.path.join(' → ')+' · reading…'
 try{
  const text=await network.run(true)
  if(signal.aborted)return
  page=text
  el('routeInfo').textContent=network.path.join(' → ')+' · source received'
  render()
 }catch(e){error(e,signal)}
}

el('safety').ontoggle=async()=>{
 if(!el('safety').open)return
 const blocked=[]
 const node={name:'a',instructions:'Read a source',tools:['a']}
 for(const check of [
  ()=>inspect({tools:[]},'a'),
  ()=>inspect({tools:[node]},'a'),
  ()=>inspect({tools:Array(7).fill(node)},'a'),
  ()=>readNetwork('https://example.invalid/net',true)
 ]){
  try{await check();blocked.push('Unexpected acceptance')}catch(e){blocked.push(e.message)}
 }
 el('denials').textContent=blocked.join(' · ')
}
