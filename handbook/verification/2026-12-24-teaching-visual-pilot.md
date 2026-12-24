# Teaching visual pilot — 2026-12-24

## Scope and design judgment

The [Learn Inference latency chapter](https://learn-inference.com/chapters/prerequisites/latency-throughput) is an interaction reference, not a visual template to clone. Atlas already has its own editorial identity and knowledge spine. The review sampled 12 Reader chapters, Atlas, Notebook and Architecture at 390 / 1440 px (30 screens), with no root horizontal overflow. Representative CH02/CH10/CH08 screens motivated showing mechanism, evidence and output before adding more explanatory cards.

This pilot changes two chapter-local areas, not the Reader navigation or canonical knowledge:

- CH10: the exact three existing scenarios, aligned illustrative request segments and textual reusable/compute/isolated states; the previous execution-path graph remains in a native disclosure and retains its real directed edges. No token count or production performance is inferred from segment count.
- CH02: a separate panel at the existing `retrieval-without-vectors` section. The primary permission/ACL lab stays intact. A frozen real experiment provides Hit@1 / Hit@5 and per-question ranks and source anchors. No new retrieval request, model call, or private input.
- Existing design tokens are reused. The two layouts use the Figure Shell, separate semantic graphical grammars, responsive container widths, standard buttons/select and accessible text states. The stale Impeccable color metadata was refreshed from the active DESIGN.md rather than replacing that design contract.

## Evidence integrity

`examples/retrieval-lab/current-169-sections.json` records the measured snapshot on commit `8eea6bc53195a727d209686fd4553d66666e2eae`, index SHA-256 `f0423a63bea8133cfd3c3f88b487050e92cf2e8166a8fb69bb5c543befbe4871`, cases SHA-256 `00589c9ee826790d103dec8ae7a87b33bd922fe77902c836e50154562721d03f`. An independent rerun on the same index reproduced every per-question rank, returned anchor and context character count exactly; runtime timings are not expected to match. The compact Reader data is generated and checked by `export_visual.py`. Hit@1 was 7/24, 7/24 and 17/24; Hit@5 was 8/24, 8/24 and 22/24. This is a 24-question development set, not held-out answer evaluation. Character counts are top-five evidence volume, not token cost.

## Validation path

- `python -m unittest discover -s examples/retrieval-lab -v` checks the retriever and projection; corruption of a recorded rank or aggregate must fail.
- `python examples/retrieval-lab/export_visual.py --check` checks projection parity and frozen query labels.
- `npm run sync-content`, `npm run test:atlas`, `npm run test:visualizations`, `npm run test:structures`, `npm run build`, `npm run publish:web` and `node web/validate.mjs` retain the generated content and deployment contract.
- New real-browser matrix in `evidence/teaching-experiments-browser.cjs`: 320/390/768/1440, zh/en and light/graphite/ink/forest, 32 combinations. All three original prefix conditions and original graph path states are exercised, both hit depths and all methods compared to the frozen rows, source disclosure checked, figure boundaries and 44px controls inspected, and component-scoped axe performed. Evidence is uploaded by the existing PR workflow; this is not site-wide accessibility certification.
- The previous Visualization V2 smoke and remaining-graphs browser regression remain available; the graph test opens the new native disclosure and keeps the original node/edge/geometry assertions.

No merge or production deployment is part of this pilot. CH08 result-first mobile, CH04 threshold curves and CH09 control-plane/cost visuals are follow-up candidates, not claimed as implemented.

## Local result on the final pilot

PASS: 10 Python retrieval/projection tests; all three static web contracts, content synchronization, TypeScript/Vite, generated artifact byte parity, and repository HTML validation. Actual browser: 32 configurations (96 prefix states, 96 preserved path-graph states, 192 method/depth comparisons including every recorded question outcome), 64 scoped axe checks with zero tagged violations; 32 legacy Visualization V2 rendered states and 240 remaining-graph scenarios with original directed-edge and geometry assertions; four production static chapter/viewport cases. Impeccable detector reported zero findings on the changed UI source. These are local results; remote PR check is separate.
