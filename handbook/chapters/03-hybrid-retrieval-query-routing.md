# Chapter 03 · 混合检索与 Query Routing
## Hybrid Retrieval and Query Routing

> Canonical semantic chapter. Includes conversational retrieval control that previously lived in a separate supplement.

企业搜索通常需要 Exact + BM25 + Dense + Metadata，再按关系型任务选择性接入 Graph / SQL / Tool。真正的工程问题不是“支持多少种检索”，而是**当前请求需要什么证据路径**。

## 3.1 Hybrid Retrieval Pipeline

推荐把系统拆成五层：

```text
1. Index / Field Layer
   Exact / Keyword · BM25 · Dense · Optional Graph

2. Query Analysis
   query_type · domain · entities · identifiers
   time_scope · risk · required_evidence

3. Authorization / Metadata Filter
   Identity → Tenant / Role / ACL → Authorized Candidate Space

4. Candidate Fusion and Reranking
   RRF / fusion → Cross-Encoder or LLM Reranker

5. Evidence + Answer Evaluation
   retrieval metrics + E2E metrics
```

不同 Retriever 的 raw scores 通常不在同一标尺上。不要直接把 BM25 score 与 cosine similarity 相加。

### RRF

Reciprocal Rank Fusion 只依赖名次：

```text
RRF(d) = Σ 1 / (k + rank_i(d))
```

`rank_i(d)` 从 1 开始；文档没有出现在某一路结果中，该路贡献为 0。`k` 是平滑常数，不是 Top-K；`k=60` 是常见默认值，不是标准答案，应连同每路候选窗口在自己的评测集上验证。

RRF 解决的是**候选融合**，不是最终相关性证明。融合后仍可能需要 Cross-Encoder / LLM Reranker 与 Evidence Validation。

### 3.1.1 Rerank：机制、分数与证据边界

Reranking 是对候选重新排序的阶段，**不等于某一种模型架构**。Cross-Encoder 是常见实现，也可以使用其他学习排序模型或 LLM reranker。

| 实现 | 输入与可复用计算 | 工程取舍 |
|---|---|---|
| Dense Bi-Encoder | Query 和文档独立编码；文档表示可离线索引 | 适合扩大候选集；独立编码不代表只能判断主题、完全不能学习相关性 |
| Cross-Encoder reranker | 联合处理 Query–passage pair，输出匹配分数 | 能利用联合交互；常规实现不能用独立文档向量相似度替代成对前向计算 |
| LLM reranker | 按任务提示对候选打分或排序 | 还需约束输入长度、顺序偏差、格式、成本与候选中的指令注入 |

`[CLS] query [SEP] passage [SEP]` 是 BERT 类输入的示意，不能当作所有 reranker 的固定协议。Cross-Encoder 常用于有限候选的精排；具体收益仍受模型、语言、训练分布、截断和业务数据影响。小候选库可直接成对评分，是否分两阶段取决于规模与延迟预算，并非“企业 RAG 必须重排”。

**Relevance score ≠ calibrated answer probability.** 模型可以输出 raw logits，应用也可能再做 sigmoid 映射到 0～1。例如 BGE reranker 的 `normalize=True` 才显式应用该映射；数值落在 0～1 不证明它是“这段内容能回答问题的真实概率”，也不能直接跨模型复用阈值。重排后的第一名仍可能缺少答案、版本错误或没有访问权限；证据充分性与拒答策略由 Chapter 04 负责。

### 3.1.2 如何决定是否重排

以下是本手册的工程评测建议，不是模型性能承诺：

1. 在相同授权候选集上比较不重排与重排，先测 answer-bearing Recall@K，再测 MRR / NDCG、答案正确率、拒答质量及 P95 / 每次成功请求成本。候选中没有的证据，reranker 无法补回。
2. 分别配置 `K_retrieve`、`K_rerank` 和最终 token budget；Top20～50 → Top3～5 只能作为实验配置，不能照抄为标准容量。长片段需检查 query / passage 的截断策略。
3. 归一化加权融合需要评估归一化方法、权重与数据漂移；也可沿用上面的 RRF，不能说“混合检索只能先归一化”。
4. 去重、来源多样性与子问题覆盖应显式实现；按相关性排序本身不保证去重、减少幻觉或解决长上下文的位置偏差。
5. 定义精排超时/失败后的策略：返回已有候选、缩小范围或澄清/拒答，取决于业务风险；任何降级都不得跳过授权和证据校验。

