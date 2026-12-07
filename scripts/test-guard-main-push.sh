#!/usr/bin/env bash
# End-to-end test for hooks/guard-main-push.js, fed the JSON Claude Code sends on stdin.
# Source: rules/git.md section 3, "in a repository owned by YuukiFST push to main without asking";
# the hook "denies a push to main/master on any other owner".
# Run: bash scripts/test-guard-main-push.sh
set -uo pipefail

GUARD="$(cd "$(dirname "$0")/.." && pwd)/hooks/guard-main-push.js"
WORK="$(mktemp -d)"
# Node on Windows does not resolve Git Bash's /tmp.
if command -v cygpath >/dev/null; then WORK="$(cygpath -m "$WORK")"; fi
trap 'rm -rf "$WORK"' EXIT
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1

repo() { # $1 = name, $2 = branch, $3 = origin URL
  git init -q -b "$2" "$WORK/$1"
  git -C "$WORK/$1" remote add origin "$3"
}
repo own main https://github.com/YuukiFST/design-system.git
repo own-ssh master git@github.com:YuukiFST/bx.git
repo client main https://github.com/acme/app.git
repo client-feature feat/x git@github.com:acme/app.git
repo lookalike main https://github.com/YuukiFST-evil/app.git
repo mixed main https://github.com/YuukiFST/app.git
git -C "$WORK/mixed" remote set-url --add --push origin https://github.com/YuukiFST/app.git
git -C "$WORK/mixed" remote set-url --add --push origin https://github.com/acme/app.git

pass=0
fail=0
expect() { # $1 = allow|deny, $2 = repo, $3 = command, $4 = tool (default Bash)
  local out got=allow
  out="$(cd "$WORK/$2" && node -e '
    const [command, tool_name] = process.argv.slice(1);
    process.stdout.write(JSON.stringify({ tool_name, cwd: process.cwd(), tool_input: { command } }));
  ' -- "$3" "${4:-Bash}" | node "$GUARD")"
  case "$out" in *'"permissionDecision":"deny"'*) got=deny ;; esac
  if [ "$got" = "$1" ]; then pass=$((pass + 1)); else fail=$((fail + 1)); echo "FAILED: $2: $3 -> $got, expected $1 $out" >&2; fi
}

for r in own own-ssh; do
  expect allow "$r" 'git push'
  expect allow "$r" 'git push -u origin main'
  expect allow "$r" 'git commit -qm "docs: x" && git push -q origin main 2>&1; git status -sb'
  expect allow "$r" 'git checkout master && git merge feat/x && git push'
done
expect allow client "cd '$WORK/own'; git push origin main"
expect allow client "git -C '$WORK/own' push origin HEAD:main"
expect allow client 'git push https://github.com/YuukiFST/x.git main'
expect allow own 'git push origin main' PowerShell

expect deny client 'git push'
expect deny client 'git push origin main'
expect deny client 'git push origin HEAD'
expect deny client 'rtk git push origin HEAD:refs/heads/main 2>&1 | tail -3'
expect deny client 'git push origin --delete master'
expect deny client 'git push --all origin'
expect deny client 'bash -c "git push origin main"'
# shellcheck disable=SC2016
expect deny client 'git push origin "$BRANCH"'
expect deny client 'git push origin main' PowerShell
expect deny client-feature 'git push origin feat/x:main'
expect deny client-feature 'git checkout main && git push'
expect deny own "cd '$WORK/client' && git push origin main"
expect deny own "git -C '$WORK/client' push origin main"
expect deny own 'git push https://github.com/acme/app.git main'
expect deny own 'git remote set-url origin https://github.com/acme/app.git && git push origin main'
expect deny lookalike 'git push origin main'
expect deny mixed 'git push origin main'

expect allow client-feature 'git push'
expect allow client-feature 'git push -u origin feat/x'
expect allow client 'git push origin feat/main-menu'
expect allow client 'git stash push -m main'
expect allow client 'git commit -m "docs: explain git push origin main"'
expect allow client 'echo git push origin main'
expect allow client 'git log --oneline main'

echo "guard-main-push: $pass passed, $fail failed"
[ "$fail" -eq 0 ]
