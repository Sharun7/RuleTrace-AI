import io
import os
import re
import zipfile
from pathlib import Path
from urllib.parse import urlsplit
from threading import Lock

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

class Inputs(BaseModel):
    policy:str=Field(max_length=50000)
    diff:str=Field(default='',max_length=500000)
    source:str=Field(default='AGENTS.md',pattern=r'^(AGENTS|CONTRIBUTING)\.md$')
    style:str=Field(default='Direct',pattern='^(Direct|Checklist|Explain)$')

def enabled(req):
    return bool(os.getenv('ADAPTION_API_KEY') and os.getenv('RULETRACE_LIVE')=='1' and
                req.client.host in ('127.0.0.1','::1') and req.url.hostname in ('127.0.0.1','localhost'))

@app.get('/sample')
def sample(request:Request):
    return dict(policy=Path('sample-AGENTS.md').read_text(),diff=Path('sample-change.diff').read_text(),live=enabled(request))

@app.post('/scan')
def scan(x:Inputs):
    compiler=guard.compile_policy(x.policy,x.style)
    return dict(compiler=compiler,report=guard.audit(x.policy,x.diff,x.source),lab=lab.simulate(compiler['rules']))

@app.post('/lab/{action}')
def evaluate(action:str,x:Inputs,request:Request):
    if action not in ('estimate','run') or not enabled(request) or request.headers.get('origin')!=str(request.base_url).rstrip('/'):
        raise HTTPException(403,'Local live mode is disabled.')
    if not lock.acquire(False):
        raise HTTPException(409,'Job running')
    try:
        return lab.live(guard.compile_policy(x.policy)['rules'],action=='estimate')
    except Exception:
        raise HTTPException(502,'Adaption did not return a complete result. Check job status before retrying.')
    finally:
        lock.release()

def fetch(path,accept='application/vnd.github+json'):
    with requests.get('https://api.github.com/repos/'+path,headers={'Accept':accept},timeout=12,stream=True,allow_redirects=False) as r:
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
            policy=fetch(repo+'/contents/'+source+ref,'application/vnd.github.raw+json')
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
