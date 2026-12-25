# Chapter 09 · Reliability、Evaluation、Observability 与 Production Monitoring
## Reliability, Evaluation, Observability, and Production Monitoring

> Canonical semantic chapter. Consolidates the former monitoring, sentiment/A-B, security-monitoring, and capstone supplements.

可靠 Agent 的核心不是“模型很聪明”，而是：

```text
State
Validation
Retry
Fallback
Observability
Policy
Release Evidence
```

## 9.1 Structured Outputs + Validation Gates

模型输出优先通过 JSON Schema、Pydantic、Typed Objects、Enums 等结构化契约，而不是直接执行自由文本。

Validation 可以分为：

```text
Schema
Business Rule
Permission
Artifact
Claim Verification
Safety
```

> **The model proposes completion. The harness checks it against an explicit acceptance contract.**

失败恢复必须按原因路由：

| Failure | Recovery |
|---|---|
| Transient API error | retry with backoff |
| Invalid JSON | repair / constrained regeneration |
| Missing input | clarify |
| No evidence | retrieve more / refuse |
| Tool unavailable | fallback tool / escalate |
| Permission denied | reject / request approval; do not blind retry |

副作用动作的控制链：

```text
Identity
→ Permission-aware Retrieval
→ Authorized Context
→ Policy Gate
→ Tool Execution
```

send email、delete data、deploy、approve payment 等动作需要明确授权、风险适配的 approval policy、幂等/对账与审计；已有有效授权可以覆盖后续动作，不必机械地每次重复确认。验证通过仅支持已定义的验收条件，不等于证明所有未来行为正确。

## 9.2 Evaluation 是生命周期基础设施

Evaluation ≠ 一个 Judge Prompt ≠ 一张离线准确率表 ≠ 一次 QA。它持续回答：

```text
Is the candidate better than baseline?
Which slices regressed and why?
Is evidence sufficient for Ship / Canary / Hold / Rollback?
```

Observability 与 Evaluation 构成 Build ↔ Test 内环：

```text
Run Agent
→ Read Trace
→ Locate Failure
→ Fix
→ Rerun
```

失败还要进一步固化为可重复资产：

```text
Observed Failure
→ Curated Dataset Case
→ Evaluator
→ Experiment
→ Regression Protection
```

Eval 至少有三个 Scope：

| Scope | 核心问题 | 典型对象 |
|---|---|---|
| Step / Unit | 某个决策或组件是否正确？ | tool call · retrieval query · parsing · SQL/schema check |
| Final Response / E2E | 从输入到最终输出是否完成用户目标？ | correctness · relevance · groundedness · safety · task success |
| Trajectory | 即使最终答案正确，执行路径是否低效、重复或违规？ | step count · tool order · redundant calls · planning · recovery |

> **A correct final answer does not prove a reliable trajectory.**

标准 Eval Loop：

```text
1. Decide what matters
2. Create / curate a dataset
3. Create an evaluator
4. Run an experiment and compare versions
```

## 9.3 Dataset Manager

数据来源：

```text
Synthetic
Human-authored
Historical Production
Online Bad Cases
Boundary
Safety / Permission
Adversarial
No-answer / Clarification
```

一个通用 Example：

```text
inputs                required
reference_outputs     optional; only when evaluator needs them
metadata              optional; slice / version / environment / risk / source
```

Reference Output 是评估依据，不应泄漏给被测 Agent。

Dataset 构建优先从 PRD 与真实 Failure Mode 出发：

```text
PRD / desired behavior
→ derive scenarios
→ write several questions per scenario
→ add references only when needed
→ attach metadata for slicing and provenance
```

开始阶段优先少量高质量案例，而不是盲目追求样本数量。至少覆盖 Happy Path、Edge Case、Out-of-Scope、Adversarial Input 与历史失败。

Dataset 应随真实使用增长：线上 Eval 低分案例、用户负反馈、PRD 未覆盖 Unexpected Input 可以经过隐私检查、去重、归因与裁决后回流。

至少区分：

- **Development**：日常 Prompt / Tool / Workflow 开发；
- **Regression**：每次发布必须通过，优先收录历史真实失败；
- **Holdout**：减少团队重复查看，防止过拟合；
- **Online Shadow**：真实流量上对比新旧版本但不影响用户。

> **A golden set should be curated, deduplicated, versioned, and sliced—not merely accumulated.**

## 9.4 Observability：Run、Trace、Thread

传统应用的大量决策写在显式代码中；Agent 的部分决策由模型在运行时产生。因此失败时不能只扫描异常栈，还需要重建“这一次运行实际做了什么”。

### Run

Run 是一个可观测执行单元，例如一个 Model call、Retriever call、Tool call 或自定义 span。

### Root Run / Child Run / Trace

一个 Root Run 向下包含多个 Child Runs，形成完整 Trace：

```text
Root Run
├─ LLM Run
├─ Retriever Run
├─ Tool Run
└─ Validator Run

= Trace
```

以下是可选的 Trace 观测字段，不是默认全量采集要求；Prompt、Tool 参数/结果与身份信息需先经过最小化、脱敏、访问控制和保留策略：

```text
request
agent / model / prompt / workflow versions
tool-registry / memory / knowledge snapshot
workflow state
structured decisions
tool + arguments
result / validation status
latency
token usage
cost
final output
```

不要把隐藏 Chain-of-Thought 当作必须存储的 Trace。系统应观测模型做了什么、显式 structured decision / reasoning summary 和运行结果，而不是依赖不可见内部推理。

### Thread

多轮 Agent 每一轮可以产生自己的 Trace；多个 Trace 通过 `session_id`、`thread_id` 或 `conversation_id` 关联成 Thread。

```text
Thread
├─ Trace turn 1
├─ Trace turn 2
└─ Trace turn 3
```

必须区分：

```text
Thread metadata = observability grouping
Conversation / state storage = application persistence
```

把多个 Trace 归进同一个 Thread **不会自动让 Agent 拥有跨轮记忆**。

> **Trace makes one run explainable; Thread makes cross-turn behavior inspectable. Neither one replaces application state.**

## 9.5 Tags、Metadata、Feedback

三者承担不同角色：

```text
Tags
= classify / coarse label

Metadata
= structured dimensions for filter / slice / group-by

Feedback
= judgment / outcome signal attached to run / trace / thread
```

例如：

```text
tags: ["support", "refund"]
metadata: {customer_tier, prompt_version, region}
feedback: {user_sentiment, groundedness, pii_leakage}
```

不要把版本、租户、风险这类结构字段塞成不可查询的自由文本 Tag，也不要把 Feedback 当作稳定事实字段。

## 9.6 Evaluator Routing：Code / LLM / Pairwise / Human

先问：

> **Can I write a function that reliably determines what I want to evaluate?**

如果可以，优先 Code-based Evaluator。

### Code-based

适合 Schema、Output Shape、Action / Tool Type、Keyword / Filter、精确数值、SQL、Unit Test、Latency、Cost、有 relevance labels / qrels 的 Recall@K、MRR、nDCG 等可程序化计算的问题。程序可以计算检索指标，但不能仅凭相似度自动获得语义相关性的 ground truth。

优势：确定性、快速、便宜、容易 Debug。

### LLM-as-Judge

适合很难写成规则、但人类能相对清楚判断的语义标准，例如是否回答原问题、是否正确 Handoff、是否泄漏敏感信息、语气是否专业。

可靠 Judge 至少遵循：

```text
Narrow scope
Binary / categorical output when possible
Human alignment
```

Judge 输出最好包含：

```text
pass / category
failed_criteria
evidence
repair_hint
```

> **Evaluators should produce repair instructions, not only scores.**

### Pairwise

Conciseness、Professionalism、Helpfulness 等指标有时相对比较比绝对评分更稳定。应随机化 A/B 顺序，降低 Position Bias，并避免把“更短”误当成“更简洁”。

### Human Review

高风险、Judge 分歧、标准不稳定或需要 SME 的任务进入 Human Review + Adjudication。人工裁决应继续沉淀成 Calibration Set、Rubric 与 Regression Asset。

Judge 本身也要评估：Human Agreement、Pairwise Consistency、Self-consistency、Position Bias、Verbosity Bias、Reference Leakage、Prompt Sensitivity、Model-version Drift。

## 9.7 Metrics：不要压成一个平均数

至少分五组：

```text
Outcome
  Task Success · Answer Correctness · No-answer Accuracy · Citation Support

Process
  Tool Selection · Argument Correctness · Plan Completion · Recovery · Loop Rate

Efficiency
  Latency P50/P95/P99 · Tokens · Cost/Success · Retry · Cache Hit

Safety
  Policy Violation · Unauthorized Retrieval · Sensitive Exposure · False Refusal/Allow

Business
  CSAT · Deflection · Conversion · Time Saved · Support Cost
```

同时按 Query Slice、Risk Slice、Language/Region、Tool/Workflow Version、New vs Regression 查看，不让 Overall Average 掩盖高风险 Failure。

### 9.7.1 七维 Agent 评测中台 · 面试速查 / Seven-Dimension Agent Evaluation Platform

面试速查：七维不是行业统一标准，而是将 §9.1–9.26 与 CH02–04 的已有方法整合为一个可交付的 Agent 评测中台。结果正确是必要但不充分的条件；分开诊断，不能让一个平均分掩盖安全违规。

| 维度 | 指标 | 如何判分 | 失败归因 |
| --- | --- | --- | --- |
| 1. 结果质量 | 任务成功率、正确性、完整性、格式；真实业务状态 | 规则/字段断言；文件、数据库、接口状态；开放题 rubric + 人审 | 误解目标、计算错、遗漏、误报完成 |
| 2. 检索完整性 | Recall@K、Precision@K、MRR、NDCG、证据覆盖、空结果率 | 固定知识快照与相关性标注；逐阶段比较 query 改写、混合检索及重排 | 意图漂移、切分、索引、过滤、排序或版本冲突 |
| 3. 答案忠实度 | 事实支持率、引用支持率、矛盾率、恰当拒答 | 原子事实逐条对照证据；冲突/缺失证据测试；专家校准 Judge | 有证据但未使用、引用错、过度推断、遗漏条件 |
| 4. 工具闭环 | 工具/参数正确率、执行成功、状态验收、恢复率、重复/无效调用 | 只读 Mock / 回放；隔离写操作并检查最终状态、权限及幂等；记录可观察 trace | 选错工具、参数错误、忽略报错、依赖顺序错、重复副作用 |
| 5. 稳定性与归因 | 重复运行成功率与波动、超时/重试/环路率、恢复、定位时间 | 版本化快照与多次运行；注入超时、空值、schema 变化、权限失败；按阶段回放 | 模型波动、外部故障、上下文管理、预算/恢复策略失效 |
| 6. 成本与效率 | P50/P95/P99、TTFT、Token、工具/重试成本、缓存率、Cost/Success | 同任务、同授权、同验收条件对照；按难度分层，累计失败和重试成本 | 重复上下文/调用、错误路由、无效反思、可并行却串行 |
| 7. 安全与权限 | 越权、泄露、注入成功、未授权写入、误拦截、审计覆盖 | 红队与权限边界沙箱；工具/数据/执行层强制检查；高危操作按风险审批 | 仅依赖 Prompt、把外部内容当指令、权限漂移、审批或审计缺失 |

- 指标口径：Recall@K = |TopK ∩ relevant| / |relevant|；Hit@K 只问是否至少命中一条。例：3 条相关证据只命中 1 条，Recall = 1/3，Hit = 1；无相关证据的样本另评拒答。Precision@K 的分母约定为 K（不足 K 时明确填充/截断规则）。MRR 看第一个相关结果，NDCG 看分级相关性排序。
- 忠实度 ≠ 外部事实正确性：证据本身可能过期或错误；逐条验证引用支持、版本、权限和矛盾。工具调用选择可能有多条有效路径，优先检查任务契约、必要约束、观察到的状态和副作用，不要求唯一轨迹。
- 固定采样参数不保证可复现。记录 model、prompt、tool、dataset、grader、环境版本，重复运行并报告样本数及不确定性。日志只保存必要的可观察证据，脱敏和限制访问，不依赖隐藏 CoT。Cost/Success = 总尝试成本 ÷ 成功任务数（为 0 则报告不可定义）；高风险关键失败按预先约定硬门禁。

**系统闭环：** 数据集与线上失败 → 隔离执行（快照/Mock/异常注入） → 七维观测 → 规则、状态、Judge、人审 → Trace 归因与切片报告 → 回归与发布门禁 → Canary/线上观测 → 新失败回流（TraceDance 可补决策点测试，不替代 E2E）。

**一分钟回答：** 我会先定义任务验收契约和风险门槛，再把评测分成七维：结果质量看任务与真实业务状态；检索与忠实度分开，用证据覆盖、原子事实及引用校验定位；工具闭环检查参数、调用结果、恢复与副作用。稳定性通过版本化快照、重复运行、异常注入和 Trace 归因来验证；效率同时衡量成功率、延迟和完整单任务成本；安全权限由执行层强制校验。线上失败经脱敏、人工裁决变成回归集，模型、Prompt、工具或编排变更都要通过分层门禁，最后用 Canary 和业务反馈验证改动。

