# CI speed

Make a repo's CI fast without letting it lie.
Adapted from Pontus Abrahamsson's CI prompt (https://x.com/pontusab/status/2121990184816484483) and its write-up (https://glass.ramp.com/news/how-we-made-our-ci-3x-faster), the source of the Ramp numbers below; the idle-time and coverage numbers come from the pull requests listed at https://ossperf.com.
Default target: a PR gets its result in under 2 minutes at the median and under 3 at p95; the user's number wins when they name one.

Four rules outrank speed:

- **The full suite gates `main`:** it runs before anything reaches `main`, in a merge queue or on the push to `main`; selection only narrows PR feedback.
- **Only a commit green on the full suite ships:** a red `main` is fixed forward, and every release trigger (tag, schedule, manual dispatch) builds only a commit that passed the full suite.
- **Never check less:** lint rules and required checks only stay or grow, and a check PRs run today (the image build included) stays on every PR: make it faster, and leave moving it off PRs or behind a path filter out of the plan.
- **Speed never hides a failure:** no retries, wider timeouts or skipped tests. A check that needs a retry has a bug: find it with `principle-fix-root-causes`.

1. **Audit.** Pull the last 150 runs (`gh-axi run list`, or `gh run list --json` and each run's jobs) and split every job into waiting, setup and running, at p50 and p95.
   A run that never started (a billing or spending-limit annotation, a missing runner) is no speed number: leave it out of the percentiles and put its cause on the step 5 list.
   Vet every number with `principle-explain-the-number`. Done when the biggest bucket is named; deleting tests is not a lever, even when it is the tests.
   File each job under the one question it answers, since each has its own cadence:
   - **The code follows the rules** (format, lint, typecheck): local hook and every PR.
   - **This change works** (the tests the diff reaches): every PR.
   - **`main` works** (the full suite, build, image): merge queue or the push to `main`.
   - **Ready to release** (behavior under real traffic): feature flags and a phased rollout gated on telemetry, only for a product with real traffic; never a CI job.
   A job on a more frequent cadence than its question needs is a candidate move before any tuning.
2. **Fix the biggest bucket first,** one change per PR, against these budgets:
   - **Waiting, under 10 s:** cancel a branch's in-progress run when a new commit lands (`concurrency` with `cancel-in-progress: ${{ github.event_name == 'pull_request' }}`), so runs on `main` always finish. A faster runner provider is a paid account: it goes on the step 5 list.
   - **Setup, under 30 s:** PR cache hits above 95% by seeding caches from `main`; cache the installed dependency dir itself, keyed on the lockfile, not only the package manager's cache, together with every nested `node_modules` (workspaces, `file:` dependencies): without them 8 of 10 warm runs failed on a missing plugin; a blobless clone (`filter: blob:none`) over a shallow one when the job reads history.
   - **Lint and typecheck, under 5 s each:** a faster tool (oxlint for ESLint, oxfmt for Prettier, TypeScript 7's `tsc` for 6's, then `tsrs`, a Rust port still in prerelease; Bun's prerelease `bun fmt`, `bun lint`, `bun check` and `bun test` at one pinned version) is a candidate, never a default: run old and new side by side on the repo, list everything the new one misses, and switch only when the user accepts that list.
     A new tool is a new dependency, so the switch is the user's call; a major upgrade of a tool already in use (TypeScript 6 to 7) is no new dependency, so the plan proposes it with the same side-by-side check.
     `oxlint --type-aware --type-check` checks only the files oxlint lints, so the whole-program typecheck stays its own job (`tsrs` README).
   - **Tests, under 60 s per shard,** in this order:
     1. **Profile the slowest test job** before adding a machine, and fix the work every test repeats. Ramp's biggest wins were on nobody's list: jsdom's `getComputedStyle` (half of frontend test time) and an app rebuilt per test (build routes and schemas once per process).
        Emptying tables with one `DELETE` statement took 2 ms per test against 45 ms for `TRUNCATE` (where the old statement had `RESTART IDENTITY`, reset the sequences too), and a tracing exporter with no collector held each process open 10 s at exit.
        Grep the tests, fixtures and compose files for idle time, which costs nothing to remove: a rate-limit `sleep(5)` still paid while replaying recorded responses or a 500 ms job poll on each of 55 app boots.
        Production-strength work the assertions never read is the same bucket: 10 bcrypt rounds cost 140 ms a hash against 3 ms at 1 round, set for the test environment only.
        Time the suite with and without coverage: tracing can double it (coverage.py's `COVERAGE_CORE=sysmon` on Python 3.12+ took one suite from 60.9 s to 35.7 s at the same line rate).
     2. **Split the longest test file** along feature lines: no shard finishes sooner than its longest file.
     3. **Add cores before shards,** and match concurrency to cores: many suites run one worker on a 4-core runner.
        Workers that share a temp dir, a port or a database get one each before the switch, and the parallel run reports the same passed count and coverage rate as the serial one.
     4. **Shard by recorded duration,** longest file first onto the lightest shard, each shard with its own database. The sharding PR ships three parts: runs on `main` update the record, every shard of a run reads the same version of it, and a final check proves the shards together ran every file exactly once.

     Sharing modules between test files (Vitest `isolate: false`) is a candidate: at Ramp it failed 650 tests for almost no gain, so time it before fixing any leak.
     Keep it only once a shuffled run is green: `restoreMocks`, `unstubGlobals` and `unstubEnvs` on, and app singletons reset through their own reset exports in a `setupFiles` entry, which Vitest reruns before every test file; random order (`sequence.shuffle`, with `--sequence.seed` set per run so a failure replays) flushes out leaks but drops Vitest's longest-first ordering, so measure it.
   - **Shape:** lint, typecheck, build and tests run as parallel jobs; migration checks and other apps' tests move out of the slowest job into their own.
     A service container starts only in the jobs that use it.
     Each job calls one script from the project's own task file, so the local gate and CI keep one definition.
   - **Image build:** independent stages build in parallel (a CLI install moved to its own stage: 87 s to 75 s). A layer cache is a candidate, not a default: `type=gha,mode=max` took the same build from 87 s to 172 s, since export and load cost more than the layers saved.
   - **Selection:** on PRs, run only what the diff reaches (`nx affected`, `turbo --affected`, `vitest --changed`).
     Then hide a real change from the selection on purpose and confirm CI goes red, not green; a selection that passes the planted change is reverted.
   - **Local, under 10 s:** a pre-commit or pre-push hook runs format and lint on the changed files plus an incremental typecheck, per `CODING_STANDARDS.md` **Fast local gate**.
   - **Keep it fast:** every job carries a `timeout-minutes` at its budget plus margin, so a regression fails loudly instead of creeping.
3. **Measure each change on real runs:** at least 20 CI runs before and after, same workflow, p50 and p95 per bucket (at 5 runs p95 is just the slowest one), vetted with `principle-explain-the-number`. A change with no measured gain is reverted.
   Iterate locally first, pinned to the runner's core count (`taskset -c 0-3` for a 4-vCPU runner), alternating old and new; the local ratio picks the change and the real runs decide it.
4. **Ship one small PR per change,** its body carrying the before and after numbers from real runs and every reverted attempt.
5. **Do everything that needs no account first;** bring anything that needs an account, a secret or a bigger bill as one list with the expected monthly cost.
   That list always offers a scheduled rerun of the step 1 audit that reports drift, since builds slow down a few seconds at a time, under any timeout.

**Reply:** total CI time at p50 and p95 and monthly cost, before and after; one line per change (bucket, before to after, kept or reverted); the step 5 list.
