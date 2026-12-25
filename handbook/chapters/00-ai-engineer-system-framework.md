# AI Engineer System Framework
## 全局知识框架与 2026-09 内容审计

> This document is the system-level knowledge map for the current handbook. It is not a vendor framework. It separates durable engineering layers from product-specific implementations and records the coverage of the original 02–10 audit (2026-09) and the expanded 01–12 edition. Coverage judgments below are editorial assessments, not empirical certification.

AI Engineering 不能被压成 RAG、Agent 或某个框架。一个生产 AI 系统至少需要同时回答四类问题：

1. **What outcome are we optimizing?** 用户任务、业务结果、风险与 SLA 是什么？
2. **How does one request execute?** 请求如何路由、取证、调用模型/工具、验证并产生副作用？
3. **What persistent assets support execution?** Knowledge、State、Memory、Skills、Models、Tools、Artifacts 如何版本化和治理？
4. **How does the system improve safely?** Trace、Eval、Monitoring、Release、Cost 与 Production Feedback 如何闭环？

## 1. AI Engineering System Framework

```text
                         PRODUCT / TASK OUTCOME
                  user goal · business KPI · risk · SLA
                                   │
                                   ▼
┌──────────────────────────── RUNTIME PATH ─────────────────────────────┐
│ Request / Identity                                                  │
│      ↓                                                               │
│ Route / Plan / Workflow                                              │
│      ↓                                                               │
│ Context Builder ───────────────┐                                     │
│      ↓                         │                                     │
│ Model / Tool / Service Execute │                                     │
│      ↓                         │                                     │
│ Validate / Policy / HITL       │                                     │
│      ↓                         │                                     │
│ Response / Action / Artifact   │                                     │
└────────────────────────────────┼─────────────────────────────────────┘
                                 │
             ┌───────────────────┼───────────────────┐
             ▼                   ▼                   ▼
      KNOWLEDGE & EVIDENCE   STATE & MEMORY    CAPABILITIES & ACTIONS
      docs · DB · graph      thread · profile  skill · MCP · API
      index · retrieval      working state     tool · deterministic svc
             │                   │                   │
             └───────────────────┼───────────────────┘
                                 ▼
┌──────────────────────────── CONTROL PLANE ────────────────────────────┐
│ Validation · Authorization · Safety · Eval · Observability · Cost     │
│ Release Gate · Canary/Rollback · Monitoring · Human Review            │
└────────────────────────────────┬─────────────────────────────────────┘
                                 │
                                 ▼
                    PRODUCTION LEARNING LOOP
       Trace / Feedback → Dataset / Root Cause → Build / Test → Release
                                 │
                                 └──────────────→ Runtime

PLATFORM FOUNDATION
Model/API Selection · Model Adaptation · Inference Serving · Deployment
Secrets / Identity · Queue / Storage · Model/Artifact Registry · CI/CD
```

这张图有两个重要边界：

- **Runtime Path** 是一次请求怎么完成；
- **Control Plane + Learning Loop** 是系统如何证明、治理并持续改进 Runtime。

