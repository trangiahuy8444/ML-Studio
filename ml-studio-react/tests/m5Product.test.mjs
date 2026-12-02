import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_M5_SEED, generateLoanDataset, loanToVector } from '../src/curriculum/products/m5/loanData.ts';
import {
  evaluateKnn,
  evaluateTreeDepthCurve,
  findBestSplit,
  fitAdaBoost,
  fitRandomForest,
  fitXgboost,
  giniImpurity,
  predictForestOne,
  runSingleTreeBootstrapStability,
  xgbLeafWeight,
} from '../src/curriculum/products/m5/loanEngine.ts';

test('1. Loan data deterministic by seed, 600 rows, default rate in [0.25, 0.33] for seed=2025', () => {
  const ds1 = generateLoanDataset(600, DEFAULT_M5_SEED, 400);
  const ds2 = generateLoanDataset(600, DEFAULT_M5_SEED, 400);
  assert.equal(ds1.rows.length, 600);
  assert.equal(ds1.train.length, 400);
  assert.equal(ds1.test.length, 200);
  assert.deepEqual(ds1.rows, ds2.rows);
  assert(
    ds1.defaultRate >= 0.25 && ds1.defaultRate <= 0.33,
    `Expected defaultRate in [0.25, 0.33], got ${ds1.defaultRate}`,
  );
});

test('2. KNN k=15: z-score exceeds raw by >= 5pp; adding 50 noise features reduces z-score accuracy', () => {
  const ds = generateLoanDataset(600, DEFAULT_M5_SEED, 400);
  const rawAcc = evaluateKnn(ds.train, ds.test, { k: 15, metric: 'raw' }).accuracy;
  const zAcc = evaluateKnn(ds.train, ds.test, { k: 15, metric: 'zscore' }).accuracy;
  const noiseAcc = evaluateKnn(ds.train, ds.test, {
    k: 15,
    metric: 'zscore',
    noiseDims: 50,
    noiseSeed: DEFAULT_M5_SEED,
  }).accuracy;

  assert(
    zAcc - rawAcc >= 0.05,
    `Expected zAcc (${zAcc}) - rawAcc (${rawAcc}) >= 0.05`,
  );
  assert(
    noiseAcc < zAcc,
    `Expected noiseAcc (${noiseAcc}) < zAcc (${zAcc})`,
  );
});

test('3. CART Gini pure=0, best split matches brute force, unlimited tree overfits (train=1.0, test < best depth)', () => {
  assert.equal(giniImpurity(12, 0), 0);
  assert.equal(giniImpurity(0, 12), 0);

  const smallX = [
    [1.0, 10.0],
    [2.0, 20.0],
    [3.0, 5.0],
    [6.0, 15.0],
    [7.0, 8.0],
    [8.0, 25.0],
  ];
  const smallY = [0, 0, 1, 1, 1, 0];
  const idx = [0, 1, 2, 3, 4, 5];
  const split = findBestSplit(smallX, smallY, idx, [0, 1], 1, 'gini');
  assert(split !== null);

  // Brute-force verify minimum weighted Gini
  let bruteMin = Infinity;
  for (let f = 0; f < 2; f++) {
    const vals = [...new Set(smallX.map((r) => r[f]))].sort((a, b) => a - b);
    for (let i = 0; i < vals.length - 1; i++) {
      const thr = 0.5 * (vals[i] + vals[i + 1]);
      let l0 = 0, l1 = 0, r0 = 0, r1 = 0;
      for (let k = 0; k < smallX.length; k++) {
        if (smallX[k][f] <= thr) {
          if (smallY[k] === 1) l1++;
          else l0++;
        } else {
          if (smallY[k] === 1) r1++;
          else r0++;
        }
      }
      const w = ((l0 + l1) * giniImpurity(l0, l1) + (r0 + r1) * giniImpurity(r0, r1)) / smallX.length;
      if (w < bruteMin) bruteMin = w;
    }
  }
  assert(Math.abs(split.weightedImpurity - bruteMin) < 1e-12);

  const ds = generateLoanDataset(600, DEFAULT_M5_SEED, 400);
  const trX = ds.train.map(loanToVector);
  const trY = ds.train.map((r) => r.defaulted);
  const teX = ds.test.map(loanToVector);
  const teY = ds.test.map((r) => r.defaulted);
  const curve = evaluateTreeDepthCurve(trX, trY, teX, teY, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, null]);
  const bestBoundedTest = Math.max(...curve.slice(0, -1).map((c) => c.testAcc));
  const unlimited = curve[curve.length - 1];

  assert.equal(unlimited.trainAcc, 1);
  assert(
    unlimited.testAcc < bestBoundedTest,
    `Expected unlimited testAcc (${unlimited.testAcc}) < bestBoundedTest (${bestBoundedTest})`,
  );
});

