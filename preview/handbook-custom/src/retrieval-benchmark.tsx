"use client";

import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { captureReaderPortalPosition, restoreReaderPortalPosition, type ReaderPortalPosition } from "./reader-portal-position";
import { createPortal } from "react-dom";
import snapshot from "./retrieval-benchmark-data.json";
import "./teaching-experiments.css";

const methods = ["grep", "literal", "bm25"] as const;
type Method = typeof methods[number];
type Depth = 1 | 5;
type Copy = readonly [string, string];
const names: Record<Method, Copy> = {
  grep: ["字面扫描", "Literal scan"],
  literal: ["Atlas 排序", "Atlas ranker"],
  bm25: ["BM25", "BM25"],
};
const tr = (en: boolean, zh: string, english: string) => en ? english : zh;
const isHit = (rank: number | null, depth: Depth) => rank !== null && rank <= depth;
const fmt = (n: number) => n.toLocaleString("en-US");

function RetrievalBenchmark({ en }: { en: boolean }) {
  const [depth, setDepth] = useState<Depth>(5);
  const [method, setMethod] = useState<Method>("bm25");
  const [question, setQuestion] = useState(0);
  const q = snapshot.cases[question];
  const row = snapshot.methods[method].rows[question];
  const count = snapshot.cases.length;
  const title = tr(en, "一次检索实验，结果差在哪里？", "Where did retrieval results differ?");
  const name = (m: Method) => names[m][en ? 1 : 0];
  const selectedHit = isHit(row.rank, depth);
  return (
    <section className="atlas-figure-shell atlas-experiment atlas-retrieval-benchmark" id="retrieval-benchmark-demo"
      aria-labelledby="retrieval-benchmark-heading"
      data-depth={depth} data-method={method} data-question={q.id}>
      <header className="bfs-head atlas-experiment-head">
        <h3 className="bfs-title" id="retrieval-benchmark-heading">{title}</h3>
        <span className="atlas-experiment-tag">{tr(en, "本地实测 · 冻结样本", "Measured · frozen snapshot")}</span>
        <p className="bfs-subtitle">{tr(en,
          "在同一份双语索引上比较三种检索方法。切换命中深度、方法和题目，查看真实结果。",
          "Compare three retrieval methods on one bilingual index. Change ranking depth, method and question to inspect measured results.")}</p>
      </header>
      <div className="atlas-experiment-controls" role="group" aria-label={tr(en, "命中深度", "Hit depth")}>
        {([1, 5] as const).map(k => <button key={k} type="button" aria-pressed={depth === k} onClick={() => setDepth(k)}>Hit@{k}</button>)}
      </div>
      <div className="atlas-benchmark-bars" aria-live="polite">
        {methods.map(m => {
          const hits = snapshot.methods[m].rows.filter(r => isHit(r.rank, depth)).length;
          return <div key={m} className="atlas-benchmark-row" data-method={m} data-selected={m === method}>
            <span>{name(m)}</span>
            <div className="atlas-benchmark-track" role="img" aria-label={name(m) + " " + hits + "/" + count}>
              <span className="atlas-benchmark-fill" style={{ width: (100 * hits / count) + "%" }} />
            </div>
            <output className="atlas-benchmark-count">{hits}/{count}</output>
          </div>;
        })}
        <div className="atlas-benchmark-axis" aria-hidden="true"><span>0%</span><span>50%</span><span>100%</span></div>
      </div>
      <p className="atlas-experiment-note">{tr(en,
        "平均前五项证据字符量：BM25 " + fmt(snapshot.methods.bm25.meanContextChars) +
        "，字面扫描 " + fmt(snapshot.methods.grep.meanContextChars) + "。更多证据不等于更好的回答，也不是 token 成本。",
        "Mean top-five context characters: BM25 " + fmt(snapshot.methods.bm25.meanContextChars) +
        " vs literal scan " + fmt(snapshot.methods.grep.meanContextChars) + ". More evidence is not answer quality or token cost.")}</p>
      <div className="atlas-benchmark-inspector">
        <label htmlFor="retrieval-benchmark-method">{tr(en, "逐题查看", "Inspect each question")}</label>
        <select id="retrieval-benchmark-method" value={method} onChange={event => {
          const value = event.target.value;
          if (methods.includes(value as Method)) setMethod(value as Method);
        }}>
          {methods.map(m => <option key={m} value={m}>{name(m)}</option>)}
        </select>
      </div>
      <div className="atlas-benchmark-grid" role="group" aria-label={tr(en, "开发题命中情况", "Development question outcomes")}>
        {snapshot.cases.map((c, i) => {
          const hit = isHit(snapshot.methods[method].rows[i].rank, depth);
          const outcome = tr(en, hit ? "命中" : "未中", hit ? "Hit" : "Miss");
          return <button key={c.id} type="button" aria-pressed={i === question}
            data-hit={hit} data-question-id={c.id} aria-label={c.id + " " + outcome}
            onClick={() => setQuestion(i)}>
            <span>{c.id}</span><small>{outcome}</small>
          </button>;
        })}
      </div>
      <div className="atlas-benchmark-detail" aria-live="polite" aria-atomic="true">
        <p className="atlas-benchmark-detail-id">{q.id} · {q.kind === "exact" ? tr(en, "字面查询", "Literal query") : tr(en, "改写类查询", "Paraphrase-type query")} · Hit@{depth}</p>
        <strong lang={q.lang}>{q.query}</strong>
        <p>{tr(en, "已标注相关节排名：", "Known relevant section rank: ")}
          <b>{row.rank === null ? tr(en, "前五项未命中", "Not in top five") : "#" + row.rank}</b>
          {" · "}{tr(en, "当前深度：", "At selected depth: ")}{selectedHit ? tr(en, "命中", "Hit") : tr(en, "未命中", "Miss")}
          {" · "}{tr(en, "前五项证据字符：", "Top-five context characters: ")}{fmt(row.contextChars)}</p>
      </div>
      <details className="atlas-experiment-disclosure">
        <summary>{tr(en, "查看最多五项原始返回结果与已标注来源", "Inspect top-five returned section anchors and known labels")}</summary>
        <div className="atlas-benchmark-sources">
          {row.retrieved.length ? <ol>{row.retrieved.map(href =>
            <li key={href}><a href={href}>{href.split("/").at(-1)}</a>
              {q.relevant.includes(href) && <span className="atlas-benchmark-known">{tr(en, " · 已标注相关", " · Known relevant")}</span>}
            </li>)}</ol> : <p>{tr(en, "本方法未返回结果。", "No results were returned.")}</p>}
          <p>{tr(en, "已标注相关节（非穷尽）：", "Known relevant sections (non-exhaustive):")}</p>
          <ul>{q.relevant.map(href => <li key={href}><a href={href}>{href.split("/").at(-1)}</a></li>)}</ul>
        </div>
      </details>
      <p className="atlas-experiment-caption">
        {tr(en, snapshot.sections + " 节 · " + count + " 道开发题 · 非留出测试。Hit@k 指至少一个已标注相关节进入前 k 项，不是答案准确率。没有向量、模型调用或 token 计费。数据冻结于 2026-12-24。",
          snapshot.sections + " sections · " + count + " development questions · not held-out. Hit@k means a known relevant section appears in the first k results, not answer accuracy. No vectors, model calls or token billing. Snapshot: 2026-12-24.")}
        {" "}<a href={"https://github.com/Kevoyuan/ai-engineer-handbook/tree/" + snapshot.sourceCommit + "/examples/retrieval-lab"} target="_blank" rel="noreferrer">
          {tr(en, "实验方法与题集", "Method and question set")}</a>
        {" · "}<span className="atlas-benchmark-hash">SHA-256 {snapshot.indexSha256.slice(0, 12)}</span>
      </p>
    </section>
  );
}

/** Separate teaching surface under the canonical CH02 retrieval-without-vectors
 * section. It neither replaces the authorization Lab nor adds a second concept-demo. */
export function RetrievalBenchmarkGuide({en, pane, onReady}: {
  en: boolean; pane: RefObject<HTMLDivElement | null>; onReady: (ready: boolean) => void;
}) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  const position = useRef<ReaderPortalPosition | null>(null);
  useLayoutEffect(() => {
    const anchor = pane.current?.querySelector("#retrieval-without-vectors");
    if (!anchor) return;
    const slot = document.createElement("div");
    slot.className = "atlas-experiment-slot atlas-retrieval-benchmark-slot";
    position.current = captureReaderPortalPosition(pane.current, anchor);
    anchor.append(slot);
    setHost(slot);
    return () => { position.current = null; slot.remove(); };
  }, [pane, en]);
  useLayoutEffect(() => {
    if (host) {
      restoreReaderPortalPosition(position.current);
      position.current = null;
    }
    onReady(Boolean(host));
    return () => onReady(false);
  }, [host, onReady]);
  return host ? createPortal(<RetrievalBenchmark en={en}/>, host) : null;
}
