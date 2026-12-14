---
name: test-audit
description: "Invoke whenever writing, changing, reviewing, sweeping, or pruning tests. Authoring gate plus audit of low-value, implementation-coupled or duplicative tests and their test-only seams. A whole-codebase survey goes to improve."
metadata:
  tested-with: "claude-code claude-haiku-5-5:medium"
  tested-on: "2026-12-03"
---
<!-- Source: openclaw/openclaw main (adapted: validation and landing bound to the target project's own commands; default audit target added); description routes tie cases to sibling skills; E2E rule is a pointer to CODING_STANDARDS.md; value criterion, the past/platform/type-system junk patterns and EXAMPLE.md from caldoai/skills prune-tests (MIT); the network-double and styling-class junk patterns from interfere-inc/landmines rules (MIT) -->

# Test Audit

Three modes, one value bar. Authoring mode gates every new or changed test at
write time. Audit mode runs focused sweeps of tests that re-assert source,
duplicate stronger proof, couple behavior to implementation, or keep test-only
production seams alive. Continue broad audits as separate coherent follow-up
PRs; optimize for confidence, not deletion count. Campaign mode prunes one
whole subsystem's test surface (every test file a plugin or core area owns);
before starting one, read [CAMPAIGN.md](CAMPAIGN.md).

## Authoring gate

New tests follow "E2E first" in `CODING_STANDARDS.md` "Tests"; for one you write,
the "owner boundary" and "strongest boundary" below mean that outermost interface.

Before adding any test, answer five questions; a missing answer means do not
add it yet:

1. What observable behavior, invariant, or independent contract does it protect?
2. What credible regression makes it fail? Once the test exists, prove it by a
   run: invert the change it guards in place, watch the test fail for that
   reason, then undo exactly that inversion; the change itself is never
   stashed or discarded. A test that stays green protects nothing.
3. Why does existing coverage not already catch that failure? Each contract has
   one primary test owner at the strongest boundary; another layer needs its
   own distinct risk, such as a transport or lifecycle failure the owner cannot
   reach. Prefer extending a table-driven case or shared fixture over a
   near-duplicate test; consolidate duplicated setup in the same change.
4. Does it need a production seam (export, flag, wrapper, injection hook) that no
   production caller needs? If yes, move the test to the real boundary instead.
5. Whose words state the expected behavior? A bug the user reported or
   confirmed, acceptance criteria quoted from their request or issue, or the
   behavior before the change. A test whose only source is your own reading of
   the task stays out of the commit until the user approves it (global
   CODING_STANDARDS.md, "Human authority").

Pick the test's shape from the claim it protects. A claim over every input (a
parser, a serializer round-trip, an ordering or idempotence law) gets a
property test or a fuzz target at that interface, printing the failing seed
and the shrunk input. A rewrite or optimization of behavior an older or simpler
implementation already has gets a differential test: both run on the same
generated inputs and their outputs must match, with the reference kept in test
support as the oracle. Any other claim gets an example test.

