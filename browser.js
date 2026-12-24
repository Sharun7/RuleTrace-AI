// Public Pages build. Run the same Python checker inside the browser.
const staticMode = location.hostname.endsWith('.github.io') || location.search==='?static'
async function resource(path,headers={}){
 const res=await fetch(path,{headers})
 if(!res.ok)throw Error('BLOCK · Resource unavailable ('+res.status+'). Paste sanitized inputs instead.')
 return res.text()
}
async function publicGitHub(address){
 const u=new URL(address)
 const parts=u.pathname.match(/^\/([\w-]+\/[\w.-]+)(?:\/pull\/(\d+)(?:\/files)?)?\/?$/)
 if(u.origin!=='https://github.com'||!parts)throw Error('Enter a public GitHub repository or PR URL.')
 const base='https://api.github.com/repos/'+parts[1]
 let diff='',ref=''
 if(parts[2]){
  const endpoint=base+'/pulls/'+parts[2]
  const meta=JSON.parse(await resource(endpoint))
  ref='?ref='+meta.base.sha
  diff=await resource(endpoint,{Accept:'application/vnd.github.diff'})
  if((diff.match(/^diff --git /gm)||[]).length!==meta.changed_files)throw Error('BLOCK · Incomplete PR')
 }
 for(const source of ['AGENTS.md','CONTRIBUTING.md']){
  try{return {source,diff,policy:await resource(base+'/contents/'+source+ref,{Accept:'application/vnd.github.raw+json'})}}
  catch(e){if(source==='CONTRIBUTING.md'||!e.message.includes('404'))throw e}
 }
}
let engine
async function pythonRuntime(){
 const script=document.createElement('script')
 script.src='https://cdn.jsdelivr.net/pyodide/v0.27.6/full/pyodide.js'
 await new Promise((ok,fail)=>{script.onload=ok;script.onerror=fail;document.head.append(script)})
 const py=await loadPyodide()
 for(const name of ['guard.py','lab.py','portable.py'])py.FS.writeFile(name,await resource(name))
 py.runPython('import portable')
 return py
}
async function browserApi(path,body){
 if(path==='/sample')return sampleData.inputs
 if(path.startsWith('/github?'))return publicGitHub(new URLSearchParams(path.split('?')[1]).get('url'))
 if(path==='/scan'&&body.diff===sampleData.inputs.diff&&body.policy===sampleData.inputs.policy&&body.style==='Direct'&&body.source==='AGENTS.md')return sampleData.result
 if(!['/bundle','/scan'].includes(path))throw Error('Live evaluation requires a local server.')
 if(body.policy.length>50000||body.diff.length>500000)throw Error('BLOCK · Review input too large.')
 try{
  const py=await (engine??=pythonRuntime())
  py.globals.set('payload',JSON.stringify(body))
  if(path==='/bundle')return new Blob([py.runPython('portable.bundle(payload)').toJs()],{type:'application/zip'})
  return JSON.parse(py.runPython('portable.review(payload)'))
 }catch(e){engine=null;throw Error('BLOCK · Browser runtime unavailable. Use the local version.')}
}
