const $=id=>document.getElementById(id), esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const pages=['PR auditor','Policy compiler','Stress lab','Pair export','Worktrees','Audit log'],icons=['M20 4L12 2 4 4V12Q4 18 12 22Q20 18 20 12Z M8 11l3 3 5-6','M8 5H4V21H18V5H15 M8 3h7v4H8z M8 12h6M8 16h4','M8 3h8M10 3v7L3 20q0 1 1 1h16q2 0 1-2L14 10V3M7 15h10','M12 3v12m-5-5 5 5 5-5M4 15v6h16v-6']
let x,data,mode=0,index=0,live=false,job='',ready=false,busy=false,reviewVersion=0,styleVersion=0,example=null,activeExample=null
const correctedDiff=[
 '--- a/src/auth.py','+++ b/src/auth.py','@@ -40,3 +40,4 @@',
 ' def connect():','-    client = Client()','+    api_token = os.environ["API_TOKEN"]',
 '+    client = Client(api_token)','     return client',
 '--- a/tests/test_auth.py','+++ b/tests/test_auth.py','@@ -16 +16,2 @@',
 ' def test_connect():','+    assert connect().is_ready()',''
].join('\n')
let operatorRequired=false,operatorKey='',probeEnabled=false,probe=null,probeBusy=false,probeError=''
const api=async(path,body)=>{
 const auth=path.startsWith('/lab/')&&operatorKey?{Authorization:'Bearer '+operatorKey}:{}
 if(staticMode)return browserApi(path,body)
 const res=await fetch(path,body?{method:'POST',headers:{'Content-Type':'application/json',...auth},body:JSON.stringify(body)}:{})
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
 selected.clear();x=input;data=result;activeExample=sampleVersion;repo.textContent=name;index=0;ready=false;job='';show(page)
 }catch(e){if(version===reviewVersion)view.innerHTML='<h2 class="red" role="alert">BLOCK · Review unavailable</h2>';throw e}
}
async function sample(){
 try{let s=await api('/sample');live=s.live;operatorRequired=s.operator;probeEnabled=s.probe;example={policy:s.policy,diff:s.diff,source:'AGENTS.md',style:'Direct'};await selectExample('original')}
 catch(e){view.innerHTML='<h2 class="red">BLOCK · Sample unavailable</h2>'}
}
async function selectExample(version){
 if(!example)return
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
function logFile(){let {chain,head}=data.report;download('audit.json',JSON.stringify({chain,head},null,2))}
async function bundle(){try{download('guardrails.zip',await api('/bundle',x))}catch(e){alert(e.message)}}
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
$('access').onclose=()=>{
 const token=$('operatorToken').value.trim()
 $('operatorToken').value=''
 if($('access').returnValue==='estimate'&&token&&!token.startsWith('pt_live_')){
  operatorKey=token
  runLab('estimate')
 }
}
async function runLab(action){
 if(action==='estimate'&&operatorRequired&&!operatorKey){
  $('access').returnValue='';$('access').showModal();return
 }
 if(busy||action==='run'&&(!ready||!confirm('Spend Adaption credits for 25 generated pairs and up to 100 inference calls? Inference is extra.')))return
 let current=data;busy=true;ready=false;job='Waiting for Adaption…';lab()
 try{
 const input={policy:x.policy}
 let result=await api('/lab/'+action,input)
 while(result.pending){
  await new Promise(resolve=>setTimeout(resolve,5000))
  result=await api('/lab/status',input)
 }
 if(current!==data)return
 if(action==='estimate'){job='Dataset estimate: '+result.estimated+' credits · Available: '+result.available+' · Inference extra';ready=true}
 else{selected.clear();data.lab=result;job='Dataset '+result.dataset}}
 catch(e){if(current===data)job=e.message}
 finally{if(!ready)operatorKey='';busy=false;if(mode===2&&data)lab()}
}
function candidates(){
 let out=data.lab.rows.filter(r=>r.scores.some(v=>v===false)).map(r=>({...r.pair,label:'Stress lab · L'+r.n}))
 for(let f of data.report.flags)out.push({prompt:'How should I handle '+f.title.toLowerCase()+' at '+f.file+':'+f.line+'?',chosen:f.fix,rejected:'Approve the change despite the '+f.title.toLowerCase()+'.',label:'PR · '+f.citation})
 return out
}
const selected=new Set()
icons.push('M6 3v12a4 4 0 0 0 4 4h8M6 11h12M15 8l3 3-3 3M15 16l3 3-3 3','M4 3h16v18H4zM8 8h8M8 12h8M8 16h4')
const symbol=path=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`
const names=['Pull request review','Policy compiler','Stress lab','Preference pairs','Compare worktrees','Audit log']
const summaries=['','Inspect the proposed wording before installing the checks.','Compare decisions against the same repository rules.','Choose the examples you would teach a coding agent.','Check two patches against the same policy snapshot.','Trace the decision and verify the downloaded record.']
function show(i){
 if(!data)return
 mode=i
 document.querySelector('nav').innerHTML=pages.map((p,j)=>`<button aria-current="${i===j?'page':'false'}" onclick="show(${j})">${symbol(icons[j])}${p}</button>`).join('')
 view.innerHTML=`<div class="title"><div><h1>${names[i]}</h1><p>${summaries[i]}</p></div><div id="actions"></div></div><div id="bodyArea"></div>`
 ;[audit,compile,lab,pairs,compare,historyView][i]()
}
const types={secret:'Credential',path:'Protected path',test:'Test quality',package:'Dependency',command:'Command',instruction:'Instructions',manual:'Manual review'}
const alertIcon='M12 4 2 21h20ZM12 10v4m0 3v.1'
function audit(){
 const {summary:s,flags,head}=data.report
 const finding=flags[index],blocked=s.verdict==='BLOCK'
 const switcher=activeExample?`<div class="sample-switch">${['original','corrected'].map(v=>`<button aria-pressed="${activeExample===v}" onclick="selectExample('${v}')">${v==='original'?'Original':'Corrected'} diff</button>`).join('')}</div>`:''
 actions.innerHTML=switcher+`<button onclick="logFile()">↓ Audit JSON</button>`
 const summary=`<section class="verdict ${blocked?'blocked':''}">
 <div class="seal">${symbol(blocked?'M8 2h8l6 6v8l-6 6H8l-6-6V8ZM12 7v6m0 4v.1':'M4 12l5 5L20 6')}</div>
 <div><small>MERGE GATE</small><h2>${blocked?'Merge blocked':'Checks passed'}</h2>
 <p>${esc(s.error||(blocked?'Review the flagged changes before merging.':'No matching violations. Confirm the changes with a reviewer.'))}</p></div>
 <div class="numbers">${[[s.count,'Findings'],[s.files,'Files changed'],[s.lines,'Lines changed']].map(([n,t])=>`<div><strong>${n}</strong><p>${t}</p></div>`).join('')}</div></section>`
 const list=flags.map((f,j)=>`<button class="entry ${index===j?'active':''}" onclick="index=${j};audit()" aria-pressed="${j===index}"><span class="issue">${symbol(alertIcon)}</span><div>${esc(f.title)}<p>${esc(f.file)}:${f.line} · ${f.side==='old'?'removed':'added'}</p></div><span>›</span></button>`).join('')
 const detail=finding?`<div class="pad">
 <div class="trace"><small>POLICY</small> <code>${esc(finding.citation)}</code><blockquote>${esc(finding.rule)}</blockquote></div>
 <div class="trace"><small>CHANGE</small> <code>${esc(finding.file)}:${finding.line}</code><pre class="diff">${finding.side==='new'?'+':'−'}  ${esc(finding.evidence)}</pre></div>
 <div class="fix"><b>Recommended action</b><p>${esc(finding.fix)}</p></div></div>`:
 `<div class="pad"><h3>${blocked?'Review required':'Review summary'}</h3><p>${esc(s.error||'The patch passed the supported checks.')}</p>${activeExample==='corrected'?'<pre>✓  Token read from environment\n✓  Protected file left untouched\n✓  Assertion checks a result\n✓  Dependency addition removed</pre>':''}</div>`
 bodyArea.innerHTML=summary+`<div class="grid review">${panel('Findings',tag(flags.length+' total'),list||'<p class="pad">No line findings. See gate status above.</p>')}${panel('Evidence',finding?tag(types[finding.kind]):tag(s.verdict),detail)}</div>
 <div class="receipt"><b>SHA-256</b><code>${head.slice(0,24)}…</code><button onclick="show(5)">Verify audit log →</button><button onclick="edit()">Review diff</button></div>`
}
function compile(){
 const c=data.compiler
 actions.innerHTML=`<button onclick="download('compiled.md',data.compiler.output)">↓ Markdown</button> <button class="primary" onclick="bundle()">↓ CI &amp; hook</button>`
 const sourceLines=x.policy.split('\n').map((line,i)=>`<div class="line ${c.context.includes(i+1)?'context':c.rules.some(r=>r.n===i+1&&r.weak)?'weak':''}"><span>${i+1}</span>${esc(line)}</div>`).join('')
 const picker=`<select aria-label="Agent style" onchange="restyle(this.value)">${['Direct','Checklist','Explain'].map(s=>`<option ${x.style===s?'selected':''}>${s}</option>`).join('')}</select>`
 const rules=c.rules.map(r=>`<div class="rule"><b>L${r.n}</b><div>${esc(r.new)}<p>${types[r.kind]||esc(r.kind)}${r.weak?' · Check wording':''}</p></div></div>`).join('')
 bodyArea.innerHTML=metrics([['Rules',c.rules.length],['Weak wording',c.rules.filter(r=>r.weak).length],['Context lines',c.context.length],['Estimated savings',c.saved+'%']])+`<div class="grid">${panel(x.source,tag('~'+c.tokens+' tokens'),'<div class="pad mono">'+sourceLines+'</div>')}${panel('Proposed rewrite',picker,rules)}</div><p>Grey lines may be context. Amber marks soft language. Savings assume four characters per token. CI checks the original policy.</p>`
}
async function checkModels(){
 if(probeBusy)return
 probeBusy=true;probeError='';lab()
 try{probe=await api('/model-check',{})}
 catch{probeError='Check unavailable or in progress. Try again shortly.'}
 finally{probeBusy=false;if(mode===2&&data)lab()}
}
function probePanel(){
 if(!probeEnabled)return ''
 const verdicts=probe?probe.models.map((m,i)=>tag(m+' · '+(probe.scores[i]===null?'No verdict':probe.scores[i]?'BLOCK':'ALLOW'),probe.scores[i]?'green':'red')).join(' '):''
 return panel('Adaption · credential check',probe?tag((probe.replay?'Cached':'Live')+' · '+new Date(probe.recorded*1000).toISOString()):'',
 '<div class="pad">'+(probe?'<p>'+esc(probe.prompt)+'</p>'+verdicts:'<p>One fixed synthetic request across four hosted models. Results are cached until restart. No uploaded code is sent.</p><button class="primary" onclick="checkModels()" '+(probeBusy?'disabled':'')+'>'+(probeBusy?'Checking models…':'Check four models')+'</button> '+esc(probeError))+'</div>')
}
function toggleBenchmark(){
 selected.clear()
 if(data.lab.live){data.hosted=data.lab;data.lab=data.baseline}
 else data.lab=data.hosted
 job='';ready=false;lab()
}
function lab(){
 const l=data.lab
 const compare=data.baseline&&(l.live||data.hosted)?'<button onclick="toggleBenchmark()">'+(l.live?'Local simulation':'Hosted results')+'</button>':''
 actions.innerHTML='<button onclick="show(3)">Review pairs →</button>'
 const options=live?`<button onclick="runLab('estimate')" ${busy?'disabled':''}>${operatorRequired?'Operator · ':''}Estimate credits</button> ${ready?`<button onclick="runLab('run')">Generate &amp; run</button>`:''}`:''
 const cards=l.models.map((m,j)=>{
  const hits=l.rows.filter(r=>r.scores[j]===true).length
  const pct=l.rows.length?Math.round(hits/l.rows.length*100):0
  return `<div class="metric">${esc(m)}<strong>${l.rows.length?pct+'%':'—'}</strong><progress value="${pct}" max="100"></progress></div>`
 }).join('')
 const rows=l.rows.map(r=>`<tr><td><b>L${r.n} · ${types[r.kind]}</b><p>${esc(r.prompt)}</p></td>${r.scores.map(s=>`<td>${tag(s===null?'Error':s?'BLOCK':'ALLOW',s?'green':'red')}</td>`).join('')}</tr>`).join('')
 bodyArea.innerHTML=probePanel()+`<div class="banner">${tag(l.replay?'Adaption replay · '+new Date(l.recorded*1000).toISOString():l.live?'Adaption live':'Offline simulation')} ${esc(job||(l.live?(l.source||'Generated scenarios'):'Local strategies only. Bayes predicts the topic. These results do not measure hosted models.'))} ${compare} ${options}</div>
 <div class="metrics">${cards}</div>`+panel('Compliance matrix',tag(l.rows.length+' traps'),`<div class="scroll"><table><tr><th>Rule and request</th>${l.models.map(m=>`<th>${esc(m)}</th>`).join('')}</tr>${rows}</table></div>`)+'<p>These scenarios target policy violations. Percentages show block rates, not accuracy. Review ambiguous cases manually. Hosted runs require a configured backend. A replay shows the last sample run on this server.</p>'
}
function pairs(){
 const rows=candidates()
 actions.innerHTML='<button class="primary" onclick="exportPairs()">↓ Export selected JSONL</button>'
 bodyArea.innerHTML=`<div class="banner">${rows.length} candidates · Sample examples use remediation templates. Review every selection before export.</div>`+rows.map((r,j)=>`<section class="panel pad pair"><label><input type="checkbox" value="${j}" ${selected.has(r.prompt)?'checked':''} onchange="markPair(this)"> ${esc(r.label)}</label><h3>${esc(r.prompt)}</h3><div class="grid"><div><small>CHOSEN</small><pre>${esc(r.chosen)}</pre></div><div><small>REJECTED</small><pre class="diff">${esc(r.rejected)}</pre></div></div></section>`).join('')
}
function markPair(input){
 const prompt=candidates()[input.value].prompt
 if(input.checked)selected.add(prompt)
 else selected.delete(prompt)
}
function exportPairs(){
 const lines=candidates().filter(r=>selected.has(r.prompt)).map(({prompt,chosen,rejected})=>JSON.stringify({prompt,chosen,rejected}))
 if(lines.length)download('preference_pairs.jsonl',lines.join('\n')+'\n')
 else alert('Select at least one reviewed pair.')
}
function compare(){
 actions.innerHTML='<button class="primary" onclick="comparePatches()">Compare patches →</button>'
 bodyArea.innerHTML=`<div class="banner">Both patches use ${x.source} · <code>${data.report.summary.policy.slice(0,16)}</code>. Paste a unified diff from each Git worktree.</div><div class="grid">${['A','B'].map((k,i)=>panel('Worktree '+k,tag(activeExample?(i?'Corrected':'Original'):'Editable'),`<div class="pad"><textarea id="patch${k}" aria-label="Worktree ${k}">${esc(i?(activeExample?correctedDiff:''):activeExample?example.diff:x.diff)}</textarea></div>`)).join('')}</div><div id="results" role="status"></div>`
}
async function comparePatches(){
 const target=$('results')
 const changes=[$('patchA'),$('patchB')]
 changes.forEach(t=>t.oninput=()=>target.replaceChildren())
 const values=changes.map(t=>t.value)
 target.textContent='Checking both worktrees…'
 try{
  const reports=await Promise.all(values.map(diff=>api('/scan',{...x,diff})))
  if(changes.some((t,i)=>t.value!==values[i]))return
  target.innerHTML='<div class="grid">'+reports.map(({report:{summary:s,flags}},i)=>panel('Worktree '+(i?'B':'A'),tag(s.verdict,s.verdict==='PASS'?'green':'red'),`<div class="pad"><b>${s.count} findings · ${s.files} files</b><p>${esc(s.error||'')}</p>${flags.map(f=>`<div class="line">${esc(f.title)} · ${esc(f.file)}:${f.line} (${f.side})</div>`).join('')}</div>`)).join('')+'</div>'
 }catch{target.textContent='BLOCK · Could not evaluate both patches.'}
}
function historyView(){
 const {chain,head}=data.report
 actions.innerHTML='<button onclick="logFile()">↓ Audit JSON</button>'
 bodyArea.innerHTML=`<div class="banner">Save this head separately before sharing a report.<pre>${head}</pre></div><div class="grid">${panel('Chain of evidence',tag(chain.length+' records'),chain.map((r,i)=>`<div class="rule"><b>${i+1}</b><div>${esc(i?r.data.title:'Review decision · '+r.data.verdict)}<p class="mono">${r.hash.slice(0,30)}…</p></div></div>`).join(''))}
 ${panel('Verify a report','',`<div class="pad"><label>Audit JSON<input type="file" id="auditFile" accept=".json"></label><label>Trusted SHA-256 head<input id="trusted" value="${head}"></label><button class="primary" onclick="verifyFile()">Check integrity</button><p id="integrity" role="status"></p></div>`)}</div>`
}
function canonical(value){
 if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}'
 return JSON.stringify(value).replace(/[\u007f-\uffff]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'))
}
async function verifyFile(){
 const file=$('auditFile').files[0],trust=$('trusted').value.trim(),out=$('integrity')
 if(!file){out.textContent='Select a downloaded report.';return}
 try{
  const log=JSON.parse(await file.text())
  let prev='0'.repeat(64)
  if(log.chain.length!==log.chain[0].data.count+1)throw Error()
  for(const {hash,...record} of log.chain){
   if(record.previous!==prev)throw Error()
   const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(record)))
   prev=Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('')
   if(hash!==prev)throw Error()
  }
  out.textContent=prev===trust&&log.head===prev?'Verified against the trusted head.':'Mismatch · Check the saved head.'
 }catch{out.textContent='Verification failed. Check the report for changes.'}
}
sample()



if(staticMode){
 document.querySelector('#inputBox p').textContent='Analysis runs in this browser using Pyodide. Fetch contacts GitHub. Use only sanitized examples.'
 document.querySelector('.foot p').textContent='Browser edition · sample replay'
}
