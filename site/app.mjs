import {decide,execute,probe} from './engine.mjs'
import {draw,icon,color} from './map.mjs'
import './inference.mjs'

const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const pct=p=>(p*100).toFixed(1).replace(/\.0$/,'')+'%'
const calls=n=>n+' call'+(n===1?'':'s')
const taskNames={calculation:'Calculation',discovery:'Discovery',research:'Research'}
const data=await fetch('study.json').then(r=>r.json())
const options={spent:0,probe:null},camera={x:0,y:0,z:1}
let d,view='map',selected,last,task
for(const i of all('i[data-icon]'))i.innerHTML=icon(i.dataset.icon)
for(let i=1;i<=6;i++)$('#budget').add(new Option(calls(i),i))
$('#budget').value=4
function update(fresh=false){
 if(fresh){options.spent=0;options.probe=null;last=null;Object.assign(camera,{x:0,y:0,z:1})}
 Object.assign(options,{task:$('#task').value,priority:$('#priority').value,budget:Number($('#budget').value),limited:$('#evidence').value==='limited'})
 d=decide(data,options)
 selected=d.recommended
 task=data.tasks[options.task]
 $('#family').textContent=taskNames[options.task]
 $('#question').textContent=task.title
 $('#meter').innerHTML='<span class="led"></span>'+d.remaining+' of '+options.budget+' calls left'
 render()
}
const current=()=>d.candidates.find(c=>c.id===selected)
const style=c=>' style="--c:'+color[c.id]+'"'
const attr=c=>' data-route="'+c.id+'" aria-pressed="'+(selected===c.id)+'" '+(c.eligible?'':'disabled')
const reason=()=>selected&&selected!==d.recommended?'You selected an eligible alternative. ESP’s recommendation stays visible.':d.reason
const panel=(tag,title,body)=>'<div class="panel"><div class="kicker">'+tag+'</div><h2>'+title+'</h2>'+body+'</div>'
const trail=(rows)=>rows.map(([title,body],i)=>'<div class="step"><em>0'+(i+1)+'</em><div><b>'+title+'</b><p>'+body+'</p></div></div>').join('')
function visualize(){
 const c=current(),el=$('#visual')
 if(view==='map'){draw(el,d,selected,camera);return}
 if(view==='lab'){
 const x=r=>10+40*(r.calls-1),y=r=>100-100*r.p
 el.innerHTML=panel('Tradeoff Lab · NSGA-II','Predicted pass rate vs. calls','<p>Choose a point to inspect a route. The line joins eligible options where improving one objective costs the other.</p><div id="plot" class="chart">'+[100,75,50,25,0].map(n=>'<span class="tick" style="top:'+(100-n)+'%">'+n+'%</span>').join('')+'<svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline fill="none" vector-effect="non-scaling-stroke" stroke-width="2" stroke="#6ceaca" stroke-dasharray="4 4" points="'+d.candidates.filter(r=>r.frontier).map(r=>x(r)+','+y(r)).join(' ')+'"/></svg>'+d.candidates.map(r=>'<button class="point" '+attr(r)+' style="left:'+x(r)+'%;top:'+y(r)+'%;--c:'+color[r.id]+'" aria-label="'+r.label+' '+pct(r.p)+'"><span>'+pct(r.p)+'</span></button><span class="x" style="left:'+x(r)+'%">'+calls(r.calls)+'</span>').join('')+'</div><p>'+(c?'<strong>'+c.label+'</strong> · '+(c.frontier?'On the Pareto frontier':'Dominated on this task')+' · '+c.wins+'/'+c.n+' validation passes.':'No selection. Review the evidence thresholds.')+'</p>')
 }else{
 const rows=[['Read the task',task.prompt+'<br>'+task.sources.join('<br>')],['Check routes',d.candidates.map(r=>r.label+' · '+r.reason).join('<br>')],['Select within budget',reason()]]
 if(options.probe)rows.push(['Check an independent case',options.probe.caseId+' · '+(options.probe.ok?'passed':'failed')+' · '+calls(options.probe.calls)])
 if(c)rows.push([c.steps.join(' → '),pct(c.p)+' predicted · '+calls(c.calls)+' reserved. Run the simulation to measure this example.'])
 if(last)rows.push(['Last run · '+last.label,last.trace.join('<br>')])
 el.innerHTML=panel('Decision Trail',c?c.label:'ESP abstained',trail(rows))
 }
}
function render(){
 for(const b of all('[data-view]'))b.setAttribute('aria-pressed',b.dataset.view===view)
 const c=current()
 $('#choices').innerHTML='<div class="heading"><h2>Choose a route</h2><span class="note">NSGA-II</span></div>'+d.candidates.map(r=>'<button class="option"'+attr(r)+style(r)+'><span class="row">'+icon(r.id,19)+r.label+(r.id===d.recommended?'<span class="badge">Suggested</span>':'')+'<span class="radio"></span></span><small>'+(r.eligible?'<strong>'+pct(r.p)+' predicted</strong> · '+calls(r.calls)+' · '+(r.nominated?(r.id==='pair'?'Composed':'Single'):'Manual only'):r.reason)+'</small></button>').join('')+
 '<div class="why"><b>'+(c?c.id===d.recommended?'Why this route?':'Manual selection':'ESP abstained')+'</b> '+reason()+(options.probe?'<br>Probe '+(options.probe.ok?'passed':'failed')+' · '+calls(options.probe.calls)+' used.':'')+'</div><button id="review" class="link">'+icon('book')+' Review evidence '+icon('arrow')+'</button>'+
 (d.probe?'<button id="probe">Probe one case · '+calls(d.probe.calls)+'</button>':'')+
 '<button class="primary" id="run" '+(c?'':'disabled')+'>'+icon('play')+' Run simulation</button>'
 visualize()
}
function show(tag,title,body){
 $('#content').innerHTML='<div class="kicker">'+tag+'</div><h2 id="heading">'+title+'</h2>'+body
 $('#details').showModal()
}
const inputs=()=>show('Simulated task',task.title,'<p>'+task.prompt+'</p>'+task.sources.map(s=>'<div class="box">'+s+'</div>').join('')+'<p>Fictional inputs · No request leaves your browser.</p>')
function evidence(){
 show('Evidence · '+data.version,'What qualifies a route?','<p>At least five independent cases and a 95% Wilson lower bound of 50% or higher. Pairs also need supported steps and a five-point validation gain.</p>'+
 d.candidates.map(r=>'<div class="box"><strong>'+r.label+' · '+r.wins+'/'+r.n+' passed</strong><p>Validation interval '+pct(r.low)+' – '+pct(r.high)+'<br>'+pct(r.p)+' predicted · '+(r.nominated?'Nominated by ESP':'Reference route')+'<br>'+r.reason+'</p></div>').join('')+
 '<p>Predictions come from training data. The interval describes validation outcomes. Neither measures live model performance.</p>')
}
function study(probes=true){
 const names={esp:'ESP',fixed:'Fixed',random:'Random',direct:'Direct scoring',single:'Singles only'}
 const rows=data.results.filter(r=>r.priority===options.priority&&r.probes===probes)
 const esp=rows.find(r=>r.method==='esp')
 show('Held-out simulation · '+$('#priority').selectedOptions[0].text,'Which strategy helped?','<p>Same '+esp.n+' synthetic requests per strategy. Abstentions count as misses. The study uses its own locked budgets.</p><table><thead><tr><th>Strategy</th><th>Passed</th><th>Runs</th><th>Calls</th></tr></thead><tbody>'+rows.map(r=>'<tr class="'+(r===esp?'yes':'')+'"><td>'+names[r.method]+'</td><td>'+r.wins+'</td><td>'+r.runs+'</td><td>'+r.calls+'</td></tr>').join('')+'</tbody></table><p>ESP coverage '+pct(esp.coverage)+' · '+esp.probeCalls+' probe calls · '+esp.failures.abstained+' abstentions.</p><p>ESP minus direct scoring, paired interval in percentage points</p><b>'+rows.find(r=>r.method==='direct').ci.map(x=>(x*100).toFixed(2)).join(' to ')+'</b><p>Intervals touching zero leave the direction of the effect uncertain. No live models were evaluated.</p><button id="switchProbe">Turn probes '+(probes?'off':'on')+'</button> &nbsp; <a href="study.json" download>Study JSON</a>')
 $('#switchProbe').onclick=()=>study(!probes)
}
function receipt(){
 if(!last){show('Outcome','No completed run','<p>Select an eligible route and run the simulation.</p>');return}
 show('Simulation · '+last.status,last.answer,'<p>'+last.label+' · '+calls(last.calls)+' · '+pct(last.p)+' predicted</p>'+trail(last.trace.map((line,i)=>['Step '+(i+1),line]))+'<p>Budget remaining after this run · '+last.remaining+'</p>')
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return
 if(b.dataset.view){view=b.dataset.view;render();return}
 if(b.dataset.route){
 const keyboard=e.detail===0
 if(selected!==b.dataset.route)last=null;selected=b.dataset.route;render()
 if(keyboard) $('.option[data-route="'+selected+'"]').focus()
 return
 }
 if(b.dataset.detail)return b.dataset.detail==='task'?inputs():receipt()
 switch(b.id){
 case 'study':study();break
 case 'inputs':inputs();break
 case 'review':evidence();break
 case 'close':$('#details').close();break
 case 'probe':{
 const trial=probe(data,options);if(trial){options.probe=trial;options.spent+=trial.calls;update()}break}
 case 'run':{
 const c=current();if(!c)return
 last={...execute(data,options,selected),p:c.p,label:c.label}
 options.spent+=last.calls;last.remaining=options.budget-options.spent;update();receipt();break}
 case 'reset':$('#task').value='calculation';$('#priority').value='balanced';$('#budget').value='4';$('#evidence').value='full';view='map';update(true);break
 }
})
for(const s of all('.controls select'))s.onchange=()=>update(s.id==='task')
update(true)
let size=''
new ResizeObserver(([{contentRect:r}])=>{const k=r.width+','+r.height;if(k!==size&&view==='map')visualize();size=k}).observe($('#visual'))
