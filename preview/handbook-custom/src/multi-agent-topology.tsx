import type {Frame,RuntimeMode,LaneState} from "./multi-agent-runtime-model";

type Lane = "main"|"a"|"b";
type Direction = "down"|"up"|"none";
type Flow = {direction:Direction; zh:string; en:string};
const quiet:Flow={direction:"none",zh:"无新消息",en:"No new message"};
const down=(zh:string,en:string):Flow=>({direction:"down",zh,en});
const up=(zh:string,en:string):Flow=>({direction:"up",zh,en});
const labels:Record<LaneState,[string,string]> = {
  absent:["无","None"],idle:["待分配","Unassigned"],working:["运行中","Running"],
  waiting:["等待返回","Waiting"],returned:["已返回","Returned"],verifying:["核验中","Verifying"],accepted:["已验收","Accepted"],
};

function AgentGlyph({lane}:{lane:Lane}) {
  return <svg className="runtime-agent-glyph" viewBox="0 0 42 42" aria-hidden="true">
    <path d="M7 22C7 13 13 8 21 8s14 5 14 14v9c0 3-2 5-5 5H12c-3 0-5-2-5-5z" fill="currentColor" opacity=".19"/>
    <path d="M7 22C7 13 13 8 21 8s14 5 14 14v9c0 3-2 5-5 5H12c-3 0-5-2-5-5zM21 8V5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
    <circle cx="21" cy="4" r="2" fill="currentColor"/>
    {lane==="main"?<path d="M14 24q3-5 6 0m3 0q3-5 6 0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>:
      <><circle cx="16" cy="23" r="2" fill="currentColor"/><circle cx="26" cy="23" r="2" fill="currentColor"/></>}
  </svg>;
}
function RoleBadge({lane,state,en,workflow=false}:{lane:Lane;state:LaneState;en:boolean;workflow?:boolean}) {
  return <div className="runtime-agent-heading">
    <AgentGlyph lane={lane}/>
    <div className="runtime-agent-identity"><strong>{lane==="main"?(workflow?"Workflow engine":"Main agent"):"Worker "+lane.toUpperCase()}</strong>
      <span>{workflow?(en?"Program-defined route":"程序定义路径"):(en?"Own context":"独立上下文")}</span></div>
    <span className="runtime-node-state"><i aria-hidden="true"/>{labels[state][en?1:0]}</span>
  </div>;
}
function relationship(mode:RuntimeMode,event:string):[Flow,Flow] {
  if(mode==="sync"){
    if(event==="call A")return [down("调用 A","Call A"),quiet];
    if(event==="return A")return [up("返回摘要","Summary"),quiet];
    if(event==="call B")return [quiet,down("调用 B","Call B")];
    if(event==="verify")return [quiet,up("返回摘要","Summary")];
  }
  if(mode==="async"){
    if(event==="spawn")return [down("派发任务","Spawn task"),down("派发任务","Spawn task")];
    if(event==="id returned")return [up("返回 ID","Return ID"),up("返回 ID","Return ID")];
    if(event==="steer")return [down("补充约束","Steer A"),quiet];
    if(event==="result A")return [up("返回证据","Evidence"),quiet];
    if(event==="result event")return [quiet,up("完成事件","Result event")];
  }
  if(mode==="shared"){
    if(event==="claim A")return [up("原子认领","Claim"),quiet];
    if(event==="claim conflict")return [quiet,up("认领冲突","Claim conflict")];
    if(event==="claim B")return [quiet,up("认领任务 B","Claim B")];
    if(event==="validate")return [up("候选产物","Candidate"),up("候选产物","Candidate")];
  }
  return [quiet,quiet];
}
function WorkerNode({lane,state,mode,step,en}:{lane:"a"|"b";state:LaneState;mode:RuntimeMode;step:number;en:boolean}) {
  const t=(zh:string,english:string)=>en?english:zh;
  const letter=lane.toUpperCase();
  const started=state!=="idle"&&state!=="absent";
  return <div className="runtime-agent-node runtime-worker-node" data-node={lane} data-state={state}>
    <RoleBadge lane={lane} state={state} en={en}/>
    <div className="runtime-worker-body">
      <div className="runtime-worker-task"><span className="runtime-document-icon" aria-hidden="true"><svg viewBox="0 0 16 18"><path d="M2 1h8l4 4v12H2zM10 1v5h4M5 10h6M5 13h6" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round"/></svg></span>
        <span>{t("审核文档","Document")} {letter}</span></div>
      <div className="runtime-worker-code"><code>{started?"read("+letter+")":"read / search"}</code></div>
      <p className="runtime-worker-note">{!started?t("等待任务","Awaiting task"):state==="returned"?t("证据摘要已生成","Evidence summary produced"):mode==="async"&&lane==="a"&&step>=2?t("版本约束已接收","Version constraint received"):t("原始证据保留本地","Raw evidence stays local")}</p>
      {mode==="async"&&<span className="runtime-model-label">{lane==="a"?t("低成本模型","Low-cost model"):t("较强审核模型","Stronger model")}</span>}
    </div>
  </div>;
}
function MainNode({frame,mode,en}:{frame:Frame;mode:RuntimeMode;en:boolean}) {
  const t=(zh:string,english:string)=>en?english:zh;
  const received=[frame.a,frame.b].filter(s=>s==="returned").length;
  const call:Record<string,string>={"spawn":"spawn_agent(A, B)","id returned":"agent_id: A, B","steer":"send_message(A, version)","call A":"research_agent(A)","return A":"tool_result(A)","call B":"research_agent(B)","result A":"result(A)","result event":"result_event(B)","resume":"resume → verify","verify":"validate(evidence)","accept":"commit(report)","initialize":"create_task_pool()","claim A":"claim(task A)","claim conflict":"claim(A) → rejected","claim B":"claim(task B)","validate":"validate(candidate)","land":"merge_verified()","read A":"read(A)","read B":"read(B)","dispatch":"route(A → B)","fixed A":"dispatch(A)","fixed B":"dispatch(B)"};
  return <div className="runtime-agent-node runtime-main-node" data-node="main" data-state={frame.main}>
      <RoleBadge lane="main" state={frame.main} en={en} workflow={mode==="workflow"}/>
      <div className="runtime-message-list">
        <div className="runtime-message"><code>system</code><span>{t("仅限授权文档 · 必须引用来源","Authorized documents · cite sources")}</span></div>
        <div className="runtime-message"><code>user</code><span>{t("审核 A、B 并生成报告","Review A and B; produce report")}</span></div>
        <div className="runtime-message runtime-message-event"><code>{t("事件","event")}</code><span>{call[frame.event]??frame.event}</span></div>
        {mode!=="single"&&<div className="runtime-message runtime-message-result"><code>result</code><span>{t("证据摘要","Evidence summaries")} {received}/2</span></div>}
      </div>
  </div>;
}

