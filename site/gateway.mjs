import {customBase} from './providers.mjs'
// No models list or probing. The visitor configures the default alias at their gateway.
self.onmessage=async({data})=>{
 try{
  const url=customBase(data.base)+'/chat/completions'
  const response=await fetch(url,{method:'POST',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',
   headers:{Authorization:'Bearer '+data.token,'Content-Type':'application/json'},body:JSON.stringify(data.body)})
  if(!response.ok||response.url!==url)throw Error()
  const decoder=new TextDecoder()
  let text='',remaining=131072
  for await(const bytes of response.body){
   remaining-=bytes.length
   if(remaining<0)throw Error()
   text+=decoder.decode(bytes,{stream:true})
  }
  self.postMessage({ok:true,reply:JSON.parse(text+decoder.decode())})
 }catch{self.postMessage({ok:false})}
}
