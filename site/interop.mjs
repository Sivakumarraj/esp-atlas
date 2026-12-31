// A minimal interpreter for linear, read-only networks. No peer scripts or router overrides.
export const ORIGIN='https://worldwideagenticweb.org'
export const NETWORK=ORIGIN+'/worldwide_agentic_web_widget'
const endpoint=ORIGIN+'/wwaw-content/mcp'
function guard(ok,reason='Invalid network'){if(!ok)throw Error(reason)}
export function inspect(graph,front){
 const nodes=graph?.tools
 guard(Array.isArray(nodes)&&nodes.length)
 guard(nodes.length<=6,'Agent budget exceeded')
 const byName=new Map(nodes.map(n=>[n?.name,n]))
 guard(byName.size===nodes.length)
 const path=[]
 let name=front
 for(;;){
  guard(!path.includes(name),'Composition cycle blocked')
  const node=byName.get(name)
  guard(typeof name==='string'&&/^[a-zA-Z0-9_]{1,80}$/.test(name)&&
   typeof node?.instructions==='string'&&node.instructions.trim()&&Array.isArray(node.tools)&&node.tools.length===1)
  path.push(name)
  const edge=node.tools[0]
  if(typeof edge==='string'){name=edge;continue}
  guard(edge?.url===endpoint,'MCP origin or endpoint denied')
  guard(edge.tools?.length===1&&edge.tools[0]==='read_homepage'&&nodes.length===path.length)
  return {path:[...path,edge.tools[0]],url:edge.url,tool:edge.tools[0]}
 }
}
async function json(url,signal,body){
 const response=await fetch(url,{signal,redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',
  ...(body?{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream'},body:JSON.stringify(body)}:{})})
 guard(response.ok&&response.url===url&&response.headers.get('content-type')?.startsWith('application/json'),'Invalid publisher response')
 let left=65536,raw=''
 const decoder=new TextDecoder('utf-8',{fatal:true})
 for await(const chunk of response.body){
  left-=chunk.length
  guard(left>=0,'Publisher response exceeds budget')
  raw+=decoder.decode(chunk,{stream:true})
 }
 return JSON.parse(raw+decoder.decode())
}
export async function readNetwork(target,consent,signal=new AbortController().signal){
 guard(consent===true,'Approve network discovery first')
 const url=new URL(target)
 guard(url.origin===ORIGIN&&!url.username&&!url.password&&/^\/[a-zA-Z0-9_]+$/.test(url.pathname)&&!url.search&&!url.hash,'Network origin denied')
 const discovery=AbortSignal.any([signal,AbortSignal.timeout(15000)])
 const manifest=await json(url.origin+'/agent-manifest.json',discovery)
 const entries=manifest.networks?.filter(n=>n.name===url.pathname.slice(1))
 guard(entries?.length===1)
 const entry=entries[0]
 guard(manifest.linking?.exports?.some(x=>x.network===entry.name&&x.front_man===entry.front_man&&x.url===target))
 const file=new URL(entry.hocon,url)
 guard(file.origin===url.origin&&!file.username&&!file.password&&file.pathname.endsWith('.json')&&!file.search&&!file.hash,'Network file origin denied')
 const graph=await json(file.href,discovery)
 const {path,url:rpc,tool}=inspect(graph,entry.front_man)
 return {path,async run(approved){
  guard(approved===true,'Approve the read-only action first')
  const r=await json(rpc,AbortSignal.any([signal,AbortSignal.timeout(12000)]),{jsonrpc:'2.0',id:1,method:'tools/call',params:{name:tool,arguments:{}}})
  guard(r.jsonrpc==='2.0'&&r.id===1&&!r.error&&!r.result?.isError&&r.result?.content?.[0]?.type==='text','Tool failed')
  const page=JSON.parse(r.result.content[0].text)
  guard(page.source===ORIGIN+'/'&&typeof page.text==='string'&&page.text.length>30,'Invalid source')
  return page.text
 }}
}
export function screen(bill,limit){
 guard(/^\d{1,6}(?:\.\d{1,2})?$/.test(limit),'Enter a private spending limit in USD.')
 const cents=Math.min(bill.aCents,bill.bCents)
 return {ok:cents<=Math.round(Number(limit)*100),cents,plan:bill.winner==='A'?'Aurora':bill.winner==='B'?'Orbit':'Tie'}
}
