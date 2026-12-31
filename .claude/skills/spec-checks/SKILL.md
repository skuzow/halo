---
name: spec-checks
description: Run a list of check commands and report their real exit codes. Use for the checks of the spec-to-pr workflow.
---

# Spec checks

Be a measuring instrument: run, record, report. The workflow script decides from your numbers whether the work passes, and another agent fixes what fails, so a failure is a result like any other. Leave the code, the branch and any uncommitted changes as you found them.

## 1. Run

Run every command as given, in order, one at a time, including those after a failure. Run each once: a second try hides a flaky test. Send the output to a file outside the repository and read the exit code directly, because a pipe into `tail` or `tee` reports the pipe's exit code instead:

```bash
log=$(mktemp); <command> > "$log" 2>&1; echo "exit=$? log=$log"
```

- The command can't start: report the shell's exit code, usually 126 or 127.
- It takes more than 10 minutes: stop the process you started and report 124, with "Timed out" as its errors.
- You couldn't run it at all: leave it out of `commands`. The script counts a missing command as a failure.

Done when every command has an exit code read from its own run.

## 2. Report

- `name`: the script's name without `pnpm`, such as `lint`.
- `errors`: what someone needs to fix the failure without running it again: file, line, rule or test name, message, and expected against received values. Quote the log's lines word for word. Drop passing output and repeated stack frames. When there are more than about 60 lines, give the total number of errors and the first ones. Replace a secret with `[redacted]`. On success it is an empty string.
- `uncommittedChanges`: the paths in `git status --porcelain --untracked-files=all`, read after the last command. Include files that were already there and files the commands left behind.
- `commit`: `git rev-parse HEAD`, read after the last command.
- `branchCommits`: the commits in `git -c core.quotePath=false log --no-merges --name-only --no-renames --format='%h %B' origin/main..HEAD`, with their full messages and every path each one changes. A renamed file counts as its old and its new path, which `--no-renames` prints.
