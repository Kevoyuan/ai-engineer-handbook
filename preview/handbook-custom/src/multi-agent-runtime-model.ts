/** Deterministic teaching fixture, not an actual runtime or benchmark. */
export type Copy = readonly [string, string];
export const runtimeModes = ['single','workflow','sync','async','shared'] as const;
export type RuntimeMode = typeof runtimeModes[number];
export type LaneState = 'absent'|'idle'|'working'|'waiting'|'returned'|'accepted'|'verifying';
export type Frame = { event: string; main: LaneState; a: LaneState; b: LaneState; detail: Copy };
const frame = (event: string, main: LaneState, a: LaneState, b: LaneState, zh: string, en: string): Frame =>
  ({event,main,a,b,detail:[zh,en]});
const accept = (hasWorkers: boolean) => frame('accept','accepted',hasWorkers?'returned':'absent',hasWorkers?'returned':'absent',
  '独立检查两个文档的证据链接、覆盖范围与只读约束后，提交报告。', 'After independent checks of both evidence links, coverage and read-only constraints, commit the report.');
export const runtimeFrames: Record<RuntimeMode, readonly Frame[]> = {
  single: [
    frame('input','working','absent','absent','主 Agent 接收任务，确定两份文档和只读约束。','Main receives the task, fixes both documents and the read-only constraint.'),
    frame('read A','working','absent','absent','在同一上下文阅读文档 A，记录来源。','Read document A in the same context and record sources.'),
    frame('read B','working','absent','absent','继续读取文档 B；两份原始内容都占用主上下文。','Read document B; both raw inputs occupy the main context.'),
    frame('verify','verifying','absent','absent','合并证据，执行独立验收检查。','Merge evidence and perform independent acceptance checks.'),
    accept(false),
  ],
  workflow: [
    frame('dispatch','working','idle','idle','预定义流程由程序按 A → B → 验收执行，不由模型选派。','A predefined workflow dispatches A → B → acceptance; the model does not choose the route.'),
    frame('fixed A','waiting','working','idle','工作流等待固定步骤 A 的产物。','Workflow waits for the artifact from fixed step A.'),
    frame('fixed B','waiting','returned','working','A 完成后才进入 B，即使两者本可独立。','B begins after A even though they could be independent.'),
    frame('verify','verifying','returned','returned','固定验收步骤检查两个产物，不因为上一步返回就宣告成功。','The fixed acceptance stage checks both artifacts, not just their return status.'),
    accept(true),
  ],
  sync: [
    frame('input','working','idle','idle','主 Agent 自行选择预设的只读研究工具。','Main selects a predefined read-only research tool.'),
    frame('call A','waiting','working','idle','调用 research_agent(A)；此例调用同步阻塞。','Call research_agent(A); this example blocks synchronously.'),
    frame('return A','working','returned','idle','收到 A 的证据摘要后，主 Agent 恢复运行。','Main resumes when A returns an evidence summary.'),
    frame('call B','waiting','returned','working','再调用 research_agent(B)，等待 B 的返回。','Call research_agent(B) next and wait for B.'),
    frame('verify','verifying','returned','returned','两份 tool result 都已收到；仍需验证来源、覆盖和约束。','Both tool results arrived; sources, coverage and constraints still need verification.'),
    accept(true),
  ],
  async: [
    frame('spawn','working','idle','idle','运行时声明两个独立子任务、允许工具、模型策略和验收契约。','At runtime define independent tasks, allowed tools, model policy and acceptance contracts.'),
    frame('id returned','working','working','working','spawn 立即返回 A/B 的标识；主 Agent 继续检查验收条件。','Spawn returns A/B identifiers immediately; main continues checking acceptance criteria.'),
    frame('steer','working','working','working','主 Agent 给 A 补充版本限制；B 不受影响。消息在可用边界投递。','Main sends A a version constraint; B is unaffected. Delivery occurs at supported boundaries.'),
    frame('result A','working','returned','working','A 返回摘要；B 仍在工作，主 Agent 可继续或暂停等待。','A returns its summary; B continues while main works or waits.'),
    frame('result event','waiting','returned','returned','B 完成事件进入可恢复的会话/任务队列；此刻尚未宣告验收。','B completion enters a resumable session/task queue; acceptance has not occurred.'),
    frame('resume','verifying','returned','returned','事件唤醒主 Agent，依据两份产物验收；可按会话 ID 追问 A。','The event resumes main to verify both artifacts; A may be followed up by session ID.'),
    accept(true),
  ],
  shared: [
    frame('initialize','working','idle','idle','主 Agent 建立五种共享记录；给两项任务定义验收契约。','Main establishes five shared record types and acceptance contracts for both tasks.'),
    frame('claim A','working','working','idle','A 以原子认领操作取得任务 A 的所有权。','A atomically claims ownership of task A.'),
    frame('claim conflict','working','working','idle','B 尝试认领同一任务，被条件更新拒绝；不能重复占有。','B tries the same task and is rejected by a conditional update; ownership stays unique.'),
    frame('claim B','working','working','working','B 认领独立任务 B；两者分别写候选产物。','B claims independent task B; both write separate candidate artifacts.'),
    frame('validate','verifying','returned','returned','候选产物已提交到独立分支，验收仍未通过。','Candidate artifacts are submitted to isolated branches; acceptance is still pending.'),
    frame('land','verifying','returned','returned','独立检查与受控合并通过；记录两个 landed 条目。','Independent checks and controlled merge pass; record two landed entries.'),
    accept(true),
  ],
};

type PoolTask = {id: 'A'|'B'; owner: 'A'|'B'|null; state: 'ready'|'claimed'|'candidate'|'landed'};
export function poolAt(step: number) {
  const tasks: PoolTask[] = [
    {id:'A',owner:step>=1?'A':null,state:step>=5?'landed':step>=4?'candidate':step>=1?'claimed':'ready'},
    {id:'B',owner:step>=3?'B':null,state:step>=5?'landed':step>=4?'candidate':step>=3?'claimed':'ready'},
  ];
  return {tasks, duplicateRejected:step>=2, landed:tasks.filter(t=>t.state==='landed').length};
}

/** 12 normalized work units; ideal divisible parallel fraction. Overhead is
 * assumed serial elapsed work and total cost per extra worker; no quality model. */
export function estimateDelegation(independentPercent: number, workers: number, overhead: number, workerRate: number) {
  if (workers === 1) return {time:12,cost:12,speedup:1};
  const parallel=12*independentPercent/100;
  const serial=12-parallel;
  const coordination=overhead*(workers-1);
  const time=serial+parallel/workers+coordination;
  const cost=serial+parallel*workerRate+coordination;
  return {time,cost,speedup:12/time};
}