function BranchConnections({flows,en}:{flows:[Flow,Flow];en:boolean}) {
  return <div className="runtime-flow-network" aria-label={en?"Current message directions":"当前消息方向"}>
    <svg viewBox="0 0 400 58" preserveAspectRatio="none" aria-hidden="true">
      {flows.map((flow,i)=>{
        const lane=i===0?"a":"b",xc=i===0?100:300,port=i===0?185:215;
        const path=flow.direction==="up"?`M${xc} 56 V32 Q${xc} 24 ${xc+(i===0?10:-10)} 24 H${port+(i===0?-10:10)} Q${port} 24 ${port} 15 V3`:`M${port} 3 V15 Q${port} 24 ${port+(i===0?-10:10)} 24 H${xc+(i===0?10:-10)} Q${xc} 24 ${xc} 32 V56`;
        return <g key={lane} data-flow={lane} data-direction={flow.direction} className="runtime-flow-edge">
          <path d={path} fill="none" vectorEffect="non-scaling-stroke" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
          {flow.direction!=="none"&&<path className="runtime-edge-tip" d={flow.direction==="up"?`M${port-6} 11 L${port} 3 L${port+6} 11`:`M${xc-6} 48 L${xc} 56 L${xc+6} 48`} fill="none" vectorEffect="non-scaling-stroke" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>}
        </g>;
      })}
    </svg>
    <div className="runtime-edge-labels">
      {flows.map((f,i)=><span key={i} data-active={f.direction!=="none"} data-lane={i===0?"a":"b"}>{f.direction==="none"?"":(en?f.en:f.zh)}</span>)}
    </div>
  </div>;
}

export function RuntimeTopology({mode,frame,step,en}:{mode:RuntimeMode;frame:Frame;step:number;en:boolean}) {
  const t=(zh:string,english:string)=>en?english:zh;
  const flows=relationship(mode,frame.event);
  return <div className="runtime-topology" data-topology={mode} aria-label={t("当前运行结构与消息流","Current runtime topology and message flow")}>
    <MainNode mode={mode} frame={frame} en={en}/>
    {mode==="single"?<div className="runtime-single-path">
      {["read A","read B","verify"].map((label,i)=><div key={label} data-active={frame.event===label} data-past={step>i+1}>
        <span>{i+1}</span><code>{label}</code></div>)}
    </div>:mode==="workflow"?<>
      <div className="runtime-workflow-label">{t("固定顺序 · 由 Workflow 控制","Fixed order · workflow-controlled")}</div>
      <div className="runtime-fixed-workers">
        <WorkerNode lane="a" state={frame.a} mode={mode} step={step} en={en}/>
        <div className="runtime-fixed-link" data-active={frame.a==="returned"}><svg viewBox="0 0 24 16" aria-hidden="true"><path d="M1 8h20m-7-6 7 6-7 6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg><span>{t("之后","then")}</span></div>
        <WorkerNode lane="b" state={frame.b} mode={mode} step={step} en={en}/>
      </div>
    </>:<>
      {mode==="shared"&&<div className="runtime-hub-wrap">
        <span className="runtime-hub-link" aria-hidden="true"/>
        <div className="runtime-shared-hub" data-shared-hub>
          <svg viewBox="0 0 28 28" aria-hidden="true"><ellipse cx="14" cy="6" rx="10" ry="3.5"/><path d="M4 6v14c0 2 4.5 4 10 4s10-2 10-4V6M4 13c0 2 4.5 4 10 4s10-2 10-4" fill="none"/></svg>
          <div><strong>Postgres · Git</strong><small>{t("共享任务状态 / 受控提交","Shared task state / controlled commit")}</small></div>
        </div>
      </div>}
      <BranchConnections flows={flows} en={en}/>
      <div className="runtime-worker-grid">
        <WorkerNode lane="a" state={frame.a} mode={mode} step={step} en={en}/>
        <WorkerNode lane="b" state={frame.b} mode={mode} step={step} en={en}/>
      </div>
    </>}
    <div className="runtime-topology-foot"><span>{mode==="single"?t("单上下文 · 事件示意","One context · scripted events"):mode==="workflow"?t("程序定义顺序 · 事件示意","Program-defined order · scripted events"):t("上下文隔离 · 事件示意","Context isolation · scripted events")}</span><span>{t("非实时执行","Not live execution")}</span></div>
  </div>;
}