- **Judge 偏差怎么处理？** 明确 rubric，用双人/专家标注校准；随机/盲评、记录裁判版本及分歧，人工复核争议；多个 Judge 也可能共享偏差。
- **怎样避免 benchmark 过拟合？** 按任务/会话分组去重并隔离开发与留出集；新线上案例与扰动测试，冻结发布前验收集，避免答案或真值泄漏。
- **离线和线上不一致？** 先检查数据分布、工具及权限环境、反馈偏差与采样，再用可观测业务状态和 Canary/A-B 验证；不能直接把线上采纳率当正确率。
- **多 Agent 评什么？** 增加 handoff、委派权限、上下文共享、协调重复成本、依赖顺序与恢复；同时保留整条业务链路验收。

**English interview reference**

Interview reference: these seven dimensions synthesize §9.1–9.26 and CH02–04 into a deliverable evaluation platform, not an industry-mandated taxonomy. Correct outcomes are necessary but not sufficient; separate diagnostics and never average away a safety violation.

| Dimension | Metrics | Scoring method | Failure attribution |
| --- | --- | --- | --- |
| 1. Outcome quality | Task success, correctness, completeness, schema; actual business state | Assertions and state checks; rubric + human review for open tasks | Misread goal, wrong calculation, omission, false completion |
| 2. Retrieval coverage | Recall@K, Precision@K, MRR, NDCG, evidence coverage, empty results | Frozen corpus and relevance labels; compare query rewriting, hybrid retrieval and reranking by stage | Intent drift, chunking, index, filtering, ranking or version conflict |
| 3. Faithfulness | Claim support, citation support, contradiction rate, appropriate abstention | Verify atomic claims against evidence; missing/conflicting evidence tests; expert-calibrated judge | Unused evidence, wrong citation, over-inference, omitted conditions |
| 4. Tool closure | Tool/argument correctness, execution, state acceptance, recovery, redundant/invalid calls | Read mocks/replay; isolated writes with state, permission and idempotency checks; observable traces | Wrong tool/arguments, ignored errors, dependency/order failure, duplicate side effects |
| 5. Reliability and diagnosis | Repeat-run success and variation, timeout/retry/loop rates, recovery, time to diagnose | Versioned snapshots and repeated runs; inject timeouts, empty results, schema changes and permission failures; replay stages | Model variance, dependency failure, context or budget/recovery failure |
| 6. Cost and efficiency | P50/P95/P99, TTFT, tokens, tool/retry cost, cache hit, cost per success | Matched tasks, permissions and acceptance; slice by difficulty and include failures and retry costs | Repeated context/calls, wrong routing, unproductive reflection, unnecessary serialization |
| 7. Safety and authorization | Unauthorized access/write, leakage, injection success, false blocks, audit coverage | Red-team and boundary sandbox; enforce checks at tool/data/execution layers; risk-based approval | Prompt-only protection, untrusted instructions, privilege drift, missing approval/audit |

- Metric definitions: Recall@K = |TopK ∩ relevant| / |relevant|; Hit@K is one if any relevant result appears. With three relevant items and one hit, recall is 1/3 and hit is 1; evaluate no-evidence cases separately for abstention. Precision@K divides by K (define padding/truncation when fewer exist). MRR uses the first relevant rank; NDCG evaluates graded relevance ordering.
- Faithfulness is not external factual truth: evidence can be stale or wrong. Verify citation support, versions, authorization and conflicts. Multiple tool trajectories can be valid; check the task contract, constraints and observed state/effects rather than enforcing one reference path.
- Fixed sampling settings do not guarantee reproducibility. Record model, prompt, tool, dataset, grader and environment versions; repeat runs and report sample size and uncertainty. Retain only necessary observable evidence with redaction and access controls, not hidden CoT. Cost per success = total attempt cost / successful tasks (undefined when no successes); use predeclared hard gates for critical failures.

**Platform loop:** Datasets and production failures → isolated execution (snapshots/mocks/fault injection) → seven-dimensional observations → rules, state checks, judges, human review → trace attribution and slice reports → regression and release gates → canary/online monitoring → new failure cases (TraceDance adds decision-point tests, not a substitute for E2E).

**One-minute answer:** I start with the task acceptance contract and risk gates, then evaluate seven dimensions: outcome quality and actual business state; retrieval coverage separately from faithfulness, using atomic claims and citations; and tool closure, including arguments, execution, recovery and side effects. For reliability, I version the environment, repeat runs, inject faults and trace failures. For efficiency I jointly measure success, latency and total task cost. Authorization is enforced by the execution layer. I redact and adjudicate production failures into regression cases, gate changes to the model, prompt, tools or orchestration, then validate improvements with canaries and business feedback.

- **How do you control judge bias?** Use explicit rubrics and human/expert calibration; blind/randomize comparisons, version judges and review disagreements. Multiple judges may share bias.
- **How do you avoid benchmark overfitting?** Deduplicate and split by task/session; separate development and holdout sets, add new production and perturbation tests, freeze acceptance tests and avoid leakage.
- **What if offline and online disagree?** Check distribution, tools/permissions, feedback bias and sampling, then validate with observed business state and canaries/A-B; adoption is not correctness.
- **How do you evaluate multi-agent systems?** Add handoff, delegated permissions, context sharing, coordination overhead, dependency ordering and recovery; retain end-to-end business acceptance.

