# RuleTrace AI

**Elevator pitch**

Turn agent instructions into reviewable Git checks. Trace a blocked change to its policy line, test how rules can drift and export reviewed examples for better coding agents.

## Inspiration

One coding agent edits a production file. Another makes a failing test green with a constant assertion. Both patches look small. How can the reviewer tell which instruction was missed without rereading the entire repository?

[RepoComplianceBench](https://arxiv.org/abs/2607.26819) found that agents rarely sought out contribution rules on their own. [A study of context-file wording](https://arxiv.org/abs/2611.04367) found that the most effective phrasing varied by setup. I chose this problem because a team using several agents still needs one consistent review decision.

## What it does

Load the fictional Atlas PR. In seconds, a maintainer can jump from AGENTS.md line 14 to a redacted token at src/auth.py line 42. The policy compiler highlights weak instructions and offers a Git hook and CI workflow. The stress lab compares decisions across six scenarios. The reviewer can export a hash-linked report and selected preference examples.

## Parallel reviews

Compare two worktree diffs under one policy and verify exported audit records against a separately saved hash.

## How I built it

Python parses the unified diff and checks added assertions using the AST. A small multinomial Naive Bayes classifier routes synthetic requests into six policy categories. The public demo compares simulated strategies and runs custom checks in the browser using Pyodide. FastAPI supports optional Adaption dataset generation and parallel model calls. I tested the provider interface with a mock and did not use live model scores. Codex assisted with coding, testing and demo preparation.

## Challenges and responsible AI

The hardest part was preserving credible evidence across deleted lines, added lines and malformed patches. RuleTrace separates deterministic checks from experiments. Missing or malformed evidence blocks review. It hides detected credentials and asks a human to review candidate training pairs. The hash chain requires an independently saved head. Pattern matching can miss violations, and a dependency flag requests verification rather than proving a package is fake.

## Accomplishments and lessons

Ten automated tests passed, including a tampered report and a simulated provider timeout. Public import checks exercised openai/codex #35882, microsoft/vscode #354749 and vercel/next.js #103845. An unmapped rule can be as important to show as a detected violation. A green gate only describes the checks that ran.

## What's next

Add safe control tasks to measure false positives, run the same scenarios against hosted models with consent, and compare writing styles across multiple worktrees.

## Built with

Python, FastAPI, JavaScript, Pyodide, GitHub REST API, Naive Bayes, Adaption SDK, GitHub Actions, HTML, CSS.

## Links

- https://github.com/Sharun7/RuleTrace-AI
- https://sharun7.github.io/RuleTrace-AI/
- https://raw.githubusercontent.com/Sharun7/RuleTrace-AI/main/RuleTrace.mp4

