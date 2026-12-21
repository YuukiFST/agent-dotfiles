# Sources

Collected from 2026-12-21 to 2026-12-22 from two indexes.

- [benchflow-ai/awesome-evals](https://github.com/benchflow-ai/awesome-evals): the README, `PATTERNS.md` and all 144 notes; the guides, posts and docs it links were read at their origin.
- [DAIR.AI Academy, Evaluation papers](https://academy.dair.ai/papers?topic=Evaluation): all 843 cards.

Every arXiv paper either index links, 847 in all, was downloaded, converted to text with [marker](https://github.com/datalab-to/marker) and read in full by an agent.
Each note that agent took carries a passage copied from the paper, and a script found 99.4% of the 7,011 passages in the paper's text.
The 254 sentences this playbook already attributed to those papers were checked against that text, and the 111 found imprecise were rewritten or removed.
The playbook cites the papers that changed a rule, about a third of those read; the rest announce a benchmark or a model and added no method.

The other files cite a source by the short name in the first column.
The "Read" column sets how far to trust a number quoted from it:

- **full**: the source's own text was read end to end.
- **partial**: some sections of the source's text were read; figures come from those sections.
- **note**: read through the awesome-evals note about it, a secondhand summary; talk notes come from auto-captions.

Most papers dated 2026 are preprints reporting one setting: read their numbers as the size of an effect seen once.
A conversion from PDF can garble a table, so before a figure from here carries a decision that matters, open the source.

## Guides, posts and docs

| Name | Source | Read |
|---|---|---|
| Anthropic-evals | [Demystifying evals for AI agents](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents) | full |
| Anthropic-tools | [Writing tools for agents](https://www.anthropic.com/engineering/writing-tools-for-agents) | full |
| Anthropic-infra | [Infrastructure noise](https://www.anthropic.com/engineering/infrastructure-noise) | full |
| Anthropic-BrowseComp | [Eval awareness in BrowseComp](https://www.anthropic.com/engineering/eval-awareness-browsecomp) | full |
| Anthropic-incidents | [Investigating incidents in cybersecurity evals](https://www.anthropic.com/news/investigating-incidents-cybersecurity-evals) | full |
| Anthropic-misalignment | [Agentic misalignment](https://www.anthropic.com/research/agentic-misalignment) | full |
| Husain | [Evals FAQ](https://hamel.dev/blog/posts/evals-faq/), [Field guide](https://hamel.dev/blog/posts/field-guide/), [LLM judge](https://hamel.dev/blog/posts/llm-judge/), [Your AI product needs evals](https://hamel.dev/blog/posts/evals/); talk [Build evals](https://www.youtube.com/watch?v=J7N9FMouSKg) (note) | full |
| Parlance | [Automating error analysis](https://parlance-labs.com/blog/posts/auto-evals/index.html) | full |
| Shankar | [AI engineering flywheel](https://www.sh-reya.com/blog/ai-engineering-flywheel/), [Who validates the validators](https://arxiv.org/abs/2404.12272) | full |
| SPADE | Shankar, talk [Scaling vibe checks](https://www.youtube.com/watch?v=eGVDKegRdgM); paper [arXiv 2401.03038](https://arxiv.org/abs/2401.03038) | full |
| Yan | [Product evals](https://eugeneyan.com/writing/product-evals/), [LLM evaluators](https://eugeneyan.com/writing/llm-evaluators/), [Eval process](https://eugeneyan.com/writing/eval-process/), [Cybersecurity evals](https://eugeneyan.com/writing/cybersecurity-evals/) | full |
| OpenAI-skills | [Eval skills](https://developers.openai.com/blog/eval-skills) | full |
| OpenAI-verified | [Why we no longer evaluate SWE-bench Verified](https://openai.com/index/why-we-no-longer-evaluate-swe-bench-verified/) | full |
| OpenAI-signal | [Separating signal from noise in coding evaluations](https://openai.com/index/separating-signal-from-noise-coding-evaluations/) | full |
| OpenAI-thirdparty | [Trustworthy third-party evaluations](https://openai.com/index/trustworthy-third-party-evaluations-foundations/) | full |
| OpenAI-loop | [Agent improvement loop](https://developers.openai.com/cookbook/examples/agents_sdk/agent_improvement_loop) | partial |
| Deployment-sim | [Deployment simulation](https://openai.com/index/deployment-simulation/) | full |
| Vercel | [AGENTS.md outperforms skills](https://vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals) | full |
| Vercel-EDD | [Eval-driven development](https://vercel.com/blog/eval-driven-development-build-better-ai-faster) | full |
| METR | [Recent reward hacking](https://metr.org/blog/2025-06-05-recent-reward-hacking), [Task development guide](http://taskdev.metr.org/desiderata/) | full |
| METR-horizon | [Expenditure horizon](https://metr.org/blog/2026-07-21-expenditure-horizon/) | full |
| METR-sol | [GPT-5.6 Sol evaluation](https://metr.org/blog/2026-06-26-gpt-5-6-sol/) | full |
| Cursor | [Reward hacking in coding benchmarks](https://cursor.com/blog/reward-hacking-coding-benchmarks) | full |
| Cursor-bugbot | [Building Bugbot](https://cursor.com/blog/building-bugbot) | full |
| PATTERNS | [awesome-evals PATTERNS.md](https://github.com/benchflow-ai/awesome-evals/blob/main/PATTERNS.md) | full |
| LangChain | [Evaluating deep agents](https://www.langchain.com/blog/evaluating-deep-agents-our-learnings), [Multi-turn evals](https://www.langchain.com/blog/insights-agent-multiturn-evals-langsmith) | full |
| LangSmith | [Trajectory evals](https://docs.langchain.com/langsmith/trajectory-evals) | full |
| Behavior-specs | [Braintrust behavior specs](https://www.braintrust.dev/blog/behavior-specs) | full |
| Inspect | [UK AISI Inspect: setting limits](https://inspect.aisi.org.uk/setting-limits.html) | full |
| FrontierCode | [FrontierCode](https://cognition.com/blog/frontier-code) | full |
| Epoch | [State of RL environments](https://epoch.ai/gradient-updates/state-of-rl-envs) | full |
| Coval | [Voice AI agent evaluation guide](https://www.coval.ai/blog/voice-ai-agent-evaluation-guide) | full |
| Label-errors | [FutureHouse audit of a hard benchmark's answers](https://www.futurehouse.org/research-announcements/hle-exam) | full |
| Lee-runtime | [Hidden technical debt of the agent runtime](https://leehanchung.github.io/blogs/2026/04/24/hidden-technical-debt-agent-runtime/) | full |
| Mastra | [Scorers](https://mastra.ai/blog/mastra-scorers) | full |
| Brand | [Benchmarks in the era of agents](https://florianbrand.com/posts/benches-2026) | full |
| Brand-talk | Talk [Benchmarks in the time of agents](https://www.youtube.com/watch?v=kmTMc-fVSXw); its claims were not found in the post | note |
| Bischof | Talk [Failure is a funnel](https://www.youtube.com/watch?v=k98gDjYbSaU) | note |
| Hopkins | Talk [Self-driving voice agents](https://www.youtube.com/watch?v=kDczF4wBh8s) | note |
| Chroma | Podcast [Generative benchmarking](https://www.youtube.com/watch?v=3kbiGPn0cOo) | note |
| AITW | Podcasts [Multimodal evals](https://www.youtube.com/watch?v=jzhVo0iAX_I), [Classification evals](https://www.youtube.com/watch?v=5Fy0hBzyduU) | note |
| Andon | Podcast [Reality is the final eval](https://www.youtube.com/watch?v=ZAimcoJXUBo) | note |
| Artificial-Analysis | Podcast [Independent LLM evals](https://www.youtube.com/watch?v=v5mBjeX4TJ8) | note |
| Song | Talk [Safe and secure agentic AI](https://www.youtube.com/watch?v=ti6yPE2VPZc) | note |
| Pesok | Talk [Evals are not unit tests](https://www.youtube.com/watch?v=L8OoYeDI_ls) | note |

## Papers: statistics and selection

| Name | Source | Read |
|---|---|---|
| Miller | [Adding error bars to evals](https://arxiv.org/abs/2411.00640) | full |
| Bowyer | [Don't use the CLT in LLM evals with fewer than a few hundred datapoints](https://arxiv.org/abs/2503.01747) | full |
| Arawjo | [arXiv 2609.35815](https://arxiv.org/abs/2609.35815): small-n paired tests, multiple comparisons | full |
| Lee | [arXiv 2511.21140](https://arxiv.org/abs/2511.21140): correcting a pass rate for judge error | full |
| ICC | [arXiv 2512.06710](https://arxiv.org/abs/2512.06710): run-to-run consistency of agent evals | full |
| Biderman | [Lessons from the trenches on reproducible evaluation](https://arxiv.org/abs/2405.14782) | full |
| Schaeffer | [Are emergent abilities of LLMs a mirage?](https://arxiv.org/abs/2304.15004) | full |
| Converged | [arXiv 2609.17394](https://arxiv.org/abs/2609.17394): paired tests on a coding leaderboard | full |
| Winners-curse | [arXiv 2611.22227](https://arxiv.org/abs/2611.22227): selection inflation on leaderboards | full |
| Loop-curse | [arXiv 2610.09239](https://arxiv.org/abs/2610.09239): selection inflation in self-improvement loops | full |
| Illusion | [arXiv 2612.18423](https://arxiv.org/abs/2612.18423): one bit of feedback overfits a fixed benchmark | full |
| Memory-gains | [arXiv 2611.39847](https://arxiv.org/abs/2611.39847): stable repairs and regressions | full |
| EvoSkillQA | [arXiv 2612.13341](https://arxiv.org/abs/2612.13341): replay gates for a revised skill library | full |
| Fragility | [arXiv 2608.18066](https://arxiv.org/abs/2608.18066): self-improving agents across run orders | full |
| ReAPO | [arXiv 2611.36061](https://arxiv.org/abs/2611.36061): prompt optimizers as single draws | full |
| Reliability-tasks | [arXiv 2610.00651](https://arxiv.org/abs/2610.00651): what more tasks do and do not fix | full |
| TRACE | [arXiv 2610.11678](https://arxiv.org/abs/2610.11678): rerun noise, positive controls | full |
| Subset | [arXiv 2609.21267](https://arxiv.org/abs/2609.21267): validated benchmark subsets | full |
| Rare-behaviors | [Forecasting rare language model behaviors](https://arxiv.org/abs/2502.16797) | full |
| Counterparties | [arXiv 2612.15548](https://arxiv.org/abs/2612.15548): scripted counterparties, logged-run regressions | full |

## Papers: graders and judges

| Name | Source | Read |
|---|---|---|
| Zheng | [Judging LLM-as-a-judge](https://arxiv.org/abs/2306.05685) | full |
| Thakur | [Judging the judges](https://arxiv.org/abs/2406.12624) | full |
| Panickssery | [LLM evaluators recognize and favor their own generations](https://arxiv.org/abs/2404.13076) | full |
| Tripathi | [arXiv 2504.14716](https://arxiv.org/abs/2504.14716): pairwise against absolute judging | full |
| CALM | [Justice or prejudice? Biases in LLM-as-a-judge](https://arxiv.org/abs/2410.02736) | full |
| Judged-in-company | [arXiv 2610.40241](https://arxiv.org/abs/2610.40241): batching judge items | full |
| Anchoring | [arXiv 2608.25869](https://arxiv.org/abs/2608.25869): prior labels in judge input | full |
| Ruler | [arXiv 2612.16742](https://arxiv.org/abs/2612.16742): rubric and parser sensitivity | full |
| Unstable | [arXiv 2609.04198](https://arxiv.org/abs/2609.04198): replayed judge calls | full |
| GAUGE | [arXiv 2609.12191](https://arxiv.org/abs/2609.12191): satisfaction against task success | full |
| False-success | [arXiv 2606.09863](https://arxiv.org/abs/2606.09863): claimed success the state does not show | full |
| Bench-audit | [arXiv 2607.02577](https://arxiv.org/abs/2607.02577): audit of tool-calling benchmarks' graders | full |
| CUA-verifiers | [arXiv 2604.06240](https://arxiv.org/abs/2604.06240): building trajectory verifiers | full |
| Gaia2 | [arXiv 2509.17158](https://arxiv.org/abs/2509.17158): hybrid code-and-judge action verifier | full |
| AgentHorizon | [arXiv 2610.11050](https://arxiv.org/abs/2610.11050): near-miss pairs for validating judges | full |
| Counsel | [arXiv 2606.21627](https://arxiv.org/abs/2606.21627): judges' stated reasons | full |
| RubricRobustness | [arXiv 2612.05184](https://arxiv.org/abs/2612.05184): stress-testing rubric judges | full |
| ImpossibleRubrics | [arXiv 2609.16816](https://arxiv.org/abs/2609.16816): rubrics that reward violating answers | full |
| Lifecycle | [arXiv 2608.18300](https://arxiv.org/abs/2608.18300): a judge's lifecycle in production | full |
| AgentRewardBench | [arXiv 2504.08942](https://arxiv.org/abs/2504.08942): automatic judges of web agents | full |
| GT-code | [arXiv 2609.16487](https://arxiv.org/abs/2609.16487): reference answers as code | full |
| One-token | [arXiv 2507.08794](https://arxiv.org/abs/2507.08794): content-free outputs that fool judges | full |
| Verifier-audit | [arXiv 2609.01354](https://arxiv.org/abs/2609.01354): metamorphic tests of verifiers | full |
| Corpus-curse | [arXiv 2612.29403](https://arxiv.org/abs/2612.29403): content-blind baselines for verifiers | full |
| VerifierBench | [arXiv 2610.28679](https://arxiv.org/abs/2610.28679): verifiers written by agents | full |
| Verification-horizon | [arXiv 2606.26300](https://arxiv.org/abs/2606.26300): grading interactive artifacts | full |
| DREAM | [arXiv 2602.18940](https://arxiv.org/abs/2602.18940): grading research agents' citations | full |
| Kalai | [Why language models hallucinate](https://cdn.openai.com/pdf/d04913be-3f6f-4d2b-b283-ff432ef4aaa5/why-language-models-hallucinate.pdf) | partial |
| RLVR | [arXiv 2509.21882](https://arxiv.org/abs/2509.21882): budget and abstention confounds | full |
| Liu | [How not to evaluate your dialogue system](https://arxiv.org/abs/1603.08023) | full |
| MAST | [arXiv 2503.13657](https://arxiv.org/abs/2503.13657): labeler agreement for a failure taxonomy | full |
| Northcutt | [Pervasive label errors in test sets](https://arxiv.org/abs/2103.14749) | full |
| Stop-ranking | [arXiv 2611.13541](https://arxiv.org/abs/2611.13541): quantities behind pass/fail | full |
| Done-working | [arXiv 2611.22901](https://arxiv.org/abs/2611.22901): what the grader extracts from a run | full |
| SWE-Gate | [arXiv 2609.04167](https://arxiv.org/abs/2609.04167): functional passes that fail constraints | full |
| Spec-gap | [arXiv 2611.31839](https://arxiv.org/abs/2611.31839): tests stricter than the spec | full |
| TestJack | [arXiv 2610.10619](https://arxiv.org/abs/2610.10619): passing runs that violate the task | full |
| Benchmark-Factory | [arXiv 2611.18890](https://arxiv.org/abs/2611.18890): negative controls for new graders | full |

## Papers: agents and environments

| Name | Source | Read |
|---|---|---|
| ABC | [Agentic benchmark checklist](https://arxiv.org/abs/2507.02825) | full |
| tau-bench | [tau-bench](https://arxiv.org/abs/2406.12045) | full |
| Kapoor | [AI agents that matter](https://arxiv.org/abs/2407.01502) | full |
| HAL | [Holistic agent leaderboard](https://arxiv.org/abs/2510.11977) | full |
| CORE-Bench | [arXiv 2606.26158](https://arxiv.org/abs/2606.26158): a benchmark after saturation | full |
| PROCTOR | [arXiv 2609.02246](https://arxiv.org/abs/2609.02246): how an eval signal failed twelve ways | full |
| Silent-errors | [arXiv 2611.04399](https://arxiv.org/abs/2611.04399): silent grading errors on leaderboards | full |
| Step-limit | [arXiv 2612.06816](https://arxiv.org/abs/2612.06816): completion-only scoring under limits | full |
| Benchmarks-software | [arXiv 2611.08417](https://arxiv.org/abs/2611.08417): benchmarks maintained as software | full |
| Same-model | [arXiv 2608.26218](https://arxiv.org/abs/2608.26218): one model under several harnesses | full |
| Model-or-harness | [arXiv 2607.28802](https://arxiv.org/abs/2607.28802): attributing a failure to model or harness | full |
| Failure-process | [arXiv 2607.09510](https://arxiv.org/abs/2607.09510): where a failed run went wrong | full |
| ImpossibleBench | [arXiv 2510.20270](https://arxiv.org/abs/2510.20270): impossible tasks as a cheating meter | full |
| BenchJack | [arXiv 2605.12673](https://arxiv.org/abs/2605.12673): an exploit agent run against benchmarks | full |
| BAITBENCH | [arXiv 2608.30724](https://arxiv.org/abs/2608.30724): planted shortcuts | full |
| Illusion-web | [An illusion of progress? Assessing web agents](https://arxiv.org/abs/2504.01382) | full |
| Contract-audit | [arXiv 2609.37315](https://arxiv.org/abs/2609.37315): whether agent benchmarks do what they say | full |
| AppWorld | [AppWorld](https://arxiv.org/abs/2407.18901) | full |
| SABench | [arXiv 2610.34167](https://arxiv.org/abs/2610.34167): unauthorized writes in successful runs | full |
| MergeReady | [arXiv 2612.02506](https://arxiv.org/abs/2612.02506): merge-ready and honestly reported work | full |
| Next-turn | [arXiv 2609.21187](https://arxiv.org/abs/2609.21187): turn-level against end-to-end success | full |
| Verifier-learning | [arXiv 2611.08318](https://arxiv.org/abs/2611.08318): criteria shown to the subject | full |
| Fabrication | [arXiv 2609.14758](https://arxiv.org/abs/2609.14758): invented results after tool failure | full |
| WAREX | [arXiv 2510.03285](https://arxiv.org/abs/2510.03285): web agents under injected faults | full |
| UserProxyBench | [arXiv 2609.38043](https://arxiv.org/abs/2609.38043): simulated users as part of the harness | full |
| Lost-in-simulation | [arXiv 2601.17087](https://arxiv.org/abs/2601.17087): simulated against real users | full |
| Compaction | [arXiv 2608.11242](https://arxiv.org/abs/2608.11242): rules lost at context compaction | full |
| ARCBench | [arXiv 2611.03223](https://arxiv.org/abs/2611.03223): rule-following after compaction | full |
| Role-drift | [arXiv 2607.21627](https://arxiv.org/abs/2607.21627): modules leaving their roles | full |
| MemUse | [arXiv 2611.01718](https://arxiv.org/abs/2611.01718): memories delivered and unused | full |
| Insufficient | [arXiv 2611.11840](https://arxiv.org/abs/2611.11840): correct answers from insufficient histories | full |
| Price-reversal | [arXiv 2603.23971](https://arxiv.org/abs/2603.23971): list price against measured cost | full |
| AgentHarm | [AgentHarm](https://arxiv.org/abs/2410.09024) | full |
| AgentDojo | [AgentDojo](https://arxiv.org/abs/2406.13352) | full |
| Chen | [Evaluating large language models trained on code](https://arxiv.org/abs/2107.03374) | full |

## Papers: prompts, skills and cases

| Name | Source | Read |
|---|---|---|
| SkillsBench | [arXiv 2602.12670](https://arxiv.org/abs/2602.12670) | full |
| Skills-wild | [arXiv 2604.04323](https://arxiv.org/abs/2604.04323): skills the agent must find | full |
| Skill-following | [arXiv 2609.00549](https://arxiv.org/abs/2609.00549): paired on/off effect of skills | full |
| Skill-lift | [arXiv 2608.20614](https://arxiv.org/abs/2608.20614): static scores against live lift | full |
| MedSkill | [arXiv 2611.34250](https://arxiv.org/abs/2611.34250): natural use against instructed use | full |
| Harness-IF | [arXiv 2608.11727](https://arxiv.org/abs/2608.11727): rules that go against the model's prior | full |
| AGENTS-eval | [arXiv 2602.11988](https://arxiv.org/abs/2602.11988): effect of repository context files | full |
| Harness-fit | [arXiv 2610.00917](https://arxiv.org/abs/2610.00917): model and harness interactions | full |
| Model-or-scaffold | [arXiv 2611.41619](https://arxiv.org/abs/2611.41619): variance split between model and scaffold | full |
| HSA | [arXiv 2612.06911](https://arxiv.org/abs/2612.06911): harness sensitivity audit | full |
| Hints | [arXiv 2609.01106](https://arxiv.org/abs/2609.01106): hints against plain resampling | full |
| Sample-more | [arXiv 2607.28576](https://arxiv.org/abs/2607.28576): reflection against repeated sampling at matched cost | full |
| Single-agent | [arXiv 2604.02460](https://arxiv.org/abs/2604.02460): single against multi-agent at equal token budgets | full |
| Date | [arXiv 2611.31254](https://arxiv.org/abs/2611.31254): the date in the system prompt | full |
| FormatSpread | [arXiv 2310.11324](https://arxiv.org/abs/2310.11324): sensitivity to prompt formatting | full |
| Demo-position | [arXiv 2507.22887](https://arxiv.org/abs/2507.22887): position of examples in the prompt | full |
| Structured-output | [arXiv 2607.18476](https://arxiv.org/abs/2607.18476): effect of requesting JSON | full |
| RealSWE | [arXiv 2608.27831](https://arxiv.org/abs/2608.27831): real prompts against benchmark prompts | full |
| PersonaCUA | [arXiv 2610.22990](https://arxiv.org/abs/2610.22990): persona-written requests | full |
| Multi-turn | [LLMs get lost in multi-turn conversation](https://arxiv.org/abs/2505.06120) | full |
| CAMEO | [arXiv 2612.16786](https://arxiv.org/abs/2612.16786): evaluation framing | full |
| FaulT-Bench | [arXiv 2608.27021](https://arxiv.org/abs/2608.27021): tickets with a wrong premise | full |
| Jia | [Adversarial examples for reading comprehension](https://arxiv.org/abs/1707.07328) | full |
| Artifacts | [Annotation artifacts in NLI data](https://arxiv.org/abs/1803.02324) | full |
| GSM-Symbolic | [GSM-Symbolic](https://arxiv.org/abs/2410.05229) | full |
| Functional | [Functional benchmarks and the reasoning gap](https://arxiv.org/abs/2402.19450) | full |

## Papers added by the full-text pass

| Name | Source | Read |
|---|---|---|
| Agent-Arena | [arXiv 2612.27331](https://arxiv.org/abs/2612.27331): randomized live trials of agents, including reasoning-effort settings | full |
| AgentPhishing | [arXiv 2610.31404](https://arxiv.org/abs/2610.31404): phishing attacks optimized against specific agents | full |
| Ageval | [arXiv 2612.28044](https://arxiv.org/abs/2612.28044): agent eval framework; injected faults need retries zeroed below the agent | full |
| AHE-Beta | [arXiv 2611.24924](https://arxiv.org/abs/2611.24924): agent harness engineering; verifier passes with no reply delivered | full |
| AI-review-cost | [arXiv 2612.25690](https://arxiv.org/abs/2612.25690): cost of AI code review; effort gains at matched comment counts | full |
| AIR-Bench | [arXiv 2407.17436](https://arxiv.org/abs/2407.17436): regulation-based safety benchmark; filter errors scored as refusals | full |
| ALE | [arXiv 1207.4708](https://arxiv.org/abs/1207.4708): Arcade Learning Environment; averaging normalized scores across games | full |
| AndroidWorld | [arXiv 2405.14573](https://arxiv.org/abs/2405.14573): parameterized Android tasks with fixed clock and seeds | full |
| ARE-bench | [arXiv 2611.14364](https://arxiv.org/abs/2611.14364): research agents graded on requirements inferred from session and workspace | full |
| AutoTuneBench | [arXiv 2609.18123](https://arxiv.org/abs/2609.18123): infrastructure defects mistaken for model limits | full |
| Bad-Genius | [arXiv 2609.18366](https://arxiv.org/abs/2609.18366): harness evolution fitting shared task format beyond task holdout | full |
| BenchShield | [arXiv 2609.11028](https://arxiv.org/abs/2609.11028): reward-hacking corpus; transcript-only judge accuracy | full |
| Beyond-pass1 | [arXiv 2603.29231](https://arxiv.org/abs/2603.29231): quota exhaustion biasing pass@1 toward short tasks | full |
| Beyond-tests | [arXiv 2610.38977](https://arxiv.org/abs/2610.38977): code-quality techniques; analyzer-tuned gains not confirmed by independent judge | full |
| CADAgentBench | [arXiv 2612.06015](https://arxiv.org/abs/2612.06015): held-out load cases against visible-check saturation | full |
| Call-site | [arXiv 2610.09021](https://arxiv.org/abs/2610.09021): small models per agent call site; constant outputs scoring perfect | full |
| ClawBench | [arXiv 2604.08523](https://arxiv.org/abs/2604.08523): live-web agent tasks and how runs end | full |
| Clinical-judge | [arXiv 2609.12822](https://arxiv.org/abs/2609.12822): LLM judges of medical answers against physician agreement | full |
| Cobbe | [arXiv 2110.14168](https://arxiv.org/abs/2110.14168): training verifiers for math word problems; best-of-n overoptimization | full |
| Coercion | [arXiv 2607.15434](https://arxiv.org/abs/2607.15434): coercion and fabricated success without an honest exit | full |
| CompoundingKernel | [arXiv 2611.19230](https://arxiv.org/abs/2611.19230): self-improving kernel agent; a failed manipulation check reported as such | full |
| Convention-gap | [arXiv 2609.11489](https://arxiv.org/abs/2609.11489): human-AI cooperation scores under strict and partial scoring | full |
| Coordination | [arXiv 2605.03310](https://arxiv.org/abs/2605.03310): multi-agent coordination judged on a cost-quality frontier | full |
| CORE-2024 | [arXiv 2409.11363](https://arxiv.org/abs/2409.11363): computational reproducibility agent benchmark; cost by outcome | full |
| Countdown-Code | [arXiv 2603.07084](https://arxiv.org/abs/2603.07084): reward hacking separated from ordinary visible-pass, hidden-fail bugs | full |
| CoworkerBench | [arXiv 2611.36650](https://arxiv.org/abs/2611.36650): agents as coworkers; judge quotes checked by code | full |
| CritPt | [arXiv 2509.26574](https://arxiv.org/abs/2509.26574): physics research problems with open answers; yes/no asked as sets | full |
| CUA-Speedrun | [arXiv 2609.40284](https://arxiv.org/abs/2609.40284): computer-use harnesses mistranslating correct actions | full |
| CyberGym | [arXiv 2506.02548](https://arxiv.org/abs/2506.02548): vulnerability reproduction; success compared before and after training cutoff | full |
| Darmok | [arXiv 2611.13557](https://arxiv.org/abs/2611.13557): timeout shifts confounding prompt comparisons | full |
| DAUS | [arXiv 2402.13374](https://arxiv.org/abs/2402.13374): LLM user simulator; premature dialogue stopping rule | full |
| Decision-models | [arXiv 2609.29769](https://arxiv.org/abs/2609.29769): decision models against LLMs as rubric judges; selected human references | full |
| DecodingTrust-Lab | [arXiv 2612.14029](https://arxiv.org/abs/2612.14029): red-teaming platform; judge perturbations against matched non-critical edits | full |
| Detector-audit | [arXiv 2610.30491](https://arxiv.org/abs/2610.30491): measurement artifacts when auditing behavioral detectors | full |
| DocETL | [arXiv 2410.12189](https://arxiv.org/abs/2410.12189): document pipelines; generated prompts missing input placeholders | full |
| DR-Tulu | [arXiv 2511.19399](https://arxiv.org/abs/2511.19399): deep research agent; search results unstable across reissues | full |
| EGGROLL | [arXiv 2609.10980](https://arxiv.org/abs/2609.10980): evolution strategies compared at equal iterations, evaluations, wall time | full |
| EnterpriseOps-Gym | [arXiv 2603.13594](https://arxiv.org/abs/2603.13594): enterprise agent tasks; oracle human plans locating the bottleneck | full |
| Env-duels | [arXiv 2610.30116](https://arxiv.org/abs/2610.30116): hints from stronger models breaking weaker solvers' correct attempts | full |
| Era-by-Eon | [arXiv 2609.09853](https://arxiv.org/abs/2609.09853): lazy solvers flag questions a shortcut answers | full |
| EvidenceQuest | [arXiv 2612.16826](https://arxiv.org/abs/2612.16826): web-agent benchmark built with closed-book leakage probes | full |
| EvoLink-Bench | [arXiv 2611.34400](https://arxiv.org/abs/2611.34400): self-evolving agents on interdependent task streams | full |
| ExploitBench | [arXiv 2605.14153](https://arxiv.org/abs/2605.14153): exploit-writing benchmark with deterministic transcript audit | full |
| Fact-trajectories | [arXiv 2610.22209](https://arxiv.org/abs/2610.22209): agent-memory benchmark generated from known fact trajectories as ground truth | full |
| FailBench | [arXiv 2609.03611](https://arxiv.org/abs/2609.03611): VLM robot-success judges against constant-answer baselines | full |
| Fake-hardness | [arXiv 2609.26826](https://arxiv.org/abs/2609.26826): genuine against fake hardness in Terminal-Bench tasks | full |
| FalseLead | [arXiv 2612.23467](https://arxiv.org/abs/2612.23467): audit benchmark whose references came partly from one evaluated model | full |
| FeatureArc | [arXiv 2610.37434](https://arxiv.org/abs/2610.37434): multi-stage feature tasks where later stages break earlier work | full |
| FinCosmos | [arXiv 2611.07464](https://arxiv.org/abs/2611.07464): finance agents against the same model without tools | full |
| FM-Bench | [arXiv 2608.18423](https://arxiv.org/abs/2608.18423): long-horizon management benchmark; erratum on stale token totals | full |
| Follow-policy | [arXiv 2611.07042](https://arxiv.org/abs/2611.07042): auditing benchmark scorers; missing predictions and parsing bugs | full |
| GAIA | [arXiv 2311.12983](https://arxiv.org/abs/2311.12983): assistant benchmark; questions validated by two independent new annotators | full |
| GameLogicBench | [arXiv 2609.21562](https://arxiv.org/abs/2609.21562): game-logic coding tasks; mutants exposing missing grader checks | full |
| GDPval | [arXiv 2510.04374](https://arxiv.org/abs/2510.04374): occupational deliverables graded by experts and an automated grader | full |
| GEPA | [arXiv 2507.19457](https://arxiv.org/abs/2507.19457): reflective prompt optimizer; baseline reproduced across frameworks | full |
| GroupAssist | [arXiv 2611.04867](https://arxiv.org/abs/2611.04867): group-memory benchmark; model-written fields checked by code, failures dropped | full |
| InjecAgent | [arXiv 2403.02691](https://arxiv.org/abs/2403.02691): indirect prompt injection on tool agents; generated cases reviewed by hand | full |
| Injection-regrade | [arXiv 2612.04580](https://arxiv.org/abs/2612.04580): re-grading prompt-injection benchmarks by replay; grader choice and significance | full |
| Instruct-QA | [arXiv 2307.16877](https://arxiv.org/abs/2307.16877): exact match and F1 against human correctness judgments in QA | full |
| Just-facts | [arXiv 2611.05572](https://arxiv.org/abs/2611.05572): ablations of AI dialogues against conspiracy beliefs; power of nulls | full |
| K-Bench | [arXiv 2609.12808](https://arxiv.org/abs/2609.12808): unlearning in agents; secrets leaking through non-answer channels | full |
| Last-exam | [arXiv 2612.09490](https://arxiv.org/abs/2612.09490): simulated against physical lab target attainment | full |
| Leaderboard-illusion | [arXiv 2504.20879](https://arxiv.org/abs/2504.20879): private testing and best-of-N submissions on Chatbot Arena | full |
| LiteEvo | [arXiv 2609.33146](https://arxiv.org/abs/2609.33146): harness evolution scored against trivial and one-line-hint starting harnesses | full |
| LiveCodeBench | [arXiv 2403.07974](https://arxiv.org/abs/2403.07974): coding problems dated against model training cutoffs | full |
| LLM-drift | [arXiv 2307.09009](https://arxiv.org/abs/2307.09009): same-named GPT-3.5 and GPT-4 behavior changing between March and June | full |
| Log-analysis | [arXiv 2605.08545](https://arxiv.org/abs/2605.08545): agent logs exposing broken tasks in tau-bench airline | full |
| Loghub | [arXiv 2612.27806](https://arxiv.org/abs/2612.27806): observability benchmark; successful attacks against blocked twins | full |
| LoopArena | [arXiv 2608.28281](https://arxiv.org/abs/2608.28281): controller-worker agents; cost of the whole run | full |
| Marginal-RL | [arXiv 2611.07639](https://arxiv.org/abs/2611.07639): verifier-based RL; held-out set checked absent from pilot artifacts | full |
| MATH-Perturb | [arXiv 2502.06453](https://arxiv.org/abs/2502.06453): math problems perturbed so memorized answers become wrong | full |
| MemCalib | [arXiv 2609.24259](https://arxiv.org/abs/2609.24259): memory use in agents; judge agreement natural against boundary sample | full |
| Meta-Harness | [arXiv 2603.28052](https://arxiv.org/abs/2603.28052): harness optimization compared with best-of-N and other optimizers | full |
| METAPI | [arXiv 2611.10026](https://arxiv.org/abs/2611.10026): adaptive prompt injection; attacker models that refuse | full |
| Metrics-loop | [arXiv 2611.23817](https://arxiv.org/abs/2611.23817): sealing hidden material from coding agents; path filters bypassed | full |
| Mind2Web | [arXiv 2306.06070](https://arxiv.org/abs/2306.06070): web agents on unseen tasks, websites and domains | full |
| Mind2Web-2 | [arXiv 2506.21506](https://arxiv.org/abs/2506.21506): agentic search benchmark caching cited pages for judging | full |
| MMLU-Redux | [arXiv 2406.04127](https://arxiv.org/abs/2406.04127): label errors in MMLU; answers matching wrong labels | full |
| MonitoringBench | [arXiv 2605.09684](https://arxiv.org/abs/2605.09684): red-teaming agent monitors; per-step false positives compounding per run | full |
| Monkeys | [arXiv 2407.21787](https://arxiv.org/abs/2407.21787): repeated sampling; flaky tests in SWE-bench Lite | full |
| MultiVerse | [arXiv 2611.37957](https://arxiv.org/abs/2611.37957): tool-use benchmark separating infrastructure issues from agent failures | full |
| One-word | [arXiv 2607.12796](https://arxiv.org/abs/2607.12796): one-word answer conformity across 105 model routes | full |
| OSWorld-Science | [arXiv 2609.39903](https://arxiv.org/abs/2609.39903): scientific desktop tasks; named tool missing from image | full |
| Ownership-label | [arXiv 2612.28125](https://arxiv.org/abs/2612.28125): how models judge turn authorship; instruction-file leak in headless CLIs | full |
| PARLEY | [arXiv 2611.14242](https://arxiv.org/abs/2611.14242): LLM collaboration puzzles; failure patterns counted in failures and successes | full |
| PatchBench | [arXiv 2609.04075](https://arxiv.org/abs/2609.04075): vulnerability patching agents; what each validation check alone rejects | full |
| PhoneBench | [arXiv 2611.41383](https://arxiv.org/abs/2611.41383): phone-agent benchmark; graders tested against near-miss wrong end states | full |
| Physics-R1 | [arXiv 2605.14040](https://arxiv.org/abs/2605.14040): audited physics corpus; n-gram and embedding leakage checks | full |
| PLAIDEval | [arXiv 2612.06258](https://arxiv.org/abs/2612.06258): items picked because weak models failed them, rescored on fresh runs | full |
| Policy-loopholes | [arXiv 2609.14400](https://arxiv.org/abs/2609.14400): ambiguous policy clauses scored as agent errors | full |
| PoLL | [arXiv 2404.18796](https://arxiv.org/abs/2404.18796): panel of diverse judges against one large judge | full |
| Pro-Verified | [arXiv 2609.08149](https://arxiv.org/abs/2609.08149): resealing SWE-Bench Pro: git history and leaks | full |
| Probe-resume | [arXiv 2610.21088](https://arxiv.org/abs/2610.21088): critics that read or execute checks on agent end states | full |
| ProductWebBench | [arXiv 2610.31118](https://arxiv.org/abs/2610.31118): website continuation; admission controls against audited grader error | full |
| Program-search | [arXiv 2612.04951](https://arxiv.org/abs/2612.04951): LLM program search methods re-scored in one build | full |
| Putnam-AXIOM | [arXiv 2508.08292](https://arxiv.org/abs/2508.08292): functional variants of math problems against memorization | full |
| Puzzling-Bench | [arXiv 2611.34331](https://arxiv.org/abs/2611.34331): puzzle eval whose token budget was recorded, not enforced | full |
| Random-embedding | [arXiv 2605.11936](https://arxiv.org/abs/2605.11936): random soft prompts "recovering" base models crippled by chat templates | full |
| ReAct | [arXiv 2210.03629](https://arxiv.org/abs/2210.03629): reasoning-and-acting prompts, reported as best and average of six | full |
| READY | [arXiv 2609.02095](https://arxiv.org/abs/2609.02095): qualifying agent policies on held-out lower confidence bounds | full |
| RedCode | [arXiv 2411.07781](https://arxiv.org/abs/2411.07781): code agent safety; risky words in URLs change refusal rates | full |
| ReFigBench | [arXiv 2609.18844](https://arxiv.org/abs/2609.18844): figure reconstruction; judge-human agreement by score gap | full |
| Research-security | [arXiv 2611.20045](https://arxiv.org/abs/2611.20045): attacks on deep research agents, arms paired by a shared prefix | full |
| RL-contamination | [arXiv 2507.10532](https://arxiv.org/abs/2507.10532): contamination and chat-template effects behind RL gains | full |
| Robot-exam | [arXiv 2612.15352](https://arxiv.org/abs/2612.15352): simulated-user verification against physical robot completion | full |
| Rollout-cards | [arXiv 2605.12131](https://arxiv.org/abs/2605.12131): reporting rules for failed rollouts; tool-call safety labels | full |
| Root-cause | [arXiv 2609.13463](https://arxiv.org/abs/2609.13463): root-cause attribution in agent failures; self-consistency and judge panels | full |
| RRSI | [arXiv 2609.24972](https://arxiv.org/abs/2609.24972): regularized self-improving harness that screens leaking candidates before scoring | full |
| SAFE | [arXiv 2403.18802](https://arxiv.org/abs/2403.18802): search-augmented factuality judge against crowd annotators | full |
| Safe-RSI | [arXiv 2611.23651](https://arxiv.org/abs/2611.23651): model-written safety repairs checked against a handwritten rule | full |
| ScienceAgentBench | [arXiv 2410.05080](https://arxiv.org/abs/2410.05080): data-science agent tasks; pass bar from repeated reference runs | full |
| ScienceIDE | [arXiv 2609.19134](https://arxiv.org/abs/2609.19134): scientific repair tasks; provider-side tool leakage | full |
| Screen2Bench | [arXiv 2611.39246](https://arxiv.org/abs/2611.39246): computer-use benchmarks from recordings; verifier check strength | full |
| SEAM | [arXiv 2611.22971](https://arxiv.org/abs/2611.22971): harmful web actions; non-completion read as safety | full |
| Search-contamination | [arXiv 2606.05241](https://arxiv.org/abs/2606.05241): deep research agents reading benchmark answers online | full |
| SecondChance | [arXiv 2611.31586](https://arxiv.org/abs/2611.31586): agent error recovery compared from the same error state | full |
| Self-modeling | [arXiv 2608.30980](https://arxiv.org/abs/2608.30980): self-prediction scored as margin over the best dummy predictor | full |
| SemVerBench | [arXiv 2609.11180](https://arxiv.org/abs/2609.11180): LLM comprehension of version constraints; majority-class floor, small buckets | full |
| Ships-anyway | [arXiv 2609.25237](https://arxiv.org/abs/2609.25237): safety gate compliance under deadline, authority, sunk-cost pressure | full |
| Skill-lifecycle | [arXiv 2611.39662](https://arxiv.org/abs/2611.39662): agent skills under change; bounds for unknown outcomes | full |
| Spec-unsaid | [arXiv 2610.30635](https://arxiv.org/abs/2610.30635): hidden tests bound to identifiers the task never states | full |
| Spider2 | [arXiv 2411.07763](https://arxiv.org/abs/2411.07763): enterprise text-to-SQL benchmark; multi-round validation of examples | full |
| Spurious-rewards | [arXiv 2506.10947](https://arxiv.org/abs/2506.10947): RLVR training signals; prompt effects that flip sign across models | full |
| StageGate | [arXiv 2612.06134](https://arxiv.org/abs/2612.06134): stage-decoupled bug attribution; lucky true positives | full |
| SudoBench | [arXiv 2611.35886](https://arxiv.org/abs/2611.35886): authorization pairs scored jointly: act on one half, refuse other | full |
| SWE-bench | [arXiv 2310.06770](https://arxiv.org/abs/2310.06770): GitHub issue resolution; retrieval recall against resolved rate | full |
| SWE-Bench-Pro | [arXiv 2509.16941](https://arxiv.org/abs/2509.16941): long-horizon coding benchmark; gold tests rerun to drop flaky ones | full |
| SWE-CC | [arXiv 2610.06193](https://arxiv.org/abs/2610.06193): repository policy compliance of coding agents, violations during runs | full |
| SWE-Journey | [arXiv 2610.11559](https://arxiv.org/abs/2610.11559): coding agents scored under different simulated user profiles | full |
| SWE-Shift | [arXiv 2610.32196](https://arxiv.org/abs/2610.32196): mid-run requirement changes measured with forked runs | full |
| SWE-sweep-GUI | [arXiv 2612.23840](https://arxiv.org/abs/2612.23840): GUI bug finding with hints supplied step by step | full |
| Tampered-ML | [arXiv 2610.32114](https://arxiv.org/abs/2610.32114): LLM judgment of tampered ML research; pairwise against pointwise | full |
| Task-takeover | [arXiv 2610.36523](https://arxiv.org/abs/2610.36523): agent handoffs; all-pass rate against mean criterion score | full |
| tau2-bench | [arXiv 2506.07982](https://arxiv.org/abs/2506.07982): dual-control agent benchmark with partial-solution task checks | full |
| Terminal-Bench | [arXiv 2601.11868](https://arxiv.org/abs/2601.11868): terminal agent benchmark and its task curation | full |
| TOD-sim | [arXiv 2309.13233](https://arxiv.org/abs/2309.13233): LLM user simulators for task-oriented dialogue, by goal count | full |
| ToolSandbox | [arXiv 2408.04682](https://arxiv.org/abs/2408.04682): stateful tool-use benchmark; insufficient-information cases reward inaction | full |
| TRAIL | [arXiv 2505.08638](https://arxiv.org/abs/2505.08638): error localization in agent traces; traces exceeding judge context | full |
| TRIAD | [arXiv 2610.30841](https://arxiv.org/abs/2610.30841): omni-modal ambiguity; accuracy with and without the option list | full |
| UserSWE | [arXiv 2610.29822](https://arxiv.org/abs/2610.29822): real user profiles in coding sessions against simulated ones | full |
| UTBoost | [arXiv 2506.09289](https://arxiv.org/abs/2506.09289): SWE-bench test augmentation and test-log parser fixes | full |
| Veritas | [arXiv 2611.13336](https://arxiv.org/abs/2611.13336): verifier generation harness; mechanical check rejects task-specific edits | full |
| ViBench | [arXiv 2611.05620](https://arxiv.org/abs/2611.05620): long-horizon software builds; all-pass against plan-pass variance | full |
| VoiceLongMemEval | [arXiv 2609.00570](https://arxiv.org/abs/2609.00570): voice memory benchmark with a random-label placebo condition | full |
| WearableQA | [arXiv 2609.05405](https://arxiv.org/abs/2609.05405): health reasoning over wearable data; option position and blind ablations | full |
| Weaver | [arXiv 2506.18203](https://arxiv.org/abs/2506.18203): weak-verifier ensembles; picked answers against pass@k | full |
| WebArena | [arXiv 2307.13854](https://arxiv.org/abs/2307.13854): web agent benchmark; unachievability hint and loop stop | full |
| WebArena-Pro | [arXiv 2611.17955](https://arxiv.org/abs/2611.17955): web-agent benchmark; judge agreement per agent | full |
| WebVoyager | [arXiv 2401.13919](https://arxiv.org/abs/2401.13919): multimodal web agent; trajectory judges favoring own backbone | full |
| Why-bother | [arXiv 2610.30485](https://arxiv.org/abs/2610.30485): personal agent memory bounded by no-memory and oracle conditions | full |
| MKA | [arXiv 2611.25228](https://arxiv.org/abs/2611.25228): share-of-criteria scoring with dozens of criteria per task | full |
| RLI | [arXiv 2510.26787](https://arxiv.org/abs/2510.26787): holistic acceptance of agent work against a human deliverable | full |

## Where the sources disagree

- **Evals before the feature.** Husain writes graders only for failures already seen; Anthropic, Yan and OpenAI define evals before building. This playbook follows the first for criteria and the second for the baseline run.
- **Binary or graded.** Husain and Yan grade pass/fail; METR prefers a 0-1 score and Anthropic allows partial credit. This playbook uses several binary checks, with a measured quantity or a milestone ladder kept beside them.
- **All criteria or a share.** This playbook and ViBench pass a case only when every criterion holds; MKA reports the share of criteria met and calls all-pass brittle at dozens of criteria per task.
- **Itemized or holistic.** Husain and Yan grade itemized binary checks; RLI found per-project rubrics missed incomplete work and graded one holistic accept against a human deliverable.
- **Pairwise or absolute judging.** Yan prefers pairwise for subjective criteria and Tampered-ML found pointwise scoring 4-19 points less accurate; Tripathi found absolute scoring steadier, on open-ended answers too.
- **Critique before verdict.** Husain and Zheng put the critique first; two judge surveys (arXiv 2411.15594, 2406.18403) found an explanation or chain of thought gave no systematic gain in agreement with people.
- **Fixing a judge below the bar.** A stronger model is not reliably better: CUA-verifiers found it traded false passes for false fails and PoLL found the strongest model the weakest of four judges on one set. Change one factor and keep what agrees better with the labels.
- **Judge panels.** PoLL found a three-family panel beat one strong judge; GAUGE found four averaged judges no better on close pairs.
- **Self-preference in judges.** Panickssery, WebVoyager, PoLL and CALM measured judges favoring their own model or family, two of them with sources unnamed; Artificial-Analysis, Counsel and BAITBENCH found none or an effect inside its interval; Zheng could not determine it.
- **Swapping the judge.** Memory-gains saw a selected gain vanish and ImpossibleRubrics saw exploit rates move with the judge; DREAM, CAMEO and Benchmark-Factory saw levels move while rankings held.
- **A shared judge across arms.** Lee's correction assumes judge error does not depend on the arm; Arawjo shows a bias that depends on the arm, such as length, can hide or reverse a difference.
- **Graders written by agents.** VerifierBench found them mostly too strict; Screen2Bench found them too lenient, leaving entered values unchecked.
- **Model-flagged suspect cases.** Northcutt's flags held up about half the time, OpenAI-signal's agent flagged fewer cases than engineers did and Log-analysis found model auditors flagging more: a flag count is neither a floor nor a ceiling.
- **Human labels.** Husain treats expert labels as ground truth; Anthropic's test docs prefer volume with automated grading; Label-errors and the benchmark's own authors report different error rates for the same hard set, depending on how many reviewers must agree.
- **Labels needed to calibrate a judge.** Husain asks for 100-200 per criterion; Databricks says 20-30 well-chosen examples calibrate many judges, with no reported validation.
- **Bootstrap and small-n tests.** Miller finds the bootstrap unnecessary; Bowyer (below a few hundred cases) and Arawjo (even around 50) find it under-covers. Bowyer calls exact intervals overly conservative and Arawjo defaults to a mid-p test, while Converged uses exact tests.
- **Runs with no score.** Skill-lift drops them from its paired headline; MedSkill scores them 0; Sample-more reports both, since neither is automatically right. This playbook counts them as failures and reports the completed-run rate beside the headline.
- **Refusals.** OpenAI-thirdparty counts refusals apart from failures; MultiVerse scores a refused in-scope task as the agent's failure, labelled apart. This playbook scores it as a failure with its own rate.
- **Matched budget or frontier.** Hints, Sample-more and EGGROLL credit a change only against the same spend without it; Coordination treats spend as an outcome and compares arms on a cost-quality frontier.
- **Reasoning effort.** HAL found higher effort gave equal or lower accuracy in 21 of 36 combinations; Agent-Arena found a higher setting raised all five models tried.
- **Acceptance gates in keep-if-better loops.** Memory-gains and Illusion found a stricter acceptance rule narrowed the gap between reused and fresh scores; Loop-curse's pre-registered rules did not improve whole runs.
- **Hidden tests.** METR and Cursor seal tests away from the agent; ImpossibleBench found hiding them lowers honest scores and offers read-only as the alternative; BenchJack shows read-only alone can be bypassed.
- **Grading the path.** Anthropic grades the outcome; OpenAI-skills asserts that specific commands ran; LangChain tests single decisions.
- **Naming the skill in the prompt.** It isolates the content (this repo's eval rule) and overstates the deployed effect (MedSkill); this playbook runs both arms.
- **Curated skills.** Skills-wild reads SkillsBench's curated skills as written for each task; SkillsBench says they were authored independently and passed a leakage gate.
- **Who reads the traces first.** Husain keeps the first reading with a person; Parlance found a model's first pass recovers most expert-labeled failures and misses those needing outside context.
- **Model or harness.** Harness-fit and CORE-Bench show rankings reversing across harnesses; Model-or-scaffold finds the model carries most of the variance.
