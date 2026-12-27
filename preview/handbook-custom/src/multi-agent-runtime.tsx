"use client";
import {useEffect,useLayoutEffect,useRef,useState,type RefObject} from "react";
import {createPortal} from "react-dom";
import {useReducedMotion} from "motion/react";
import {captureReaderPortalPosition,restoreReaderPortalPosition,type ReaderPortalPosition} from "./reader-portal-position";
import {runtimeModes,runtimeFrames,poolAt,estimateDelegation,type RuntimeMode,type LaneState,type Copy} from "./multi-agent-runtime-model";
import "./teaching-experiments.css";
import "./multi-agent-runtime.css";
import {RuntimeTopology} from "./multi-agent-topology";

const modes: Record<RuntimeMode,Copy> = {
  single:["单 Agent","Single agent"],
  workflow:["固定 Workflow","Fixed workflow"],
  sync:["同步子代理","Sync delegation"],
  async:["动态异步子代理","Async delegation"],
  shared:["共享任务池","Shared-state coordination"],
};
const states: Record<LaneState,Copy> = {
  absent:["无","None"], idle:["待命","Idle"], working:["执行","Run"], waiting:["等待","Wait"],
  returned:["已返回","Return"],verifying:["核验","Check"],accepted:["通过","Pass"],
};
const tr=(en:boolean,zh:string,english:string)=>en?english:zh;
type Lane = "main"|"a"|"b";

function SharedPool({step,en}:{step:number;en:boolean}) {
  const snapshot=poolAt(step);
  const t=(zh:string,english:string)=>tr(en,zh,english);
  const states={ready:t("可认领","Ready"),claimed:t("已认领","Claimed"),candidate:t("候选待验收","Candidate"),landed:t("验收已合并","Landed")};
  return <section className="runtime-pool" aria-label={t("共享任务池示意","Illustrative shared task pool")}>
    <h4>{t("共享记录 · SQL / Git","Shared records · SQL / Git")}</h4>
    <div className="runtime-table-strip">
      {[
        ["announce",t("全局指令","Global orders")],
        ["assign",t("所有权","Ownership")],
        ["notes",t("计划和进度","Plans and progress")],
        ["subtasks",t("原子认领","Atomic claim")],
        ["landed",t("已验证产物","Verified artifacts")],
      ].map(([name,label])=><div key={name}><code>{name}</code><span>{label}</span></div>)}
    </div>
    <div className="runtime-pool-rows">
      {snapshot.tasks.map(task=><div data-pool-task={task.id} data-owner={task.owner??""} data-state={task.state} key={task.id}>
        <strong>{t("任务","Task")} {task.id}</strong><span>{task.owner?t("负责者","Owner")+" "+task.owner:t("未认领","Unclaimed")}</span><b>{states[task.state]}</b>
      </div>)}
    </div>
    <p className="runtime-pool-status" data-duplicate-rejected={snapshot.duplicateRejected} data-landed={snapshot.landed}>
      {snapshot.duplicateRejected?t("重复认领已拒绝；原所有权不变。","Duplicate claim rejected; original ownership retained."):t("尚无认领冲突。","No claim conflict yet.")}
      {" "}{t("已验收合并","Verified and landed")} {snapshot.landed}/2
    </p>
    <p className="atlas-experiment-note">{t("这是预设事件的状态投影，不运行数据库事务。候选产物与已验收成果分开。","State projection of scripted events, not executed database transactions. Candidate artifacts are distinct from accepted work.")}</p>
  </section>;
}

