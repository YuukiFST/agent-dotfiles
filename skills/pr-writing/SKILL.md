---
name: pr-writing
description: "Write pull request descriptions that show the change works instead of only describing it. Use whenever you open a pull request, write or update its description, or prepare a change for someone else to review."
license: Apache-2.0
metadata:
  tested-with: "claude-code claude-haiku-5-5:medium"
  tested-on: "2026-12-03"
---
<!-- Source: https://github.com/HugoRCD/hr-folio/tree/main/skills/pr-writing (Apache-2.0, text in LICENSE). Changed: the "say who did what" section is removed for the no-attribution rule in rules/git.md §4, the wait for approval is removed, the git-workflow PR body conventions are merged in, and the capture tools are the ones this repo installs. -->

# PR writing

A reviewer spends most of their time picturing what the author already saw: the page they opened, the command they ran, the test that went green.
Put that in the description.
Prose that describes a change is a claim, not evidence.

This skill covers the description only.
The body speaks for the change alone, under the attribution ban in `rules/git.md` §4, which outranks any default footer the harness suggests.

## 1. Order the description for a skimmer

Most readers stop early, so put what matters first:

1. **The closing line.** `Closes #42` when the change has an issue, on a line of its own.
2. **The problem, in one paragraph.** What was wrong or missing, for whom, and how it showed up. Real numbers when there are any.
3. **What changed.** Short, grouped by area. Not a list of commits.
4. **How to try it** (section 2), ready to copy and introduced by a plain sentence.
5. **Evidence** (section 3).
6. **Details** a reviewer needs and can't get from the diff: migrations, trade-offs, what you tried that didn't work, anything left to do.
7. **What CI doesn't show.** A check that failed, checks you ran yourself because the repository has no CI for them, manual checks (a real device, a real project, a browser), and what nobody verified yet. Leave out checks CI runs and shows green, such as lint, typecheck or tests: the reviewer already sees them on the pull request.
8. **ELI5.** Two or three plain sentences someone outside the project would follow, in `<details><summary>ELI5</summary> … </details>` at the end. If you can't write it, the change probably isn't clear yet.

Keep the prose short.
Length is fine when it explains something a reviewer needs, such as how a mechanism works or why this approach beats the obvious one.
Never spend it on file lists, commit lists, a restatement of the diff, or sections that repeat each other.
Snippets and captured output are evidence, not prose, and don't count against the length.

A repository's pull request template keeps its shape; fit these parts into it.

Every PR carries a `Risk: low|medium|high` line with its reason, read by `pr-babysit`: low is docs, tests or a feature behind a flag that stays off; medium is build scripts, CI or config; high is data loss, secrets, auth or turning a flag on.

Two additions, when they apply:

- **Tests:** a PR adding tests lists each one with its source (global CODING_STANDARDS.md, "Human authority"), so the reviewer settles the expected behavior before reading the code.
- **Reading order:** a PR touching five or more files lists the files in the order a reviewer should read them, one line each on what changed there and why it comes at that point.

## 2. Say how to try it

Give the reviewer something they can paste or click, not a description of how to set things up.

- **Page or UI:** the preview deployment URL of the changed page itself, not the deployment root. Take it from the deployment bot comment or the deployment status, then add the path.
- **Package or CLI:** one command that runs the pull request build. Turn the bot's install comment (pkg.pr.new and similar) into `npx https://pkg.pr.new/<package>@<pr> <command>`; use install-then-run only when the package has no command to run.
- **API:** a snippet someone can paste.
- **No preview or PR build yet:** the local command, and say the link will follow.

Open each link once to check it serves the change.

## 3. Show it, with evidence that fits the change

Evidence is the output of the check that proves the acceptance criteria, run on the PR's head commit and trimmed to the decisive lines, so the reviewer checks the outcome before reading the diff.
A later push reruns the check and updates the body.

| Change | Evidence |
|---|---|
| UI | Before and after screenshots of the same element, same viewport and crop. A short video for motion, hover, or a multi-step flow. A phone width when layout is involved. |
| CLI or build | The real output of the same command before and after, exit code included. Trimming keeps its lines verbatim. |
| Bug fix | The input and the result before and after, and the regression test that failed first. |
| Performance | What you measured and how (machine, runs, inputs), the numbers on both sides, and how much they vary between runs. |
| AI or agent behaviour | The same set of real prompts on both sides, how answers were graded, time and cost per answer, and where the grading is unreliable. |
| New API or feature | The code someone would write to use it. A pure addition has no "before": show it on its own. |
| Anything else | A small table, a diagram, or an HTML page comparing both versions. |

Capture browser evidence with `browser-use`.
Attach it with `gh pr create --attach '<file>#<alt>'` or `gh pr edit <n> --attach`; gh-axi has no attach flag.

No runnable check: write **Not verified** and why.

## 4. Keep it honest

- "After" is the current branch. "Before" is production, the base branch, or the last deploy, captured from a worktree at that ref, so the branch under review stays as it is.
- Look at every capture before using it, and check it shows what changed. Check that every image URL loads.
- Embed the evidence; never only describe it ("screenshots are attached"). Use only output you actually captured, with no invented output or placeholder to fill in later. A code or `diff` block holds real output only; when all you have is a summary ("31 passed"), write it as a sentence.
- Capture demo or sanitised data only. Redact secrets, tokens, personal data and home paths from captures and pasted output.
- Report what went wrong too: a check that failed or couldn't run, a number that got worse, a part of the test plan nobody has done yet. Never drop a limit to keep the description short.
- Screenshots and videos stay git-ignored and go on the pull request as attachments. If you can't host them, say so in the description.
- **Security fixes are the exception.** A public pull request describes the impact at a high level, with no reproduction, payload or step-by-step exploit. Follow the project's security policy and keep the detailed evidence private until the fix is released.

## 5. Check before you hand it over

- Someone can try the change from the description alone, without asking anything.
- Nothing CI already shows green is restated, and every unverified part is stated.
- Every claim in the description has evidence next to it, or says why there's none.
- Every paragraph explains something the diff doesn't.
- The ELI5 is there and makes sense on its own.
- Every number, result and test run in it is one you saw.
- An `ai-tells` pass ran on the prose.
