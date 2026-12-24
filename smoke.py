from app import github,scan,Inputs,fetch
import json
for repo in ['openai/codex','microsoft/vscode','vercel/next.js']:
    try:
        for pr in json.loads(fetch(repo+'/pulls?per_page=5')):
            try:
                url=pr['html_url']
                x=github(url)
                report=scan(Inputs(**x))['report']['summary']
                print(url,x['source'],report['verdict'],report['error'],report['files'],flush=True)
                if report['files']:
                    break
            except Exception as e:
                print(type(e).__name__,str(e)[:100])
    except Exception as e:
        print(type(e).__name__,str(e)[:150])
