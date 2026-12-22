# Prompting — Writing Instructions

Apply when writing a prompt for a sub-agent, tool or LLM call.
Changing an existing prompt (the change ships with the eval its kind owes), designing an agentic task, debugging a prompt, or maintaining a prompt file or CLAUDE.md → also read `~/.claude/PROMPT_ENGINEERING.md`.

## Structure

```
1. TASK — What to do and why. Be explicit: "Fix calculateTotal() returning NaN for negative inputs, which breaks refund invoices."
2. CONTEXT — Dynamic data to analyze (code, logs, specs).
3. INSTRUCTIONS — Definition of done ("tests pass"), when to stop and ask, output format. No "think step by step": the model already reasons before replying.
```

Over 20k tokens of data the order flips: CONTEXT first, then TASK and INSTRUCTIONS (rule 1).

Bad: "Fix this bug."
Good: "`calculateTotal` in `src/billing.ts` returns NaN for a negative quantity, so refund invoices show NaN. Fix it where the negative value first goes wrong. Done when the billing tests pass; output the minimal diff."

## Writing rules (ordered by priority)

1. **Task first, except over long data.** State what to do before providing data. Stable context (rules, schemas) before dynamic data (logs, code).
   Over 20k tokens of documents, logs or diffs, the stable context stays on top, the long data follows it, and the task, instructions and output format come last: Anthropic's long-context tips report up to 30% better answers with the query at the end.
2. **Use delimiters.** XML tags or markdown headers separate instructions from content. Prevents context bleeding.
3. **Output format upfront** (after the long data in rule 1's long-data case). "JSON only", "just the diff", "file:line references."
4. **Few-shot for complex tasks.** Two or three varied input/output pairs, labeled illustrative, beat paragraphs of explanation; a lone example gets copied in length, tone and structure. Take them from existing patterns in the codebase.
5. **Anti-hallucination guardrails.** "State if uncertain", "cite file:line", "insufficient data → say so."
   **Information withholding** is the flip side of hallucination: a defensive instruction ("never give wrong info") can beat the accuracy instruction and make the model go silent. Fix: "Give accurate information. If uncertain, state what you checked and why you're uncertain."
6. **Format without preamble.** State the exact output shape ("Reply with the JSON object only"), and use structured outputs (`output_config.format` in the Claude API) when code parses the reply: assistant prefill returns a 400 from Claude 4.6 models onward.
7. **Tool over verbal.** Don't say "be careful with X." Give a specific tool/process: "Run `mypy .` after editing" not "make sure imports are correct."
8. **Balanced instructions.** Give both sides of every tradeoff. "Never install packages to fix errors. If a new dependency is genuinely needed, confirm with the user."
9. **Instructions don't add capability.** If the task needs something the model is bad at (precise calculation, factual lookup, deterministic parsing), give it an executable *tool* (function calling) — don't restate the instruction. "It's critical to calculate correctly" doesn't improve the arithmetic; a calculate tool does. Distinct from #7 (process vs verbal): here the capability is absent, not the phrasing.
10. **Positive framing.** "Use const objects, use named exports" beats "Don't use enums, don't use default exports." Ban lists force navigation around forbidden territory; positive instructions give a clear target.
    Exception, visual design: "avoid generic" has no target, so list the exact patterns to exclude ("No cream backgrounds, italic headings, monospace labels, pill buttons").
11. **Concrete over vague.** "Wrap in try/except with specific types, log the traceback" beats "Handle errors properly."
12. **Goal and reason over steps.** Give the goal, why it matters and the finish line; prescribe steps only where their order or completeness matters, and give each rule the case it applies to and its reason.
13. **Show the real budget.** State the time or token limit the agent should plan around and whether to finish fast or use all of it; a hidden or undersized limit cuts the work off or ends it early.
    Keep a hard limit as a backstop and every approval the task requires.
14. **Plain case over emphasis.** Write rules in plain case: capitals (IMPORTANT, MUST, CRITICAL) act as a second, uncalibrated effort signal.
    Effort belongs to whoever configures the run (the user, a skill's model row, the harness): when work comes back shallow, name effort as the lever to raise.

## Output contracts

Specify: exact format (JSON schema / XML tags), required vs optional fields, error format, stop conditions.
