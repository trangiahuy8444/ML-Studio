import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_MOONS_SEED,
  generateTwoMoons,
  getCustomerDataset,
} from '../src/curriculum/products/m6/customerData.ts';
import {
  DEFAULT_SPECTRAL_GAMMA,
  adjustedRandIndex,
  applyCustomerScaler,
  evaluateGmmAnomalies,
  fitCustomerScaler,
  fitPca,
  runEmCollapseDemo,
  runKmeansMulti,
  spectralClusteringRbf,
} from '../src/curriculum/products/m6/segmentEngine.ts';

const ds = getCustomerDataset();
const rawX = ds.customers.map((c) => c.features);
const trueLabels = ds.customers.map((c) => c.trueSegment);
const scaler = fitCustomerScaler(rawX);
const zX = applyCustomerScaler(rawX, scaler, true);
const anomZ = applyCustomerScaler(
  ds.anomalies.map((a) => a.features),
  scaler,
  true,
);

test('1. First customer matches [6.2863, 7.8220, 24.7901, 42.6101] (< 1e-3); 90 normal + 3 anomalies', () => {
  assert.equal(ds.customers.length, 90);
  assert.equal(ds.anomalies.length, 3);
  const expected = [6.2863, 7.8220, 24.7901, 42.6101];
  for (let j = 0; j < 4; j++) {
    assert(
      Math.abs(ds.customers[0].features[j] - expected[j]) < 1e-3,
      `Feature ${j}: got ${ds.customers[0].features[j]}, expected ${expected[j]}`,
    );
  }
});

test('2. K-means standardized K=4 ARI >= 0.95; unstandardized drops >= 0.10; inertia non-increasing', () => {
  const kmZ = runKmeansMulti(zX, 4, 10, 100);
  const kmRaw = runKmeansMulti(rawX, 4, 10, 100);
  const ariZ = adjustedRandIndex(trueLabels, kmZ.best.labels);
  const ariRaw = adjustedRandIndex(trueLabels, kmRaw.best.labels);

  assert(ariZ >= 0.95, `Expected standardized ARI >= 0.95, got ${ariZ}`);
  assert(
    ariZ - ariRaw >= 0.1,
    `Expected unstandardized ARI (${ariRaw}) at least 0.10 below standardized (${ariZ})`,
  );

  for (const run of kmZ.runs) {
    for (let i = 1; i < run.inertiaHistory.length; i++) {
      assert(
        run.inertiaHistory[i] <= run.inertiaHistory[i - 1] + 1e-9,
        `Inertia increased at iter ${i}: ${run.inertiaHistory[i - 1]} -> ${run.inertiaHistory[i]}`,
      );
    }
  }
});

test('3. Two moons: K-means ARI <= 0.6, Spectral clustering ARI >= 0.9', () => {
  const moons = generateTwoMoons(200, 0.06, DEFAULT_MOONS_SEED);
  const pts = moons.map((p) => [p.x, p.y]);
  const yTrue = moons.map((p) => p.label);

  const km = runKmeansMulti(pts, 2, 10, DEFAULT_MOONS_SEED).best;
  const spec = spectralClusteringRbf(pts, 2, DEFAULT_SPECTRAL_GAMMA, DEFAULT_MOONS_SEED);

  const kmAri = adjustedRandIndex(yTrue, km.labels);
  const specAri = adjustedRandIndex(yTrue, spec.labels);

  assert(kmAri <= 0.6, `Expected K-means ARI <= 0.6, got ${kmAri}`);
  assert(specAri >= 0.9, `Expected Spectral ARI >= 0.9, got ${specAri}`);
});

test('4. GMM 1-component misses average customer A3; GMM 4-components flags all 3 anomalies', () => {
  const gmm1 = evaluateGmmAnomalies(zX, anomZ, 1);
  const gmm4 = evaluateGmmAnomalies(zX, anomZ, 4);

  assert.equal(gmm1.anomalyFlagged[0], true, 'A1 flagged under GMM-1');
  assert.equal(gmm1.anomalyFlagged[1], true, 'A2 flagged under GMM-1');
  assert.equal(gmm1.anomalyFlagged[2], false, 'A3 (average) missed under GMM-1');

  assert.deepEqual(gmm4.anomalyFlagged, [true, true, true], 'All 3 anomalies flagged under GMM-4');
});

test('5. EM log-likelihood non-decreasing with varFloor > 0; collapses (non-finite) when varFloor=0 on outlier', () => {
  const emStable = runEmCollapseDemo(zX, anomZ, 1e-3, true);
  assert.equal(emStable.model.collapsed, false);
  const ll = emStable.model.llHistory;
  for (let i = 1; i < ll.length; i++) {
    assert(
      ll[i] >= ll[i - 1] - 1e-8,
      `EM log-likelihood decreased at iter ${i}: ${ll[i - 1]} -> ${ll[i]}`,
    );
  }

  const emCollapse = runEmCollapseDemo(zX, anomZ, 0, true);
  assert(
    emCollapse.model.collapsed || !Number.isFinite(emCollapse.model.finalLl) || emCollapse.model.finalLl > 1e6,
    `Expected EM collapse at varFloor=0, got finalLl=${emCollapse.model.finalLl}`,
  );
});

test('6. PCA variance ratios sum to 1; raw PC1 > 0.95; z-score PC1 < 0.7; Eckart-Young relDiff < 1e-6', () => {
  const pcaRaw = fitPca(rawX);
  const pcaZ = fitPca(zX);

  const sumRaw = pcaRaw.explainedVarianceRatio.reduce((s, v) => s + v, 0);
  const sumZ = pcaZ.explainedVarianceRatio.reduce((s, v) => s + v, 0);
  assert(Math.abs(sumRaw - 1) < 1e-9);
  assert(Math.abs(sumZ - 1) < 1e-9);

  assert(pcaRaw.explainedVarianceRatio[0] > 0.95, `Expected raw PC1 > 0.95, got ${pcaRaw.explainedVarianceRatio[0]}`);
  assert(pcaZ.explainedVarianceRatio[0] < 0.7, `Expected z-score PC1 < 0.7, got ${pcaZ.explainedVarianceRatio[0]}`);

  for (const row of pcaZ.reconstructionTable) {
    assert(
      row.relDiff < 1e-6,
      `Eckart-Young relative error at r=${row.r} too high: ${row.relDiff}`,
    );
  }
});
