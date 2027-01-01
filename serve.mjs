import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
const mime={mjs:'text/javascript',css:'text/css',html:'text/html',json:'application/json',svg:'image/svg+xml'}
for(const [dir,port] of [['site',8787],['peer',8788]]){
const headers=Object.fromEntries((await readFile(new URL(dir+'/_headers',import.meta.url),'utf8')).trim().split('\n').slice(1).map(row=>row.trim().split(/: (.*)/).slice(0,2)))
headers['Content-Security-Policy']=headers['Content-Security-Policy'].replace('https://esp-atlas-peer.lonecrumb16.chatgpt.site','http://127.0.0.1:8788').replace('https://esp-atlas.lonecrumb16.chatgpt.site','http://127.0.0.1:8787')
createServer(async(req,res)=>{
 const file=req.url.split('?')[0].slice(1)||'index.html'
 const type=mime[file.split('.').pop()]
 if(!type||!/^[-a-z0-9_.]+$/i.test(file)||!['GET','HEAD'].includes(req.method))return res.writeHead(404).end()
 try{
 const bytes=await readFile(new URL(dir+'/'+file,import.meta.url))
 const policy=file==='verify.html'?{'Content-Security-Policy':"default-src 'none'; script-src 'self'; frame-ancestors *; base-uri 'none'"}:file==='gateway.mjs'?{'Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src https:;"}:file==='model-worker.mjs'?{'Content-Security-Policy':"default-src 'none'; script-src 'self' 'wasm-unsafe-eval' https://cdn.jsdelivr.net; connect-src https://cdn.jsdelivr.net https://huggingface.co https://*.hf.co; worker-src 'none';"}:{}
 res.writeHead(200,{...headers,...policy,'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store'}).end(bytes)
 }catch{res.writeHead(404).end()}
}).listen(port,'127.0.0.1',()=>console.log(dir,'http://127.0.0.1:'+port))
}