RAG、Memory、MCP、Agent、Eval 都只是这张系统图里的子系统，而不是整张图本身。对外部副作用，Host 必须在执行前独立检查授权、参数和必要确认；事后验收不能替代事前控制。参考 [NIST AI 600-1](https://doi.org/10.6028/NIST.AI.600-1)。

> **AI engineering is the engineering of a controlled runtime plus a measurable learning loop.**

## 2. 原始 02–10 审计与当前 01–12 知识框架

| Handbook | 系统位置 | 当前覆盖判断 |
|---|---|---|
| 01 Model / API / Context | Model foundation | Model selection, adaptation and API contracts |
| 02 Enterprise Retrieval | Knowledge & Evidence | Strong：Exact / BM25 / Dense / Graph / Metadata 的能力边界清楚 |
| 03 Hybrid Retrieval & Routing | Runtime · Route / Context | Strong：Query shape、hybrid、RRF、rerank、budget 分层完整 |
| 04 RAG Reliability | Validate / Decision Policy | Strong：Evidence Sufficiency、Claim Verification、abstention 边界明确 |
| 05 Production PDF RAG | Knowledge ingestion + provenance | Strong：Parse → Structure → Index → Evidence chain；需避免把“page-level”当所有 source format 的唯一 citation 形态 |
| 06 Skills & Routing | Capabilities & Actions | Strong conceptually；MCP 需要按当前 protocol revision 标注 transport/auth/version 边界 |
| 07 Memory & Context | State & Memory | Strong：thread state、long-term store、promotion、compression；六层 taxonomy 属于 handbook synthesis |
| 08 Agent Orchestration | Runtime · Workflow / Execution | Strong：bounded loop、graph、artifact、idempotency、HITL、repair scope |
| 09 Reliability / Eval / Observability | Control Plane + Learning Loop | Strong：Trace、Dataset、Evaluator、Release Gate、Monitoring、Cost 已形成生产闭环 |
| 10 Serving / Deployment / Security | Platform Foundation + Control Plane | 已覆盖 KV/Prefix Cache、Sandbox、多租户；完整部署生命周期和容量工程仍待扩展 |
| 11 Data / SQL | Knowledge and platform | CDC, governed analytics and features |
| 12 FDE / Customer Delivery | Product and delivery | Discovery, acceptance and handoff |

## 3. Validation：哪些知识可以继续作为 canonical principle

### Retrieval / RAG

当前 Retrieval 主线是可靠的：lexical search 与 vector search 解决不同 retrieval signals，hybrid retrieval 可通过 RRF 等方式融合，再对候选执行更昂贵的 reranking。不要把不同 retriever raw score 直接假设成同一标尺。

Canonical principles 保留：

- identifiers 优先 deterministic / field-aware retrieval；
- semantic similarity 不等于 operational equivalence；
- retrieval budget 与 context budget 分开；
- evidence relevance 与 evidence sufficiency 分开；
- authorization 应在 evidence 进入 model context 前尽量收紧候选空间。

### Memory / State

当前 Memory 方向与主流 agent runtime 的 thread-scoped persistence / cross-thread store 模式兼容。

需要明确：

- `Session / Working / Profile / Episodic / Semantic / Procedural` 是**本手册的工程 taxonomy**，不是 LangGraph 或行业标准枚举；
- Thread / Checkpoint 是执行状态持久化机制，不自动等于长期用户记忆；
- Long-term memory 应有 provenance、scope、permission、version 和受控 write path。

### Skills / MCP / Tools

`Skill Match ≠ Authorization` 与 `The model proposes; the host executes` 继续保留。

但 MCP 必须按版本理解。到 `2026-07-28` revision，MCP 已转向 stateless protocol core，并继续强化 OAuth / OIDC authorization，Tasks 已从原实验性核心功能转为可选扩展；客户端/服务端需协商扩展能力，SDK 落地进度不等于规范发布。参见 [MCP 2026-07-28 release](https://blog.modelcontextprotocol.io/posts/2026-07-28/) 与 [Tasks 扩展](https://github.com/modelcontextprotocol/ext-tasks)。因而正确表述应是：

> **MCP standardizes protocol-level capability access and includes transport-level authorization mechanisms, but it still does not replace application business authorization, policy, approval, idempotency, transaction semantics, or task verification.**

不要再用早期 MCP “sessionful transport + no auth in core” 的 mental model 解释当前实现。

### Observability / Evaluation / Cost

当前 Ch09 主线正确：Trace 解释 trajectory，Eval 把 desired behavior 变成可重复证据，Monitoring 把 production signal 路由回 Build/Test。

Observability 不应绑定单一平台。平台实现可以是 LangSmith，也可以映射到 OpenTelemetry GenAI traces / metrics / events 加其他分析与评测系统。

Cost 的 canonical sequence 应继续是：

```text
Usage Capture
→ Pricing Resolution
→ Run / Trace Cost
→ Slice / Trend
→ Join Task Outcome
→ Cost per Successful Task
```

## 4. 需要收紧的表述

### 4.1 Page-level citation 不是所有系统唯一的 hard requirement

对于 PDF / scanned document，page number + bbox 是非常强的 provenance anchor；但 HTML、数据库记录、代码仓库、知识图谱或结构化 API 可能更适合 section / row / record / commit / entity provenance。

更通用的 canonical rule 应是：

> **Every important claim needs resolvable source provenance at the finest stable granularity the source supports.**

PDF 章节继续使用 page-level citation 没问题，但不要把它外推成所有 RAG 的唯一 citation 形式。

### 4.2 Framework-specific behavior 必须带 version boundary

MCP、LangGraph、LangSmith、模型 pricing、provider token subtype、SDK API 都会变化。它们应是 implementation example，而不是 architecture law。

### 4.3 “AI Engineer” 当前 edition 的 scope 需要更诚实

当前主体深度集中在 **Applied AI / RAG / Agent / Evaluation / Reliability**。这部分已经可以形成高质量 production application engineering spine，但还不足以声称完整覆盖 AI Platform / Model Engineering。

## 5. 当前真正缺的核心知识

### Gap A · Model Selection & Adaptation → Chapter 01 foundation established

Chapter 01 已补齐基础层：

```text
Generation / Transformer / Tokenization / Context / Sampling
→ Embeddings / Hallucination / Structured Output
→ Prompt vs RAG vs Fine-tuning
→ PEFT / LoRA / QLoRA / Quantization / Distillation
→ Model Selection / Latency / Caching / Migration Eval
```

这一 gap 的 **foundation 已关闭**。后续仍可按需要深化训练数据工程、distributed training、advanced post-training 与 provider-specific adaptation，但这些扩展不再阻塞 01–10 durable spine。

### Gap B · Inference Serving

Chapter 10 已覆盖 Prefill / Decode、KV / Prefix Cache、隔离和相关指标；以下是仍需补齐的 Serving 全链路：

```text
Request Queue
→ Scheduler / Dynamic or Continuous Batching
→ Model Instance
→ KV / Prefix Cache
→ Streaming Decode
→ Rate Limit / Timeout / Admission Control
→ Metrics
```

需要理解 latency vs throughput、TTFT vs decode、batching、concurrency、GPU utilization、quantization、warm-up、autoscaling、fallback 与 capacity planning。

### Gap C · Deployment / Model & Artifact Lifecycle

至少需要：

```text
Experiment / Eval Evidence
→ Versioned Prompt / Model / Tool / Workflow / Dataset
→ Registry / Artifact Lineage
→ Staging / Shadow / Canary
→ Release Gate
→ Production
→ Rollback
```

Model / Prompt / Workflow / Dataset / Pricing Config 都应可追踪版本和 lineage。

### Gap D · Security Operations

当前权限原则分散在 Retrieval、Skills、Memory、Harness 中，Chapter 10 已补入 Sandbox threat model 与多租户控制面；完整安全运营仍需继续覆盖：

- identity / tenant isolation；
- secrets / token handling；
- prompt injection / indirect injection；
- tool permission / approval / sandbox；
- data exfiltration；
- supply-chain / untrusted MCP server / tool descriptions；
- audit / incident response。

Security 应成为 cross-cutting control plane，而不是某一章最后的注意事项。

## 6. 建议的 01–10 durable spine

```text
00  AI Engineering System Framework            ← global map, not a normal chapter
01  Model / API / Context Foundations           ← active
02  Enterprise Retrieval Foundations
03  Hybrid Retrieval & Query Routing
04  RAG Reliability & Selective Answering
05  Production Document / Multimodal RAG
06  Skills · MCP · Tools · Capability Routing
07  State · Memory · Context Engineering
08  Agent · Workflow · Orchestration
09  Reliability · Eval · Observability · Cost
10  Serving · Deployment · Security · AI Platform ← active; partial coverage
```

这样 02–09 不需要推倒重写；它们会成为全局框架里的中间主干，而不是整本 AI Engineering 的全部。

## Verification sources

Primary/current references used for this audit:

- Elastic · Hybrid search / ranking and reranking
  - https://www.elastic.co/docs/solutions/search/hybrid-search
  - https://www.elastic.co/docs/solutions/search/ranking
- Model Context Protocol · 2026-07-28 specification release / current SDK line
  - https://blog.modelcontextprotocol.io/posts/2026-07-28/
  - https://ts.sdk.modelcontextprotocol.io/v2/
- LangGraph · Persistence and Memory
  - https://docs.langchain.com/oss/python/langgraph/persistence
  - https://docs.langchain.com/oss/python/concepts/memory
- LangSmith · Cost tracking
  - https://docs.langchain.com/langsmith/cost-tracking
- OpenTelemetry · GenAI observability / semantic conventions
  - https://opentelemetry.io/blog/2026/genai-observability/
  - https://opentelemetry.io/docs/specs/semconv/
- NVIDIA Triton · inference scheduling / batching / serving architecture
  - https://docs.nvidia.com/deeplearning/triton-inference-server/user-guide/docs/index.html
  - https://docs.nvidia.com/deeplearning/triton-inference-server/user-guide/docs/user_guide/batcher.html
- MLflow · Model Registry
  - https://mlflow.org/docs/latest/ml/model-registry
- Hugging Face PEFT / LoRA
  - https://huggingface.co/docs/peft/index


## Verification boundary · 2026-09-28

本章系统分层与 Strong 评级属于编辑判断，不是行业标准或实测认证。Chapter 01 已于 2026-10-04 建立 Model / API / Context foundation；更深的训练基础设施、完整部署生命周期和容量工程仍可继续扩展。

核对依据：[MCP 2026-07-28](https://blog.modelcontextprotocol.io/posts/2026-07-28/)。完整范围、逐节结论与未验证项见 [本次审计](../verification/2026-09-28.md)。

## 2026-12-24 primary-source review · verified corrections and scope

### §1–3 架构边界

先授权后行动；结果验收不替代授权。01–12 是本书工程分层而非行业规范；2026-07-28 MCP Core 无状态不等于业务无状态，Tasks 为可选扩展。

- [doi.org — NIST.AI.600-1](https://doi.org/10.6028/NIST.AI.600-1)
- [blog.modelcontextprotocol.io — reference](https://blog.modelcontextprotocol.io/posts/2026-07-28/)
- [github.com — ext-tasks](https://github.com/modelcontextprotocol/ext-tasks)

**Audit boundary:** 全章阅读/结构审阅与重点事实一手核对，非每项主张、所有旧引用或独立性能实验的认证。见 [全书核验记录](../verification/2026-12-24-primary-source-audit.md)。
