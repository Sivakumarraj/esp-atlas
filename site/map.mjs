import {makeTerrain} from './terrain.mjs'
const paths={
 map:'M3 5 9 2 15 5 21 2V19L15 22 9 19 3 22ZM9 2V19M15 5V22',
 plot:'M3 3V21H22 M6 16 11 10 15 13 21 5 M17 5H21V9',
 trail:'M8 5H21M8 12H17M8 19H21M3 5H4M3 12H4M3 19H4',
 book:'M12 6Q7 2 2 5V20Q7 17 12 21Q17 17 22 20V5Q17 2 12 6V21',
 globe:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M2 12H22M12 2Q3 12 12 22Q21 12 12 2',
 arrow:'M4 12H20 M14 6 20 12 14 18',reset:'M4 10A8.5 8.5 0 1 1 5 17M4 4V10H10',
 fast:'M14 2 4 14H11L10 22 20 9H13Z', careful:'M11 19A8 8 0 1 0 11 3A8 8 0 1 0 11 19M17 17 22 22',
 pair:'M12 2 22 8 12 14 2 8ZM2 12 12 18 22 12M2 16 12 22 22 16',
 pin:'M12 22Q-4 4 12 2Q28 4 12 22M15 10A3 3 0 1 1 9 10A3 3 0 1 1 15 10',
 result:'M5 22V4Q9 2 13 4T21 4V15Q17 17 13 15T5 15',
 calc:'M5 2H19V22H5ZM8 6H16M9 11H10M14 11H15M9 15H10M14 15H15M9 18H10M14 18H15',
 play:'M6 3 21 12 6 21Z', fit:'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15'
}
export const icon=(name,w=17)=>'<svg width="'+w+'" height="'+w+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+paths[name]+'"/></svg>'
export const color={fast:'#91c3ff',pair:'#69f1cb',careful:'#cdaeff'}
export function draw(el,d,selected,camera){
 const W=el.clientWidth,H=el.clientHeight
 const route=id=>d.candidates.find(r=>r.id===id)
 const pad=W<470?13:10
 const pts=[[pad,50,'Request','pin'],[50,21,route('fast').label,'fast','fast'],[37,46,route('pair').steps[0],'book','pair'],[64,51,route('pair').steps[1],'calc','pair'],[49,76,route('careful').label,'careful','careful'],[100-pad,50,'Result','result']]
 const end='#f1f8ff'
 const anchors=pts.map(([x,y,,,id])=>({x:x*W/100,y:y*H/100,rx:W*(id==='pair'?.28:.38),ry:H*.32,color:color[id]||'#719bcb'}))
 const makePath=ids=>ids.map((i,k)=>{
 const {x,y}=anchors[i]
 if(!k)return 'M'+x+' '+y
 const b=anchors[ids[k-1]],m=(x+b.x)/2
 return ' C'+m+' '+b.y+' '+m+' '+y+' '+x+' '+y}).join('')
 const roads=Object.entries({fast:[0,1,5],pair:[0,2,3,5],careful:[0,4,5]}).sort(([a],[b])=>+(a===selected)-+(b===selected)).map(([id,ids])=>{
 const path=makePath(ids),c=color[id],sel=id===selected
 return '<g fill="none" stroke-linecap="round" opacity="'+(route(id).eligible?1:.36)+'"><path d="'+path+'" stroke="#07101e" stroke-width="'+(sel?10:6)+'"/><path d="'+path+'" stroke="'+c+'" stroke-width="'+(sel?4:2)+'" stroke-dasharray="'+(sel?'none':'6 7')+'"/>'+(sel?'<path class="flow" d="'+path+'" stroke="#fff" stroke-width="5" stroke-dasharray="2 78"/>':'')+'</g>'
 }).join('')
 el.innerHTML='<div id="world"><div class="layer"><canvas></canvas><div class="grid"></div><svg class="roads">'+roads+'</svg>'+pts.map(([x,y,name,i,id],n)=>{
 const r=id&&route(id)
 return '<button class="node '+(!id?'end':id===selected?'current':'')+(n===2||n===3||n===1?' up':'')+'" style="left:'+x+'%;top:'+y+'%;--c:'+(color[id]||end)+'" '+(r?'data-route="'+id+'" aria-label="'+name+' · '+r.label+'" '+(r.eligible?'':'disabled'):'data-detail="'+(n?'result':'task')+'"')+'>'+icon(i,23)+'<span>'+name+'</span></button>'
 }).join('')+'</div></div><div class="legend"><i>'+icon('pair')+'</i>3 routes · Select a stop</div><div class="compass">N<svg width="17" height="23"><path fill="#bdd5ee" d="M8 0L16 22 8 17 0 22Z"/></svg></div><div class="tools"><button id="minus" aria-label="Zoom out">−</button><button id="plus" aria-label="Zoom in">+</button><button id="fit" aria-label="Reset camera">'+icon('fit')+'</button><span id="factor"></span></div><div class="coords">Terrain is illustrative</div>'
 const q=s=>el.querySelector(s),canvas=q('canvas')
 canvas.width=Math.min(1450,Math.round(W*1.3));canvas.height=Math.round(H*canvas.width/W)
 makeTerrain(canvas,anchors,W,H,false)
 const world=q('#world')
 function update(){
 const limit=(x,w)=>Math.sign(x)*Math.min(Math.abs(x),w*(camera.z-1)/2)
 camera.x=limit(camera.x,W);camera.y=limit(camera.y,H)
 q('.layer').style.transform='translate('+camera.x+'px,'+camera.y+'px) scale('+camera.z+')'
 q('#factor').textContent=camera.z+'×'
 }
 q('#fit').onclick=()=>{Object.assign(camera,{z:1,x:0,y:0});update()}
 q('#plus').onclick=()=>{camera.z=Math.min(2.5,camera.z+.25);update()}
 q('#minus').onclick=()=>{camera.z=Math.max(1,camera.z-.25);update()}
 let start
 world.onpointerdown=e=>{if(e.target.closest('button'))return;start=[e.clientX-camera.x,e.clientY-camera.y];world.setPointerCapture(e.pointerId)}
 world.onpointermove=e=>{if(start){camera.x=e.clientX-start[0];camera.y=e.clientY-start[1];update()}}
 world.onlostpointercapture=()=>start=null
 update()
}
