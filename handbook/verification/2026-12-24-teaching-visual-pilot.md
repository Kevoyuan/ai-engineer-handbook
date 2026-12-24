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

## Delayed portal scroll regression

CI run 51613448474 reproduced the mobile `#fig-10-r1` start-crop failure. On a
390px Reader the initial scroll placed the canonical figure at y≈60px. Releasing
a deliberately held CH10 lazy module moved it to y≈1072px (≈1013px shift).
This was a real delayed-layout problem as well as a capture race.

The correction:
- Explicit hash jumps are re-aligned when their primary or secondary portal
  actually mounts, but only until the reader deliberately takes control.
- The two pilot portal owners measure a stable downstream DOM marker immediately
  before insertion and correct only its remaining measured displacement after
  the portal commits. This keeps manually scrolled content in place without
  pulling the reader back to an old hash. No fixed timeout or scroll tolerance
  weakening substitutes for layout correction.
- The architecture and shared Figure Shell capture fixtures wait for the real
  chapter lesson mount and fonts, then keep the original viewport and heading
  assertions. CH10's semantic matrix is exempt from prose table stacking.
- `reader-late-portal-browser.cjs` deliberately withholds the lazy module
  until the original page has rendered; it checks canonical and late lab
  deep links, the secondary CH02 panel, and manual scroll preservation on
  mobile and desktop. Existing anchor, geometry, and screenshot tests remain.

Final local recheck: both Vite and the regenerated static site passed all 10
delayed-portal cases. On the reproduced CH10 path, the mobile canonical
figure stayed at y=59.67 → 59.50px and desktop y=72.36 → 72.25px. After
explicit manual scrolling, the corresponding figure positions remained
-420.33 → -420.50px and -407.64 → -407.75px (subpixel rounding only).
The original six-width architecture-ledger suite, five-width Figure Shell +
forced-colors suite and four-width Reader pagination suite passed with
screenshots. Existing risk/parameterized labs, scrollbar, teaching figure layout,
legacy Visualization V2 smoke, and new teaching-experiment matrix were rerun
against the same final source. Static HTML validation and generated output
parity passed. Remote CI is a separate check.