test('4. Bootstrap OOB ratio in [0.30, 0.44]; forest beats single-tree mean test acc & reduces prediction std', () => {
  const ds = generateLoanDataset(600, DEFAULT_M5_SEED, 400);
  const trX = ds.train.map(loanToVector);
  const trY = ds.train.map((r) => r.defaulted);
  const teX = ds.test.map(loanToVector);
  const teY = ds.test.map((r) => r.defaulted);

  const rf = fitRandomForest(trX, trY, teX, teY, { nTrees: 60, seed: DEFAULT_M5_SEED });
  assert(
    rf.meanOobRatio >= 0.30 && rf.meanOobRatio <= 0.44,
    `Expected mean OOB ratio in [0.30, 0.44], got ${rf.meanOobRatio}`,
  );

  // Pick a borderline test profile for variance comparison
  const queryX = teX[0];
  const single = runSingleTreeBootstrapStability(trX, trY, teX, teY, queryX, 20, DEFAULT_M5_SEED);
  assert(
    rf.finalTestAcc > single.meanTestAcc,
    `Expected forest testAcc (${rf.finalTestAcc}) > single-tree mean (${single.meanTestAcc})`,
  );

  // Measure query prob std across 20 single trees vs 10 forest seeds (take a borderline profile if teX[0] happens to be trivial)
  let maxSingleStd = 0;
  let correspondingForestStd = 0;
  for (let idx = 0; idx < 15; idx++) {
    const q = teX[idx];
    const sRes = runSingleTreeBootstrapStability(trX, trY, teX, teY, q, 20, DEFAULT_M5_SEED);
    if (sRes.queryProbStd > maxSingleStd) {
      maxSingleStd = sRes.queryProbStd;
      const fProbs = [1, 2, 3, 4, 5, 6].map(
        (k) =>
          predictForestOne(
            fitRandomForest(trX, trY, teX, teY, { nTrees: 60, seed: DEFAULT_M5_SEED + k * 13 }).trees,
            q,
          ).prob,
      );
      const meanF = fProbs.reduce((a, b) => a + b, 0) / fProbs.length;
      correspondingForestStd = Math.sqrt(
        fProbs.reduce((a, b) => a + (b - meanF) ** 2, 0) / fProbs.length,
      );
    }
  }
  assert(maxSingleStd > 0.1, `Expected single-tree query std > 0.1, got ${maxSingleStd}`);
  assert(
    correspondingForestStd < maxSingleStd * 0.5,
    `Expected forest std (${correspondingForestStd}) << single-tree std (${maxSingleStd})`,
  );
});

test('5. AdaBoost alpha formula, unit weight sum, and 5% mislabeled samples hold >= 10% total weight after 40 rounds', () => {
  const ds = generateLoanDataset(600, DEFAULT_M5_SEED, 400);
  const trX = ds.train.map(loanToVector);
  const trY = ds.train.map((r) => r.defaulted);
  const teX = ds.test.map(loanToVector);
  const teY = ds.test.map((r) => r.defaulted);

  const ada = fitAdaBoost(trX, trY, teX, teY, {
    nRounds: 40,
    labelNoiseRate: 0.05,
    noiseSeed: DEFAULT_M5_SEED,
  });

  assert.equal(ada.actualRounds, 40);
  for (const s of ada.stumps) {
    const expectedAlpha = 0.5 * Math.log((1 - s.weightedError) / s.weightedError);
    assert(Math.abs(s.alpha - expectedAlpha) < 1e-12);
  }
  for (const sumW of ada.weightSumHistory) {
    assert(Math.abs(sumW - 1) < 1e-9, `Expected weight sum === 1, got ${sumW}`);
  }
  assert(
    ada.noisyWeightShare >= 0.1,
    `Expected 5% noisy labels to capture >= 10% weight, got ${(ada.noisyWeightShare * 100).toFixed(2)}%`,
  );
});

test('6. XGBoost leaf weight = -G/(H+lambda); lambda=0 with 1-sample leaf exceeds lambda=1 by >= 2x', () => {
  assert(Math.abs(xgbLeafWeight(-4, 2, 1) - 4 / 3) < 1e-12);
  assert(Math.abs(xgbLeafWeight(3, 1.5, 0) - -2) < 1e-12);

  const ds = generateLoanDataset(600, DEFAULT_M5_SEED, 400);
  const trX = ds.train.map(loanToVector);
  const trY = ds.train.map((r) => r.defaulted);
  const teX = ds.test.map(loanToVector);
  const teY = ds.test.map((r) => r.defaulted);

  const xgb0 = fitXgboost(trX, trY, teX, teY, {
    nRounds: 60,
    learningRate: 0.12,
    lambda: 0,
    minSamplesLeaf: 1,
  });
  const xgb1 = fitXgboost(trX, trY, teX, teY, {
    nRounds: 60,
    learningRate: 0.12,
    lambda: 1,
    minSamplesLeaf: 1,
  });

  assert(
    xgb0.maxAbsLeafWeight >= 2 * xgb1.maxAbsLeafWeight,
    `Expected max |w*| at lambda=0 (${xgb0.maxAbsLeafWeight}) >= 2 * lambda=1 (${xgb1.maxAbsLeafWeight})`,
  );
});
