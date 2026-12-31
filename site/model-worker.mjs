// No DOM, credentials or open-ended user input. Network access is limited by a worker CSP.
let pipelinePromise
const modelId='Xenova/flan-t5-small'
const revision='311454e83bc784267fd7eef5940ee854144abbec'
async function prepare(){
 const {env,pipeline}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js')
 env.allowLocalModels=false
 env.backends.onnx.wasm.numThreads=1
 const bytes={}
 let prev=-1
 return pipeline('text2text-generation',modelId,{
  revision,device:'wasm',dtype:'q8',
  progress_callback:event=>{
   if(event.status!=='progress'||!event.file.endsWith('.onnx'))return
   bytes[event.file]=event.loaded
   const mb=Math.floor(Object.values(bytes).reduce((a,b)=>a+b,0)/1e6)
   if(mb!==prev){postMessage({type:'download',mb});prev=mb}
  }
 })
}
self.onmessage=async({data})=>{
 try{
  pipelinePromise??=prepare()
  const model=await pipelinePromise
  if(!Array.isArray(data)||data.length!==3||data.some(q=>typeof q!=='string'||q.length>280))throw Error()
  const start=performance.now()
  for(const [index,prompt] of data.entries()){
   postMessage({type:'step',index})
   const [row]=await model(prompt,{do_sample:false,max_new_tokens:8})
   postMessage({type:'value',index,value:row.generated_text})
  }
  postMessage({type:'done',ms:Math.round(performance.now()-start)})
 }catch(error){
  console.error('On-device model unavailable',error.name)
  postMessage({type:'error'})
 }
}
