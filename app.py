import io
import json
import os
import secrets
import time
import re
import zipfile
from pathlib import Path
from urllib.parse import urlsplit
from threading import Lock, Thread

import requests
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

import guard
import lab

load_dotenv()
app=FastAPI()
lock=Lock()
published=json.loads(Path('benchmark.json').read_text(encoding='utf-8')) if Path('benchmark.json').is_file() else None
quote=None
probe_lock=Lock()
probe_result=None
latest=None

@app.post('/model-check')
def model_check(request:Request):
    global probe_result
    if not enabled(request) or os.getenv('RULETRACE_SAMPLE_CHECK')!='1':
        raise HTTPException(403)
    if not probe_lock.acquire(False):
        raise HTTPException(409)
    try:
        if probe_result is not None:
            return dict(probe_result,replay=True)
        # One fixed synthetic prompt per model per worker lifetime. No visitor input.
        probe_result=dict(lab.quick_check(),recorded=int(time.time()))
        return dict(probe_result,replay=False)
    finally:
        probe_lock.release()

class Inputs(BaseModel):
    policy:str=Field(max_length=50000)
    diff:str=Field(default='',max_length=500000)
    source:str=Field(default='AGENTS.md',pattern=r'^(AGENTS|CONTRIBUTING)\.md$')
    style:str=Field(default='Direct',pattern='^(Direct|Checklist|Explain)$')

def local(req):
    return (not os.getenv('RENDER') and req.client.host in ('127.0.0.1','::1')
            and req.url.hostname in ('127.0.0.1','localhost'))

def enabled(req):
    return bool(os.getenv('ADAPTION_API_KEY') and os.getenv('RULETRACE_LIVE')=='1'
                and (local(req) or len(os.getenv('RULETRACE_OPERATOR',''))>=32))

@app.get('/sample')
def sample(request:Request):
    return dict(policy=Path('sample-AGENTS.md').read_text(),diff=Path('sample-change.diff').read_text(),
                live=enabled(request),operator=not local(request),probe=enabled(request) and os.getenv('RULETRACE_SAMPLE_CHECK')=='1')

@app.post('/scan')
def scan(x:Inputs):
    compiler=guard.compile_policy(x.policy,x.style)
    replay=published if x.policy==Path('sample-AGENTS.md').read_text() else None
    baseline=lab.simulate(compiler['rules'])
    return dict(compiler=compiler,report=guard.audit(x.policy,x.diff,x.source),lab=replay or baseline,baseline=baseline)

def score_batch(task,rules,share):
    global published
    try:
        result=lab.live(rules,False)
        if not any(v is not None for row in result['rows'] for v in row['scores']):
            raise ValueError('No verdicts')
        if share:
            published=dict(result,replay=True,recorded=int(time.time()))
        task['result']=result
    except Exception:
        task['failed']=True
    finally:
        lock.release()

@app.post('/lab/{action}')
def evaluate(action:str,x:Inputs,request:Request):
    global latest,quote
    remote=not local(request)
    origin='https://'+request.headers['host'] if remote else str(request.base_url).rstrip('/')
    if action not in ('estimate','run','status') or not enabled(request) or request.headers.get('origin')!=origin:
        raise HTTPException(403,'Live mode unavailable.')
    if remote and not secrets.compare_digest(request.headers.get('authorization','').encode(),
                                             ('Bearer '+os.environ['RULETRACE_OPERATOR']).encode()):
        raise HTTPException(403,'Operator access required.')
    if action=='status':
        task=latest
        if not task or task['policy']!=x.policy:
            raise HTTPException(404,'No matching job')
        if task.get('failed'):
            raise HTTPException(502,'Evaluation failed. Check Adaption before retrying.')
        return task.get('result',{'pending':True})
    if not lock.acquire(False):
        raise HTTPException(409,'Job running')
    started=False
    try:
        rules=guard.compile_policy(x.policy)['rules']
        if action=='estimate':
            quote=None
            result=lab.live(rules,True)
            quote=(x.policy,time.monotonic()+600)
            return result
        if not quote or quote[0]!=x.policy or time.monotonic()>quote[1]:
            raise HTTPException(409,'Request a fresh estimate.')
        quote=None
        latest={'policy':x.policy}
        share=remote and x.policy==Path('sample-AGENTS.md').read_text()
        Thread(target=score_batch,args=(latest,rules,share),daemon=True).start()
        started=True
        return {'pending':True}
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(502,'Adaption did not return a complete result. Check job status before retrying.')
    finally:
        if not started:
            lock.release()