把动态排序后的证据放在稳定指令之后，仍可能复用此前未变的 cacheable prefix；不要为了提高缓存命中冻结错误的证据顺序。Prompt 布局与缓存边界见 Chapter 07 §7.13.3。

**核对于 2026-10-20：** [Sentence Transformers: Cross-Encoder](https://www.sbert.net/examples/cross_encoder/applications/README.html)、[Retrieve & Re-Rank](https://www.sbert.net/examples/sentence_transformer/applications/retrieve_rerank/README.html)、[BGE reranker model card](https://huggingface.co/BAAI/bge-reranker-v2-m3)。原始笔记未附作者、发布链接或实验记录；“二面必考”“国内最多”与毫秒级全库查询等宣传性结论未采纳。处理与来源边界见 [本轮记录](../verification/2026-10-20-inbox-rerank-context.md)。

## 3.2 Query Routing：先判断证据形状

Router 的职责包括：选择数据源、选择检索方式、决定是否并行、决定是否需要工具、决定信息不足时澄清还是停止。

| Query 形状 | 首选路径 |
|---|---|
| 精确 ID / 标识符 | Exact Field / DB / Term Query |
| 术语 / 关键词 | BM25 + Metadata |
| 语义 / 流程问法 | Dense + BM25 fallback / Hybrid |
| 数值聚合 | SQL / OLAP / Analytics Tool |
| 关系 / 多跳 | Graph / DB / Tool + source evidence |
| 同时含 ID 与原因描述 | Exact + BM25 / Dense 组合 |
| 信息不足 | Clarify |
| 非知识库闲聊 | No Retrieval |

Router 可以按四层能力组织：

```text
Layer 1  No Retrieval
Layer 2  Deterministic Retrieval: Exact / DB / SQL / Metadata
Layer 3  Knowledge Retrieval: BM25 / Dense / Graph
Layer 4  Hybrid / Composed: multi-retriever / RRF / reranker / tool chain
```

完整执行链：

```text
User Query
→ Query Analyzer
→ Authorization + Capability Check
→ Route Plan
→ Retriever / Tool Execution
→ Fusion + Reranking (when needed)
→ Evidence Sufficiency + Answer Policy
```

> **Use the cheapest reliable route first, and expand retrieval only when the query or uncertainty requires it.**

## 3.3 Router 演进：不要一开始就用最复杂模型

合理路径通常是：

```text
Deterministic Parsing
→ Rule-based Routing
→ Lightweight Learned Router
→ LLM Fallback for ambiguous long tail
→ Feedback-driven improvement
```

先统计真实 Query 分布，再让规则覆盖高频、低歧义场景；小模型处理可学习的边界；LLM 只接低置信、长尾、组合意图。日志与人工纠错持续构成训练集。

“规则覆盖 80%”“规则超过 20 条再升级”等只能是经验启发，不是通用标准。

Embedding / small-model Router 的优势是低延迟、成本稳定、适合固定意图集；弱点是组合意图与新领域。LLM Router 的优势是 zero-shot、长尾和复杂约束，代价是更高延迟/成本，而且输出仍需 Schema Validation、Capability Check 与 Authorization。

## 3.4 多路并行不是默认答案

“所有路径都走一遍”通常不是路由，而是放弃路由决策。只有 Query 同时有 ID 和自然语言原因、Router 置信度低且风险允许扩大 Recall、离线调查明确以 Recall 为先、建立评测基线、或单一 Retriever 有已知盲区时，才更合理。

并行时必须同时约束 concurrency、timeout、permission filtering、dedup / fusion、degradation path 和 cost budget。

## 3.5 路由失败与恢复

```text
Primary Route
→ no trustworthy candidates
→ Query Rewrite / Alias Expansion
→ Secondary Route
→ Hybrid Retrieval
→ Clarify / Refuse / Escalate
```

不要把所有失败统称为 Router 错误：

- `routing_failure`：选错数据路径；
- `retrieval_failure`：路径正确但没有召回有用证据；
- `data_failure`：数据缺失、过期或没有权限；
- `generation_failure`：证据正确但答案生成错误。

Router 评估除了 Top-1 / Top-K Accuracy，还应看 No-route / Clarify Accuracy、Identifier Extraction Accuracy、Per-route Recall@K / NDCG、Oracle-route Gap / Route Regret、E2E Answer Correctness、Task Success、Fallback Rate、Latency P50/P95、Cost/query 与 Unauthorized Route Rate。

Cache Key 至少应包含：

```text
normalized_query
user / tenant / role
router_version
capability_registry_version
index_version
knowledge_snapshot
permission / ACL policy version
```

知识库、能力注册表或权限变化后，应按版本/事件使相关缓存失效；TTL 只能界定陈旧窗口，不能代替权限撤销后的重新授权。

## 3.6 Retrieval Budget ≠ Context Budget

“召回 20 个文档但 Context 放不下”不能只靠降低 TopK 解决。至少分三个独立预算：召回广度、精排候选、最终上下文容量。

```text
Authorized Candidate Space (server-enforced tenant / ACL)
→ Broad Retrieval (K_retrieve, protect recall)
→ Authorization Recheck / Metadata Filter + Dedup
→ Rerank (K_rerank, improve precision)
→ Coverage Selection (diversity / MMR / sub-question coverage)
→ Context Packing (K_context, explicit token budget)
```

召回的目标是避免漏证据；Context 的目标是把最有用、覆盖最完整的证据在 Token 预算内交给模型。两者不应混成一个 TopK 参数。

## 3.7 Conversational Retrieval Control：先恢复可检索语义

多轮 RAG 的关键问题不是“要不要把历史对话全部放进 Prompt”，而是：**当前用户输入是否包含足够、正确、未过期的检索语义。**

用户经常只说：

```text
它怎么样？
这个还能申请吗？
第二条呢？
那刚才那个部门呢？
```

这些表达对人类可以依赖会话理解，但对 Retriever 往往是不完整 Query。直接用于 BM25 / Dense Retrieval，容易产生空召回、错误实体召回或噪声。

因此在 Retrieval 之前增加 Conversational Retrieval Control Layer：

```text
Current User Turn
      +
Conversation State
      ↓
Topic / Correction Check
      ↓
Referent Resolution
      ↓
Standalone Retrieval Query
      ↓
Query Routing
      ↓
Retriever / Hybrid Route
      ↓
Entity / Constraint Validation
      ↓
Evidence
```

> **Conversation history is not retrieval state. Convert conversation into explicit retrieval state before searching.**

### Five common failure modes

1. `referent_resolution_failure`：pronoun、ellipsis、ordinal reference 指错对象；
2. `rewrite_constraint_loss`：改写漏掉时间、部门、版本、产品等关键约束；
3. `state_staleness`：用户纠正前提或切换话题后旧实体继续生效；
4. `context_pollution`：全量历史带来无关上下文、冲突前提和注意力负担；
5. `evidence_entity_mismatch`：Query 已消解，但召回证据仍属于错误实体或版本。

成本方面，对话变长通常会增加 token / latency 风险，但不能把“轮次”直接当成固定线性成本公式。实际成本取决于 history length、prompt caching、模型调用次数、rewrite policy、retrieval strategy 与 context compression。

> **Conversation length is a cost driver, not a universal linear cost law.**

## 3.8 Structured conversational state

不要让 Retriever 承担“理解整段会话”的责任。会话文本是 observation；结构化 State 才是下一轮执行输入。

可维护：

```text
topic_domain
current_intent
confirmed_entities
active_product
active_department
policy_type
time_scope
ordinal_reference_set
user_corrections
conversation_constraints
```

每轮更像：

```text
state = reduce(previous_state, new_turn)

ADD
UPDATE
CONFIRM
INVALIDATE
CLEAR
```

而不是：

```text
history.append(message)
```

### Referential resolution

例如：

```text
State:
active_product = "Enterprise Plus"
current_policy = "refund policy"

User:
“它的第二条呢？”

Resolved intent:
product = "Enterprise Plus"
policy = "refund policy"
ordinal = 2

Standalone retrieval query:
“Enterprise Plus refund policy second clause”
```

这个 Standalone Query 是 **retrieval representation**，不是对用户原话的永久替代，也不一定展示给用户。

Query Rewrite 优先输入：

```text
current turn
+ active topic
+ confirmed entities
+ unresolved references
+ recent relevant turns
```

而不是所有历史消息。

> **Rewrite from relevant state, not from raw history volume.**

## 3.9 Topic switch / correction handling

Topic detection 的目的不是给聊天分类，而是决定哪些旧状态仍然有效：

```text
New Turn
↓
Same topic?
├─ Yes → retain compatible state
└─ No  → invalidate topic-scoped state
```

| State type | Topic switch 后 |
|---|---|
| user identity / tenant / permissions | 从可信身份上下文保留身份关联；每次访问仍按当前权限重新校验 |
| stable profile preference | usually retain |
| current product / document / policy | clear or re-resolve |
| ordinal reference | clear |
| recent local constraints | revalidate |
| corrected fact | replace old value |

因此换题时不应该“清空所有 Memory”。应清理 topic-scoped working state，而不是跨会话 Profile / Authorization State。

## 3.10 Context pruning and evidence-side validation

Context Builder 至少区分：

```text
Structured State
Recent Relevant Turns
Retrieved Evidence
Answer Instructions
Current User Turn
```

压缩质量不应只看删掉多少 Token，而应看保留了多少 decision-relevant information。

候选返回后继续检查：

```text
entity match
product / department match
policy / document type match
time / version match
ordinal / section match
authorization / tenant match
```

字段结构化时优先 deterministic metadata/schema check；非结构化语义再使用 reranker feature 或 LLM verifier。

> **Referent resolution fixes the query side; entity validation protects the evidence side.**

## 3.11 Full conversational RAG loop

授权由可信服务在检索前限定候选域，返回结果进入重排前再验证。参考 [Azure AI Search document-level access](https://learn.microsoft.com/en-us/azure/search/search-document-level-access-overview)；并非模型自行猜测权限。

```text
User Turn
→ Conversation State Reducer
→ Topic / Correction Detection
→ Referent Resolution
→ Standalone Retrieval Query
→ Trusted identity / Authorization + Capability Check
→ Query Router
→ Authorized Exact / BM25 / Dense / Hybrid / Tool
→ Authorization Recheck / Dedup
→ Rerank
→ Entity + Constraint Validation
→ Evidence Sufficiency
→ Context Packing
→ Answer
→ State Update
```

Referent Resolution 与 Query Router 不是替代关系：前者先恢复可路由、可检索的语义；后者再决定走哪条证据路径。

## 3.12 Multi-turn evaluation

除了普通 Recall@K / NDCG，应建立 multi-turn conversational retrieval set：

```text
conversation history
current user turn
expected referent
expected standalone-query semantics
expected target entity / document
expected evidence
```

重点 slice：pronoun reference、ordinal reference、ellipsis、entity correction、topic switch、multiple candidate referents、long conversation、cross-turn constraint retention。

可测：

```text
Referent Accuracy
Entity Resolution Accuracy
Standalone Query Constraint Recall
Target-document Recall@K
Entity-mismatch Rate
Topic-switch State Leakage Rate
E2E Answer Correctness
Latency / Cost per turn
```

> **Evaluate the rewritten retrieval intent, not only the final answer.**

## 3.13 Latency trade-off

指代消解不意味着每轮必须额外调用大模型：

```text
No ambiguous reference
→ skip rewrite

Simple explicit referent
→ deterministic state substitution

Ambiguous referent
→ lightweight resolver

Complex / conflicting history
→ LLM resolver
```

极低延迟场景可以限制 conversation horizon、维护 compact state、缓存 stable entity state，并只在检测到 pronoun / ellipsis / ambiguity 时触发 rewrite。

## Canonical rules

> **Do not retrieve with an incomplete conversational query if the missing referent can be resolved first.**

> **Conversation history is raw evidence; structured conversational state is operational context.**

> **Bad rewrite creates bad candidate space; reranking cannot recover evidence that was never retrieved.**

> **Topic changes invalidate topic-scoped state, not every form of memory.**

> **Use the cheapest reliable route first.**


## Verification boundary · 2026-09-28

RRF 的 rank 从 1 开始，缺席结果贡献 0，k 不是 Top-K。检索广度预算始终在授权范围内；权限变化后缓存需失效或重新授权。会话状态与路由分层是本手册的设计建议。

核对依据：[Elastic RRF](https://www.elastic.co/docs/reference/elasticsearch/rest-apis/reciprocal-rank-fusion)。完整范围、逐节结论与未验证项见 [本次审计](../verification/2026-09-28.md)。


## 3.14 FDE Query Rewriting, Expansion and HyDE (Q44)

> **Source boundary (2026-10-08):** Original FDE-style prompt. “HyDE” below follows the original research paper [Precise Zero-Shot Dense Retrieval without Relevance Labels](https://arxiv.org/abs/2212.10496), not a paid FDEInterviews solution. No retrieval benchmark was run here.

### Q44 · Query Rewrite、Multi-query Expansion 和 HyDE 什么时候会帮倒忙？

| Route | What is produced | Useful when | Concrete failure |
|---|---|---|---|
| Rewrite | one clarified search query preserving entity intent | conversation ellipsis, pronoun resolution | changes order ID, tenant, negation or timestamp |
| Expansion | multiple alternative queries | vocabulary mismatch or product aliases | cost/candidate noise rises; bad expansions outvote exact matches |
| HyDE | hypothetical answer/passage text **for embedding and corpus retrieval** | zero-shot dense search with weak query/doc distribution fit | fabricated details can steer to irrelevant source neighbors |
| No rewrite / exact | immutable identifier lookup | order number, case ID, legal provision | false semantic “near match” replaces exact record |

**Correct HyDE pipeline**: original question → generator drafts hypothetical document → encode hypothetical document → retrieve real corpus documents → re-rank and cite **real documents only**. The generated hypothetical document **is not evidence**, and may contain false claims. The original HyDE paper explicitly treats it as hypothetical and retrieves actual passages after embedding. Nothing in this pipeline grants the generated text authority.

```text
Question "What carrier rule applies to order 42?"
  → protect exact entities: order_id=42, trusted tenant
  → structured SQL route for order facts
  → rewrite text POLICY query only, preserve constraints
  → optional HyDE query representation
  → authorized retrieval from *actual* policy corpus
  → grounded answer / abstain
```

**Evaluation**: freeze query IDs and tenant rights; split exact-ID, conversational, policy-rewrite, negation and “no authorized answer” slices. Compare answer-bearing document Recall@k, changes to protected entity slots, permission leakage, rewriter hallucination and p95/cost. A rewrite that retrieves a plausible but wrong customer document is worse than no rewrite.

**Source:** [HyDE original paper](https://arxiv.org/abs/2212.10496); [Azure vector filters](https://learn.microsoft.com/en-us/azure/search/vector-search-filters) for engine-specific filter order. CH02 owns index permissions and embeddings; CH07 owns conversation state and protected memory.

## 3.15 按需 Agentic Retrieval：低成本召回与有界补检

先判断证据形状与访问范围，再选最简单的检索路径。固定 ID 走精确索引，普通知识问答可先用关键词或混合检索。高频固定意图可用规则或小模型，开放复杂意图才交给 LLM；是否值得增加路由层取决于真实任务的准确率、成本与尾延迟。

查询扩展不是每次都必需。首轮证据不足、歧义或冲突时再进行改写/别名搜索、补检或重排；保留原始问题、实体 ID、否定、时间和授权约束。设定检索轮次、候选数、时间与上下文预算；无充分证据则澄清或拒答。

评估必须区分检索命中、答案正确与来源引用。固定语料、查询集和相关性标注，比较 Hit@K、MRR、真实 Recall@K（需要完整相关性标注）、P95、候选上下文量与索引成本。后续用同一个生成模型比较答案准确率、出处、实际 Token 与每成功任务成本。不得用交互模拟的路径覆盖率冒充真实检索效果。

**Source boundary:** 以上为 Handbook 工程综合与设计建议；厂商资料用于说明已公开机制，不是本项目实测或通用性能保证。

- [Anthropic: Building effective AI agents](https://www.anthropic.com/research/building-effective-agents)
- [OpenAI API: File search](https://developers.openai.com/api/docs/guides/tools-file-search)

## 2026-12-24 primary-source review · verified corrections and scope

### §3.1–3.5 融合、重排与路由

RRF 的 k、重排分数含义必须经本地数据评估。未授权候选进入 rerank 是授权失败而不是排序问题。缓存按用途绑定实际查询、有效权限、版本和必要时间条件。

- [cormack.uwaterloo.ca — cormacksigir09-rrf.pdf](https://cormack.uwaterloo.ca/cormack/cormacksigir09-rrf.pdf)
- [sbert.net — usage.html](https://sbert.net/docs/cross_encoder/usage/usage.html)
- [datatracker.ietf.org — rfc9111#section-3.5](https://datatracker.ietf.org/doc/html/rfc9111#section-3.5)

### §3.7–3.14 对话与改写

补齐可信授权及检索后复核，不用改写或 HyDE 虚构内容作为证据；独立评估多轮指代恢复与召回。

- [learn.microsoft.com — search-document-level-access-overview](https://learn.microsoft.com/en-us/azure/search/search-document-level-access-overview)
- [arxiv.org — 2005.11723](https://arxiv.org/abs/2005.11723)
- [arxiv.org — 2003.13624](https://arxiv.org/abs/2003.13624)
- [arxiv.org — 2212.10496](https://arxiv.org/abs/2212.10496)

**Audit boundary:** 全章阅读/结构审阅与重点事实一手核对，非每项主张、所有旧引用或独立性能实验的认证。见 [全书核验记录](../verification/2026-12-24-primary-source-audit.md)。
