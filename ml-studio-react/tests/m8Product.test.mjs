import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  COURSE_DOCS,
  COURSE_SAMPLE_QUESTIONS,
  tokenizeVi,
} from '../src/curriculum/products/m8/courseDocs.ts';
import {
  DEFAULT_M8_SEED,
  benchmarkInfluenceByLength,
  buildTfIdfIndex,
  checkSgnsGradient,
  compareWordOrderSensitivity,
  computeBahdanauAlignment,
  evaluateRagRecall,
  retrieveAndAnswer,
  runScaleCollapseDemo,
  scaledDotProductAttention,
  softmaxTempTopK,
  trainSgns,
} from '../src/curriculum/products/m8/assistantEngine.ts';

test('1. Course corpus has 30-40 docs, 15 sample questions with valid targetDocId, and deterministic tokenizer', () => {
  assert(COURSE_DOCS.length >= 30 && COURSE_DOCS.length <= 40, `Expected 30-40 docs, got ${COURSE_DOCS.length}`);
  assert.equal(COURSE_SAMPLE_QUESTIONS.length, 15);
  const docIds = new Set(COURSE_DOCS.map((d) => d.id));
  assert.equal(docIds.size, COURSE_DOCS.length);
  for (const q of COURSE_SAMPLE_QUESTIONS) {
    assert(docIds.has(q.targetDocId), `Question ${q.id} points to missing doc ${q.targetDocId}`);
  }

  const t1 = tokenizeVi('Học máy & mạng nơ-ron tích chập, giải mã nhiệt độ!');
  const t2 = tokenizeVi('Học máy & mạng nơ-ron tích chập, giải mã nhiệt độ!');
  assert.deepEqual(t1, t2);
  assert(t1.includes('học_máy'));
  assert(t1.includes('tích_chập'));
});

test('2. SGNS analytic gradient matches finite differences; k=0 collapses cosine > 0.8 while k=5 stays < 0.5', () => {
  const gradCheck = checkSgnsGradient(
    [0.4, -0.3, 0.7, 0.2],
    [0.5, 0.2, -0.1, 0.6],
    [
      [0.2, -0.5, 0.3, 0.1],
      [-0.4, 0.3, 0.5, -0.2],
    ],
  );
  assert(gradCheck.maxRelError < 1e-5, `SGNS grad error too high: ${gradCheck.maxRelError}`);

  const sgns0 = trainSgns(COURSE_DOCS, { negK: 0, dim: 16, seed: DEFAULT_M8_SEED });
  const sgns5 = trainSgns(COURSE_DOCS, { negK: 5, dim: 16, seed: DEFAULT_M8_SEED });
  assert(
    sgns0.avgPairwiseCosine > 0.8,
    `Expected k=0 avg cosine > 0.8, got ${sgns0.avgPairwiseCosine}`,
  );
  assert(
    sgns5.avgPairwiseCosine < 0.5,
    `Expected k=5 avg cosine < 0.5, got ${sgns5.avgPairwiseCosine}`,
  );
});

test('3. RNN first-token influence decays below 1e-3 at 20 steps; LSTM exceeds RNN at all lengths >= 10', () => {
  const pts = benchmarkInfluenceByLength([5, 10, 20, 40], DEFAULT_M8_SEED);
  for (let i = 1; i < pts.length; i++) {
    assert(
      pts[i].rnnFirstInfluence <= pts[i - 1].rnnFirstInfluence,
      'RNN influence must decay with sequence length',
    );
  }
  const pt20 = pts.find((p) => p.length === 20);
  assert(pt20 && pt20.rnnFirstInfluence < 1e-3, `Expected RNN@20 < 1e-3, got ${pt20?.rnnFirstInfluence}`);

  for (const p of pts) {
    if (p.length >= 10) {
      assert(
        p.lstmFirstInfluence > p.rnnFirstInfluence,
        `Expected LSTM (${p.lstmFirstInfluence}) > RNN (${p.rnnFirstInfluence}) at length ${p.length}`,
      );
    }
  }
});

