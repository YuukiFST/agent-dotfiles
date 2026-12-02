# Motion: find, build, review

Emil's three-skill chain run as one procedure: `find-animation-opportunities` decides where motion belongs, `animate` builds each survivor, `review-animations` judges the result with a fresh reviewer. Zero lines of motion is a valid outcome at every step. On an Expo or React Native stack, `animate-expo` replaces `animate` per recon step 1.

## 1. Find

The user describes an effect without its name ("the bouncy popover thing") → look it up in `animation-vocabulary` **Glossary** and confirm the term first. Then resolve the request shape:

- **One named target** ("animate the dropdown", "add a press state to this button"): that target is the only candidate. Go to step 2.
- **A speed pass** ("make it feel faster", "the UI feels slow"): read `review-animations/STANDARDS.md` **Easing** and **Duration**, then list every animation, transition and spinner in the scope that breaks them: `ease-in` on UI, a built-in curve where a strong custom one belongs, a duration past its table row or past 300ms, a spinner that turns slowly or runs on the main thread (rAF, a JS motion library), which moves to CSS. The references set no spinner speed, so shorten its period and report before and after. Each entry is a named target for step 2, where **The Gate** can delete it instead of retuning it. Slowness that remains with the motion fixed (load time, long tasks, input delay) goes to the `perf-ratchet` skill.
- **A subtraction pass** ("too much animation", "feels over-animated", "tone down the motion"): read `remove-animations/SKILL.md` **Hard Rules** 1 to 3, **Where to Hunt** for its grep list, **Removal Hazards** and **Cleanup**. Every edit deletes or reduces, per **Only subtract.**; a badly built animation that stays is listed, never retuned. Run each hit through `find-animation-opportunities` **The Gate**. An entry that fails goes, with its hazards checked first; a persistent infinite loop runs once or keeps its static end state, and one reduced past carrying its purpose is deleted. Then run `remove-animations` **Cleanup**, skip step 2, and go to step 3.
- **A scope with no named target** ("add motion to this page", "this feels static", "make it feel alive", "what could animate here?"): read `find-animation-opportunities/SKILL.md` and run its **Workflow** over the scope. The recon block stands in for its step 1, plus the frequency map that step asks for.

The sweep is read-only and ends in `find-animation-opportunities` **Required Output Format**: the opportunities table with exact values in the project's tokens, the rejected candidates, the verdict. Its closing handoff to `improve-animations plan` is replaced by step 2 here.

Done when: either one named target is the candidate, or a speed pass covered the whole scope, or every seam class in `find-animation-opportunities` **Where to Hunt** yielded rows with `path:line` evidence or was cleared, and the three parts are written.

Then, by request:

- The request only asked where motion could go → present the three parts and stop. Offer step 2 for the rows the user picks.
- Nothing survived the gate → say so and stop. That is the correct result, not a failure.
- Otherwise → present the table and continue with every surviving row; the user is present and the rows are many → stop for selection first.

## 2. Build

Read `animate/SKILL.md` and `RECIPES.md`. Each row runs `animate` **The Build Sequence** in order; a named target from step 1 first runs `find-animation-opportunities` **The Gate** (frequency, purpose, speed, function) here, and a row from the sweep already passed it. Start from the recipe that matches the component. Curves and durations are the project's tokens where they exist, the values in `animate` where they do not, never a third set. Content stays visible in a complete static first frame, without JavaScript, and reduced motion shows a stable final state, per `no-ai-design-slop` `ARTICLE.md` **Motion and Scroll**.

