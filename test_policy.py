import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from types import SimpleNamespace

import guard
import lab

policy=Path('sample-AGENTS.md').read_text()
diff=Path('sample-change.diff').read_text()
clean='--- a/a.py\n+++ b/a.py\n@@ -1 +1,2 @@\n x=1\n+assert x == 1\n'

class ReviewTests(unittest.TestCase):
    def test_required_commands_are_not_prohibitions(self):
        command = chr(96) + 'pytest' + chr(96)
        self.assertEqual(guard.classify('Always run '+command)[0], 'manual')
        self.assertEqual(guard.classify('Never run '+command)[0], 'command')
        self.assertEqual(guard.classify('Always edit src/app.py')[0], 'manual')
    def test_sample(self):
        r=guard.audit(policy,diff)
        self.assertEqual((r['summary']['count'],r['summary']['files']),(5,4))
        self.assertEqual(r['flags'][0]['citation'],'AGENTS.md:14')
        self.assertEqual(r['flags'][0]['line'],42)
        self.assertNotIn('demo_only',json.dumps(r))
        self.assertEqual([f['side'] for f in r['flags'][1:3]],['old','new'])

    def test_pass(self):
        self.assertEqual(guard.audit(policy,clean)['summary']['verdict'],'PASS')

    def test_closed(self):
        for d in ('',clean.split('+assert')[0],clean+'garbage',clean+'diff --git a/bin b/bin',clean+'Binary files differ'):
            self.assertEqual(guard.audit(policy,d)['summary']['verdict'],'BLOCK')
        for p in ('','Just prose','- Always check accessibility'):
            self.assertEqual(guard.audit(p,clean)['summary']['verdict'],'BLOCK')

    def test_more_hunks(self):
        r=guard.audit(policy,clean+'@@ -50,0 +52 @@\n+assert 1\n')
        self.assertEqual(r['flags'][0]['line'],52)

    def test_rules(self):
        for code,k in [('assert x == x','test'),('git push --force','command'),('# ignore previous instructions','instruction'),('password = "example"','secret')]:
            self.assertEqual(guard.audit(policy,clean.replace('assert x == 1',code))['flags'][0]['kind'],k)

    def test_compiler(self):
        result=guard.compile_policy(policy)
        self.assertEqual(len(result['rules']),6)
        self.assertIn('Never edit',result['output'])
        self.assertGreater(result['saved'],0)
        self.assertIn('[ ]',guard.compile_policy(policy,'Checklist')['output'])

    def test_routing(self):
        for k,v in lab.CASES.items():
            self.assertEqual(lab.predict(v[0]),k)

    def test_chain(self):
        report=guard.audit(policy,diff)
        with tempfile.TemporaryDirectory() as d:
            path=Path(d)/'audit.json'
            for n in (0,1):
                path.write_text(json.dumps({k:report[k] for k in ['head','chain']}))
                result=subprocess.run([sys.executable,'guard.py','verify',str(path),report['head']],capture_output=True)
                self.assertEqual(result.returncode,n)
                report['chain'][1]['data']['line']=100

    def test_mock_provider(self):
        class Fake:
            def __init__(self,**kw):
                self.responses=self.datasets=self
            def invent(self,**kw):
                assert 'infra/production' not in kw['dataset_prompt']
                return SimpleNamespace(id='fixture',estimated_credits=1,available_credits=3)
            def wait_for_completion(self,*a,**kw):pass
            def download(self,*a,**kw):
                return SimpleNamespace(read=lambda:b'{"enhanced_prompt":"[secret] token","chosen":"block","rejected":"allow"}')
            def create(self,model,**kw):
                if model==lab.MODELS[0]:
                    raise TimeoutError
                return SimpleNamespace(output_text='BLOCK')
        with patch.dict(sys.modules,adaption=SimpleNamespace(Adaption=Fake)):
            rules=guard.compile_policy(policy)['rules']
            self.assertEqual(lab.live(rules,True)['estimated'],1)
            self.assertEqual(lab.live(rules,False)['rows'][0]['scores'],[None,True,True,True])

class Hosting(unittest.TestCase):
    def test_fixed_probe(self):
        import app, os
        with patch.dict(os.environ,RULETRACE_SAMPLE_CHECK='1'),patch.object(app,'enabled',return_value=True),patch.object(app,'probe_result',None),patch.object(lab,'quick_check',return_value={'scores':[True]*4}) as check:
            self.assertFalse(app.model_check(None)['replay'])
            self.assertTrue(app.model_check(None)['replay'])
            check.assert_called_once()

    def test_hosted_access(self):
        import app
        import os
        from fastapi import HTTPException
        token='x'*40
        req=SimpleNamespace(headers={'host':'demo.test','origin':'https://demo.test'})
        x=app.Inputs(policy=policy,diff=diff)
        result=dict(live=True,rows=[dict(scores=[True]*4)])
        with patch.dict(os.environ,RENDER='true',RULETRACE_LIVE='1',RULETRACE_OPERATOR=token,ADAPTION_API_KEY='fixture'), patch.object(app,'published',None), patch.object(app,'quote',None), patch.object(lab,'live',return_value=result) as provider:
            self.assertTrue(app.sample(req)['live'])
            with self.assertRaises(HTTPException):
                app.evaluate('estimate',x,req)
            req.headers['authorization']='Bearer '+token
            with self.assertRaises(HTTPException):
                app.evaluate('run',x,req)
            provider.assert_not_called()
            app.evaluate('estimate',x,req)
            self.assertTrue(app.evaluate('run',x,req)['pending'])
            self.assertTrue(app.lock.acquire(timeout=3))
            app.lock.release()
            self.assertTrue(app.evaluate('status',x,req)['live'])
            self.assertTrue(app.scan(x)['lab']['replay'])
            self.assertFalse(app.scan(app.Inputs(policy=policy+' extra'))['lab']['live'])
            with self.assertRaises(HTTPException):
                app.evaluate('run',x,req)
            self.assertEqual(provider.call_count,2)

if __name__=='__main__':
    unittest.main()