test('4. Bahdanau weights sum to 1 and uniform weights achieve entropy = log(n)', () => {
  const doc = COURSE_DOCS[27].content;
  const focused = computeBahdanauAlignment('Tại sao LSTM nhớ lâu hơn RNN?', doc);
  const sumW = focused.weights.reduce((a, b) => a + b, 0);
  assert(Math.abs(sumW - 1) < 1e-9, `Expected sum=1, got ${sumW}`);

  const uniform = computeBahdanauAlignment('Tại sao LSTM nhớ lâu hơn RNN?', doc, undefined, {
    uniform: true,
  });
  const n = uniform.docTokens.length;
  assert(
    Math.abs(uniform.entropy - Math.log(n)) < 1e-9,
    `Expected uniform entropy ${uniform.entropy} === log(${n})=${Math.log(n)}`,
  );
  assert(focused.entropy < uniform.entropy);
});

test('5. Transformer: row sums = 1, causal mask zeroes future, unscaled d=256 maxWeight > 0.95, PE breaks permutation invariance', () => {
  const Q = [
    [1, 0, 0.5, -0.2],
    [0.2, 1, 0.3, 0.4],
    [-0.3, 0.5, 1, 0.1],
    [0.6, -0.4, 0.2, 1],
  ];
  const attn = scaledDotProductAttention(Q, Q, Q, { scaleSqrtD: true, causalMask: true });
  for (let i = 0; i < attn.weights.length; i++) {
    const rowSum = attn.weights[i].reduce((a, b) => a + b, 0);
    assert(Math.abs(rowSum - 1) < 1e-9);
    for (let j = i + 1; j < attn.weights[i].length; j++) {
      assert.equal(attn.weights[i][j], 0, `Future entry (${i},${j}) must be 0`);
    }
  }

  const collapse = runScaleCollapseDemo(256, 8, DEFAULT_M8_SEED);
  assert(
    collapse.unscaled.maxWeight > 0.95,
    `Expected unscaled maxWeight > 0.95, got ${collapse.unscaled.maxWeight}`,
  );
  assert(collapse.scaled.maxWeight < collapse.unscaled.maxWeight);

  const noPe = compareWordOrderSensitivity('chó cắn người', 'người cắn chó', {
    usePositionalEncoding: false,
  });
  const withPe = compareWordOrderSensitivity('chó cắn người', 'người cắn chó', {
    usePositionalEncoding: true,
  });
  assert(noPe.l2Diff < 1e-9, `Without PE, swapped sentences must match (got ${noPe.l2Diff})`);
  assert(withPe.l2Diff > 1e-2, `With PE, swapped sentences must differ (got ${withPe.l2Diff})`);
});

test('6. RAG: recall@3 >= 0.8, recall monotonic in k, k=0 refuses without fabricating, T->0 picks argmax', () => {
  const index = buildTfIdfIndex(COURSE_DOCS);
  const sgns5 = trainSgns(COURSE_DOCS, { negK: 5, dim: 16, seed: DEFAULT_M8_SEED });
  const report = evaluateRagRecall(index, COURSE_SAMPLE_QUESTIONS, [1, 3, 5], {
    useExpansion: true,
    sgnsModel: sgns5,
  });
  assert(report.recalls[3] >= 0.8, `Expected recall@3 >= 0.8, got ${report.recalls[3]}`);
  assert(report.recalls[1] <= report.recalls[3] && report.recalls[3] <= report.recalls[5]);

  const k0 = retrieveAndAnswer('Tại sao cần chuẩn hóa z-score?', index, { topK: 0 });
  assert.equal(k0.found, false);
  assert(k0.answer.toLowerCase().includes('không tìm thấy'));

  const ood = retrieveAndAnswer('Công thức nấu phở bò Hà Nội chuẩn vị như thế nào?', index, {
    topK: 3,
    useExpansion: true,
    sgnsModel: sgns5,
  });
  assert.equal(ood.found, false);
  assert(ood.answer.toLowerCase().includes('không tìm thấy'));

  const probsCold = softmaxTempTopK([1.2, 3.8, 0.4, 2.1], 1e-9);
  assert.deepEqual(probsCold, [0, 1, 0, 0]);
});
