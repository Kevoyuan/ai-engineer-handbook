# 全书一手来源复核 · 2026-12-24

## Scope and evidence standard

Baseline: `c4f039b4a88d0f287b8ea8914debd530c5030a69` (main, 2026-11-08). The prior local retrieval-lab and four-chapter update is restored as the immediate parent, not merged or published. Six independent reviewers covered all 13 canonical chapters (CH00–12), reading the chapters or scanning their complete structure and major technical claims in bounded ranges. The maintainer implemented targeted corrections using official protocol specifications, product docs/changelogs, upstream source and original research; every public chapter receives a bilingual dated evidence note with source links. These records are **full chapter pass with targeted primary-source verification**, not certification that each sentence, old external link, numerical benchmark, or supplier API has been independently tested. A source may change after the review date. The exact current vendor version and customer permissions must be checked before execution.

## Correction ledger

| Canonical owner | Material corrections | Evidence and limits |
|---|---|---|
| CH00 | Expand map 01–12; distinguish core statelessness from app state and opt-in extension; pre-action authorization | MCP revision, NIST guidance; architecture is Handbook synthesis |
| CH01 | Self-serve fine-tuning retired 12/15; model-specific sampling and cache instructions; strict output failure conditions; finite nonempty logsumexp; Persistent Reasoning beta | OpenAI docs/changelog, SciPy, original research; no provider inference performed |
| CH02 | Cypher scope all path nodes and edges (result filter, not traversal ACL); term match, filter override and temporal boundary | Neo4j, Microsoft, Elastic, primary retrieval papers; no live graph or search service |
| CH03 | Restore explicit authorization before search and before reranking; RRF/HyDE source boundaries; cache keys | Protocol/vendor docs, original retrieval and conversation papers; previous lab remains local lexical comparison |
| CH04 | Partial answer coverage/risk definitions, validation/test separation, attribution not identical to correctness | Selective QA and ALCE original papers; gates are proposed design |
| CH05 | Mixed PDF visual processing optional according to task; provenance, citation/evidence and tool boundaries | Docling/ColPali/ALCE, vendor docs; no OCR model benchmark |
| CH06 | Jev Box and LTSafe, Decisions API GA, MCP 2026-07-28 optional Tasks/Skills, SDK conversation filter limits | TypeSafe, OpenAI, MCP/Skills specification; no live API requests |
| CH07 | Letta MemFS evolution, Mem0 add-only automatic extraction, OKF v0.3; separate validity and retention deadlines, avoid universal authority rank/tombstone | Official vendor docs, OKF spec, GDPR as governance reference—not legal opinion |
| CH08 | Historical DeepSeek team and mailbox semantics, Pi fuzzy match, handoff-layer count; LangGraph replay, outcomes evaluator, cancellation, Performance Factory | Upstream runtime docs, official OpenAI articles; no vendor runtime test |
| CH09 | Cost sums including initial and retry attempts; unknown feedback not negative; Recall@K scope; repeated experiments; fine-tuning status | OpenTelemetry, LangSmith, Harness² source, OpenAI; source-reported study results not independent replication |
| CH10 | Retry amplification 27 vs 64, Stripe v1/v2, cache and serving timing boundary, sandbox OS, speculative distribution | AWS/Stripe/vLLM/Firecracker/primary papers; no GPU or payments experiment; legal and product-specific details not exhaustively audited |
| CH11 | Legacy vs automatic CDF, row filter vs other ABAC policies, Feature Views GA, event-time vs known-time/checkpoint replay | Databricks/Delta/Spark docs; no actual workspace tested |
| CH12 | Historical 167 vs live 201 curriculum, PR #70 merged (not deployment proof), cost zero-success denominator, walking skeleton boundary/CDF | First-party site, GitHub PR, AWS/OpenAI/SRE references; new 34 net topics not audited |

## Follow-up and source status

- Each chapter’s dated primary-source section maps topic groups to direct original links. Canonical chapters remain the only technical authority; registered Reader fragments are derivative bilingual content.
- Important numerical claims use explicit assumptions or vendor-reported labels. No universal conclusions about provider performance, tool behavior, safety, legal status, or correctness are implied.
- Unchecked areas: every historic blog/social-media source, every SDK/edition/deployment approval combination, private paid curricula, inaccessible/licensed source content, all benchmark/calibration results, and every example integration under live credentials. Review these as separately scoped claims when used.
- The 201-item FDE curriculum should receive a new versioned crosswalk and held-out verification; do not silently relabel the historical 167-topic data.
- Code/Reader consistency checks and example tests are separate from prose factual evidence. Do not treat successful builds as proof of knowledge correctness.

## Executable correction

`examples/fde-order-copilot` previously sorted ISO timestamp text using SQLite collation. Both `Z` and `+00:00` spellings and varying fractional precision are accepted by the parser, so text order can differ from chronological order. A new mixed-precision UTC negative test reproduced the failure; sorting authorized rows by parsed UTC instant, then source/event ID, fixes it. This proves local fixture behavior, not a production database guarantee.

## Verification result

- 13 canonical chapters, baseline 18,445 lines; 75 source URLs newly present compared with baseline (including official specs/peer-reviewed papers and upstream source; not all are newly published). Dated evidence notes contain 90 distinct referenced URLs.
- 7 retrieval tests, 27 FDE interview-engineering tests, 13 order-copilot tests (including the reproduced timestamp failure and fix), 7 GBrain source-export tests passed.
- 12 bilingual evidence sections generated, 169 unique search anchors; preview and deployment content identical. Build, Atlas, visualization and structure contracts passed. Same 24 development questions retain Hit@5 and MRR@5 on the new index; not a new held-out score.
- Real browser and live provider tests not run to completion; previous browser download was blocked. No remote push/deployment.
