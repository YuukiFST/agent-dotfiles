#!/usr/bin/env bash
# Check skills/REMOVED.txt and skills/UPSTREAMS.tsv against the skills beside them.
# Run: bash scripts/check-skill-manifests.sh [skills-dir]   (default: skills)
#
# sync-config copies skills one directory at a time and never mirrors, so a skill deleted
# from the repo stays on every synced machine unless REMOVED.txt names it, and a name left
# in REMOVED.txt deletes a skill that came back on every sync. Neither fails at runtime.
# BASE_REF (default origin/main) is the ref a deletion is measured against; without it
# (no git, shallow clone) only the checks that need no history run.
set -uo pipefail

root="${1:-skills}"
removed_file="$root/REMOVED.txt"
upstreams_file="$root/UPSTREAMS.tsv"
base_ref="${BASE_REF:-origin/main}"

failed=0
report() {
  printf '%s\n' "$1" >&2
  failed=1
}

removed=""
if [ -f "$removed_file" ]; then
  removed="$(sed 's/#.*//' "$removed_file" | tr -d '\r' | awk 'NF { print $1 }')"
fi

while IFS= read -r name; do
  [ -n "$name" ] || continue
  [ -e "$root/$name" ] && report "$removed_file: lists $name, but $root/$name exists; the next sync would delete it from every machine"
done <<< "$removed"

if [ -f "$upstreams_file" ]; then
  line_number=0
  while IFS=$'\t' read -r target _; do
    line_number=$((line_number + 1))
    target="${target%$'\r'}"
    case "$target" in
      '' | '#'*) continue ;;
      ./*) [ -e "$root/../$target" ] || report "$upstreams_file:$line_number: target $target does not exist" ;;
      */*) ;; # a downstream GitHub repo, checked by check-upstreams.sh
      *) [ -d "$root/$target" ] || report "$upstreams_file:$line_number: target $target has no $root/$target" ;;
    esac
  done < "$upstreams_file"
fi

base=""
if git -C "$root" rev-parse --verify --quiet "$base_ref^{commit}" >/dev/null 2>&1; then
  base="$(git -C "$root" merge-base "$base_ref" HEAD 2>/dev/null)"
fi
if [ -n "$base" ]; then
  while IFS= read -r name; do
    name="${name%/}"
    [ -n "$name" ] || continue
    [ -e "$root/$name" ] && continue
    git -C "$root" cat-file -e "$base:./$name/SKILL.md" 2>/dev/null || continue
    grep -qxF "$name" <<< "$removed" || report "$root/$name: deleted since $base_ref but missing from $removed_file, so synced machines keep it"
  done < <(cd "$root" && git ls-tree -d --name-only "$base" ./)
else
  echo "skill manifests: no $base_ref to compare with, deletion check skipped" >&2
fi

[ "$failed" -eq 0 ] && echo "skill manifests ok"
exit "$failed"
