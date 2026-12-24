import guard,lab,json,io,zipfile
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


def review(payload):
    x=json.loads(payload)
    c=guard.compile_policy(x['policy'],x['style'])
    return json.dumps(dict(compiler=c,lab=lab.simulate(c['rules']),report=guard.audit(x['policy'],x['diff'],x['source'])))

def bundle(payload):
    from types import SimpleNamespace
    x=SimpleNamespace(**json.loads(payload))
    buf=io.BytesIO()
    with zipfile.ZipFile(buf,'w') as z:
        z.write('guard.py','.ruletrace/guard.py')
        z.writestr('.ruletrace/policy.md',x.policy)
        z.writestr('.github/workflows/ruletrace.yml',WORKFLOW)
        z.writestr('.githooks/pre-commit','#!/bin/bash\nset -eo pipefail\ngit diff --cached --no-renames | python3 -I .ruletrace/guard.py .ruletrace/policy.md\n')
    return buf.getvalue()
