# Mobile reading density / 2026-12-27

User feedback: excess mobile whitespace on the deployed Atlas. Baseline: production main `ee83de9`. This is a presentation-only change; canonical bilingual knowledge, navigation, lab controls and source citations have not changed.

## Evidence and remedy

- Chromium 390 × 844 phone viewport, Chinese/light, same chapter payloads: all 12 rendered canonical article heights total 377,667 CSS px before and 355,929 after (−5.76%, ~26 viewport heights). Each chapter is smaller by 4.9–7.5%; these are rendered heights for this comparison, not a reading-time claim.
- Home knowledge spine starts at 558 px before and 440 px after in the same viewport (−118 px). More of the knowledge directory appears above the fold.
- Previously mobile topology graphs inherited authored empty bands. Apply one monotone y mapping across nodes and connectors on graph widths <480 px, preserving authored node height and label/annotation space. Representative default stages: CH01 context 818→646 px; CH07 memory 1120→990 px; CH08 local loop 760→550 px; CH12 FDE 930→773 px. Desktop authored coordinates unchanged. Actual node spacing with annotations may exceed 32px by the label height, intentionally.
- Reduce section/title margins and ordinary nested panel padding at phone widths. Preserve existing readable body font, at least 44px interactive action targets, route/hash navigation, and stable state height rules.

## Verification

- New `evidence/mobile-density-browser.cjs` passed five configurations (320 ZH light, 390 ZH light, 390 EN dark, 430 EN light, 1440 EN dark), covering actual home, default graph geometry, node heights, headings, prose and controls. Added to CI.
- Existing CH03/04/06/08/10 graph checks: 240 scenarios across 4 widths × 2 locales × 2 themes, 10 screenshot/axe scopes.
- Existing concept Atlas: 208 scenario checks, 8 screenshot/axe scopes; structural CH05/09/12: 144 scenario assertions, 6 screenshot/axe scopes; visual figure layouts at six widths.
- Deprecated standalone `reader-direct-actions.cjs` expects mobile GitHub link in the toolbar, contrary to current DESIGN.md; reproduces on already deployed main, not a new regression. Current CI uses `reader-pagination-browser.cjs` which checks the More menu.
- Current Reader pagination, 16 delayed mount/focus cases, parameterized CH03/08, architecture ledgers, Figure Shell (including forced colors), CH04 risk lab, 32 teaching experiment configurations, and Multi-Agent Runtime playback/state checks passed against Vite dev. The final density browser check verifies prose line-height 1.65–1.75, unchanged font size floor, 44px chapter actions and desktop graph dimensions.
- Canonical sync, TypeScript/Vite build, Atlas/visualization/structure contracts and regenerated `web/site` validator passed (13 modules, 12 chapters, 77 supplements, 169 searchable sections; no broken local references or duplicate IDs).
