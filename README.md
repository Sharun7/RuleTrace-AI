# RuleTrace AI

[Deploy the FastAPI service to Render](https://render.com/deploy?repo=https://github.com/Sharun7/RuleTrace-AI)

Set ADAPTION_API_KEY in the Render blueprint prompt. Render generates RULETRACE_OPERATOR separately. Use only that operator token on the HTTPS service in Stress lab. Estimate before approving a run. Each estimate expires in ten minutes and permits one run. Use a single worker. The generated sample results are public in memory until restart. The last operator job is retained in process memory until replaced or restarted. Only the sample policy is shared publicly. Pages remains the offline demonstration. The compiler and audit checks remain deterministic in both editions.

**Review agent-written changes one rule at a time.** RuleTrace connects a repository policy line to a changed line, explains the check and leaves the final decision with a maintainer.

[Open the hosted demo](https://ruletrace-ai-gw9p.onrender.com/) · [Browser edition](https://sharun7.github.io/RuleTrace-AI/) · [Download the 2:20 captioned walkthrough](https://raw.githubusercontent.com/Sharun7/RuleTrace-AI/main/RuleTrace.mp4)

![A blocked sample change with a redacted credential and its policy citation](audit.png)

## Try a review in 90 seconds

1. Choose **Load sample repo & PR**. The fictional Atlas change has five findings across four files. Two findings represent the deleted and added lines of one protected edit.
2. Open **Hardcoded credential**. Compare AGENTS.md line 14 with src/auth.py line 42. Select **Empty assertion** to see why a green test could still miss a regression. Switch to **Corrected diff** to rerun the checks and see the revised patch pass.
3. Open **Policy compiler**. Compare line 7 in Direct, Checklist and Explain styles. The highlighted context is a review suggestion. Read it before accepting any omission.
4. Open **Stress lab**. Adaption generated 25 synthetic requests across six policy categories. Qwen, Gemma, DeepSeek and GLM each evaluated all 25. The public replay summarizes the prompts and shows the 100 decisions. Block rates describe this sample only. An ALLOW is a review lead, not proof of a violation. The prompts target violations and lack a safe control group. Select Local simulation to compare six built-in requests across four local strategies. Only the Bayes column uses a trained text classifier. The scores are illustrative.
5. Select reviewed examples under **Pair export**. Download JSONL with prompt, chosen and rejected fields. No fine-tuning runs automatically.

[Compiler](compiler.png) · [Stress matrix](matrix.png) · [Test evidence](assertion.png) · [Pair review](pairs.png)

6. Open **Worktrees** to compare two unified diffs under the same policy. Select **Compare patches** for a side-by-side decision. The sample compares the original with its revision.
7. Open **Audit log** to download the report. Save its head independently, select the JSON file and verify the chain against that saved value.

[Worktree comparison](worktrees.png) · [Audit verification](verified.png)

## Why this problem

A maintainer coordinating parallel coding agents needs a single review standard even when agents interpret prose differently. [RepoComplianceBench](https://arxiv.org/abs/2607.26819) reports limited proactive retrieval of contribution rules. [Research on instruction style](https://arxiv.org/abs/2611.04367) found differences between model and harness combinations. These findings motivate our approach. We make no claims of measured improvements on those benchmarks.

## How it works

~~~mermaid
flowchart LR
  A[Public GitHub PR or pasted diff] --> B[Base policy and unified diff]
  B --> C[Compiler and policy snapshot]
  C --> D[Git hook and CI workflow]
  B --> E[Line checks and Python AST]
  E --> F[Review gate and SHA-256 records]
  C --> G[Local simulations or Adaption]
  G --> H[Human review of candidate pairs]
  F --> H
  H --> I[JSONL]
~~~

**Browser edition.** The sample is a bundled replay. New reviews load [Pyodide](https://pyodide.org/en/0.27.6/usage/quickstart.html) from jsDelivr to run guard.py and lab.py in the browser. Fetch uses GitHub's public API. First load needs network access. If external resources are blocked, use FastAPI locally.

**FastAPI edition.** Use Python 3.12 with a virtual environment from this repository root.

~~~sh
python -m venv .venv
# Windows PowerShell
.venv/Scripts/Activate.ps1
# macOS or Linux instead use source .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn app:app --host 127.0.0.1 --port 8765
~~~

Open http://127.0.0.1:8765/ or run start.ps1 on Windows. Keep inputs sanitized. FastAPI receives the submitted text. GitHub imports support public root AGENTS.md or CONTRIBUTING.md on the base revision. Rate limits, missing policies, unsupported patches and oversized reviews may require manual handling.

## Optional Adaption evaluation

Copy .env.example to .env locally. Set ADAPTION_API_KEY and RULETRACE_LIVE=1, then restart on loopback. Never publish a key. In Stress lab estimate the 25-row dataset before confirming any spend. Up to 100 inference calls incur separate costs. Live jobs use [Adaption preference pairs](https://docs.adaptionlabs.ai/adaptive-data/configure-adaptive-data) and responses.create for the four IDs in lab.py. Availability depends on your account. Only predefined rule categories and remediation instructions are used to request synthetic scenarios. No user diff is included. Provider errors are marked separately. The fixed hosted check was tested on Render against all four models. With RULETRACE_SAMPLE_CHECK=1 the first visitor to select Check four models triggers four short calls per server process. Later visitors see cached results. Restarts clear this cache. Full evaluations use an in-memory background worker. Do not restart during a run. Check Adaption before retrying a disconnected job.

The local multinomial Naive Bayes router uses a small, original six-topic corpus with Laplace smoothing. A correct topic match simulates a safe decision. A scenario is designed to violate a rule, so a model that always blocks can score perfectly. The matrix cannot establish coding quality, false-positive rates or superiority of a particular model. Review synthetic labels before training.

## Use with parallel agent worktrees

Unzip **CI & hook** into the repo. Review .ruletrace/policy.md and .ruletrace/guard.py, then commit them and the workflow to the trusted base. Enable the hook on Unix with **chmod +x .githooks/pre-commit** and **git config core.hooksPath .githooks**. Require the review job through your repository's branch protection. Keep the snapshot in sync when project rules change. A local hook can be skipped. The command check examines changed text and cannot intercept a shell. The design works with Git worktrees, including DevSwarm workflows. No native DevSwarm integration is claimed.

~~~sh
python -m unittest -v
python smoke.py
git diff --no-renames | python guard.py AGENTS.md
python guard.py verify audit.json YOUR_SEPARATELY_SAVED_HEAD
~~~

Smoke tests contact GitHub and vary with the latest PRs. The checker returns a nonzero exit on BLOCK. Store the final hash outside the downloaded log. This detects changes against that saved head but provides no signature or legal compliance guarantee.

## Limits and disclosure

The linter is heuristic. Some prose may be classified as context or mapped to an overly broad pattern. Token cost is estimated at four characters per token. Manifest edits require review without claiming a dependency is fictitious. Credentials can be missed. Use sanitized data. Unsupported rules may need a human checkpoint even after a pass. Review proposed rewrites and exported pairs. The GitHub workflow is generated for the user to install and was not validated in a live protected repository. Codex assisted with implementation, tests, documentation and demo production.



