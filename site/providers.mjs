export const OTARI='https://api.otari.ai/api/v1'
export const OTARI_EU='https://eu.api.otari.ai/api/v1'
export const otariRegion=key=>key.startsWith('otk_v1_eu_')?OTARI_EU:OTARI
export const ANTHROPIC='https://api.anthropic.com/v1'
export const GEMINI='https://generativelanguage.googleapis.com/v1beta/openai'
export const providerList=Object.freeze({
 [OTARI]:'Mozilla Otari',
 [GEMINI]:'Gemini',
 [ANTHROPIC]:'Anthropic',
 'https://api.openai.com/v1':'OpenAI',
 'https://openrouter.ai/api/v1':'OpenRouter'
})
export function customBase(value){
 let url
 try{url=new URL(value)}catch{throw Error('Enter your trusted HTTPS API base URL.')}
 const h=url.hostname
 if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.port||
    !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(h)||/\.(internal|local|localhost|chatgpt\.site)$/.test(h)||
    Object.keys(providerList).some(key=>new URL(key).hostname===h)||h==='eu.api.otari.ai'||h==='worldwideagenticweb.org'||
    !/^\/[a-z0-9_./-]*$/i.test(url.pathname))
  throw Error('Use a dedicated public HTTPS gateway without credentials or query parameters.')
 return url.href.replace(/\/+$/,'')
}

export function nativeRequest({messages,tools,model,max_tokens}){
 const result={model,max_tokens,system:messages[0].content,messages:messages.slice(1).map(m=>{
  if(m.role==='tool')return {role:'user',content:[{type:'tool_result',tool_use_id:m.tool_call_id,content:m.content}]}
  if(!m.tool_calls)return m
  const call=m.tool_calls[0]
  return {role:'assistant',content:[{type:'tool_use',id:call.id,name:call.function.name,input:JSON.parse(call.function.arguments)}]}
 })}
 if(tools){
  const f=tools[0].function
  result.tools=[{name:f.name,description:f.description,input_schema:f.parameters}]
  result.tool_choice={type:'tool',name:f.name,disable_parallel_tool_use:true}
 }
 return result
}

export function parseReply(data,anthropic,tool){
 if(anthropic&&data.stop_reason===(tool?'tool_use':'end_turn')){
  const entries=data.content.filter(x=>x.type===(tool?'tool_use':'text'))
  if(entries.length===1){
   const {id,name,input,text}=entries[0]
   return tool?{name,id,args:JSON.stringify(input)}:text
  }
 }else if(!anthropic&&data.choices?.length===1){
  const {message,finish_reason}=data.choices[0]
  if(!tool&&finish_reason==='stop')return message.content
  if(tool&&finish_reason==='tool_calls'&&message.tool_calls?.length===1){
   const call=message.tool_calls[0]
   return {name:call.function.name,id:call.id,args:call.function.arguments}
  }
 }
 throw Error('Invalid provider reply.')
}

// Keep outbound custom traffic separate from the page and on-device inference.
export function customRequest(base,token,body,signal){
 return new Promise((resolve,reject)=>{
  signal.throwIfAborted()
  const worker=new Worker('./gateway.mjs',{type:'module'})
  const stop=()=>{worker.terminate();signal.removeEventListener('abort',fail)}
  const fail=()=>{stop();reject(Error('Gateway unavailable'))}
  worker.onerror=fail
  signal.addEventListener('abort',fail,{once:true})
  worker.onmessage=({data})=>{
   stop()
   if(!data?.ok)return reject(Error('Gateway response rejected'))
   resolve(data.reply)
  }
  worker.postMessage({base,token,body})
 })
}
