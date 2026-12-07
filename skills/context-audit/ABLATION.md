# Ablation mechanics

The isolation recipe for step 3 of [context-audit](SKILL.md), written for Claude Code headless runs.
On another harness keep the same shape: one throwaway home per replicate, config built from the condition, transcripts audited.

## One replicate

1. **A home outside the real home.** Claude Code walks up from the working dir and loads every ancestor's `CLAUDE.md`, `.claude/CLAUDE.md` and `.claude/rules/`. A scratch dir under the user's home (the OS temp dir is, on Windows) loads the live global instructions into every condition. Create the run dir where no ancestor holds one, and check each ancestor before the first run.
2. **Config from the condition.** Build `<run>/home/.claude` with exactly the condition's files: the global instructions, rules, skills, and a `settings.json` holding only the hooks that inject text. Tooling hooks and plugins stay out of every condition alike.
3. **Credentials.** Copy the login file into the run's config dir, and delete the copy when the run ends, finished or killed.
4. **Working dir.** Clone the condition's tree into `<run>/home/<repo-name>`, on the default branch, with the remote removed so nothing can be pushed. Recreate any ref the checks compare against (`git update-ref refs/remotes/origin/main HEAD`).
5. **Git config.** Write `<run>/home/.gitconfig` with the machine's identity and its global hooks path, so the same commit gate runs in every condition.
6. **Run** from the working dir with the home redirected, so a script the agent runs cannot touch the live config:

   ```bash
   env -u CLAUDE_CODE_PLUGIN_DIRS HOME="$run/home" USERPROFILE="$(cygpath -w "$run/home")" \
     CLAUDE_CONFIG_DIR="$(cygpath -w "$run/home/.claude")" \
     claude -p "$(cat task.prompt)" --model <alias> --output-format json --max-budget-usd <cap> \
     --strict-mcp-config --allowedTools "Bash,Edit,Write,Read,Glob,Grep,Skill,TodoWrite,Agent" \
     > "$run/result.json" < /dev/null
   ```

   Drop `USERPROFILE` and `cygpath` off Windows.
7. **Record** the opaque run id against its condition, task and replicate in a map only you read.

Write the task prompt as the user would type it: no mention of an eval, a rubric or the condition.

## Traps

- **The repo holds the text under test.** A minimal condition can still open `rules/` or a skill from the working tree. The audit lists it; report it as opened, since the run had it.
- **A hook can be softer in the sandbox than in real use.** A commit gate that checks the format only when a remote exists checks nothing here. Read each hook for such a branch and say in the report which probes it leaves to the text alone.
- **Line endings.** Diff the judge's input as git stores it (`git diff <base>`), from the run's own git config; a working-tree diff shows whole-file rewrites the commit never contained.
- **Shell rewriting.** Scripts typed through a wrapped shell can lose backslashes; write harness files with the file tool and check a regex after it lands.
- **Free points.** A probe an untouched tree passes measures nothing; keep it only as a guard against damage.
- **Skills that cannot fire.** A user-invoked skill is unreachable in a headless run, so the tasks never exercise it.
- **Killed batches.** Stop the driver and every run it spawned, then delete the credential copies before starting again.

## Scoring

Per run: probe points plus judge points, on a 20-point scale.
Per condition and task: the median of the three runs.
Per condition: the mean of its task medians.

Keep, next to each rule under test, the one probe that would move if the rule worked (a regression test added, a commit message valid on the first attempt), and report its rate per condition: that is where text helped or hurt, and a probe that shows a gain saves its claim even when the set failed.

## Cleanup

Copy the scores, the label maps and the probe tables to where the user asked for them, then remove every run dir, the scratch clone and each credential copy, and confirm none is left with a search for the login file's name.