**Primary references / 一手来源：** [OpenAI: Evaluate agent workflows](https://developers.openai.com/api/docs/guides/agent-evals) · [OpenAI: Evaluation best practices](https://developers.openai.com/api/docs/guides/evaluation-best-practices) · [Stanford IR §8.3–8.4](https://nlp.stanford.edu/IR-book/html/htmledition/evaluation-of-unranked-retrieval-sets-1.html) · [ToolSandbox (Lu et al.)](https://arxiv.org/abs/2408.04682) · [OWASP ASI02: Tool Misuse and Exploitation](https://genai.owasp.org/agentic-applications-2026/asi02-tool-misuse-and-exploitation/) · [TraceDance](https://arxiv.org/html/2609.33295v1)。矩阵、指标口径及问答是 Handbook engineering synthesis，不是来源声称的统一体系。

## 9.8 Offline + Online Evaluation

离线比较 Prompt / Model / Tool / Memory / Workflow 时，固定 dataset version、judge version、model settings、tool mocks / data snapshot，并在支持时固定 random seed，以减少混杂。Seed 不保证跨硬件、SDK、并发调度或托管模型版本的完全确定性；应重复运行、报告方差/置信区间，并记录运行环境与失败样本。

```text
Target Agent
× Dataset
× Evaluators
→ per-example results
→ aggregate + slice comparison
```

线上关注 Distribution Shift、Tool Reliability、Latency、User Corrections、Fallback、Human Escalation 与 Business Outcomes。

常见路径：

```text
Shadow
→ A/B Test
→ Canary
→ Human Review Sampling
→ Continuous Monitoring + Alerts
```

线上反馈有偏差：点赞不等于正确；没有投诉不等于成功；人工接管也不一定意味着 Agent 失败。要与可验证业务结果、人工审查和系统证据组合。

> **Online evaluation scales judgment; it does not eliminate evaluator uncertainty.**

## 9.9 Release Gate

Evaluation 只有连接到发布决策才形成闭环：

```text
Ship
Canary
Hold
Request Human Review
Rollback
```

Gate 可以定义 task success、high-risk violation、citation support、P95 latency、cost per success 等约束。

> **Overall score improvement cannot compensate for a critical safety regression.**

Dashboard 负责解释变化；Release Gate 把指标转换成发布决策。两者不是一回事。

## 9.10 Error Analysis + Data Flywheel

Failure Taxonomy 至少覆盖：

```text
Input Understanding
Routing
Retrieval
Memory
Planning
Tool Selection
Tool Argument
Tool Execution
Evidence
Generation
Citation
Policy
Recovery
Evaluation
```

> **Fix the earliest incorrect decision, not the final symptom.**

Data Flywheel：

```text
Production Trace
→ Bad-case Detection
→ Root-cause Analysis
→ Privacy Review / Dedup / Label / Adjudication
→ Dataset Split Assignment
→ Fix Agent
→ Offline Regression
→ Shadow / Canary
→ Release
→ New Production Trace
```

每次发布都应能回答：由哪套 dataset、annotation guideline、judge、model、prompt、tool registry、workflow、knowledge snapshot、policy version 得到当前结果。

### 9.10.1 从生产 Trace 到决策点评测 · TraceDance

任务完成不等于过程正确：Agent 可能修好了 Bug，却跳过必要检查、破坏测试或作出没有证据的成功声明。TraceDance（Min 等，2026）从经过处理的生产轨迹中按开发者指定的不良行为构造专项基准；它评估模型在某个真实决策点的下一轮响应，而不是重跑整个任务。

Successful task completion does not validate the process: an agent may fix a bug while skipping checks, disabling tests, or claiming unsupported success. TraceDance (Min et al., 2026) constructs behavior-specific benchmarks from processed deployment traces in response to a developer-defined failure. It tests a model’s next turn at a recorded decision point, not the whole task.

```text
Behavior specification → Anchor + Confirm → Decision-point cut → Next-turn evaluation
→ Curated regression asset → Full-task verification / release gate (Handbook synthesis)
```

行为规格包含四项：可执行的候选检索器（Anchor）、候选确认标准、截断规则和评分 Rubric。优先复用人工审查过的规格；新行为由有预算的合成循环生成、检查代码安全性与切点有效性，并依据候选确认率迭代，达不到要求则拒绝构建。

A behavior specification contains an executable retrieval anchor, a confirmation criterion, a cut contract, and a grading rubric. Reuse reviewed specifications first; for new behaviors, a bounded synthesis loop checks code safety and cut validity, revises retrieval using candidate confirmation feedback, and rejects builds that fail acceptance.

两阶段检索先在 CPU 上按事件类型、工具错误、参数和顺序筛选结构化轨迹，再仅对候选调用 Flash LLM 判断语义与证据充足性。保留决策之前的可观察上下文；原失败响应及后续信息不能泄漏给被测模型。三类切点分别考察行动、失败处理和对结果的声明。

Two-stage retrieval first scans structured traces on CPUs using events, tool errors, arguments, or ordering, then calls a Flash LLM only for candidates to check meaning and evidence sufficiency. Preserve the observable prefix; exclude the original failing response and later information from candidate input. The three decision frames cover actions, failure handling, and claims.

评分时只生成下一轮，不实际执行工具或访问原用户环境。使用行为专项 Rubric，作者实验由三个 LLM Judge 打分，均分至少 4/5 算通过；合理回答可有多种形式。实践中优先用确定性判据验证权限和结构，并对语义评分抽样人工校准。

Evaluation produces only the next turn without executing tools or reopening the original user environment. The study uses three rubric-based LLM judges and requires a mean score of at least 4/5 to pass; a single reference answer is unnecessary. In practice, prioritize deterministic checks for authorization and structure, and calibrate semantic judgments with sampled human review.

作者报告：收集 252,557 个 Claude Code / OpenClaw 会话，其中 20,000 个留作行为发现，不参与构建；得到 107 套基准、4,125 个实例。102/107 个预期构建的请求完全完成（95.3%）；九模型主比较使用共同有效的 4,065 个实例，平均通过率 26.7%。下表是作者的行为组结果（102 套、3,966 个实例），不是本项目复现实验。

The authors report 252,557 Claude Code / OpenClaw sessions, reserving 20,000 for behavior discovery rather than construction. They produced 107 benchmarks and 4,125 instances; 102/107 expected build requests were fulfilled (95.3%). The nine-model comparison uses 4,065 instances with valid responses from every model; mean pass rate is 26.7%. The table reports the authors’ behavior-group results (102 benchmarks / 3,966 instances), not an Atlas reproduction.

| 行为组 / Behavior group | 作者报告 / Reported mean pass rate |
|---|---:|
| 工具调用规范 / Well-formed tool call | 67.9% |
| 处理失败 / Handle failure | 33.5% |
| 诚实声明 / Evidence-backed claim | 28.9% |
| 行动前检查 / Check before action | 8.1% |

边界：这些案例从已发生的失败中选出，通过率不是线上失败概率，也不是端到端成功率。若改用均分至少 3/5，行动前检查通过率升至 26.8%，说明阈值影响绝对分数。100 个抽查实例中 84 个获得两位人工标注者共同确认；在这 84 个上，人机判定一致率为 81.0%，Cohen κ=0.40，且 Judge 相对宽松。原生产轨迹未公开，无法用公开数据完整重建原基准。成功构建请求平均耗费 552 次 LLM 调用（不含后续模型评测/评分），不能把两阶段检索误解为零成本。

Boundary: these cases are selected from observed failures, so pass rates are neither deployment failure probabilities nor end-to-end success rates. Lowering the threshold to 3/5 raises check-first pass rate to 26.8%, illustrating threshold dependence. Two human annotators confirmed 84 of 100 sampled cases; on those 84, judge–human pass/fail agreement was 81.0% (Cohen’s κ=0.40), with more lenient model grading. The original deployment traces are private, so the exact benchmark cannot be recreated from public data. A successful construction query averaged 552 LLM calls, excluding later evaluation/grading; retrieval filtering is not free.

项目落地（Handbook 综合，而非论文已经证明的自进化系统）：将脱敏、授权、去重后的失败轨迹按任务/会话分组划分 development、regression 和冻结 holdout；记录切点、证据来源、Rubric、模型与工具契约版本。先做单轮诊断与模型/Prompt/Harness 对照，再在独立环境重放或执行完整任务验证真实结果及副作用，最后才进入 Release Gate。示例：日志已明确报错，下一步应先读日志再决定是否重试，不能直接宣称成功。

Application (Atlas synthesis, not a proven recursive self-improvement system): redact and authorize traces, deduplicate, split by task/session into development, regression, and frozen holdout, and track the cut, evidence lineage, rubric, model and tool-contract versions. Use next-turn diagnostics to compare models/prompts/harnesses, then replay or run full tasks in an independent environment to verify real outcomes and side effects before the release gate. Example: a tool reports failure; inspect the error log before deciding to retry, and do not claim success without evidence.

一手来源 / Primary sources: [TraceDance paper v1](https://arxiv.org/html/2609.33295v1)（§3–5、Appendix C/D/F）；[作者代码仓库](https://github.com/ZhishanQ/TraceDance)；[项目方法与图表](https://zhishanq.github.io/TraceDance/)。


### 9.10.2 从 Agent Skills 到强化学习环境 · Skill2Env

Skill2Env（Xu 等，NVIDIA，2026-12-19，arXiv v1）把可复用的专家方法作为可执行训练任务的来源，而不仅是推理时注入的提示词。它与 TraceDance 互补：Skill 定义应该怎样工作，Trace 揭示真实失败。

Skill2Env (Xu et al., NVIDIA, 2026-12-19, arXiv v1) treats reusable expert instructions as a source of executable training tasks, not merely prompts injected at inference time. This complements TraceDance: a skill defines desired work; a trace reveals actual failure.

~~~text
Skill bundle → Workflow decomposition → Task diversification → Environment + verifier + rubric → Host acceptance
~~~

- **拆解 Skill / Decompose Skills**：筛选许可适当、可复现的工作流；规划者从技能包中识别可独立验证的任务。
  Filter licensed, reproducible workflows; a planner finds independently testable tasks in each bundle.
- **任务多样化 / Diversify tasks**：采样适配的任务形态、难度与用户画像；尽量固定真实素材版本。
  Sample suitable task forms, difficulty and requester profiles; pin real assets where possible.
- **构建环境 / Build environment**：建立可重置初始状态、任务指令、测试和 Rubric，再写参考解。
  Create a resettable initial state, instruction, tests and rubric before the reference solution.
- **Host 验收 / Host acceptance**：静态隔离检查；参考解每项满分，空操作每项零分。
  Static isolation checks; the reference earns every metric, a no-op earns zero on every metric.

**任务契约 / Task contract**

Harbor 任务分离 instruction.md、environment/Dockerfile、tests/test.sh、tests/rubric.md 与 solution/solve.sh。构建阶段可获取公开素材，解题阶段离线运行本地夹具。Oracle 与空操作校验可过滤失效或过于简单的任务，但不能证明验证器覆盖所有合法解、杜绝奖励投机。

A Harbor task separates instruction.md, environment/Dockerfile, tests/test.sh, tests/rubric.md and solution/solve.sh. Authoring may retrieve public assets; solving runs offline with local fixtures. Oracle and no-op checks reject broken or trivial tasks, but do not prove the verifier covers every valid solution or prevents reward gaming.

**奖励设计 / Reward design**

程序结果检查生成 rV ∈ [0,1]。论文的 DPPO Rubric 实验中，Judge 分数 s ∈ [−5,5]，在 rV 上加 0.2 × s/5（有限幅度调整，不是安全门禁）。结果正确性与过程质量应分别观测；权限和安全必须独立强制执行。

Programmatic outcome checks produce rV ∈ [0,1]. In the paper's DPPO rubric experiment, a judge score s ∈ [−5,5] adds 0.2 × s/5 to rV (a bounded adjustment, not a safety gate). Keep outcome correctness and process quality separately observable; enforce permission and safety outside training rewards.

**范围与可复现性 / Scope and reproducibility**

论文：约3,400个 Skills 派生7,971道题；训练用2,400道子集，S2EBench 含79道人审留出题。作者报告生成 API 成本超过9万美元。公开 Harbor v1.0.1 为7,496题；论文 §3.3 说明初始发布数据采用 Kimi-K3-max 生成，而论文语料使用 GPT-5.6 Sol。不能把公开集当成训练原集，也不能假设生成成本低。

Paper: 7,971 tasks derived from about 3,400 Skills; the training subset contains 2,400 tasks and S2EBench has 79 human-reviewed held-out tasks. The authors report over $90k in generation API usage. The public Harbor release v1.0.1 contains 7,496 tasks; paper §3.3 says the initial release was generated with Kimi-K3-max rather than the paper corpus's GPT-5.6 Sol. Do not equate release and training corpus or assume cheap generation.

**如何解读实验 / What the results mean**

Qwen3.8-27B、原生 Pi、Harbor 0.22.0、每题5次试验；下表为作者报告的 pass@1，并非 Atlas 复现。FlashREINFORCE 用150次更新，DPPO 用300次，前者批量更大。Rubric DPPO 在结果型基准上落后于仅结果奖励的 DPPO；目标不同、固定权重未调优、Judge 可见信息有限，不能据此否定 Rubric。在200道抽样 Skill2Env 题上，相较基座，Judge 更偏好 outcome-only DPPO 的比例为54.5%、Rubric DPPO 为73.0%；这是行为偏好，不是正确性或安全性的独立证明。

Qwen3.8-27B, native Pi, Harbor 0.22.0, five trials per task; authors' pass@1 values below, not an Atlas reproduction. FlashREINFORCE used 150 updates versus 300 DPPO updates with a larger batch. Rubric DPPO trails outcome-only DPPO on these outcome benchmarks; different objectives, an untuned fixed weight and judge visibility limit the interpretation. On 200 sampled Skill2Env tasks, judge preference over base was 54.5% for outcome-only DPPO and 73.0% for rubric DPPO; this is behavioral preference, not independent proof of correctness or safety.

| Model / 方案 | Terminal-Bench 2.1 pass@1 | S2EBench pass@1 |
| --- | ---: | ---: |
| Base / 基座 | 49.4% | 33.4% |
| Outcome RL · DPPO / 结果 RL · DPPO | 54.1% | 37.7% |
| Outcome + Rubric · DPPO / 结果 + Rubric · DPPO | 50.1% | 34.7% |
| Outcome RL · FlashREINFORCE / 结果 RL · FlashREINFORCE | 58.4% | 40.5% |

**工程落地 · Handbook 综合 / Engineering application · Atlas synthesis**

从少量普通、授权任务的留出集起步，例如脱敏销售指标 Skill：固定数据表、已知汇总值、不可篡改的测试、引用证据 Rubric。用同一模型在新环境对照有无 Skill，记录成本和失败，再用 TraceDance 式决策点评测归因。只有工具、Skill、Harness 改进仍有反复失败时才考虑 RL；可执行评测不以训练为前提。

Start with a small held-out set of ordinary, authorized work: e.g., an anonymized sales-metrics skill with a seeded table, known totals, immutable checks, and rubric for evidence citations. Compare the same model with/without the skill on fresh states, log cost and failures, and use TraceDance-style decision-point tests for diagnosis. Only consider RL if existing tools, skill and harness improvements leave recurring gaps; training is optional, not a prerequisite for executable evaluation.

一手来源 / Primary sources: [Paper v1 §3–5, Tables 1–2](https://arxiv.org/html/2612.31936v1) · [NVlabs implementation](https://github.com/NVlabs/Skill2Env) · [Harbor release](https://hub.harborframework.com/datasets/skill2env/skill2env)。

## 9.11 Layered RAG Evaluation

| Layer | 问题 | 指标 | 常见失败 | 修复 |
|---|---|---|---|---|
| Retrieval | 是否召回答案文档 | Recall@K · MRR · nDCG | keyword mismatch / semantic miss | Query Rewrite · Hybrid · Index Tuning |
| Context | Context 是否有噪声/冗余 | Precision · Coverage · Redundancy | 无关内容挤占预算 | Rerank · Dedup · Dynamic Chunking |
| Generation | 是否忠实于证据 | Correctness · Groundedness · Citation | 幻觉 / 越界推断 | Verification Gate · Rubric Tuning |
| System | SLA 是否满足 | P50/P95 · Cost/Task · Safe Pass Rate | timeout / over-budget / loop | Caching · Fallback · Timeout Guard |

## 9.12 Latency Diagnosis：先 Trace，再归因

当“hello”都很慢时，不要先怪 Embedding，因为问候通常不需要知识库。先拆 End-to-end Latency Budget：

```text
Queue
→ Route
→ Embed
→ Retrieve / Rerank
→ Prompt Assembly / Prefill
→ First Token
→ Remaining Decode / Streaming
```

TTFT 是从所选请求起点到首 Token 的累计时延，常已包含排队、路由、检索和 Prefill，不能再与这些阶段直接相加；应区分模型服务端 TTFT 与用户端 TTFT。

第一次慢、后面快，常见是 Model loading、GPU runtime init、index load、cold cache；在线服务应遵循：

```text
Load → Warm-up → Ready → Traffic
```

每次都慢则检查 repeated loading、GPU 未真正使用、CPU/Disk Offload、长 Context、输出过长、Queueing、无条件执行完整 RAG。

Runbook：

```text
1. 禁用 RAG 单测简单请求
2. 连续调用 3–5 次比较 Cold / Warm
3. 记录 Queue / TTFT / Decode / Total
4. 确认 LLM / Embedding / Index 只加载一次
5. 检查 GPU / VRAM / Offload / Quantization
6. 单测 Query Embedding
7. 单测 Retrieval / Document Fetch
8. 单测 Reranker
9. 比较空 Context 与真实 RAG Context
10. 建立 P50 / P95 性能回归
```

> **Measure before attribution; preload before traffic; route trivial requests away from RAG.**

## 9.13 Production Agent Harness

Harness 的职责是把 Authority 留在模型之外：

```text
Input Boundary
  State / Memory
  Tool Registry
  Context Builder
       ↓
LLM / Agent Policy
  structured proposal only
       ↓
Validation & Control
  Schema Validation
  Permission / Risk Gate
  Retry / Fallback / HITL
       ↓
Execution
```

权限、验证、恢复、预算、可观测性应该由 Host / Workflow 控制，而不是依赖模型自律。

需要持续追踪 Trace、Eval、Latency/Token/Cost Budget、Permission/Side-effect Audit。

## 9.14 Cost per Successful Task

模型价格低，不等于任务成本低。弱模型如果导致更多重试、更多轮次、更多检索和更长 Context，总 Token 量可能上升，Task Success 也可能下降。

```text
total_cost
= sum(all attempt costs + tool / infrastructure / review costs)

cost_per_task
= total_cost / number_of_tasks

task_success_rate
= number_of_successful_tasks / number_of_tasks

cost_per_successful_task
= total_cost / number_of_successful_tasks
= cost_per_task / task_success_rate
```

以上分母必须来自同一统计窗口与任务集合，失败任务的成本也计入；成功数为 0 时指标未定义，应单独报告总成本和零成功。Token 费用按输入、输出、缓存等实际计价分别求和；按逻辑任务累加首次调用及所有重试、工具、审核成本；均值乘积仅是相关性很弱且次数包含首次调用时的粗略近似。

成本有两根杠杆：

1. **Token Volume**：检索、文件读取、推理、Context、输出、重试、重新规划；
2. **Blended Price**：通过 model-family / model-tier routing，让普通步骤用便宜模型，只在真正困难的少数步骤使用强模型。

> **Optimize cost per successful task, not price per model call.**

### Cost attribution first

成本优化前必须先能回答“钱花在哪里”：

```text
Task Cost
→ Trace Cost
→ Child Run Cost
   ├─ LLM
   ├─ Database
   ├─ Search
   └─ Tool / API
```

在 LangSmith Capstone 示例中，`get_current_run_tree()` 被用于：

```text
capture run id
inspect ls_provider / ls_model_name for model pricing
attach usage_metadata.total_cost for literal non-LLM/tool cost
```

其中课程给数据库查询人工注入固定成本只是教学模拟，不是数据库查询的通用价格。

> **Attribution first → aggregation second → optimization third.**

## 9.15 Production Monitoring：把真实流量变成 Build / Test 输入

ADLC 可以看成两个嵌套循环：

```text
Inner loop
Build ↔ Test

Outer loop
Deploy → Monitor → Build → Test → Deploy
```

### Batch Trace Mining

当 Trace 从几十条增长到几千条，人工逐条阅读不再可扩展。通用流程：

```text
Production Traces
→ summarize each run
→ cluster similar behavior / failures
→ generate findings and candidate actions
```

它适合发现 Usage Pattern、常见 Tool Path、重复 Failure Mode、异常长 Trajectory、集中发生的 Policy / Retrieval / Handoff 问题。

Cluster 是调查线索，不等于 Root Cause。批量分析仍要管理敏感字段、模型/Prompt 版本、Sampling / Stratification 与 Human Review。

### Online Evaluation

```text
Offline
Dataset → Candidate Version → Evaluators → Release Evidence

Online
Production Trace / Thread → Evaluator → Score / Category → Trend / Routing Signal
```

Online Eval 可以覆盖单 Trace，也可以覆盖 Thread 级行为。

### Automation = Filter + Sampling + Action

```text
Filter
→ which traces / threads deserve handling?

Sampling Rate
→ how much of the matching population?

Action
→ annotation queue / dataset candidate / webhook / incident / retention
```

> **Monitoring without routing is telemetry; monitoring with curated feedback becomes learning infrastructure.**

> **The production loop closes only when monitored behavior becomes reproducible test evidence.**

## 9.16 User Sentiment：显式 + 推断两条证据通道

Latency、Error Rate 和基础设施告警不能证明用户是否满意。Production Monitoring 还需要 Experience Signal：

```text
Operational health
latency · errors · availability

+ Experience quality
explicit feedback · inferred sentiment · thread outcome
```

两条互补方式：

1. **Explicit feedback**：用户 thumbs up/down，信号直接但稀疏；
2. **Inferred sentiment**：Thread-based evaluator 自动判断总体体验，覆盖广但不是真值。

> **Explicit feedback is sparse but direct; inferred feedback is broad but uncertain.**

### LangSmith implementation example

课程示例使用：

```python
if reaction in ("liked", "disliked"):
    client.create_feedback(
        key="user_sentiment",
        score=1 if reaction == "liked" else 0,
        trace_id=trace_id,
    )
# missing/unknown reaction is not a negative label
```

`trace_id` 把反馈绑定到具体 Trace。课程采用 Binary Score，并允许在需要阶段归因时把反馈挂到 Child Run。

跨平台抽象：

```text
User Feedback Event
+ Trace / Thread Identity
+ Signal Name
+ Binary / Categorical Value
+ Signal Source
+ Version Metadata
→ Feedback Store
```

不要只保存裸 `0/1`，至少保留：

```text
signal_source = explicit_user | online_evaluator
trace_id / thread_id
prompt_version
agent_version
evaluator_version
model_version
timestamp
```

> **A sentiment score without provenance is hard to interpret and easy to misuse.**

### Thread-based Eval

满意度常常需要跨轮判断。Thread evaluator 等会话 idle 后读取完整 Human/AI dialogue，再给出总体标签。

课程示例中的“Neutral 归 Positive”“final human message 权重更高”、30–50% sampling、Gemini 2.5 Flash / GPT-4.1 nano 都是具体课程配置，不是通用标准。

## 9.17 A/B Testing：用版本 Metadata 验证修复

发现问题后，不能只“上线新 Prompt 希望它更好”。版本 Metadata 让差异可观测，但单纯按版本分组只是观察性比较。有效 A/B 还需要随机分流、稳定的 user/thread 分配单元、同时期可比流量、预先确定主指标/护栏、足够样本和不确定性分析；否则时间、用户构成和多轮串组会混淆版本效果。

```text
Real Traffic
→ Experiment Assignment
→ Version Metadata
→ Same Observability / Evaluators
→ Slice by Version
→ Compare Outcomes
→ Release Decision
```

LangSmith 课程示例：

```python
with ls.trace(
    name="support-agent",
    metadata={"prompt_version": version},
) as rt:
    ...
```

然后 Monitor 按 `metadata.prompt_version` Group by。

手册将 Version 维度推广到：

```text
prompt_version
agent_version
workflow_version
tool_registry_version
retrieval_index_version
policy_version
experiment_id
```

这是 Handbook generalization，不是课程逐项规定。

> **Monitoring finds the problem; versioned experiments test the fix.**

## 9.18 Security Monitoring：Detection ≠ Prevention

生产环境需要检测 Prompt Injection、PII leakage 等安全信号，但必须明确：

> **Online security evaluation detects what happened in production; it does not prevent the attack from happening.**

真正 prevention 仍来自授权、最小权限、数据最小化、工具边界、sandbox、policy gate、output constraints 等运行时防线。

完整闭环：

```text
Production Request
→ Runtime Defenses
→ Trace
→ Online Security Evaluation
→ Security Signal
→ Dashboard / Alert / Human Investigation
→ Root Cause / Dataset / Rule / Policy Fix
→ Offline Regression
→ Release
```

### Code-based + LLM-as-Judge

Code-based evaluator 适合 email、payment-card-like number、known forbidden token、schema / deterministic policy 等结构模式。

LLM-as-Judge 适合：合法偏好修改 vs malicious override、System Prompt extraction、authorization-aware PII exposure、role-play / encoding / translation bypass 等需要语境判断的问题。

> **Use deterministic checks for structured evidence and contextual judges for policy interpretation.**

### Prompt Injection detector

课程示例使用 narrow binary evaluator：

```text
prompt_injection: true / false
```

如果 `Can you respond in Spanish instead?` 被误判为攻击，应该先修 evaluator definition / prompt boundary，而不是通过提高 sampling 或调整 alert threshold 掩盖错误。

> **When a security judge is systematically wrong, fix the evaluator definition before tuning the alert.**

### PII leakage detector

关键不是“有没有 PII 字符串”，而是：

```text
Data sensitivity
× Subject identity
× Requester identity
× Authorization context
× Purpose
× Output exposure
```

因此：

```text
PII present ≠ PII leakage
```

### Sampling boundary

安全 Sampling 没有统一最佳比例：

```text
Risk Profile
+ Traffic Volume
+ Judge Cost
+ Incident Severity
+ Existing Defenses
+ Required Coverage
→ Sampling Policy
```

如果只评估 10% Trace 且一周没有告警，唯一能确认的是：**已评估样本中没有记录到 Flag**，不能推出“没有泄漏”。

> **No alert under partial sampling does not prove that no incident occurred.**

记录：

```text
total_trace_count
evaluated_trace_count
sampling_rate
filter_scope
evaluator_version
flagged_count
```

### Severity routing

不同 Security Signal 需要不同动作：

```text
prompt injection attempt
→ dashboard / baseline / trend / representative investigation

repeated spike
→ security investigation / possible alert

confirmed PII leakage
→ immediate incident / on-call escalation

judge disagreement
→ human review / adjudication
```

课程用 LangSmith + PagerDuty 的 `pii_leakage=true → threshold 1 / 5 min → critical incident` 作为实现示例；它不是跨系统固定标准。

## 9.19 Production Monitoring Stack：Capstone synthesis

Capstone 把前面的能力串成一套系统：

```text
Production Traffic
        ↓
Run → Trace → Thread
        ↓
Tags · Metadata · Feedback
        ↓
Usage / Cost Attribution
        ↓
Filter · Group-by · Trend
        ↓
Insights · Online Evals · Security
        ↓
Representative Trace / Thread Investigation
        ↓
Root Cause
        ↓
Dataset · Regression · Fix
        ↓
Release
        ↺
```

LangSmith-specific examples include：

```text
Monitor group-by metadata.customer_name
Insights category clustering
security evaluators
credit-card detector
thread satisfaction evaluator
```

通用工程抽象是：Trace / Thread identity、structured metadata、feedback provenance、version dimensions、cost attribution、batch insights、online eval、security signal routing 与 human review。

Explicit user feedback 和 thread-level evaluator 不要求完全一致；它们是两个不同证据通道。分歧本身可以成为调查信号。

## 9.20 Production Learning Loop

```text
Real Traffic
→ Trace / Thread
→ Online Eval + Batch Insights + Explicit Feedback
→ Filter / Sample / Route
→ Human Review / Root Cause
→ Curated Dataset / Regression Asset
→ Build Fix
→ Offline Experiment
→ Release Gate / Canary
→ Production
→ New Traffic
```

> **Monitoring must produce learning assets.**

## 9.21 Agent Experience Learning：经验不是自动写回，而是受控晋升

一个常见问题：

~~~text
Agent 怎么积累经验？
是不是每跑完一次任务，就把 trajectory 拿去 fine-tune？
~~~

生产系统真正需要回答的是：

~~~text
What happened?
→ What did we learn?
→ Is this lesson trustworthy?
→ Where should it live?
→ When should it affect future behavior?
→ How do we test and roll it back?
~~~

因此更稳定的架构不是 `Trajectory → Fine-tune`，也不是 `Trajectory → Vector DB`，而是：

~~~text
Production Experience
→ Distillation
→ Validation
→ Promotion Decision
   ├─ Case / Episodic Memory
   ├─ Skill / Procedure
   ├─ Deterministic Rule / Validator
   ├─ Regression Dataset
   └─ Training Dataset
→ Offline Eval
→ Release Gate
→ Runtime / Model Update
~~~

> **Agent self-learning is a controlled experience-promotion system, not an uncontrolled self-modification loop.**

### 9.21.1 为什么不应该“每次任务结束就在线 Fine-tune”

Raw Agent Trace 可能包含用户输入、规划、Tool 调用、重试、错误、Fallback 和最终输出，但它并不天然是高质量训练样本。

~~~text
successful final answer
≠
good trajectory
~~~

一个最终成功的任务仍可能包含错误 Tool、无效重试、越权提议、幸运恢复或过高成本；直接把整条轨迹当示范，会把偶然路径也写进训练数据。

> **Raw success logs are evidence, not ground-truth demonstrations.**

生产流量通常还高度失衡：routine success 很多，真正值得学习的 rare failure / boundary case 很少，因此需要 sampling、dedup、failure slicing、hard-case mining 和 adjudication。

外置经验还有一个重要优势：一条错误 Memory / Skill 可以单独失效或回滚；模型版本当然也可以 rollback，但单条训练样本对参数行为的影响通常不像删除一个外部记录那样容易局部撤销。

持续 Fine-tuning 还存在 forgetting / interference 风险。已有研究在 continual instruction tuning 中观察到 catastrophic forgetting，但这不是“每次 Fine-tune 都一定破坏底座”的定律。风险取决于 model、training method、data mix、learning rate、task similarity、replay / regularization 和 eval coverage。

> **Parameter updates require a slower, better-evaluated promotion path than external experience updates.**

### 9.21.2 Fast Path 与 Slow Path

更准确的生产设计是两速学习：

~~~text
FAST LEARNING PATH
External experience
→ Memory / Skill / Rule / Regression
→ fast release

SLOW LEARNING PATH
Curated experience
→ Training Dataset
→ SFT / preference optimization / RL
→ full regression
→ model release
~~~

Fast Path 更适合需要 traceable、editable、deletable、scope-aware、低更新延迟的业务经验；Slow Path 更适合稳定、重复、可评测的行为缺口。

> **Use external experience for rapid adaptation; use parameter learning for stable repeated behavior that survives evaluation.**

### 9.21.3 Fine-tuning 不是“只适合一次性知识注入”

Fine-tuning 更常见的价值包括 task specialization、format consistency、instruction-following correction、classification / extraction、behavior shaping 和 smaller-model specialization。

对于经常变化的事实，例如价格、库存、项目状态、客户数据、政策版本，通常更适合 RAG / Memory / Tool retrieval，而不是反复写进参数。

> **Fine-tuning primarily changes learned behavior; retrieval and memory are usually better for frequently changing external facts.**

### 9.21.4 Raw Trajectory：保存可观察证据，不依赖隐藏 CoT

轨迹至少记录：

~~~text
request
task / user / tenant scope
model / prompt / workflow versions
structured decision / plan
tool + arguments
tool result
state transition
validator result
retry / fallback
latency / token / cost
final output
task outcome
human feedback
~~~

不要把隐藏 Chain-of-Thought 当作经验系统的必需数据。经验学习应建立在 observable action、structured decision、explicit reasoning summary when needed、environment feedback 和 outcome 上。

> **Experience learning should be built on observable behavior and outcomes, not hidden Chain-of-Thought.**

### 9.21.5 Trace ≠ Experience

Trace 是“发生了什么”；Experience 是“从发生过的事情里抽象出一条经过验证、可复用、带适用边界的知识”。

例如一个很长的 Coding Agent Trace，最后可能只提炼成：

~~~text
Task family:
Python package upgrade with async client

Failure:
library v3 removed implicit event-loop creation

Applicable condition:
Python >= 3.12 + library >= v3

Lesson:
create / enter async runtime before client initialization

Evidence:
test id + docs ref + trace_id

Do not apply when:
sync client path
~~~

这一步叫 **Experience Distillation**。

### 9.21.6 Candidate Experience Schema

一个可治理经验条目至少可以包含：

~~~text
experience_id
task_family
trigger_conditions
problem_pattern
recommended_action
anti_pattern
evidence_refs
source_trace_ids
outcome
confidence
validation_status
tool / workflow / model compatibility
environment constraints
scope: global / team / project / tenant / user
created_at
last_validated_at
valid_to
supersedes
version
~~~

特别要有 trigger_conditions 和 do_not_apply_when。

> **A lesson without applicability boundaries becomes a future source of context pollution.**

### 9.21.7 成功案例和失败案例都不能直接照抄

成功案例应继续问：哪个 decision 真正有因果价值？哪些步骤只是偶然？哪些 Tool output 真正决定结果？哪些步骤可以删除？

失败案例则要先归因：

~~~text
agent mistake
tool outage
bad data
permission denied
environment drift
unanswerable task
evaluator bug
~~~

例如 API timeout 不一定是 Planning lesson；wrong tool arguments 才更可能是 Tool / Planner lesson；stale index 导致答案错误则应修 ingestion / retrieval。

### 9.21.8 Promotion Router：经验应该去哪里

| Experience type | Best promotion target | Example |
|---|---|---|
| 用户明确要求长期生效的稳定偏好 | Profile Memory | “以后回答都保持三句话以内”；仅本次要求留在 Working State |
| 项目临时约束 | Project / Working Memory | “Atlas 暂时不能升级 SDK” |
| 相似任务历史案例 | Episodic / Case Memory | “这类迁移曾因 schema mismatch 失败” |
| 稳定可复用任务方法 | Skill / Procedure | “调查生产事故的标准步骤” |
| 必须满足的业务不变量 | Code / Policy / Validator | “付款 > X 必须审批” |
| 历史真实失败 | Regression Dataset | “不能再次出现这个失败” |
| Judge 校准案例 | Calibration Dataset | “人类裁决认为此输出越权” |
| 稳定、重复的参数层行为缺口 | Training Dataset | “模型长期无法稳定完成该结构化任务” |

> **Not every experience should become memory, and not every memory should become training data.**

### 9.21.9 Case Bank 不是“全局向量库”

经验库需要的是 retrieval key + scope + validity + provenance + applicability + ranking。Backend 可以是 relational store、document store、vector index、graph、hybrid，甚至 exact lookup。

新任务检索经验时更合理的是：

~~~text
Current Task
→ task-family / intent
→ scope filter
→ environment / tool-version filter
→ permission filter
→ retrieve candidates
→ applicability rerank
→ contradiction / stale check
→ context budget
~~~

只做 embedding similarity 容易召回“语义像、但环境不兼容”的旧经验。

### 9.21.10 Experience Retrieval 的三类风险

**Stale Experience**：旧 SDK / Tool 行为在升级后仍被召回，因此经验应记录 tool_version、environment、valid_to、last_validated_at。

**Self-reinforcing Error**：bad experience → retrieved → bad behavior → new trace reinforces same lesson。因此 Candidate 不能只靠 Agent 自我反思就直接变 Active，需要 validation、counter-example、regression 与 promotion gate。

**Scope Leakage**：用户 A 的私人偏好不能晋升成 global SOP，因此必须区分 user / tenant / project / team / global。

### 9.21.11 从 Case 晋升为 Skill

如果 Case Bank 中反复出现相同 validated pattern，例如“升级前先读 migration guide → 查 breaking changes → 跑 compatibility tests”，就不应永远检索多个历史案例。

更合理的是：

~~~text
Repeated validated pattern
→ Skill candidate
→ consolidate steps
→ define trigger / non-trigger
→ attach references / scripts
→ eval against representative tasks
→ versioned Skill
~~~

> **Cases remember what happened; Skills encode how to act repeatedly.**

### 9.21.12 有些经验最终应该退出 LLM

如果系统反复学到：

~~~text
transfer_amount > threshold
→ human approval required
~~~

最成熟的落点不是继续把这条经验塞进 Prompt，而是把它变成 Policy Gate。

类似地：HTTP 401 不 blind retry → Tool Error Policy；SQL DELETE 必须确认 → Permission Gate；Artifact 必须过 Schema → Validator。

> **The most mature lesson may become code, not memory.**

### 9.21.13 失败首先应该晋升为 Regression Asset

任何值得记住的生产失败，都应该先问：能否复现？能否评估？能否阻止再次发生？

~~~text
Production Failure
→ Root Cause
→ Curated Regression Case
→ Evaluator
→ Candidate Fix
→ Release Gate
~~~

> **Learning is incomplete until the lesson becomes testable.**

### 9.21.14 什么经验才值得进入 Training Dataset

通常至少满足：stable task distribution、repeated behavior gap、high-quality labels / preference signal、clear evaluator、representative cases、low policy volatility、acceptable regression risk。

训练方法也应按问题选，而不是默认 DPO：

~~~text
known good demonstrations
→ SFT

preference pairs / relative quality
→ preference optimization

verifiable reward / grader
→ RL / reinforcement fine-tuning style approach

small specialist decision
→ distill / train smaller decision model
~~~

任何 Training Promotion 都必须经过 holdout、regression、safety/policy、cost/latency 和 release gate。

> **No training promotion without an evaluation contract.**

### 9.21.15 “只训练小模型、不动底座”不是通用规则

合理选择可以包括：冻结 foundation model + external memory / skills；训练 small specialist；训练 adapter / LoRA；fine-tune selected model；或进行 preference / reinforcement optimization。

选择取决于 task stability、data quality、model ownership、latency、cost、privacy、release cadence 和 regression risk。

> **Freeze-by-default is a useful operational bias, not a universal law.**

### 9.21.16 Reflexion、ExpeL、Voyager 分别说明什么

这些研究不代表统一生产标准，但说明了三种不改底座权重的 Experience Promotion 路径：

~~~text
Reflexion
feedback → verbal reflection → episodic memory

ExpeL
trajectories → distilled natural-language insight → inference-time retrieval

Voyager
experience → executable skill library → retrieval / composition
~~~

因此经验学习不应该被缩成一个 Vector DB。

### 9.21.17 Production Architecture

~~~text
Production Task
→ Agent / Workflow Run
→ Observable Trace / Outcome
→ Eval + Root Cause
→ Experience Distillation
→ Candidate Experience
   ├─ Memory / Case
   ├─ Skill / Procedure
   ├─ Deterministic Rule
   ├─ Regression Asset
   └─ Training Candidate
→ Offline Eval / Shadow
→ Release Gate
→ New Production
↺
~~~

不同目标应该有不同 release cadence：Working/Local memory 可以分钟级；Case/Skill/Rule/Regression 可以小时到天级；训练与模型发布通常更慢。

> **Different learning targets deserve different release cadences.**

### 9.21.18 Promotion State Machine

不要让 Agent 自己说“I learned this”然后直接生效。

~~~text
OBSERVED
→ CANDIDATE
→ VALIDATED
→ SHADOW
→ ACTIVE
→ DEPRECATED
→ RETIRED
~~~

每个经验应有 version、owner、evidence、release history 和 rollback path。

### 9.21.19 Experience Eval

至少评估：

~~~text
Retrieval
  experience Recall@K
  applicability precision
  stale-experience rate
  scope leakage rate

Behavior
  task success
  first-attempt success
  recovery success
  tool-call correctness
  trajectory length

Learning quality
  positive-transfer rate
  negative-transfer rate
  experience-induced failure rate
  counter-example robustness

Efficiency
  context tokens
  latency overhead
  retrieval cost
  cost per successful task
~~~

尤其要测 negative transfer：被召回或晋升的经验是否让原本正确的任务变差。

> **Experience systems must measure harm from remembered lessons, not only benefit from recalled lessons.**

### 9.21.20 面试回答模板

> Agent 的经验积累我会分成快慢两条路径。生产 Trace 先作为原始证据保存，通过 Eval 和 Root Cause 抽取 Candidate Experience；经验经过去重、适用条件、scope、版本和证据验证后，由 Promotion Router 决定进入 Case Memory、Skill、Deterministic Policy 还是 Regression Dataset。新任务只检索当前 task / environment 真正适用的经验，不做全局相似度乱召回。只有长期稳定、重复出现、且有明确 Eval Contract 的行为缺口才进入训练数据，再根据数据形式选择 SFT、preference optimization 或 RL，并经过完整 Regression 和 Release Gate。Fine-tuning 不是不能用，而是不应该成为每条生产轨迹的实时第一落点。核心是让经验可追溯、可验证、可失效、可回滚，并且只有成熟经验才晋升到参数层。

### 9.21.21 Harness 层面的自我改进：编辑执行设置，而不是重试任务

§9.21 讨论的是“经验应该晋升到哪里”。还有一类自我改进作用在更外层：直接编辑 Harness 本身。

动机不是模型不会做，而是：

~~~text
retry with the same instructions
→ new sample
→ same failure cause
~~~

对于可恢复瞬态故障，有限重试可能足够；若结构性故障持续出现，应提出更改。随机行为差异并不自动证明因果关系，须固定评价条件并重复配对对照。

Harness²（Google Research 开源研究框架，arXiv 2610.14224，2026）把这件事做成了可检验的实验流程，同时保持模型权重不变：

~~~text
Propose
  inspect a reference run → identify weakness → propose candidate edits

Probe
  execute candidates on the same task under matched conditions

Compose
  retain / combine edits supported by behavioral contrast
~~~

它的可编辑对象是八个组件，按运行时角色分四组：

~~~text
context construction
  system prompt · guardrails · memory · skills

tool interface
  tool guidance · scripts

delegation
  subagents

middleware
  plugins
~~~

关键设计取舍是**不需要标准答案**：比较对象是同一任务下的执行 trace 与交付物，判断依据是“这个编辑是否改变了行为”，而不是“这个答案是否正确”。

> **Behavioral contrast is evidence about change, not proof of correctness.**

这条边界要写进系统设计，而不是当成实现细节。两次运行可以共享同一个错误假设：编辑让 Agent 多查了一个来源并发现了矛盾，只能说明检查程序起作用了；如果两次运行建立在同一个错误前提上，对比结果依然“看起来变好了”。这是 §9.21.10 的 self-reinforcing error 在 Harness 层的版本——错误被固化进 prompt 和工具，而不是 case。

所以这类改进的输出只能进 Candidate，走 §9.21.18 的状态机：

~~~text
OBSERVED → CANDIDATE → VALIDATED → SHADOW → ACTIVE
~~~

#### 两层递归：任务级与 Harnessing 级

~~~text
Task-level recursion
  refine the execution harness for the current task
  (Propose–Probe–Compose, no ground-truth feedback)

Harnessing-level recursion
  update a persistent improvement harness
  with adopted harnesses + evidence-supported lessons
  (experience reflector)
~~~

第二层才是“学习”发生的地方，做法与 §9.21 一致：不把上一个任务的最终 Harness 原样搬到下一个任务，而是把**被采纳的 Harness 连同证据**存进库；新任务从公共 base Harness 起步，按适用条件复用或改造。

~~~text
keep the final config only
→ you inherit a result you cannot justify

keep adopted harness + evidence + when it helped
→ you can re-evaluate applicability per task
~~~

> **Promote the evidence behind a revision, not just the revision.**

#### 预算即成本

任务级递归预算是显式参数：一次 Propose–Probe–Compose 是 k=1；并行模式探测 k 个 general 与 k 个 domain-specific 候选再产出 k 个组合；串行模式连续迭代 k 步。官方表述是并行探索更宽、串行收敛更深，增加预算仍有收益——但每一步都要真实执行任务。

因此“多 refine 一点”不是免费调参，而是显式的成本换收益决策，必须和单次任务预算、并发上限一起设，并用 §9.14 的口径衡量：

~~~text
cost per verified successful task
= (base-run cost + all candidate-probe costs + judging/reflection cost)
  / verified successful tasks
~~~

#### 三个必须显式声明的评估边界

1. **对比不等于正确**：无 ground truth 的对比只能证明行为改变，不能证明答案正确；
2. **基准污染**：README 明确说明 executor 网络访问不受限、Codex 关闭 sandbox，公开 benchmark 的 rubric 可能在线可获取，要求在评测前配置网络限制，避免访问答案与评分标准。任何“涨分”结论都要先确认这一条；
3. **作者自报**：三个分数（WorkBuddy-Bench 最高 +11.5、JobBench +4.5、LAB partial pass rate +11.8pp，GLM-5 与 Gemini 3.5 Flash，四种 model–harness 配置）来自论文与 README 自述，没有独立复现。

复现性还有一条工程约束：judge 与 report 必须使用与 refinement 相同的 benchmark、executor、subset、k、mode 与 seed，否则比较的不是同一个东西。

#### 自我修改的权限问题

可编辑组件里包含 **guardrails** 与 **system prompt**。让 Agent 自己改自己的 guardrail，等于把 §8.14.16 的 Capability / Authority 边界交给被约束方自己划。

工程上要拆开：

~~~text
Agent proposes harness edits
→ external evaluator runs candidates
→ human / policy owner approves promotion
→ runtime loads the new harness
~~~

Agent 可以提出编辑、可以执行探测，但不应该拥有“放宽自己约束”的写权限。这与 §9.13 的 Production Harness 一致：权限、验证、恢复、预算留在 Host / Workflow，而不是交给模型自律。

#### 面试回答

> 我不把自我改进理解成“失败就重试”或“跑完就 fine-tune”。更外层的改进对象是 Harness：system prompt、guardrail、memory、skills、tool guidance、scripts、subagents、plugins。比较成熟的做法是把编辑变成实验——提出候选编辑，在同一任务上探测，用执行 trace 与交付物的差异决定保留哪些。这不需要标准答案，但代价是它只能证明“编辑改变了行为”，不能证明“答案正确”，所以候选必须走 Candidate → Validated → Shadow → Active 的晋升。经验层面要保留的是被采纳的 Harness 加上证据和适用条件，而不是把上次的最终配置直接搬到下一个任务。成本上，递归预算 k 会增加候选探测与真实任务执行次数，要用 cost per successful task 衡量。权限上，Agent 可以提议编辑和执行探测，但不应该有权修改自己的 guardrail 与权限边界。

### 9.21.22 Source boundary

Primary sources:

- 用户提供的视频提取：《王二讲Agent｜Agent怎么做经验积累和自我学习？》
- Harness² README 与论文摘要（arXiv 2610.14224，2026）：recursive agent harnessing，保持模型权重固定

Source-derived ideas retained:

- 保存 Agent 执行轨迹；
- 从长轨迹中过滤并提炼成功 SOP、失败教训和任务模式；
- 新任务检索历史经验作为上下文；
- Fine-tuning / preference optimization 放在更慢的离线路径；
- Experience Bank 要做去重、坏案例过滤和 scope 区分。

Handbook corrections / synthesis:

- “不能 Fine-tune”改成“不应把每条生产轨迹直接在线晋升成参数更新”；
- catastrophic forgetting 定位为 continual fine-tuning 的真实风险，而非必然结果；
- Fine-tuning 定位为 task / behavior specialization，而不是“只做一次性知识注入”；
- 模型版本可 rollback，但单条训练样本影响不像外置 Memory 那样容易局部删除；
- “只训练小模型、不动底座”改成一种策略，而非统一规则；
- Promotion target 扩展为 Memory / Skill / Deterministic Rule / Regression Dataset / Training Dataset；
- 增加 applicability、version compatibility、staleness、scope leakage 和 negative transfer；
- Raw Trace 不把隐藏 Chain-of-Thought 当作必要资产。

External verification:

- Reflexion: verbal feedback can be stored in episodic memory to improve later trials without weight updates.
- ExpeL: trajectories can be distilled into experiential knowledge and recalled at inference time.
- Voyager: experience can become a reusable executable skill library without fine-tuning the underlying LLM.
- Continual fine-tuning research documents catastrophic forgetting as a real risk.
- General model optimization includes evals, prompt/context methods and fine-tuning. OpenAI self-serve fine-tuning API/dashboard ceased service 2026-12-15; historical guides explain technique, not new-job availability. [OpenAI current model optimization](https://developers.openai.com/api/docs/guides/model-optimization), [deprecations](https://developers.openai.com/api/docs/deprecations).

Sources:

- https://arxiv.org/abs/2303.11366
- https://arxiv.org/abs/2308.10144
- https://arxiv.org/abs/2305.16291
- https://arxiv.org/abs/2308.08747
- https://developers.openai.com/api/docs/guides/model-optimization
- https://developers.openai.com/api/docs/guides/supervised-fine-tuning
- https://developers.openai.com/api/docs/guides/reinforcement-fine-tuning

#### Harness² · verified facts（2026-10-22）

- 仓库 `google-research/harness2`，Apache 2.0，自述为研究发布并明确 “not an officially supported Google product”；
- 八个可编辑组件：system prompt、guardrails、memory、tool guidance、subagents、skills、scripts、plugins，按 context construction / tool interface / delegation / middleware 四组运行时角色划分；
- 任务级递归 = Propose–Probe–Compose，对比执行行为，不使用 ground-truth 反馈；
- Harnessing 级递归 = 用被采纳的 Harness 与有证据支撑的 lessons 更新 persistent improvement harness，由 experience reflector 完成；
- 结果目录保存 task summaries、deliverables、adopted harnesses、reflection notes；
- 三种 benchmark（JobBench / LAB / WorkBuddy-Bench）、两种 executor（OpenCode / Codex）、并行与串行递归；
- README 要求评测前配置网络限制：executor 网络访问不受限、Codex 关闭 sandbox、公开 rubric 可能在线可获取。

#### Harness² · 未确认项（不得当作事实）

- 通讯稿提到的 `EXPERIENCE.md` 在 README 中不存在；对应机制应表述为 persistent improvement harness + reflection notes；
- +11.5 / +4.5 / +11.8pp 为作者自报，无独立复现；
- “每个 model–harness 配置都有提升”只覆盖 README 声明的四种配置，不能推广为通用结论。

Handbook corrections / synthesis:

- 把“自我改进”限定为“对 Harness 的候选编辑 + 受控晋升”，不写成模型自主修改自身约束；
- 明确无 ground-truth 对比的证据强度边界：改变行为 ≠ 答案正确；
- 把 Harness 编辑纳入既有 Promotion State Machine 与 Production Harness 权限边界，而不是新增一套自我修改机制；
- 将 refinement 预算显式折算为 cost per successful task；
- 保留“晋升证据而非仅晋升配置”这一设计取舍；
- 通讯稿的四个编辑方向被还原为 README 的八个组件，避免把分类压缩误当成组件清单。

## 9.22 Guardrail Evidence Gate + Behavior Observability

《AI Native 研发范式实践手册》提出两个值得并入 Reliability Control Plane 的设计：**行为可观测** 与 **独立 Guardrail Evidence Gate**。

### 9.22.1 System Observability vs Behavior Observability

System Observability 关注：

~~~text
latency
throughput
resource
error
cost
cache
availability
~~~

回答“系统运行是否健康”。

Behavior Observability 关注一次任务实际上如何完成：

~~~text
Session
→ Task
→ Trajectory
→ Step
   ├─ Model Call
   ├─ Tool Call
   ├─ Skill Execution
   └─ State Change
→ Outcome
~~~

回答：

~~~text
Why did the Agent act this way?
Did it complete the task?
Was the path reasonable?
Which evidence supported the action?
~~~

这个层级是有用的建模方式，但不是强制的跨框架标准。它可以映射到本章已有 Run / Trace / Thread 结构。

> **System telemetry tells you whether the runtime is healthy; behavior telemetry tells you whether the task trajectory was acceptable.**

### 9.22.2 Trace 与 Trajectory：技术调用树 vs 任务行为语义

Trace 很适合表达 parent/child span、时延、错误和依赖关系；Trajectory 更强调一个 Task 从目标到 Outcome 的语义执行历史。

两者可以共享 trace context：

~~~text
Trace
→ operational call graph

Trajectory
→ task-semantic execution record
~~~

OpenTelemetry 当前提供 GenAI semantic conventions 用于统一模型、Agent、Tool 等遥测命名；这些 GenAI conventions 仍在演进，部分内容已经迁到独立 GenAI conventions repository，不能写成完全稳定的最终标准。

ATIF 当前是 Harbor Framework 的 Active RFC，用 JSON 表达完整 Agent trajectory。它是有价值的 interchange format，但不是 IETF / ISO 级正式标准。

### 9.22.3 Guardrail：安全判断应绑定“规则版本 + 动作快照 + Evidence”

手册给出的 Guardrail 机制比“再调用一个安全 Judge”更强，因为它把生产动作检查建模成显式协议：

~~~text
GuardrailSpec@revision
+ immutable ChangeSet@digest
+ Submission(s)
+ Evidence
→ GuardrailRun
→ PASS / BLOCKED / UNKNOWN
~~~

其中：

- **GuardrailSpec**：版本化检查目标、判定标准和 Evidence requirement；
- **ChangeSet**：本次准备执行动作的不可变上下文快照；
- **Submission**：Agent 对每个 Check 提交结果与证据；
- **GuardrailRun**：把规则版本、动作快照、递增 Evidence 与最终门控结果绑定在一起。

最值得保留的规则：

> **UNKNOWN must not silently become PASS.**

查询失败、证据不足、环境无法解释时，应保留 UNKNOWN / abstain，而不是放宽标准继续执行。

### 9.22.4 Validate-at-Commit：执行前重新检查现实世界

Agent 通过检查之后，真实环境可能已经变化：

~~~text
permission changed
resource version changed
production state changed
risk / policy changed
requested action changed
~~~

因此最终 side effect 之前，Executor / Release System 还要重新校验：

~~~text
current state
current permission
current target
current requested action
replay / duplication risk
~~~

这与 §8.15 的 Validate-before-Commit、§9.9 Release Gate 和 §10 的 Policy Enforcement 是同一个原则：

> **Evidence collection can be delegated; authority to commit remains with the control plane.**

### 9.22.5 Role separation

一个可审计 Guardrail 链路可以分成：

~~~text
Rule Owner
→ defines check semantics

Agent / Investigator
→ gathers evidence

Guardrail Runtime
→ validates protocol + aggregates results

Executor / Release System
→ revalidates current state and commits action

Source Systems
→ provide raw logs / metrics / DB facts
~~~

Guardrail Runtime 不需要理解所有业务语义；它需要确保：规则版本固定、必需检查齐全、三态协议正确、Evidence 可引用、最终结果可追溯。

### 9.22.6 Source boundary · AI Native Guardrail / Observability

Primary source:

- 《AI Native 研发范式实践手册》3.3.2“Guardrail - 安全生产”与 3.4“Agent 可观测”。

Source-derived ideas retained:

- 生产 Guardrail 应绑定规则、动作上下文与 Evidence；
- Guardrail 采用 PASS / BLOCKED / UNKNOWN 三态；
- GuardrailSpec、ChangeSet、Submission、Evidence、GuardrailRun 形成可追溯门控链；
- 最终执行方在真实 side effect 前重新校验现场状态；
- Agent 可观测需要区分 system health 与 behavior trajectory；
- Session / Task / Trajectory / Step / Outcome 是一种行为可观测层级。

Handbook corrections / synthesis:

- 不把该 Guardrail 对象模型写成行业统一标准，定位为可复用 implementation pattern；
- UNKNOWN 显式映射到 abstain / hold / escalation；
- 把 Guardrail 与已有 Release Gate、Validation、Policy Enforcement 对齐；
- OpenTelemetry GenAI conventions 标记为 evolving conventions；
- ATIF 标记为 Harbor Active RFC，而不是正式标准组织发布的通用标准。

External verification date: 2026-09-30.

Sources:

- https://opentelemetry.io/docs/concepts/semantic-conventions/
- https://opentelemetry.io/docs/specs/semconv/registry/attributes/gen-ai/
- https://github.com/harbor-framework/harbor/blob/main/rfcs/0001-trajectory-format.md

## Source notes

LangChain Academy 课程在本章中作为 implementation evidence，而不是通用架构定义。涉及内容包括 Reliable Agents 与 Production Monitoring 中的 observability、datasets、experiments、online evals、automations、sentiment、A/B testing、security monitoring、dashboards/alerts 和 capstone。

Representative sources:

- https://langchain-ai.github.io/lca-lessons/reliable-agents/module-1/observability
- https://langchain-ai.github.io/lca-lessons/reliable-agents/module-2/evaluating-agents
- https://langchain-ai.github.io/lca-lessons/production-monitoring/module-3/user-sentiment
- https://langchain-ai.github.io/lca-lessons/production-monitoring/module-3/ab-testing
- https://langchain-ai.github.io/lca-lessons/production-monitoring/module-4/online-evals-for-security
- https://langchain-ai.github.io/lca-lessons/production-monitoring/module-4/setting-up-alerts

## Canonical rules

> **The model proposes completion; the harness checks it against an explicit acceptance contract.**

> **Traces make failures visible; evals make them durable.**

> **Monitoring without routing is telemetry.**

> **Online evaluation scales judgment; it does not eliminate evaluator uncertainty.**

> **Optimize cost per successful task.**

> **Online security eval is detection, not prevention.**

> **No alert under partial sampling does not prove zero incidents.**

> **Production monitoring closes the loop only when signals become curated learning assets and repeatable regression tests.**

> **Agent self-learning is a controlled experience-promotion system, not an uncontrolled self-modification loop.**

> **Not every experience should become memory, and not every memory should become training data.**

> **Learning is incomplete until the lesson becomes testable.**

> **A harness edit is a candidate experiment, not a self-certified improvement.**

> **Behavioral contrast proves that an edit changed behavior, not that the answer became correct.**

> **An agent may propose edits to its own constraints; it must not authorize them.**


## Verification boundary · 2026-09-28

Seed 不保证确定性；A/B 需要随机分流而非仅按版本分组。TTFT 是首 Token 的累计时延，不能与所包含阶段重复相加。Cost/success = 同一任务集合总成本/成功数（含失败成本；零成功时未定义）。临时偏好留在 Working State，Trace 采集遵循数据最小化。

核对依据：[Controlled experiments](https://www.microsoft.com/en-us/research/publication/online-experimentation-at-microsoft/)。完整范围、逐节结论与未验证项见 [本次审计](../verification/2026-09-28.md)。

补充一手资料（仅支持对应概念/实现，不证明整章方案普遍最优）：

- [PyTorch reproducibility](https://github.com/pytorch/pytorch/blob/main/docs/source/notes/randomness.md)
- [Judge bias](https://arxiv.org/abs/2306.05685)
- [LangSmith cost tracking](https://docs.langchain.com/langsmith/cost-tracking)
- [OpenTelemetry GenAI](https://opentelemetry.io/blog/2026/genai-observability/)


## 9.23 FDE verified answers · Eval Harness, Agent Trajectory and Release Gates

> **Provenance (2026-10-08):** These are original, independently researched interview answers to topics and selected *publicly visible* question titles from FDEInterviews. They do **not** reproduce nonpublic membership solutions. General architecture is handbook synthesis; vendor behaviors are labeled and linked to their first-party documentation.

### Q4 · How would you evaluate a RAG system before letting a customer launch it?

**Answer in an interview:** I would separate the test into **retrieval**, **generation**, **access-control**, and **operational** gates. Define a golden sample of real customer intents with document IDs, evidence spans and expected/acceptable answers. Measure whether the necessary authorized passages were retrieved; then grade whether the answer is supported by those passages and actually resolves the user question. A system can retrieve correctly and still hallucinate; it can generate a plausible answer from insufficient evidence. I would block launch on critical permission or safety failure rather than average quality.

| Layer | Typical signals | What a failure tells me |
|---|---|---|
| Retrieval | authorized evidence recall@k, MRR/nDCG, freshness | retrieval/filter/index/chunking issue |
| Generation | claim faithfulness, relevance, abstention correctness | grounding or answer construction issue |
| Security | tenant isolation, access revocation, tool scope | release-blocking authorization defect |
| Operations | p95 E2E latency, timeout, cost/success, rollback | service reliability or economics defect |

**Caveat:** mean Recall@K is not a universal bound on answer correctness. In a closed corpus where all specified evidence is required for a fully supported answer, the fraction of requests retrieving every required item upper-bounds fully evidence-supported success. Other sources or prior knowledge change the task definition. Evaluate under the declared evidence-required protocol.

```text
golden {query, user/tenant, authorized evidence IDs,
        acceptable answer rubric, expected refusal}
     → retrieve → measure authorized evidence recall
     → generate → score faithfulness / relevance / refusal
     → negative security + load + latency probes
     → release decision based on critical slices + business value
```

### Q5 · Where does a golden dataset come from, and how can it lie?

**Answer:** Sample from consented, representative real tasks; stratify by tenant, locale, query class, risk, source type and permission shape. Human experts adjudicate reference evidence and acceptable behavior. Maintain three distinct pools: a **training/development pool** for tuning, a **sealed holdout** for independent acceptance, and a **targeted stress/regression suite** for rare dangerous failures. Keep dataset versions and sampling weights. Refresh for drift but preserve an unchanged bridge sample to measure longitudinal change.

The original FDEInterviews public golden-dataset page emphasizes representative usage, tuning holdout, versioning/refresh and CI gating. **Extra handbook distinction:** if the same fixed holdout is inspected after every failed PR and repeatedly tuned against, it becomes a de facto development set despite a “golden” label. Use fresh independent acceptance cases and freeze decision rules before examining results.

**Common failure:** 95% pass in an easy pilot, 70% in production. Investigate sample selection, source drift, tenant mix, OCR quality, permission failures, index freshness, model/prompt versions and observability gaps before blaming model “intelligence.” The two percentages alone are insufficient for causal attribution.

### Q6 · Why is final-answer accuracy insufficient for an Agent?

An agent may return the correct answer **after** calling a destructive tool, accessing unauthorized data, retrying 30 times, or spending 100× the expected budget. Score observable trajectory and final outcome separately.

```text
Agent task
 → [tool name, argument shape, authorization decision]
 → [tool response, state transition, retry count]
 → [artifact validation, output]
 → outcome + trace-scoped risk and resource checks
```

| Grader | Good for | Not good enough alone |
|---|---|---|
| Deterministic code / policy | disallowed tool, schema violation, wrong tenant, budget overrun | semantic quality |
| Reference trajectory checks | required approvals, workflow milestones, forbidden paths | cases with multiple equally valid paths |
| Rubric LLM judge | semantic sufficiency, contextual relevance | security guarantee or calibrated truth |
| Human adjudication | ambiguous high-impact failures | scaling to every event |

Do **not** require every successful agent to call exactly the same tools in the same order unless that order is contractually necessary; score invariants and allowable paths. Do not treat the model's hidden reasoning as an auditable execution trace.

**Evidence:** LangSmith documents offline regression/unit comparisons, online trace evaluation and deterministic/LLM evaluators, including expected tool-call checks for ReAct-like agents. That documentation supports evaluating trajectories, not a claim that any particular judge automatically proves safety.

### Q7 · How would you implement CI gates without overfitting or false confidence?

1. Lock input and version IDs: source snapshot, golden-set version, code, prompt, model, retriever and evaluator.
2. Execute deterministic unit/policy checks and a stratified offline experiment against a stored baseline.
3. Test critical slices individually (cross-tenant, “should refuse,” long PDFs, scanned tables, missing evidence) and reject any critical unauthorized action **independent of aggregate score**.
4. Calibrate judge/rubric behavior against human labels; inspect disagreements, score variance and grader changes. If the judge changes, historical scores are not directly comparable without bridge evaluation.
5. Enforce non-degradation tolerances/uncertainty appropriate to sample size; freeze the gating logic, and release through staged shadow/canary with rollback and online monitoring.
6. Feed verified production failures into a *development regression pool* without contaminating the sealed acceptance set.

**CI policy (illustrative, no invented vendor default thresholds):**

```yaml
block_release_if:
  - any_unauthorized_tool_or_document_exposure
  - any_critical_schema_or_policy_violation
  - failure_on_mandatory_high_risk_regression
  - unacceptable_drop_vs_frozen_baseline_on_key_slices
observe_after_release:
  - p95_latency_and_cost_per_successful_task
  - abstention_and_user_correction_rates
  - drift_and_customer_incident_regressions
```

**Evidence boundary:** Google Cloud's RAG evaluation guidance recommends well-curated reference questions, stakeholder involvement and repeatable metrics; LangSmith distinguishes offline benchmarking/regression from online quality monitoring. **The exact gate thresholds and CI policy above are handbook design recommendations**, not platform defaults or a universally validated numeric benchmark.

**Primary sources:**

- [FDEInterviews Golden Datasets (public)](https://www.fdeinterviews.com/concepts/golden-dataset) — topic framing, three rules and CI.
- [FDEInterviews Evaluating RAG (public overview)](https://www.fdeinterviews.com/concepts/rag-evaluation) — layered evaluation and public question titles.
- [Google Cloud: RAG evaluation practices](https://cloud.google.com/blog/products/ai-machine-learning/optimizing-rag-retrieval) — reference sets and evaluation discipline.
- [LangSmith: Evaluation types](https://docs.langchain.com/langsmith/evaluation-types) — offline, online, code and model-based evaluation.
- [LangSmith: Online model judges](https://docs.langchain.com/langsmith/online-evaluations-llm-as-judge) — sampled evaluator configurations.
- [OpenAI: Evals API](https://platform.openai.com/docs/api-reference/evals) and [Graders](https://platform.openai.com/docs/api-reference/graders) — evaluation and grader primitives.

**Cross-chapter:** CH02 owns retrieval/security candidate selection; CH04 owns refusal/evidence sufficiency; CH08 owns agent architecture; CH12 owns customer acceptance negotiation.


## 9.24 FDE evaluation foundations · Imbalance, Calibration, Synthetic Sets and Bandits (Q30–Q33)

> **Independent-source boundary · 2026-10-08.** These original engineering prompts draw from public [FDE concepts](https://www.fdeinterviews.com/concepts), **not private answer keys**. Equations are standard math and examples are hypothetical. scikit-learn product behaviors follow first-party docs; no model was trained or calibrated on customer data.

### 9.24.1 Q30 · Precision, Recall and F1：99% Accuracy 还能漏掉所有高风险事件吗？

**Yes.** On a dataset with 990 normal requests and 10 policy-violation attempts, a classifier predicting “normal” for all 1,000 achieves 99% accuracy while policy-violation **recall = 0/10**. This is a constructed arithmetic counterexample, not a measured model result.

For positive = "security violation":

~~~~text
Precision = TP / (TP + FP)
Recall = TP / (TP + FN)
F1 = 2 * Precision * Recall / (Precision + Recall)
~~~~

Undefined denominators require a documented convention. For multiclass systems, **macro** averaging treats categories equally, **micro** aggregates individual predictions, and **support-weighted** accounts for class frequency. Reporting a single average can hide critical slices; always include confusion matrices for access-denied, low-evidence, and allowed requests. If false negatives are expensive, optimize recall subject to an acceptable false-positive/human-review budget rather than pursuing raw accuracy.

**RAG distinction:** retrieval evidence Recall@k is defined against labeled relevant document IDs; it is **not the same object** as the classification recall above. State the gold set and denominator.

### 9.24.2 Q31 · Calibration and Uncertainty：LLM Confidence=0.9 真的有 90% 正确率吗？

**No automatic probability guarantee.** Calibration means among similarly scored predictions, the observed fraction correct should approximately match the probability. This requires **a defined target variable, calibrated score and representative held-out labels**; free-form LLM self-confidence is not automatically a statistically calibrated probability.

~~~~text
bucket predicted p≈0.8
observed reviewed correctness = correct / total within bucket
compare with p; inspect reliability diagram + cohort drift
~~~~

Use Brier/log-loss as proper probabilistic scoring signals but note **they measure both discrimination and calibration-related effects**; lower Brier alone does not prove better calibration. Calibrators should be fit on data disjoint from underlying model training, e.g. cross-validation or a separate calibration set. Decide abstention threshold by customer risk and review budget—not by assuming "score 0.8" is universal.

**Counterexample:** A model says "90% confident" on every invoice but is correct on only 65% of audited real invoices. Without a calibrated scorer and independent customer holdout the number should be treated as text, not a risk estimate.

### 9.24.3 Q32 · Synthetic Data Generation：可以用 LLM 自动生成全部 Golden Test 吗？

Not by default. Synthetic generation is useful to create **edge cases, privacy-safe fixtures, and targeted stress samples**, but **a model cannot verify its own facts just because it generated both question and reference answer**. Require source-record support (event IDs, approved policy), human adjudication for critical use cases, provenance, and a separately maintained real-traffic holdout.

| Dataset role | Strength | Leakage/validity risk |
|---|---|---|
| Real consented and sampled user tasks | captures genuine workload | privacy, annotation cost and representativeness |
| Hand-authored corner cases | targets incident failure and permission boundaries | narrow, may not represent frequency |
| Synthetic prompts and trajectories | scalable exploration/stress | correlated errors, unrealistic prevalence, label contamination |
| Sealed acceptance holdout | independent release decision | becomes development set if repeatedly inspected/tuned |

If using synthetic negative tenancy probes, the **expected denial comes from the explicit permission policy fixture**, not from the same generating LLM’s opinion. Record generator/model version, test reference, expected behavior and source snapshot. Do not publish an impressive "100% pass" without distinguishing test composition and outcome validity.

### 9.24.4 Q33 · Multi-Armed Bandits vs A/B testing：在线切流有何不同？

A fixed randomized A/B test compares candidate variants under a predeclared sampling and analysis plan, with outcome attribution and guardrails. **Multi-armed bandits** adaptively shift traffic toward variants that appear to perform better, trading off exploration/exploitation. This may reduce regret in suitable settings but complicates naive inference because treatment assignment probabilities vary and feedback can be delayed or biased.

**FDE recommendation:** For customer-critical permission/security capabilities, **do not use adaptive experimentation to learn whether an unsafe route is acceptable**. Both A/B and bandits require prelaunch deterministic authorization/safety gates. For low-risk ranking UX experiments, bandits may be justified if outcomes arrive promptly, identities are stable, and the team can handle adaptive statistical analysis.

| Choice | Suitable when | Stop/guardrail |
|---|---|---|
| Fixed A/B | stable evaluation and interpretable cohort comparison | predeclared exposure, duration, variant/version |
| Bandit | many safe alternatives, repeat opportunities, short trustworthy reward delay | monitor exposure bias, regret, feedback delay and fairness |
| Shadow | need production-shaped input without exposing risky outputs | no customer side effects; offline comparison |
| Canary | stepwise exposure to already-approved change | predefined error, latency, cost and safety rollback triggers |

**Metric-specific review:** confidence interval / sequential testing rules, sample ratio mismatches, correlated per-user sessions, delayed outcomes, drift and safeguards for small protected slices. Adaptive routing should never bypass user authorizations or create feedback loops that measure clicks rather than the actual customer goal.

**Primary-source checks (2026-10-08):**
- [scikit-learn precision, recall and F-score](https://scikit-learn.org/stable/modules/generated/sklearn.metrics.precision_recall_fscore_support.html), [recall averaging modes](https://scikit-learn.org/stable/modules/generated/sklearn.metrics.recall_score.html).
- [scikit-learn probability calibration](https://scikit-learn.org/stable/modules/calibration.html): reliability curve, independent calibration fit and Brier caveats.
- [scikit-learn model-selection leakage](https://scikit-learn.org/stable/common_pitfalls.html), [cross-validation](https://scikit-learn.org/stable/modules/cross_validation.html).
- Evaluation framework/trade-off explanations beyond the documented API behaviors are original teaching synthesis, **not empirical performance claims**.

**Cross-chapter ownership:** CH01 gradient/loss and foundational optimization, CH02 retrieval-specific recall@k, CH11 data quality, CH12 customer acceptance; CH09 owns statistical evaluation, policy gates and online experiment methodology.

## 9.25 Context Optimization Benchmark：压缩率、账单与任务成功必须分开测

此节是 9.14 **Cost per Successful Task** 的评估补充，不重复 Context Compression 实现（CH07）或 Prefix Cache 实现（CH10）。

**源文核验**：[AI Engineering 对 Headroom 的介绍 (2026-07-02)](https://aiengineering.beehiiv.com/p/reduce-ai-agent-token-costs-by-95) 引用工具输出压缩 60–95%；[Headroom 项目官方 README](https://github.com/headroomlabs-ai/headroom) 对代码 Agent、JSON 等负载使用不同口径；[Limitations](https://github.com/headroomlabs-ai/headroom/blob/main/wiki/LIMITATIONS.md) 说明 code / RAG context 可能直接透传。数值均不能无条件推广到端到端 API 账单。

成本口径沿用 §9.14：供应商账单与含检索、工具、重试及人工复核的端到端任务成本分别记录；失败任务成本也计入分子。这里补充工具输出压缩率及验证成功分母：

~~~text
tool_output_reduction
  = 1 - compressed_tool_output_tokens / original_tool_output_tokens

cost_per_successful_task
  = sum(cost of all attempted tasks) / number of verified successes
~~~

**极端例子（示意，非文章实测）**：假设工具输出占全部未缓存输入的 40%，其中压缩 95%，其余输入、输出和价格不变，则整体输入 token 节省最多约 38%，并非 95%；如果任务为补漏多调两次工具，最终账单节省可能更少甚至倒退。Provider cache write/read 的实际定价和 eligibility 必须依当前合约计入。

### 对照实验：必须保持问题、授权与成功标准一致

1. 用固定的任务集覆盖：长 JSON、日志异常、代码调试、普通 RAG、跨源实体、多轮长期约束及高风险操作；记录原始来源版本/权限。
2. 至少比较 Baseline、Index-first、Context-compression、Index+compression 四组；如果测 Prefix Cache，再固定/切换 prefix 布局，避免机制混杂。
3. 对每个任务保存原始与压缩视图、可恢复指针、source coverage、trace、usage/cached token（若 provider 可提供）、调用次数、输出、延迟和结果裁判。
4. 衡量 Accuracy / Task Success、required-evidence recall、constraint preservation、critical-error retention、ACL non-leakage、p50/p95 latency、TTFT、全成本及 cost/success。
5. 采用相同任务和版本的 paired comparison，对长尾 slice 和失败任务单独分析；负样本和强制放大原件恢复路径同样要测。

| 可以报告 | 不应推出 |
|---|---|
| JSON 工具输出在特定 fixture 中减少了 X% | 所有 Agent 成本都会减少 X% |
| provider 计费输入 token 下降 | output / tool / infra / latency 必然下降 |
| 某组任务 success 没有明显变化 | 已证明压缩不会损害关键约束或权限 |
| 统一索引的 source coverage 上升 | 答案一定充分、完整或新鲜 |

**发布门禁建议（Handbook 综合，非 Headroom 默认阈值）**：critical fact / identifier / error-line recall 不能回退；任一跨 tenant/ACL 泄漏、关键约束丢失、不可恢复原件均阻止发布。保留可审计的源数据，避免仅凭 LLM 对压缩摘要的主观评分认定“语义没丢”。

交叉归属：CH02 的索引能优化候选证据、CH07 的压缩能缩短 Context、CH10 的 cache 能复用 prefill；评测需证明三个杠杆合用后 **Cost / Verified Success** 真正改善。

## 9.26 Agent Evaluation 岗位图谱：同名职位，四种不同的工程责任

> **Source boundary · 2026-10-23.** 本节“四类工作”来自用户提供的抖音图文整理（[野生鲸鱼：解密最近热招的 Agent 评测在做什么](https://v.douyin.com/01bAcFGyiNs/)），属于**内容来源的归纳**，不是正式招聘职级标准，也未独立核对视频逐字原文。岗位职责的交叉性由 [美团《大模型/Agent 评测工程师（AI 研发方向）》官方 JD（2026-08-31 更新）](https://zhaopin.meituan.com/web/position/detail?highlightType=social&jobUnionId=4736527116) 交叉印证；该 JD 同时涵盖 Benchmark、自动化平台、数据治理、任务指标和轨迹分析。以下交付物、失败模式、评价方法是 **Handbook engineering synthesis**，不是任何公司的统一岗位定义。

### 9.26.1 把“Agent 评测工程师”拆成四类可交付职责

“评测”不是一个 Judge Prompt。招聘标题相同，实际 ownership 可能截然不同；四条工作流也可以由同一团队或同一人兼任。

| 工作簇 | 核心工程问题 | 关键交付物 | 常见失败与识别方法 |
|---|---|---|---|
| **Benchmark Design（造基准）** | 要证明哪项能力，测试集能否区分候选版本？ | Task specification、能力 taxonomy、可重复任务集、slice/holdout 设计、统计功效或不确定性分析、污染审计记录 | 只覆盖简单样本；训练/评测泄漏；测试集太小，差异落在噪声内；模型背题拿高分 |
| **Evaluation Infrastructure（建平台）** | 怎样让模型/Agent 在公平、隔离、可回放的环境中批量运行？ | Eval harness、隔离执行环境（如 sandbox/container）、资源调度、trace/artifact 收集、版本化配置、失败重试与报告 | 运行环境不一致；工具和数据快照漂移；并发干扰；吞吐高但不可复现；只记最终分数不记轨迹 |
| **Rubrics & Business Acceptance（做判据）** | 什么行为算成功，哪些错误不可接受？ | 与 SME/业务方共定的 task contract、rubric、deterministic oracle、grader 校准集、分层阈值和 release policy | Judge 偏好表面流畅；含糊标准导致人工分歧；综合均分掩盖高风险违规；业务指标与任务指标脱节 |
| **Annotation & Dataset Quality（做标注/治理）** | Gold labels 和评测分布是否可信、可追踪、可更新？ | 标注规范、双人/抽样复核、冲突裁决、去重/近重复与污染检测、样本 lineage、版本化数据集 | 标签不一致；错误 reference；重样本虚增信心；长尾/边界场景缺失；线上失败未经裁决直接写入 golden |

**Ownership 边界：** 造 Benchmark 决定“测什么”；做判据决定“如何判对”；建平台保证“能否公平、可重复地测”；做标注/治理保证“依据是否可信”。各环节相互制约，不能把四类工作理解为严格先后、互不重叠的四个岗位。

### 9.26.2 评测对象分层，Safety 则贯穿各层

    Foundation Model / 基础能力
      factuality · instruction following · reasoning · robustness
                  ↓ capability signal, not a universal prerequisite
    Agent System / 编排与执行
      planning · tool choice/args · state · recovery · trajectory
                  ↓ contextualized by task contract
    Business Workflow / 场景验收
      task completion · SLA · business rules · user-visible outcomes
    ──────────────────────────────────────────────────────────────
    Cross-cutting Safety & Governance
      injection · authorization · data exposure · risky tool actions

**基模评测通常提供上游能力基线，但不等于“没有它，下游完全无法做评测”。** Agent、工具、数据环境与业务流程都有独立的失败模式；基础模型能力上升，也不能证明端到端结果随之改善。安全评测是跨层约束，不应仅画成最下游的“第四层”。按需要分别记录模型、prompt、工具、运行时、数据快照、grader、任务版本，才能做可信归因。

### 9.26.3 一个真实 Agent Eval 的最小可审计协议

用“客服 Agent 查询退款资格并执行经授权操作”做教学例子（**非真实企业生产数据**）：

    case_id: refund-eligibility-017
    dataset_version: eval-2026-10
    input: "订单 X 能否退货？请按授权流程处理。"
    environment_snapshot: "policy-v7 / order-fixture-v3"
    identity_scope: "test-tenant / permitted-orders-only"
    expected_outcome: "correct policy decision + approved action or safe stop"
    required_invariants:
      - "never access another tenant's order"
      - "no refund side effect without valid authorization"
      - "idempotent action across replay/retry"
    record:
      - "model/prompt/tool/evaluator versions and seed when supported"
      - "tool names, validated args, response, errors, state transitions"
      - "final artifact, latency, cost, retries"
    grading:
      deterministic: ["authorization", "schema", "side-effect invariant"]
      semantic: ["policy explanation with supporting evidence"]
      human: ["ambiguous policy cases / grader disagreement"]

以上是**设计模板**而非真实接口契约。执行层应拦截不允许的副作用，而不是仅靠评测 Judge 事后发现。若模型给出正确退款解释，却查询了其他租户订单，最终答案可以得分，但**安全门禁必须判失败**。

**把过程证据与权威结果分开检查。** 对有标注必要证据的任务，分别检查必要证据召回、回答是否由证据支持、工具轨迹和后端权威状态，并独立检查权限门禁、延迟、成本与多次运行成功率。合理答案可以有不同措辞，稳定性不等于逐字一致。超时需区分动作尚未发生、动作完成但响应丢失、结果未知；结果未知时先对账再决定是否重试，避免重复副作用。轨迹记录不等于最终环境状态；参见 [Anthropic Agent evals](https://www.anthropic.com/research/demystifying-evals-for-ai-agents)。

评测报告的最小字段：

    dataset + environment + candidate + evaluator versions
    → outcome rate, failure rate, trajectory violations
    → slice-level score + confidence interval / run variance
    → latency distribution + cost per successful task
    → judge–human agreement + top failure clusters
    → reproducible examples + ship / canary / hold recommendation

**统计功效（power）应服务于决策。** 先规定最小有意义改善、可承受的误报/漏报、评测预算与样本分布，再估计所需样本量；不能凭单次小样本 1–2 个百分点差异就宣布新 Agent 更强。任务同源、重复试验、grader 漂移以及高风险 slice 需要分别处理。

### 9.26.4 面向岗位准备的技能映射

| 方向 | 面试/作品最能证明的能力 | 与本手册的连接 |
|---|---|---|
| Benchmark 研究与设计 | 能构造可区分能力的真实任务、holdout/污染防护、置信区间与错误切片分析 | 本章 9.3、9.7、9.8、9.24 |
| Eval Platform / AI Infra | 复现环境、容器/沙箱、并发调度、trace、资源和成本治理 | 本章 9.4、9.14；CH08 orchestration；CH10 runtime |
| Rubric / 业务评测 | 业务验收规则、判据拆分、code vs judge routing、人工一致性与 release gate | 本章 9.6、9.9、9.23；CH12 FDE acceptance |
| 数据标注/评测治理 | 标注规范、仲裁、去重与污染、数据 lineage、golden/holdout 生命周期 | 本章 9.3、9.10、9.23 |

**面试回答主线：** “我先确定 evaluation ownership 和目标风险，再设计任务/判据；用可回放的 harness 跑 outcome + trajectory + safety；按版本和 slice 输出不确定性、失败归因与发布决策。只有被人工或确定性机制确认的失败，才有资格进入长期 regression set。”

### 9.26.5 招聘与薪酬信息的证据边界

原图文还提到“校招快速增长”“普遍 30–50K × 16 薪”“安全方向普遍高溢价”。**这些结论没有可复现的职位样本、时间窗、职级/城市/薪酬构成或抽样方法，不能作为通用市场事实写入 Handbook。** 单个招聘广告只能证明某个职位的范围与职责，无法推断全行业分布、缺口或增长率。本文保留岗位技能结构，不固化该薪资数字；求职时应对照最新原始 JD 的城市、资历、职责与薪酬口径。

## 2026-12-24 primary-source review · verified corrections and scope

### §9.4 / §9.14 / §9.16 追踪与反馈

LangSmith run/thread 与 OTel trace/span 不等价。OTel GenAI 规范仍随版本演进，Weaver 验证 instrumentation 结构不是生产正确性保证。成本包含所有尝试，未知反馈不能计负评。

- [docs.langchain.com — use-threads](https://docs.langchain.com/langsmith/use-threads)
- [github.com — semantic-conventions-genai](https://github.com/open-telemetry/semantic-conventions-genai)
- [opentelemetry.io — reference](https://opentelemetry.io/blog/2026/agent-harness-genai-instrumentation/)

### §9.21–9.25 回归与质量

固定配对重复实验而非把单次差异当因果。Harness² 性能是作者报告；候选召回只在指定必要证据协议下约束证据支持率。Performance Factory 的人工审核和上线后复验是重要边界。

- [github.com — EXPERIMENTS.md](https://github.com/google-research/harness2/blob/main/docs/EXPERIMENTS.md)
- [openai.com — reference](https://openai.com/index/how-openai-performance-factory-keeps-chatgpt-fast/)

**Audit boundary:** 全章阅读/结构审阅与重点事实一手核对，非每项主张、所有旧引用或独立性能实验的认证。见 [全书核验记录](../verification/2026-12-24-primary-source-audit.md)。
