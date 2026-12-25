# CH09 evaluation visual polish — 2026-12-25

Base: merged main `4d873eb63addd73fd462e3ecc18f2528c2bd6b64`. Scope: the two most recent CH09 references, preserving the existing Atlas shell and technical meaning.

- Removed redundant plate labels and nested table frames; kept row/column semantics, all bilingual strings and citations. Mobile reference records use hairline separation rather than nested cards.
- TraceDance uses explicit directional chevrons, horizontal/vertical layout at the actual figure width, and proportional 0–100% bars (67.9%, 33.5%, 28.9%, 8.1%) beside the unchanged textual data. Bars are decorative and hidden from assistive technology; the text remains authoritative. No new scores or statistical claims.
- Scoped CSS to the two references; updated the design contract. Canonical Markdown unchanged.
- Inspected before and after rendered desktop/mobile screenshots. Built and regenerated the site, validated Atlas/visualization/structure contracts and the website HTML. All 32 chapter-specific Chromium combinations (320/390/768/1440, zh/en, light/graphite) passed geometry, accessible semantics, axe and console checks. Added assertions for actual chart proportions and the three connectors.
- Additional 24 component checks across 390/1152/1728, zh/en, ink/forest passed geometry and scoped axe checks. Not a complete cross-browser or physical-device certification.
- Exact bilingual-span and citation preservation verified in both source sections; generated CH09 and search payloads are byte-identical to deployment artifacts. No push or deployment performed in this local polish pass.
