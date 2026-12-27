# Graph-first visualization review · 2026-12-27

User feedback: the new Runtime Lab looked like a state table, not the supplied agent/context/message diagrams; review the other labs rather than using tables for all teaching relationships.

## Audit

Inspected the actual compiled Reader at 390px mobile and 1440px desktop, all twelve primary concept-demo lessons (24 browser screenshots). Also inspected eight secondary surfaces at 390px: retrieval benchmark, routing budget, risk–coverage, retry budget, Multi-Agent Runtime, seven-dimension evaluation reference, TraceDance and Skill2Env. The pre-change primary labs had no overflow at these sizes; no table in eleven of twelve primary lessons. The default CH10 prefix matrix was the exception.

- CH01 context allocation: branching allocator topology, retain.
- CH02 retrieval: authorization/trust boundary graph; empirical benchmark bars and per-query evidence, retain.
- CH03 hybrid routing: decision graph and route budget, retain.
- CH04 evidence gates: decision path and numerical risk–coverage chart, retain.
- CH05 PDF evidence provenance: linked source/claim path, retain.
- CH06 Skill lifecycle: existing terminal and execution graph, retain.
- CH07 memory: source diagram plus lifecycle sequence and inspectable scenario, retain.
- CH08 orchestration: existing bounded loop graph and retry budget, retain; **redesign the new secondary multi-agent lab**.
- CH09 evaluation: existing trace topology, flywheel and two paper-derived pipelines, retain. Seven-dimension reference and measured results tables retained because they compare independent metrics/methods, not causal paths.
- CH10 serving: **replace the grid-like matrix with aligned, separated request segment lanes**; preserve the detailed cache-key graph in its original disclosure. Pairwise alignment and every state label survive.
- CH11 data: **replace the four flat step records with a connected data pipeline**; preserve stages, task scenarios, result messages, and graphically distinguish blocked transition/unchanged state.
- CH12 delivery: existing responsibility/dependency topology, retain.

## Implemented

CH08 uses a main context card, distinct Worker context cards, semantic role hues, original authored glyphs, explicit directional arrowheads and labeled current message paths. Fixed Workflow has a deterministic sequential path, single Agent has no worker nodes, shared-state communication passes through a Postgres/Git hub. The full event matrix and expanded context inspection are optional disclosure, not the primary visual. Playback is user-initiated; reduced motion retains manual controls. Same five scenario frame sequences, model/cost teaching assumptions, and paper evidence; no live invocation.

CH10 uses eight labeled illustrative segment blocks across two aligned lanes, with shared-prefix eligibility/isolation summary; segment count is not actual token count. Compatible, divergent and isolated values unchanged. CH11 has physically connected Bronze/Silver/Gold/governed read nodes, labeled pass/blocked/unchanged state and dashed inactive connectors after rejection. No inferred business effect.

Design contract now explicitly prefers topology for operational relationships, strips for ordered segments and a secondary trace matrix for exact event inspection. Role hues identify ownership or data responsibility, not success probability. No new UI system or dependencies.

## Evidence scope

All visuals remain deterministic educational projections; no semantic source or citation changes. Existing source-authored comparison/reference tables preserved. Screenshots are actual rendered site, not generated mockups. Local browser matrix and contract checks reported separately below; no remote CI or deployment claimed.

## Local validation

- Updated tests reproduced missing topology/lanes/pipeline against previous build; final interactions preserve the prior events and all state counts.
- Four Runtime model tests passed. Sixteen CH08 browser configurations (320/390/768/1440 × zh/en × light/graphite), normal playback/pause, hidden trace disclosure, actual arrow direction, context inspection, shared-pool and cost controls passed. Fourteen delayed-portal cases passed.
- CH10 + CH02 lab suite: 32 viewport/locale/theme configurations, all prefix compatibility cases, real retrieval measurements, disclosed graph and scoped WCAG checks passed.
- CH10/CH11 V2 smoke: 32 rendered states with all three/four scenarios, path-propagation checks, and 44px controls. Existing graph suite CH03/04/06/08/10: 240 scenarios, 10 screenshot/axe scopes, all passed.
- Additional six width/theme configurations (320/390/1440 × ink/forest, English) for each of the CH08 topology and CH11 pipeline passed scoped WCAG checks. Eight secondary panels measured without horizontal overflow. Final post-polish screenshots reviewed at 320/390/1440 and dark/mobile; only a thick existing status-callout accent flagged by the design detector, replaced by a neutral hairline.
- TypeScript/Vite, Atlas/visualization/structure contracts and final publish:web passed; web validator verified 13 semantic modules, 12 chapters, 77 registered fragments and 96 HTML files with no broken local references or duplicate IDs. Source diff whitespace check passed; Vite hashed output retains its generated bytes.

## PR #93 remote CI follow-up

Remote run 52131420183 exposed a CH08 keyboard race: the agent-attempt slider retained the default state after Home. Reproduced deterministically in the Vite Reader by withholding the secondary Multi-Agent Runtime module, focusing the already-mounted primary slider, then releasing the module. The pending initial hash jump stole focus. The new regression failed before repair. Reader now relinquishes pending anchor ownership on focusin to a different element, while retaining ownership for its own focus on the anchor target. All 16 delayed-portal cases (including focus and Home at 390/1440) and all four CH03/08 parameterized configurations pass on the dev server. No test threshold or expected state relaxed.
