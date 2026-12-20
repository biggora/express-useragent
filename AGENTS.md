# Repository execution instructions

## Mandatory start-of-work synchronization

Before every task, heartbeat, or resumed run, before editing files, installing dependencies, building, testing, or preparing a PR, run:

```bash
bash scripts/repo-sync-preflight.sh
```

The check refuses to continue with a dirty tree, fetches and prunes `origin`, determines the actual default branch, safely fast-forwards the default branch or merges the fresh default into a clean feature branch, and verifies that `origin/<default>` is an ancestor of `HEAD`. A failed fetch, missing default branch, conflict, or failed ancestry check is a hard stop. Do not use `reset --hard`, `git clean`, or force-push to bypass it. Record the emitted fetch timestamp, default SHA, HEAD SHA, and `ancestry=PASS` in the task/PR evidence. QA must reject work without this evidence and repeat the check before final handoff.
