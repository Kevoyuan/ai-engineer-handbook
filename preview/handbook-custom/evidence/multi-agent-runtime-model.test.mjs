import test from 'node:test';
import assert from 'node:assert/strict';
import { runtimeModes, runtimeFrames, poolAt, estimateDelegation } from '../src/multi-agent-runtime-model.ts';

test('same accepted result is reached by five illustrative modes, without early acceptance', () => {
  assert.deepEqual(runtimeModes, ['single','workflow','sync','async','shared']);
  for (const mode of runtimeModes) {
    const frames = runtimeFrames[mode];
    assert.ok(frames.length >= 4, mode);
    assert.equal(frames.at(-1).main, 'accepted', mode);
    assert.ok(frames.slice(0,-1).every(f=>f.main!=='accepted'), mode);
  }
  assert.ok(runtimeFrames.single.every(f=>f.a==='absent'&&f.b==='absent'));
});
test('synchronous delegation blocks while asynchronous lets main continue with both workers', () => {
  assert.ok(runtimeFrames.sync.some(f=>f.main==='waiting'&&f.a==='working'));
  assert.ok(!runtimeFrames.sync.some(f=>f.a==='working'&&f.b==='working'));
  assert.ok(runtimeFrames.async.some(f=>f.main==='working'&&f.a==='working'&&f.b==='working'));
  assert.ok(runtimeFrames.async.some(f=>f.event==='steer'));
  assert.ok(runtimeFrames.async.some(f=>f.event==='resume'));
});
test('shared task pool rejects a duplicate claim and only lands verified artifacts', () => {
  assert.deepEqual(poolAt(0).tasks.map(t=>t.state), ['ready','ready']);
  assert.equal(poolAt(2).tasks[0].owner,'A');
  assert.equal(poolAt(2).duplicateRejected,true);
  assert.equal(poolAt(3).tasks[1].owner,'B');
  assert.deepEqual(poolAt(4).tasks.map(t=>t.state), ['candidate','candidate']);
  assert.equal(poolAt(4).landed,0);
  assert.equal(poolAt(5).landed,2);
});
test('deterministic normalized work model exposes ideal parallel benefit and coordination cost', () => {
  assert.deepEqual(estimateDelegation(100,1,2,.5),{time:12,cost:12,speedup:1});
  assert.deepEqual(estimateDelegation(100,4,0,1),{time:3,cost:12,speedup:4});
  assert.deepEqual(estimateDelegation(0,4,2,.5),{time:18,cost:18,speedup:12/18});
  assert.deepEqual(estimateDelegation(50,3,1,.5),{time:10,cost:11,speedup:1.2});
});