**group** on the row (two or more elements move on one event: a list or hero entrance, a view swap, an element leaving while siblings close the gap) → read `choreograph/SKILL.md` and write the timeline with the columns of **Part 1 — Timeline** before the code. Cut moving parts first and run the rest together, per **Operating Posture** and **One entrance per container.** Cast each element with **Step 1 — Cast the Elements**: **Decoration** only fades, **Static** holds still, and two leads are a hierarchy finding for the layout owner. Choose each pair's relationship with **Step 2 — Pick the Relationship for Each Pair**, **Carry.** included; a list has reading order, so it reaches the stagger `animate` asks. Then apply, as each fits, from `choreograph`: **An element that leaves must stop taking up space immediately.**, **Swapping views in the same container is a crossfade, so the old view exits while the new one enters.**, **Order follows importance, not DOM order.**, **Direction follows the reading direction or the cause.**, **Two rich states in a container that changes size in both dimensions.**, **One element would visibly pass through another.**, **Sync to the cause, not to the trigger that came before it.**, **Land the accents with the lead.**, **A repeat action skips the buildup.**, **Scale the duration by distance.**, **Direction follows the user's mental model.**, **Exits read state when they start**, and from **Exits are simultaneous, shorter and simpler.** only that a group leaves all at once. A long list staggers its first handful and the rest arrive with the last. **Implementation** picks the tool, and `choreograph/RECIPES.md` **Together: remove the exiting element from the flow**, **Direction-aware steps**, **Carry: steer a shared layout animation through its parent** and **Imperative orchestration** give the pattern. Stagger steps, distances, durations, curves and springs stay those of the paragraph above; every other part of `choreograph` is in [not-routed.md](not-routed.md).

**gesture** on the row (drag, swipe, sheet, carousel, slider) → read the gesture row's references before building it: drag, flick and sheet motion is springs and velocity, not duration and curve, with the spring `RECIPES.md` **Drag to dismiss** settles on (`review-animations/STANDARDS.md` **Springs**) and the behaviour from `apple-design` **Quick Reference**: velocity handoff, projection, rubber-band, interruption from the live value. On Expo, the gesture build is `animate-expo` **5. Timing or spring**, **7. Press, not hover** and its `RECIPES.md` **Bottom sheet you can drag to dismiss**. **mobile** on → apply `mobile-native/SKILL.md` to the touched elements.

Done when: every row is built or rejected by the gate with its reason, each built row carries `animate` **Output** (gate result, ingredients, what to feel-check), and **Never Ship** reads clean against the diff.

## 3. Review

The author does not grade its own motion.

1. **Evidence.** Run the project gates from recon step 6, open the route, emulate `prefers-reduced-motion` once and confirm movement drops while opacity and color stay, and keyboard-walk every element whose motion changed. **group** on: run `choreograph` **Interruption** minus its ref gate (**Re-trigger mid-sequence.**, **Wait for completion before chaining.**, **Rapid view switching**). A subtraction pass: grep every removed keyframe, class and variant name. A failed check is a blocking row of this round.
2. **Dispatch.** One motion reviewer per [reviewer-prompt.md](reviewer-prompt.md), plus the gesture reviewer when **gesture** is on and the mobile reviewer when **mobile** is on, in one message. Fill the Template with these changes:
   - Scope files: the files this mode touched since the recon step 6 baseline.
   - TASK gains: "Review only the motion this change added or altered. The diff:" followed by `git diff <baseline SHA>`, with every file untracked since the baseline pasted in full.
   - Rendered evidence: the results of **Evidence** above, the preview URL, and "none" for anything not captured.
   - Inventory block: keep only its earlier-rounds line, with each earlier row and its status (`fixed`, `follow-up`). Round 1 says "round 1".
   - Delete the Change and Visualize brief blocks.
   - OUTPUT gains a last line for the motion reviewer: `Verdict: Approve | Block (<rows that block>)`, decided by `review-animations` **Part 2 — Verdict**. Approve only when its Approve criteria all hold.
3. **Close the round** on the motion reviewer's Verdict line, never on the author's reading of the table. Approve with no HIGH row open → done; the other rows are follow-ups. Otherwise fix every row the Verdict names and every HIGH row, with the project's token where one exists and the `STANDARDS.md` value where none does, except an icon swap, which keeps `better-motion` `icon-transitions.md` **Motion**; gesture rows take the `review-animations/STANDARDS.md` **Springs** spring and the `apple-design` **Quick Reference** behaviour. Then run the round again from 1.

Three rounds at most; a Block left after round 3 leads the report. Feel that code cannot settle (a spring's bounce, a crossfade) is listed under **Not verified** with `animate`'s feel-check, never claimed.

Done when: a round closed on Approve with no HIGH open, or round 3 ended, and every evidence check ran or is marked Not verified.

## 4. Report

The step 1 table (or the named target), each row's status (built / rejected by gate / blocked), every reviewer's findings table per round with the motion verdict, the gate commands with their output, and the Not verified list.