Then check the test against every [junk pattern](#junk-patterns); a match fails
the gate unless the [retention bar](#retention-bar) names the contract it
independently guards. A test that would break under behavior-preserving
refactoring is asserting implementation, not behavior; rewrite it at the
owning boundary before landing it. When a refactor breaks an existing test,
check for a real behavior change first; if the contract still holds, fix the
test rather than preserving the old implementation. A test that needs many
internal mocks belongs at the next public interface, or signals a design to
reconsider before adding scaffolding.

Bug regression tests must fail on the pre-fix code for the intended reason and
pass after the owner-boundary repair. A regression test that never demonstrably
failed proves the mock, not the fix. One regression at the owner boundary
covers the bug; do not replay the same scenario at every layer it crosses.
Each one lives in its own `regression` file, and the CI step in
[REGRESSION-GUARD.md](REGRESSION-GUARD.md) keeps it frozen.

## Junk patterns

The shared checklist for both modes: the authoring gate rejects a new test that
matches one, and audits hunt for existing tests that do.

- assertion-free coverage probes;
- absence checks for removed code: a deleted feature asserted gone, a moved
  module asserted absent from its old path (bringing it back would be a
  decision, not a regression);
- tests no code change can fail: the platform or framework (an element
  renders, an event fires) or what the type system already guarantees;
- self-comparisons and identity copiers;
- copied fixtures, inventories, manifests, or export lists;
- exact source, import, or string greps;
- private predicate or call-shape tests duplicated at real boundaries;
- duplicate invocations of the same contract;
- provider-local replays of shared helpers;
- tests whose only purpose is preserving test-only exports, globals, or wrappers;
- dead production code whose only callers are tests;
- expected values produced by the helper or renderer under test;
- golden, snapshot or expect output a reviewer cannot read: an unlabeled dump,
  a whole object graph, unstable ordering, or unmasked timestamps, ids and
  paths, so its diff hides the behavior change;
- mocks of the unit under test, mocks that implement the asserted behavior, or one identical mock standing in
  for different APIs;
- network doubles that pass an unmatched request through to the real network
  instead of failing the test;
- styling or visibility classes asserted in place of the state they encode
  (disabled, visible, role and accessible name, a `data-state` attribute);
- fixtures that supply the receipt, admission, or callback ordering the owner
  should produce, or persistence asserted against a store the path never writes;
- capability tests that restate declared flags instead of exercising the
  delivery or acknowledgement the flag promises;
- negative controls that pass for an unrelated reason, such as a denial from a
  different guard or a rejection the production path never reaches;
- names or fixtures that promise more than the input exercises, such as a
  "retires the window" test asserting the window was not cleared.

## Value bar

Tests justify their maintenance cost by protecting behavior, a credible
regression, or an independently meaningful contract: a test should change only
when that behavior changes, and fail only when it regresses. In an audit, an existing
test that must change for behavior-preserving source reorganization is suspect,
not automatically deletable; the authoring gate still rejects new ones.

Before judging a candidate, read the complete test and production owner, its
entry point, callers, callees, sibling implementations, overlapping tests, CI
routing, and relevant history. Read root and scoped `AGENTS.md` / `CLAUDE.md`
files first.
When the test claims dependency-backed behavior, inspect the dependency source
or types directly.

## Audit target

An audit with no target stops after the first few obvious candidates. Before
discovery, take the target the user gave; with none, set and state this
default: remove the least useful 20% of in-scope tests while keeping line
coverage within 2 percentage points of the baseline. Record the baseline first:
in-scope test count, suite runtime, test and test-support LOC, and coverage from
the project's coverage command. With no coverage command, say so and hold the target on test
count, with the [retention bar](#retention-bar) as the only guard.

The target sets how far discovery reaches, not a deletion quota: the
[candidate evidence](#candidate-evidence) bar still gates every deletion, and a
healthy suite that falls short of the target is a valid result. Done when the
target is met, or when every in-scope test file has been read and each
surviving test holds a retention reason; report which one ended the audit and
the final coverage delta. Campaign mode replaces this target with its
per-declaration ledger.

## Discovery

Keep discovery read-only and report evidence before editing. For broad scope,
run parallel discovery lanes along the repository's own owner boundaries, for
example:

- core source and packages;
- plugins or extensions;
- UI, apps, scripts, and tooling;
- a cross-cutting pattern sweep.

Outside campaign mode, hunt for the [junk patterns](#junk-patterns) in
high-confidence batches.

## Retention bar

Keep a test when it independently enforces a public API, plugin SDK, protocol,
config, migration, storage, security, platform, default, prompt-byte, generated
cross-language, package, release, or architecture contract. Also keep:

- call ordering when order is observable behavior;
- a reference implementation in test support that a differential test uses as
  its oracle;
- regressions with a credible failure mode;
- source inspection when it is the cheapest independent guard: it fails when
  the contract changes (the user-facing key, byte, or path) and survives an
  identifier-only refactor;
- a retained test that fails on the baseline: treat it as a possible product
  bug, reproduce it, and repair the owner rather than deleting it.

Static or slow is not a deletion reason. A test that resembles implementation
may still be the independent contract; prove otherwise before removing it.

## Candidate evidence

Record every field below before editing. A missing field means the candidate is
not ready for deletion:

- exact test name and location;
- what failure it can actually detect;
- non-test callers of the covered production or support seam;
- stronger remaining owner-boundary proof, or why no proof is needed;
- relevant history and the reason the test or seam exists;
- production or test-support deletion unlocked;
- risk and the focused validation command;
- for a bug regression test, the user's explicit approval to delete or weaken
  it.

## Edit shape

Choose one coherent owner-boundary batch. Delete obsolete test-only exports,
globals, wrappers, and dead production paths instead of preserving aliases.
Move retained regressions to their canonical owners. Consolidate repeated
package or dependency assertions into one generic contract.

[EXAMPLE.md](EXAMPLE.md) shows one batch as a diff: rewrites, deletions, and a
deleted test-only seam. Prefer net-negative production LOC. Do not add replacement tests that restate
the same implementation, and do not convert uncertain candidates into cleanup
to increase deletion counts.

## Validation

Stop any watch-mode test runner in the checkout before editing source or tests.
Take every command below from the project itself: `AGENTS.md` / `CLAUDE.md`,
`package.json` scripts, `Makefile`, `bin/`, or the CI workflow.

1. Run the smallest owner and sibling tests with the project's test command,
   filtered to the changed paths.
2. For removed source greps or plan assertions, run the executable script or
   dry-run that owns the real contract.
3. Run the project's formatter on changed files, then `git diff --check`.
4. Run the changed-files or full gate required by repository policy. Before
   landing a removal batch, also run the project's full dead-code checks
   (unused files, exports and dependencies, every phase CI runs): removed tests
   orphan support files and exports that a changed-files gate misses.
5. In audit mode, rerun the coverage command and compare it with the
   [audit target](#audit-target) baseline.
6. Inspect `git diff --numstat`; report production/tooling separately from
   tests and test support.
7. After final audit edits, review the diff with the `interrogate` skill.

## Landing and continuation

Commit, push, open a PR, or land only when authorized; follow the
`git-workflow` skill and the repository's own PR flow. Land one coherent PR at
a time; after landing, refresh from current `main` and rerun read-only
discovery for the next high-confidence batch until the
[audit target](#audit-target) is met.

## Handoff

Report:

- root cause and removed low-value categories;
- production owner simplifications;
- retained false positives and why they remain valuable;
- focused and full proof actually run;
- in audit mode, the audit target, what ended the audit, and baseline versus
  final test count, suite runtime and coverage;
- production versus test LOC;
- PR and merge state;
- named follow-ups.
