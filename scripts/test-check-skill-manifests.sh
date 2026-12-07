#!/usr/bin/env bash
# End-to-end tests for check-skill-manifests.sh.
# Run: bash scripts/test-check-skill-manifests.sh
set -uo pipefail

CHECK="$(cd "$(dirname "$0")" && pwd)/check-skill-manifests.sh"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

pass=0
fail=0

# The machine's hooks and line-ending settings stay out of the fixture repos.
fixture_git() {
  local dir="$1"
  shift
  git -C "$dir" -c user.name=t -c user.email=t@example.com -c core.hooksPath=/dev/null -c core.autocrlf=false "$@"
}

# repo <case> <skill>...: a git repo whose skills/ holds each named skill, committed and
# tagged base. Later edits to the tree are the change under test.
repo() {
  local dir="$WORK/$1"
  shift
  mkdir -p "$dir/skills" "$dir/mods/kept"
  for skill in "$@"; do
    mkdir -p "$dir/skills/$skill"
    echo "$skill" > "$dir/skills/$skill/SKILL.md"
  done
  : > "$dir/skills/REMOVED.txt"
  : > "$dir/skills/UPSTREAMS.tsv"
  : > "$dir/mods/kept/README.md"
  fixture_git "$dir" init -q
  fixture_git "$dir" add -A
  fixture_git "$dir" commit -qm base
  fixture_git "$dir" tag base
}

# check <allow|block> <case> [expected stderr text]
check() {
  local expected="$1" case="$2" text="${3:-}" actual="allow" out
  out="$(BASE_REF=base bash "$CHECK" "$WORK/$case/skills" 2>&1)" || actual="block"
  if [ "$actual" = "$expected" ] && { [ -z "$text" ] || grep -qF -- "$text" <<< "$out"; }; then
    pass=$((pass + 1))
  else
    fail=$((fail + 1))
    echo "FAILED: $case expected $expected${text:+ with \"$text\"}, got $actual" >&2
    printf '%s\n' "$out" >&2
  fi
}

# --- Nothing deleted, manifests empty: pass ---
repo clean alpha beta
check allow clean

# --- A skill deleted without a REMOVED.txt line: block ---
repo deleted-unlisted alpha beta
rm -r "$WORK/deleted-unlisted/skills/beta"
check block deleted-unlisted "skills/beta: deleted since base but missing from"

# --- The same deletion, listed (comment and CRLF on the line): pass ---
repo deleted-listed alpha beta
rm -r "$WORK/deleted-listed/skills/beta"
printf '# retired in #1\r\nbeta # merged into alpha\r\n' > "$WORK/deleted-listed/skills/REMOVED.txt"
check allow deleted-listed

# --- A deletion already committed on the branch is still measured from base: block ---
repo deleted-committed alpha beta
fixture_git "$WORK/deleted-committed" rm -rq skills/beta
fixture_git "$WORK/deleted-committed" commit -qm drop
check block deleted-committed "skills/beta: deleted since base"

# --- REMOVED.txt names a skill that exists: block ---
repo listed-but-present alpha beta
echo beta > "$WORK/listed-but-present/skills/REMOVED.txt"
check block listed-but-present "lists beta, but"

# --- A skill renamed counts as a deletion of the old name: block ---
repo renamed alpha beta
mv "$WORK/renamed/skills/beta" "$WORK/renamed/skills/gamma"
check block renamed "skills/beta: deleted since base"

# --- UPSTREAMS.tsv rows whose skill, ./path or downstream repo resolve: pass ---
repo upstream-valid alpha
printf '# comment\nalpha\towner/repo\t.\tabc1234\n./mods/kept\towner/mod\t.\tabc1234\nowner/downstream\towner/up\t.\tabc1234\n./skills\towner/collection\tskills\tabc1234\n' \
  > "$WORK/upstream-valid/skills/UPSTREAMS.tsv"
check allow upstream-valid

# --- UPSTREAMS.tsv row for a skill that is gone: block, with the line number ---
repo upstream-dead-skill alpha
printf '# comment\nalpha\towner/repo\t.\tabc1234\nghost\towner/repo\t.\tabc1234\n' > "$WORK/upstream-dead-skill/skills/UPSTREAMS.tsv"
check block upstream-dead-skill "UPSTREAMS.tsv:3: target ghost has no"

# --- UPSTREAMS.tsv row for a ./path that is gone: block ---
repo upstream-dead-path alpha
printf './mods/gone\towner/mod\t.\tabc1234\n' > "$WORK/upstream-dead-path/skills/UPSTREAMS.tsv"
check block upstream-dead-path "target ./mods/gone does not exist"

# --- No base ref to compare with: the history-free checks still run ---
repo no-base alpha beta
echo beta > "$WORK/no-base/skills/REMOVED.txt"
out="$(BASE_REF=missing-ref bash "$CHECK" "$WORK/no-base/skills" 2>&1)" && status=0 || status=$?
if [ "$status" -ne 0 ] && grep -qF "deletion check skipped" <<< "$out" && grep -qF "lists beta, but" <<< "$out"; then
  pass=$((pass + 1))
else
  fail=$((fail + 1))
  echo "FAILED: no-base expected a skipped deletion check and a block, got exit $status" >&2
  printf '%s\n' "$out" >&2
fi

echo "check-skill-manifests: $pass passed, $fail failed"
[ "$fail" -eq 0 ]
