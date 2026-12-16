#!/usr/bin/env bash
# E2E regression test for skills/youtube-transcript/scripts/yt_transcript.py against a stub yt-dlp:
# a video that declares en-US while YouTube names its track en-orig must give a transcript.
# Run: bash scripts/test-regression-youtube-region-language.sh
set -uo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
SCRIPT="$REPO/skills/youtube-transcript/scripts/yt_transcript.py"
PY="$(command -v python3 || command -v python)"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

mkdir "$WORK/bin"
# Serves the tracks in STUB_AUTO and STUB_MANUAL the way yt-dlp picks them: --sub-langs is a
# comma-separated list of regexes, each matched against the whole track code.
cat > "$WORK/bin/stub.py" <<'STUB'
import json, os, re, sys
args = sys.argv[1:]
value = lambda flag: args[args.index(flag) + 1]
tracks = os.environ["STUB_MANUAL"].split() if "--write-subs" in args else []
tracks += os.environ["STUB_AUTO"].split() if "--write-auto-subs" in args else []
for code in tracks:
    if any(re.fullmatch(lang, code) for lang in value("--sub-langs").split(",")):
        path = value("-o").replace("%(id)s", "i9NkHl1sRWM").replace("%(ext)s", f"{code}.json3")
        event = {"tStartMs": 0, "dDurationMs": 2000, "segs": [{"utf8": f"Spoken in {code}."}]}
        with open(path, "w", encoding="utf-8") as out:
            json.dump({"events": [event]}, out)
if "--print" in args:
    print("\t".join(["Talk", "20261214", "60", os.environ["STUB_LANGUAGE"], "Channel"]))
STUB
printf '#!/usr/bin/env bash\nexec "%s" "%s" "$@"\n' "$PY" "$WORK/bin/stub.py" > "$WORK/bin/yt-dlp"
printf '@python "%%~dp0stub.py" %%*\r\n' > "$WORK/bin/yt-dlp.cmd"
chmod +x "$WORK/bin/yt-dlp"
export PATH="$WORK/bin:$PATH"

fail=0
expect() { # expect <description> <command...>
  local what="$1"
  shift
  if "$@"; then echo "ok: $what"; else echo "FAILED: $what" >&2; cat "$WORK/out" >&2; fail=1; fi
}
run() { # run <declared language> <auto tracks> <manual tracks>: stdout and stderr in $WORK/out
  rm -rf "$WORK/transcripts"
  STUB_LANGUAGE="$1" STUB_AUTO="$2" STUB_MANUAL="$3" \
    "$PY" "$SCRIPT" "https://www.youtube.com/watch?v=i9NkHl1sRWM" --out "$WORK/transcripts" > "$WORK/out" 2>&1
}
transcript_says() { grep -qrF --include=transcript.md -- "$1" "$WORK/transcripts"; }

# Reported: every one of 15 videos with captions came back as `no-captions <id>`; each declares
# en-US and carries en-orig among the *-orig tracks of its dubs.
run en-US "ar-orig en-orig fr-FR-orig" ""
expect "en-US video, en-orig track: reports the track" grep -qF "ok i9NkHl1sRWM en-US en-orig" "$WORK/out"
expect "en-US video, en-orig track: holds the spoken language, not a dub" transcript_says "Spoken in en-orig."

run en-US "ar-orig" "en"
expect "en-US video, manual en subtitles: uses them" transcript_says "Spoken in en."

run en-US "ar-orig fr-FR-orig" ""
expect "en-US video with only dubs: no transcript from a dub" grep -qxF "no-captions i9NkHl1sRWM" <(tr -d '\r' < "$WORK/out")

[ "$fail" -eq 0 ] && echo "All youtube-transcript region language tests passed."
exit "$fail"
