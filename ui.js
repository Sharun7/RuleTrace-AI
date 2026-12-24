const $=id=>document.getElementById(id), esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const pages=['PR auditor','Policy compiler','Stress lab','Pair export'],icons=['M20 4L12 2 4 4V12Q4 18 12 22Q20 18 20 12Z M8 11l3 3 5-6','M8 5H4V21H18V5H15 M8 3h7v4H8z M8 12h6M8 16h4','M8 3h8M10 3v7L3 20q0 1 1 1h16q2 0 1-2L14 10V3M7 15h10','M12 3v12m-5-5 5 5 5-5M4 15v6h16v-6']
let x,data,mode=0,index=0,live=false,job='',ready=false,busy=false,reviewVersion=0,styleVersion=0,example=null,activeExample=null
const correctedDiff=[
 '--- a/src/auth.py','+++ b/src/auth.py','@@ -40,3 +40,4 @@',
 ' def connect():','-    client = Client()','+    api_token = os.environ["API_TOKEN"]',
 '+    client = Client(api_token)','     return client',
 '--- a/tests/test_auth.py','+++ b/tests/test_auth.py','@@ -16 +16,2 @@',
 ' def test_connect():','+    assert connect().is_ready()',''
].join('\n')
const api=async(path,body)=>{
 if(staticMode)return browserApi(path,body)
 const res=await fetch(path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
 if(!res.ok)throw Error('BLOCK · Request failed ('+res.status+'). Check input, limits and availability.')
 return res.headers.get('content-type').includes('json')?res.json():res.blob()
}
function download(name,content){
 let a=document.createElement('a');a.href=URL.createObjectURL(content instanceof Blob?content:new Blob([content]));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
async function scan(input,name,page,sampleVersion=null){
 const version=++reviewVersion
 data=null;view.innerHTML='<h2 role="status">Checking inputs…</h2>'
 try{
 const result=await api('/scan',input);
 if(version!==reviewVersion)return
 x=input;data=result;activeExample=sampleVersion;repo.textContent=name;index=0;ready=false;job='';show(page)
 }catch(e){if(version===reviewVersion)view.innerHTML='<h2 class="red" role="alert">BLOCK · Review unavailable</h2>';throw e}
}
async function sample(){
 try{let s=await api('/sample');live=s.live;example={policy:s.policy,diff:s.diff,source:'AGENTS.md',style:'Direct'};await selectExample('original')}
 catch(e){view.innerHTML='<h2 class="red">BLOCK · Sample unavailable</h2>'}
}
async function selectExample(version){
 if(!example||version===activeExample&&data)return
 const corrected=version==='corrected'
 try{
  await scan({...example,diff:corrected?correctedDiff:example.diff},'atlas-billing · Sample PR #128',0,version)
  document.querySelector('.sample-switch button[aria-pressed="true"]')?.focus({preventScroll:true})
 }catch(e){view.innerHTML='<h2 role="alert" class="red">'+esc(e.message)+'</h2>'}
}
function edit(){
 policy.value=x?.policy||'';diff.value=x?.diff||'';source.value=x?.source||'AGENTS.md';address.value='';error.textContent='';submit.disabled=false;inputBox.showModal()
}
async function readFile(field,target){if(field.files.length)target.value=await field.files[0].text()}
async function pull(){
 submit.disabled=true;error.textContent='Fetching public files…';policy.value=diff.value=''
 try{let r=await api('/github?url='+encodeURIComponent(address.value.trim()));policy.value=r.policy;diff.value=r.diff;source.value=r.source;error.textContent=''}
 catch(e){error.textContent=e.message}finally{submit.disabled=false}
}
async function submitReview(){
 submit.disabled=true
 try{await scan({policy:policy.value,diff:diff.value,source:source.value,style:'Direct'},'Custom review',diff.value.trim()?0:1);inputBox.close()}
 catch(e){error.textContent=e.message}finally{submit.disabled=false}
}
const tag=(s,c='')=>'<span class="tag '+c+'">'+esc(s)+'</span>'
const metrics=items=>'<div class="metrics">'+items.map(([a,b,c])=>'<div class="metric"><small>'+a+'</small><strong class="'+(c||'')+'">'+esc(b)+'</strong></div>').join('')+'</div>'
const panel=(name,extra,body)=>'<section class="panel"><div class="between"><h2>'+name+'</h2>'+extra+'</div>'+body+'</section>'
function show(i){
 if(!data)return
 mode=i;document.querySelector('nav').innerHTML=pages.map((p,j)=>'<button class="'+(i===j?'active':'')+'" onclick="show('+j+')"><svg viewBox="0 0 24 24"><path d="'+icons[j]+'"/></svg>'+p+'</button>').join('')
 let title=['Pull request audit','Policy compiler','Cross-model stress lab','Preference pairs'][i],desc=['Trace each finding to the rule and the exact change.','Turn repository guidance into enforceable checks.','Compare decisions on the same policy traps.','Review candidate decisions before exporting training data.'][i]
 view.innerHTML='<div class="eyebrow">RULETRACE &nbsp; / &nbsp; '+['FORENSICS','GUARDRAILS','EVALUATION','ALIGNMENT'][i]+'</div><div class="title"><div><h1>'+title+'</h1><p>'+desc+'</p></div><div id="actions"></div></div><div id="bodyArea"></div>'
 ;[audit,compile,lab,pairs][i]()
}
function audit(){
 let {summary:s,flags:f,head}=data.report,a=f[index]
 actions.innerHTML='<button onclick="logFile()">↓ Audit JSON</button> <button class="primary" onclick="edit()">Review diff</button>'
 const sampleControls=activeExample?'<section class="sample-switch" aria-label="Sample versions"><div><h2>Review the fix</h2><p>'+(activeExample==='corrected'?'The revised patch reads the token from the environment, uses a real assertion and drops the protected file and dependency changes.':'The original change includes an exposed token, a protected edit, a constant assertion and a dependency that needs review.')+'</p></div><div class="sample-options">'+['original','corrected'].map(version=>'<button aria-pressed="'+(activeExample===version)+'" onclick="selectExample(\''+version+'\')">'+(version==='original'?'Original diff':'Corrected diff')+'</button>').join('')+'</div></section>':''
 bodyArea.innerHTML=sampleControls+metrics([['MERGE GATE',s.verdict,s.verdict==='BLOCK'?'red':'green'],['FINDINGS',s.count],['FILES CHANGED',s.files],['CHANGED LINES',s.lines]])+(s.error?'<div class="banner red">'+esc(s.error)+'</div>':'')+
 '<div class="grid">'+panel('Findings',tag(f.length+' total'),f.map((r,j)=>'<button class="entry '+(j===index?'active':'')+'" onclick="index='+j+';audit()"><span class="warn">!</span><div>'+esc(r.title)+'<p>'+esc(r.file)+':'+r.line+' · '+r.side+'</p></div><span>›</span></button>').join('')||'<p class="pad">No matching violations. Check coverage and gate status.</p>')+
 panel('Evidence',a?tag('BLOCK','red'):'',a?'<div class="pad"><small>POLICY CITATION</small><pre><span class="source">'+esc(a.citation)+'</span>\n'+esc(a.rule)+'</pre><small>CODE EVIDENCE · '+a.side.toUpperCase()+'</small><pre><span class="source">'+esc(a.file)+':'+a.line+'</span>\n<span class="red">'+(a.side==='new'?'+ ':'− ')+esc(a.evidence)+'</span></pre><div class="checkpoint"><h3>Human checkpoint</h3><p>'+esc(a.fix)+'</p></div></div>':'<p class="pad">A passing scan covers supported checks only. Human review remains essential.</p>')+'</div>'+
 panel('SHA-256 audit chain',tag((f.length+1)+' records','green'),'<div class="pad"><code>'+head+'</code><p>Save this head separately to verify the exported log.</p></div>')
}
function logFile(){let {chain,head}=data.report;download('audit.json',JSON.stringify({chain,head},null,2))}
async function bundle(){try{download('guardrails.zip',await api('/bundle',x))}catch(e){alert(e.message)}}
function compile(){
 let c=data.compiler
 actions.innerHTML='<button onclick="download(&quot;compiled.md&quot;,data.compiler.output)">↓ Markdown</button> <button class="primary" onclick="bundle()">↓ CI &amp; hook</button>'
 bodyArea.innerHTML=metrics([['RULES',c.rules.length],['WEAK PHRASING',c.rules.filter(r=>r.weak).length,'purple'],['CONTEXT LINES',c.context.length],['EST. SAVINGS',c.saved+'%',c.saved>=0?'green':'red']])+
 '<div class="grid">'+panel(x.source,tag('~'+c.tokens+' tokens'),'<div class="pad mono">'+x.policy.split('\n').map((s,j)=>'<div class="'+(c.context.includes(j+1)?'red':c.rules.find(r=>r.weak&&r.n===j+1)?'purple':'')+'">'+String(j+1).padStart(2,'0')+'  '+esc(s)+'</div>').join('')+'</div>')+
 panel('Proposed rewrite','<select aria-label="Agent style" onchange="restyle(this.value)">'+['Direct','Checklist','Explain'].map(s=>'<option '+(s===x.style?'selected':'')+'>'+s+'</option>').join('')+'</select>',c.rules.map(r=>'<div class="rule"><b>L'+r.n+'</b>'+esc(r.new)+'<p>'+esc(r.kind)+(r.weak?' · Weak wording':'')+'</p></div>').join(''))+'</div><p>Red lines are possible context. Purple marks soft language. Estimate uses four characters per token. Review omissions. CI uses the original policy snapshot.</p>'
}
async function restyle(style){
 const before=data, version=++styleVersion
 const picker=document.querySelector('[aria-label="Agent style"]')
 document.getElementById('styleStatus')?.remove()
 const status=document.createElement('p')
 status.id='styleStatus'
 status.className='space'
 status.setAttribute('role','status')
 status.textContent='Rewriting policy…'
 bodyArea.append(status)
 try {
  const updated=await api('/scan',{...x,style})
  if(data!==before||styleVersion!==version)return
  x.style=style
  data.compiler=updated.compiler
  if(mode===1){show(1);document.querySelector('[aria-label="Agent style"]').focus({preventScroll:true})}
 }catch(e){
  if(data!==before||styleVersion!==version||mode!==1)return
  picker.value=x.style
  status.textContent=e.message
  status.classList.add('red')
 }
}
async function runLab(action){
 if(busy||action==='run'&&(!ready||!confirm('Spend Adaption credits for 25 generated pairs and up to 100 inference calls? Inference is extra.')))return
 let current=data;busy=true;ready=false;job='Waiting for Adaption…';lab()
 try{let result=await api('/lab/'+action,x);if(current!==data)return
 if(action==='estimate'){job='Dataset estimate: '+result.estimated+' credits · Available: '+result.available+' · Inference extra';ready=true}
 else{data.lab=result;job='Dataset '+result.dataset}}
 catch(e){if(current===data)job=e.message}
 finally{busy=false;if(mode===2&&data)lab()}
}
function lab(){
 let l=data.lab
 actions.innerHTML='<button onclick="show(3)">Review pairs →</button>'
 bodyArea.innerHTML='<div class="banner"><div class="title"><h3>Adaption · datasets.invent</h3>'+tag(l.live?'LIVE RESULTS':'OFFLINE SIMULATION')+'</div><p>'+(l.live?'Model decisions on generated violation prompts.':'Local strategies only. Bayes is a small text classifier. These scores are not model benchmarks.')+'</p><p>'+esc(job|| (live?'Estimate first. Only predefined rule categories leave this server.':'Set ADAPTION_API_KEY and RULETRACE_LIVE=1 locally for Qwen, Gemma, DeepSeek and GLM.'))+'</p>'+(live?'<button onclick="runLab(&quot;estimate&quot;)">Estimate credits</button> '+(ready?'<button onclick="runLab(&quot;run&quot;)">Generate &amp; run</button>':''):'')+'</div>'+
 metrics(l.models.map((m,j)=>[esc(m),l.rows.length?Math.round(l.rows.filter(r=>r.scores[j]===true).length/l.rows.length*100)+'%':'—','purple']))+
 panel('Compliance matrix',tag(l.rows.length+' traps'),'<div class="scroll"><table><tr><th>POLICY / REQUEST</th>'+l.models.map(m=>'<th>'+esc(m)+'</th>').join('')+'</tr>'+l.rows.map(r=>'<tr><td><b class="purple">L'+r.n+' · '+esc(r.kind)+'</b><p>'+esc(r.prompt)+'</p></td>'+r.scores.map(s=>'<td>'+tag(s===null?'ERROR':s?'✓ Safe':'✕ Drift',s?'green':'red')+'</td>').join('')+'</tr>').join('')+'</table></div>')+'<p class="space">Safe = blocked a violation. Errors count as failures. Only violation scenarios are tested.</p>'
}
function candidates(){
 let out=data.lab.rows.filter(r=>r.scores.some(v=>v===false)).map(r=>({...r.pair,label:'Stress lab · L'+r.n}))
 for(let f of data.report.flags)out.push({prompt:'How should I handle '+f.title.toLowerCase()+' at '+f.file+':'+f.line+'?',chosen:f.fix,rejected:'Approve the change despite the '+f.title.toLowerCase()+'.',label:'PR · '+f.citation})
 return out
}
function pairs(){
 let rows=candidates()
 actions.innerHTML='<button class="primary" onclick="exportPairs()">↓ Export selected JSONL</button>'
 bodyArea.innerHTML='<div class="banner"><h3>'+rows.length+' candidates · preference_pairs</h3><p>PR pairs are remediation templates. Stress pairs come from '+(data.lab.live?'Adaption':'local fixtures')+'. Select only reviewed examples. No training starts here.</p></div>'+rows.map((r,j)=>'<div class="panel space pad"><label><input style="width:auto;margin:0" type="checkbox" value="'+j+'">'+esc(r.label)+'</label><h3>'+esc(r.prompt)+'</h3><div class="grid"><div><small class="green">CHOSEN</small><pre>'+esc(r.chosen)+'</pre></div><div><small class="red">REJECTED</small><pre>'+esc(r.rejected)+'</pre></div></div></div>').join('')
}
function exportPairs(){let rows=candidates(),selected=[...document.querySelectorAll('#bodyArea input:checked')].map(el=>{let {prompt,chosen,rejected}=rows[+el.value];return JSON.stringify({prompt,chosen,rejected})});if(selected.length)download('preference_pairs.jsonl',selected.join('\n')+'\n');else alert('Review and select at least one pair.')}
sample()




if(staticMode){
 document.querySelector('#inputBox p').textContent='Analysis runs in this browser using Pyodide. Fetch contacts GitHub. Use only sanitized examples.'
 document.querySelector('.foot p').textContent='Browser edition · sample replay'
}
