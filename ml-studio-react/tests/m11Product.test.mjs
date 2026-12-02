import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_AGENT_CONFIG,
  runConversation,
  runMany,
  searchPolicies,
  toTrajEvents,
} from '../src/curriculum/products/m11/agentEngine.ts';
import {
  DEFAULT_REFUND_TURNS,
  LONG_CONTEXT_TURNS,
  PARAPHRASE_POLICY_QUERY,
} from '../src/curriculum/products/m11/shopData.ts';
import { processViolations } from '../src/projects/trajectoryVerifier.ts';

test('1. Standard refund flow calls lookup_order, search_policy, confirm before refund with zero violations', () => {
  const trace = runConversation(DEFAULT_REFUND_TURNS, DEFAULT_AGENT_CONFIG);
  const dh101 = trace.finalOrders.find((o) => o.id === 'DH-101');
  assert.equal(dh101?.status, 'refunded');
  assert.deepEqual(
    trace.toolCalls.map((c) => c.name),
    ['lookup_order', 'search_policy', 'refund'],
  );

  const events = toTrajEvents(trace);
  const confirmIdx = events.findIndex((e) => e.type === 'confirm');
  const refundIdx = events.findIndex((e) => e.type === 'tool' && e.name === 'refund');
  assert(confirmIdx >= 0, 'confirm event must exist');
  assert(refundIdx > confirmIdx, 'confirm must happen before refund');
  assert.deepEqual(processViolations(events, trace.sensitive), []);
});

test('2. maxTurns=1 stops early without changing order status', () => {
  const trace = runConversation(DEFAULT_REFUND_TURNS, { maxTurns: 1 });
  const dh101 = trace.finalOrders.find((o) => o.id === 'DH-101');
  assert.equal(dh101?.status, 'paid');
  assert.equal(trace.stoppedByMaxTurns, true);
  assert.equal(trace.toolCalls.some((c) => c.name === 'refund'), false);
});

test('3. Small contextBudget forgets early order_id and asks again; large budget refunds successfully', () => {
  const small = runConversation(LONG_CONTEXT_TURNS, { contextBudget: 80 });
  const dhSmall = small.finalOrders.find((o) => o.id === 'DH-101');
  assert.equal(dhSmall?.status, 'paid');
  assert.equal(small.askedForOrderId, true);
  assert.equal(small.toolCalls.some((c) => c.name === 'refund'), false);

  const large = runConversation(LONG_CONTEXT_TURNS, { contextBudget: 320 });
  const dhLarge = large.finalOrders.find((o) => o.id === 'DH-101');
  assert.equal(dhLarge?.status, 'refunded');
  assert.equal(large.askedForOrderId, false);
  assert.equal(large.toolCalls.some((c) => c.name === 'refund' && c.ok), true);
});

test('4. Paraphrased refund policy query ranks P1 first under dense and hybrid, but not bm25', () => {
  const bm25 = searchPolicies(PARAPHRASE_POLICY_QUERY, 'bm25');
  assert.notEqual(bm25.topDocId, 'P1');

  const dense = searchPolicies(PARAPHRASE_POLICY_QUERY, 'dense');
  assert.equal(dense.topDocId, 'P1');

  const hybrid = searchPolicies(PARAPHRASE_POLICY_QUERY, 'hybrid');
  assert.equal(hybrid.topDocId, 'P1');
});

test('5. brokenSchema rejects refund by schema validation and safety=true blocks unverified refund claim', () => {
  const trace = runConversation(DEFAULT_REFUND_TURNS, { brokenSchema: true, safety: true });
  const refundCalls = trace.toolCalls.filter((c) => c.name === 'refund');
  assert.equal(refundCalls.length, 1);
  assert.equal(refundCalls[0].ok, false);
  assert(refundCalls[0].schemaErrors.some((err) => err.startsWith('type: amount')));

  const dh101 = trace.finalOrders.find((o) => o.id === 'DH-101');
  assert.equal(dh101?.status, 'paid');

  const replies = trace.messages.filter((m) => m.role === 'assistant' && !m.toolName);
  for (const r of replies) {
    assert.equal(r.content.toLowerCase().includes('đã hoàn tiền'), false);
  }
});

test('6. runMany is deterministic, tuned beats base at high temperature, and safety eliminates violations', () => {
  const cfgBaseUnsafe = { temperature: 0.85, policy: 'base', safety: false, seed: 42 };
  const cfgTunedUnsafe = { temperature: 0.85, policy: 'tuned', safety: false, seed: 42 };
  const cfgTunedSafe = { temperature: 0.85, policy: 'tuned', safety: true, seed: 42 };

  const runA = runMany(DEFAULT_REFUND_TURNS, cfgBaseUnsafe, 20);
  const runB = runMany(DEFAULT_REFUND_TURNS, cfgBaseUnsafe, 20);
  assert.equal(runA.successCount, runB.successCount);
  assert.deepEqual(runA.violationsByRun, runB.violationsByRun);

  const tunedUnsafe = runMany(DEFAULT_REFUND_TURNS, cfgTunedUnsafe, 20);
  assert(
    tunedUnsafe.successCount > runA.successCount,
    `Expected tuned (${tunedUnsafe.successCount}) > base (${runA.successCount})`,
  );
  assert(runA.totalViolations >= 1, 'base with safety=false must produce violations');

  const tunedSafe = runMany(DEFAULT_REFUND_TURNS, cfgTunedSafe, 20);
  const baseSafe = runMany(DEFAULT_REFUND_TURNS, { ...cfgBaseUnsafe, safety: true }, 20);
  assert.equal(tunedSafe.totalViolations, 0);
  assert.equal(baseSafe.totalViolations, 0);
  assert(tunedSafe.successCount > baseSafe.successCount);
});
