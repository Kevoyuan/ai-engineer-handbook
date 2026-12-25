# Seven-dimension Agent evaluation platform — 2026-12-25

## Evidence and scope

The user's seven-part interview outline is synthesized into CH09 §9.7.1, rather than duplicated as a new independent chapter. Checked primary sources: [OpenAI agent workflows](https://developers.openai.com/api/docs/guides/agent-evals) and [evaluation best practices](https://developers.openai.com/api/docs/guides/evaluation-best-practices) for outcome/intermediate checks and grader calibration; [Stanford IR](https://nlp.stanford.edu/IR-book/html/htmledition/evaluation-of-unranked-retrieval-sets-1.html) for precision/recall definitions; [ToolSandbox](https://arxiv.org/abs/2408.04682) for stateful and intermediate/final milestones; [OWASP ASI02](https://genai.owasp.org/agentic-applications-2026/asi02-tool-misuse-and-exploitation/) for enforced tool boundaries; [TraceDance](https://arxiv.org/html/2609.33295v1) for decision-point regression assets. Seven dimensions are editorial synthesis, not a purported universal standard or benchmark result.

Corrections: Recall@K vs Hit@K, faithfulness vs factual truth, multiple valid trajectories, repeat runs instead of assuming sampling determinism, aggregate attempt cost per success, observable redacted traces rather than hidden reasoning, risk gates separate from averages. The matrix contains a bilingual 1-minute answer, four follow-ups, and six primary reference links.

## Integration and verification

- Canonical Markdown maps to `#agent-eval-seven-dimensions` inside existing Reader `section-4`; 169 searchable sections and the existing evaluation flywheel `section-6` preserved. Generated JSON/search and published files match the built content.
- Visual review exposed an existing responsive table bug: counting only `td` when the body has `th scope=row` mislabeled every following mobile field. Reader now counts actual row cells (including colspan); narrow row headers use the existing stacked-title treatment. The new matrix's desktop key column wraps at word boundaries.
- Local content sync, Atlas, visualization and structure validators, typecheck/build, generated static site, and diff checks passed. New matrix 16/16 and existing TraceDance 16/16 browser cases passed across 320/390/768/1440, zh/en, light/dark, including scoped WCAG checks, labels, geometry, localization, search and anchor checks. Representative desktop/mobile screenshots visually inspected. Full remote regression is pending at commit time.
