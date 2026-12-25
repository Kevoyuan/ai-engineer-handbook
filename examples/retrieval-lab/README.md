# Real retrieval lab (offline)

The Atlas is an engineering knowledge base and a retrieval evaluation corpus. This lab executes retrieval, unlike the CH03 route-budget teaching simulator. It has no dependencies, API keys, model calls, writes to canonical content or hosted service.

## Run

From the repository root, using Python 3.10+:

```bash
python examples/retrieval-lab/retrieval.py search 'How are expired policies handled?' -k 5
python examples/retrieval-lab/retrieval.py search '跨会话约束' --lang zh --method bm25
python examples/retrieval-lab/retrieval.py read '#read/02-enterprise-retrieval/rag-temporal-validity-title'
python examples/retrieval-lab/retrieval.py bench --out /tmp/atlas-retrieval.json
python -m unittest discover -s examples/retrieval-lab -v
```

Search and read expose stable Reader section identifiers, making these commands usable as read-only tools for an external agent. Results point to derived Atlas excerpts, not a second canonical source. Follow the Reader link and verify the underlying canonical chapter and original sources for factual claims.

## Baseline before the knowledge update

Frozen snapshot: `c4f039b4a88d0f287b8ea8914debd530c5030a69`, 153 indexed Reader sections (both languages); 24 hand-labeled development questions, 7 English literal examples, natural-language paraphrases and Chinese questions. Each label names at least one known relevant section; it is **not** exhaustive relevance annotation or a held-out test. The query set was created before executing rankings. No automatic query rewriting, synonym tuning or model was used.

| Method | Hit@1 | Hit@5 | MRR@5 | Mean retrieved characters |
|---|---:|---:|---:|---:|
| Literal scan (grep-like, Python) | 7/24 | 8/24 | 0.306 | 2,782 |
| Current Atlas section-ranker port | 7/24 | 8/24 | 0.313 | 2,879 |
| Inverted index BM25 | 17/24 | 22/24 | 0.800 | 13,230 |

See `baseline-c4f039b.json` for measured warm-query median/P95, hashes and per-query results. The scan emulates case-insensitive fixed-string grep in Python, **not** native ripgrep throughput. The Atlas ranker mirrors `scoreSearchEntry` in `src/main.tsx` and excludes the separate Concept result list. BM25 uses fixed k1=1.2, b=0.75, Latin terms and overlapping CJK bigrams on the same bilingual records. Index build is measured separately; it is an in-memory implementation, not a production database. Latencies exclude the UI, network, model and rendering. Context characters are only an evidence-volume proxy, not provider tokens or cost. Sparse retrieval returned fewer results than BM25; compare answer quality and context budget before choosing a system.

Reproduce the exact previous snapshot independently of subsequent handbook changes (requires the original Git commit in local history):

```bash
git show c4f039b4a88d0f287b8ea8914debd530c5030a69:preview/handbook-custom/public/content/search-index.json > /tmp/atlas-baseline-index.json
python examples/retrieval-lab/retrieval.py --index /tmp/atlas-baseline-index.json bench
```

## Next experiment, not yet measured

1. Freeze independent held-out questions, including multiple required sources, ambiguous requests, stale/changed facts, and unanswerable questions. Annotate evidence spans and relevance exhaustively where recall is required.
2. Add a pinned genuine embedding model and vector retrieval (record ID, dimensions, preprocessing, index size/build time). Compare identical query/corpus snapshots and top-k, then hybrid with rank fusion. Do not treat unvalidated semantic scores as answer confidence.
3. Evaluate a reviewable LLM Wiki projection of the same source revision, with explicit original links and stale/conflict tests. Count synthesis, refresh and human review costs separately from query costs. Never compare a richer wiki corpus to a weaker baseline without documenting the difference.
4. Use the same generator, context budget, model parameters and repeat count for the answer-level experiment. Measure citation support, correctness, abstention, billed tokens, latency and cost per successful task, including failures. Agent query expansion is another condition, not a hidden default.
5. Scale with a real, authorized corpus and report query/update workload, index build and memory. This 153-section development set does not establish performance on 10,000 documents.

After adding the four new chapter sections, the same fixed 24 questions were rerun on 157 indexed sections (`current-157-sections.json`). Hit@1, Hit@5 and MRR@5 remained unchanged for all three methods; this is a regression check on the development questions, not evidence that the new material improved search quality. Queries targeting new sections require separately labeled held-out evaluation.

### Frozen Reader visualization (2026-12-24)

The measured snapshot `current-169-sections.json` used the 169-section search
index at commit `8eea6bc53195a727d209686fd4553d66666e2eae` and the same 24
development questions. It is not a held-out evaluation or a live query service.
Hit@1: literal scan 7/24, Atlas ranker 7/24, BM25 17/24.
Hit@5: 8/24, 8/24, and 22/24. The Reader panel in CH02 uses the recorded
per-question ranks, top-five returned anchors and character counts.

`python examples/retrieval-lab/export_visual.py --check` validates the snapshot
against the case labels and checks that the Reader's generated JSON projection
is unchanged. After a new measured run, update the snapshot and commit identity
deliberately, then regenerate with `python examples/retrieval-lab/export_visual.py`.
Do not overwrite results simply because the live corpus changes; the displayed
index hash and date identify the frozen measurement. Character counts are not
model token costs, and hit depth is not answer correctness.
