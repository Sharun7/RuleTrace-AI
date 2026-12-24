# RuleTrace AI

**Elevator pitch**

See exactly why an AI-written pull request was blocked. RuleTrace AI links repository rules to changed lines, rechecks fixes, and turns reviewed decisions into reusable training examples.

**Live demo:** https://ruletrace-ai-gw9p.onrender.com/  
**Source code:** https://github.com/Sharun7/RuleTrace-AI

## Inspiration

When several coding agents work on the same repository, each can interpret the same instructions differently. A small patch can slip in a credential, touch a protected directory, or add a test that passes without testing anything. Maintainers still have to trace each change back to the project’s rules.

[RepoComplianceBench](https://arxiv.org/abs/2607.26819) found that agents rarely looked up contribution rules on their own. [Research on agent context files](https://arxiv.org/abs/2611.04367) found that the effectiveness of instruction wording varied across setups. We built RuleTrace to give maintainers a shared, inspectable review process.

## What it does

1. **Compile repository policy.** Import a public GitHub repository or paste an AGENTS.md file. RuleTrace highlights soft wording, keeps source line numbers beside suggested rewrites, and generates a Git hook and CI workflow.
2. **Compare policy decisions.** Adaption generated 25 synthetic requests across six policy categories. Qwen, Gemma, DeepSeek and GLM each evaluated all 25. The public replay summarizes the prompts and shows the 100 decisions. Block rates describe this sample only. An ALLOW is a review lead, not proof of a violation. The prompts target violations and lack a safe control group. Open Check four models for a fixed credential test. The page labels cached results and offers a separate local simulation.
3. **Review a pull request.** The auditor links findings to the policy and the affected diff line, redacts detected credentials, and records the decision in a SHA-256 hash chain. Select **Corrected diff** in the demo to recheck the revised change and see the gate move from **BLOCK** to **PASS**.
4. **Export reviewed examples.** Select candidate corrections and rejected decisions to export as preference-pair JSONL for downstream training.

5. **Compare parallel changes.** Paste two worktree diffs and run both against one policy. Review the differences side by side.
6. **Verify the evidence.** Open Audit log to check the exported JSON chain against an independently saved SHA-256 head.

## How we built it

The Python engine parses unified diffs and uses Python’s AST to flag simple constant assertions. FastAPI runs on Render and supports public GitHub imports. The public demo runs without a login. Adaption serves four models through responses.create. The separate operator workflow uses datasets.invent for synthetic preference pairs and evaluates the generated requests in parallel. The PR verdict remains deterministic. Codex assisted with implementation, testing, documentation, and demo preparation.

## Challenges and responsible use

We preserved evidence for both added and removed lines and made malformed inputs block the review. Human reviewers decide whether to accept rewrites, merge a change, or export a training pair. The checks are heuristic, and a **PASS** covers the supported checks only. The audit hash must be saved separately to detect later changes. The optional Adaption scenario generator receives predefined rule categories and remediation instructions.

## How to try it

Open the live demo and select **Original diff**. Click **Hardcoded credential** to compare AGENTS.md line 14 with src/auth.py line 42. Switch to **Corrected diff** and see the new result. Then try **Policy compiler**, **Stress lab**, and **Pair export**.

## What’s next

Add safe control tasks to measure false positives and run the same scenarios across hosted coding models with a wider range of repository policies.