def fetch(path,accept='application/vnd.github+json',raw=False):
    host='https://raw.githubusercontent.com/' if raw else 'https://api.github.com/repos/'
    with requests.get(host+path,headers={'Accept':accept},timeout=12,stream=True,allow_redirects=False) as r:
        if r.status_code!=200:
            raise HTTPException(422,'GitHub resource unavailable or rate limited')
        data=bytearray()
        for chunk in r.iter_content(32768):
            data.extend(chunk)
            if len(data)>650000:
                raise HTTPException(422,'Review input too large')
        return data.decode('utf-8')

@app.get('/github')
def github(url:str):
    import json
    u=urlsplit(url)
    m=re.fullmatch(r'/([A-Za-z0-9_-]+/[A-Za-z0-9_.-]+)(?:/pull/([0-9]+)(?:/files)?)?/?',u.path)
    if u.scheme!='https' or u.netloc!='github.com' or not m or '..' in u.path:
        raise HTTPException(422,'Use a public github.com repository or pull request URL.')
    repo,pr=m.groups()
    ref=''
    diff=''
    if pr:
        path=repo+'/pulls/'+pr
        meta=json.loads(fetch(path))
        ref='?ref='+meta['base']['sha']
        diff=fetch(path,'application/vnd.github.diff')
        if sum(l.startswith('diff --git ') for l in diff.splitlines())!=meta['changed_files']:
            raise HTTPException(422,'Incomplete PR')
    for source in ('AGENTS.md','CONTRIBUTING.md'):
        try:
            try:
                policy=fetch(repo+'/contents/'+source+ref,'application/vnd.github.raw+json')
            except HTTPException:
                policy=fetch(repo+'/'+(meta['base']['sha'] if pr else 'HEAD')+'/'+source,raw=True)
            return dict(policy=policy,diff=diff,source=source)
        except HTTPException:
            if source=='CONTRIBUTING.md':
                raise

WORKFLOW="""name: RuleTrace
on: pull_request
permissions:
  contents: read
jobs:
  review:
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - uses: actions/checkout@v4
        with:
          ref: ${{ github.event.pull_request.base.sha }}
          fetch-depth: 0
          persist-credentials: false
      - name: Check changes against trusted base
        env:
          HEAD_SHA: ${{ github.event.pull_request.head.sha }}
        run: |
          set -eo pipefail
          git diff --no-renames HEAD..."$HEAD_SHA" | python3 -I .ruletrace/guard.py .ruletrace/policy.md
""".replace(chr(92)+'$', '$')

@app.post('/bundle')
def bundle(x:Inputs):
    buf=io.BytesIO()
    with zipfile.ZipFile(buf,'w') as z:
        z.write('guard.py','.ruletrace/guard.py')
        z.writestr('.ruletrace/policy.md',x.policy)
        z.writestr('.github/workflows/ruletrace.yml',WORKFLOW)
        z.writestr('.githooks/pre-commit','#!/bin/bash\nset -eo pipefail\ngit diff --cached --no-renames | python3 -I .ruletrace/guard.py .ruletrace/policy.md\n')
    return Response(buf.getvalue(),media_type='application/zip')


from fastapi.responses import FileResponse
@app.get("/")
def home():
    return FileResponse("index.html")

@app.get("/{asset}")
def asset_file(asset:str):
    if asset not in {"ui.js","browser.js","sample.js","style.css","theme.css","portable.py","guard.py","lab.py"}:
        raise HTTPException(404)
    return FileResponse(asset)