function CostSimulator({en}:{en:boolean}) {
  const [independent,setIndependent]=useState(75);
  const [workers,setWorkers]=useState(3);
  const [overhead,setOverhead]=useState(1);
  const [rate,setRate]=useState("1");
  const plan=estimateDelegation(independent,workers,overhead,Number(rate));
  const t=(zh:string,english:string)=>tr(en,zh,english);
  const format=(v:number)=>Number(v.toFixed(2)).toString();
  const max=Math.max(12,plan.time,plan.cost);
  return <details className="atlas-experiment-disclosure runtime-cost-simulator" id="runtime-cost-simulator">
    <summary>{t("试一试：多少并行才值得？","Try it: when is parallel work worthwhile?")}</summary>
    <div className="runtime-cost-body">
      <p className="atlas-experiment-note">{t("教学模拟 · 基线为 12 个抽象工作单位；假设并行部分可均分。不是论文结果或真实计费。","Teaching simulation · baseline 12 abstract work units; parallel work is assumed perfectly divisible. Not paper results or actual billing.")}</p>
      <div className="runtime-cost-controls">
        <label htmlFor="runtime-independence">{t("可并行的工作比例","Parallelizable work")} <output>{independent}%</output></label>
        <input id="runtime-independence" type="range" min="0" max="100" step="25" value={independent} onChange={e=>setIndependent(Number(e.target.value))}/>
        <label htmlFor="runtime-workers">{t("Worker 数量","Workers")} <output>{workers}</output></label>
        <input id="runtime-workers" type="range" min="1" max="4" value={workers} onChange={e=>setWorkers(Number(e.target.value))}/>
        <label htmlFor="runtime-overhead">{t("额外 Worker 协调开销","Coordination per extra worker")} <output>{overhead}</output></label>
        <input id="runtime-overhead" type="range" min="0" max="3" step="1" value={overhead} onChange={e=>setOverhead(Number(e.target.value))}/>
        <label htmlFor="runtime-rate">{t("Worker 单位工作成本","Worker cost per unit")}</label>
        <select id="runtime-rate" value={rate} onChange={e=>setRate(e.target.value)}>
          <option value=".5">0.5×</option><option value="1">1×</option><option value="1.5">1.5×</option>
        </select>
      </div>
      <div className="runtime-sim-result" aria-live="polite">
        {[[t("单 Agent 基线","Single-agent baseline"),12],[t("模拟时间","Simulated time"),plan.time],[t("模拟总成本","Simulated cost"),plan.cost]].map(([label,val])=>
          <div className="runtime-sim-row" key={label}><span>{label}</span><span className="runtime-sim-track" aria-hidden="true"><i style={{width:100*Number(val)/max+"%"}}/></span><strong>{format(Number(val))}</strong></div>)}
        <p><b data-sim-time={plan.time}>{t("时间","Time")} {format(plan.time)}</b>{" · "}<b data-sim-cost={plan.cost}>{t("成本","Cost")} {format(plan.cost)}</b>{" · "}{t("理想加速比","Ideal speedup")} {format(plan.speedup)}×</p>
        <p>{plan.time<12?t("理想条件下更快；仍需实测正确率与成本。","Faster under the assumptions; still measure correctness and cost."):t("在这些假设下没有时间优势。","No time advantage under these assumptions.")}</p>
      </div>
      <p className="atlas-experiment-note">{t("n>1 时 T=12(1−p)+12p/n+h(n−1)，C=12(1−p)+12p·r+h(n−1)。n=1 时二者为 12。未模拟依赖、重试、负载不均、质量或缓存。","For n>1: T=12(1−p)+12p/n+h(n−1), C=12(1−p)+12p·r+h(n−1). For n=1 both equal 12. Dependencies, retries, imbalance, quality and caching are not modeled.")}</p>
    </div>
  </details>;
}

function RuntimeLab({en}:{en:boolean}) {
  const [mode,setMode]=useState<RuntimeMode>("async");
  const [step,setStep]=useState(0);
  const [lane,setLane]=useState<Lane>("main");
  const [playing,setPlaying]=useState(false);
  const reduce=useReducedMotion();
  const frames=runtimeFrames[mode], frame=frames[step], last=step===frames.length-1;
  const t=(zh:string,english:string)=>tr(en,zh,english);
  const copy=(c:Copy)=>c[en?1:0];
  const seek=(target:number)=>{setPlaying(false);setStep(Math.max(0,Math.min(frames.length-1,target)))};
  useEffect(()=>{
    if(!playing||last||reduce)return;
    const id=window.setTimeout(()=>setStep(s=>Math.min(s+1,frames.length-1)),1700);
    return ()=>window.clearTimeout(id);
  },[playing,last,step,frames.length,reduce]);
  useEffect(()=>{if(last||reduce)setPlaying(false)},[last,reduce]);
  const laneState=frame[lane];
  const mainReturned=[frame.a,frame.b].filter(s=>s==="returned").length;
  return <section className="atlas-figure-shell atlas-experiment atlas-runtime-lab" id="multi-agent-runtime-lab"
    aria-labelledby="runtime-lab-title" data-mode={mode} data-event={frame.event}>
    <header className="bfs-head atlas-experiment-head">
      <h3 className="bfs-title" id="runtime-lab-title">{t("同一任务，五种执行方式","One task, five ways to execute")}</h3>
      <span className="atlas-experiment-tag">{t("事件模拟","Event simulation")}</span>
      <p className="bfs-subtitle">{t("只读审核文档 A 与 B，生成带来源的报告。切换模式，观察主线程是否等待、子任务何时返回、最后何时验收。","Review documents A and B without modifying them and produce a cited report. Switch the mode to see when main waits, workers return, and acceptance occurs.")}</p>
    </header>
    <div className="runtime-mode-control">
      <label htmlFor="runtime-mode">{t("执行方式","Execution mode")}</label>
      <select id="runtime-mode" value={mode} onChange={e=>{setMode(e.target.value as RuntimeMode);setStep(0);setPlaying(false);setLane("main")}}>
        {runtimeModes.map(m=><option key={m} value={m}>{copy(modes[m])}</option>)}
      </select>
    </div>
    <div className="runtime-transport atlas-experiment-controls" role="group" aria-label={t("事件时间线控制","Event timeline controls")}>
      {!reduce&&<button type="button" onClick={()=>{if(last)setStep(0);setPlaying(p=>!p)}}>{playing?t("暂停","Pause"):last?t("重播","Replay"):t("播放","Play")}</button>}
      <button type="button" disabled={step===0} onClick={()=>seek(step-1)}>{t("上一步","Previous")}</button>
      <button type="button" disabled={last} data-runtime-next onClick={()=>seek(step+1)}>{t("下一步","Next")}</button>
      <button type="button" data-runtime-reset onClick={()=>seek(0)}>{t("重置","Reset")}</button>
      <span className="runtime-step" aria-live="polite">{step+1}/{frames.length}</span>
    </div>

    <RuntimeTopology mode={mode} frame={frame} step={step} en={en}/>

    <div className="runtime-current" role="status" aria-atomic="true">
      <strong><code>{frame.event}</code> · {copy(states[frame.main])}</strong>
      <p>{copy(frame.detail)}</p>
    </div>
    <details className="atlas-experiment-disclosure runtime-context-disclosure" id="runtime-context-disclosure">
      <summary>{t("展开 Context 细节","Inspect context details")}</summary>
    <div className="runtime-context">
      <label htmlFor="runtime-context">{t("查看当前上下文","Inspect current context")}</label>
      <select id="runtime-context" value={lane} onChange={e=>setLane(e.target.value as Lane)}>
        <option value="main">{t("主线程","Main")}</option><option value="a">Worker A</option><option value="b">Worker B</option>
      </select>
      <div id="runtime-context-panel" className="runtime-context-panel" aria-live="polite" aria-atomic="true">
        <code>{lane==="main"?"main":lane.toUpperCase()} · {copy(states[laneState])}</code>
        {lane==="main"?<>
          <p>{t("任务：审核 A、B；仅访问授权文档；输出含来源的报告。","Task: review A and B; authorized documents only; deliver a cited report.")}</p>
          <p>{mode==="single"?t("单上下文保存已读原文与证据。","One context holds raw text already read and evidence."):t("已收到证据摘要：","Evidence summaries received: ")+mainReturned+"/2 · "+t("原始文档留在各 Worker 上下文。","Raw documents stay in worker contexts.")}</p>
        </>:laneState==="absent"||laneState==="idle"?<p>{t("本步骤尚未启动该 Worker。","This worker has not started at this step.")}</p>:<>
          <p>{t("独立任务","Independent task")} {lane.toUpperCase()} · {t("read/search 仅限分配的文档；禁止外网；返回证据与版本。","read/search assigned document only; no external network; return evidence and version.")}</p>
          <p>{t("示意模型策略：","Illustrative model policy: ")}{mode==="async"?(lane==="a"?t("低成本模型","Lower-cost model"):t("较强审核模型","Stronger review model")):t("预先配置或共享模型","Preconfigured or shared model")}{mode==="async"&&lane==="a"&&step>=2?" · "+t("已接收版本补充","Version constraint received"):""}</p>
          {laneState==="returned"&&<p>{t("候选摘要已返回；尚需主线程验收。","Candidate summary returned; main still verifies acceptance.")}</p>}
        </>}
      </div>
    </div>
    </details>
    {mode==="shared"&&<SharedPool step={step} en={en}/>}
    <details className="atlas-experiment-disclosure runtime-trace-disclosure" id="runtime-trace-disclosure">
      <summary>{t("查看完整事件记录","Inspect full event trace")}</summary>
    <table className="runtime-timeline" aria-label={t("事件顺序与各执行者状态；非实测耗时","Event order and lane states; not measured time")}>
      <thead><tr><th scope="col">{t("事件","Event")}</th><th scope="col">{mode==="workflow"?t("流程","Flow"):t("主","Main")}</th><th scope="col">A</th><th scope="col">B</th></tr></thead>
      <tbody>{frames.map((f,i)=><tr key={f.event} data-phase={i===step?"current":i<step?"past":"future"} aria-current={i===step?"step":undefined}>
        <th scope="row"><small>{String(i+1).padStart(2,"0")}</small> {f.event}</th>
        {(["main","a","b"] as Lane[]).map(l=><td key={l} data-lane={l} data-state={f[l]} data-current={i===step}>{copy(states[f[l]])}</td>)}
      </tr>)}</tbody>
    </table>
    </details>
    <CostSimulator en={en}/>
    <p className="atlas-experiment-caption">{t("每一行是离散事件（不是秒数）。所有数据、工作者状态及模型选择均为教学示意；不会实际调用模型、数据库、工具或外部系统。不同运行时的能力与权限各异。","Rows are discrete events, not seconds. All data, worker states and model selections are scripted examples; no model, database, tool or external system runs. Capabilities and permissions vary by runtime.")}</p>
  </section>;
}

export function MultiAgentRuntimeGuide({en,pane,onReady}:{en:boolean;pane:RefObject<HTMLDivElement|null>;onReady:(ready:boolean)=>void}) {
  const [host,setHost]=useState<HTMLElement|null>(null);
  const position=useRef<ReaderPortalPosition|null>(null);
  useLayoutEffect(()=>{
    const anchor=pane.current?.querySelector("#runtime-lab-mount");
    if(!anchor)return;
    const slot=document.createElement("div");
    slot.className="atlas-experiment-slot atlas-runtime-slot";
    position.current=captureReaderPortalPosition(pane.current,anchor);
    anchor.append(slot);
    setHost(slot);
    return ()=>{position.current=null;slot.remove()};
  },[pane,en]);
  useLayoutEffect(()=>{
    if(host){restoreReaderPortalPosition(position.current);position.current=null}
    onReady(Boolean(host));
    return ()=>onReady(false);
  },[host,onReady]);
  return host?createPortal(<RuntimeLab en={en}/>,host):null;
}
