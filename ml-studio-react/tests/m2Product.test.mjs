import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_M2_SEED,
  generateSalesDataset,
} from '../src/curriculum/products/m2/salesData.ts';
import {
  analyzeRevenueOls,
  bceNaive,
  bceStable,
  fitOrderCountComparison,
  softmaxNaive,
  softmaxStable,
  sweepRegularization,
} from '../src/curriculum/products/m2/salesEngine.ts';

test('1. Sales dataset is deterministic by seed and has exactly 180 days', () => {
  const dsA = generateSalesDataset(DEFAULT_M2_SEED);
  const dsB = generateSalesDataset(DEFAULT_M2_SEED);
  assert.equal(dsA.days.length, 180);
  assert.deepEqual(dsA.days, dsB.days);
  assert.deepEqual(dsA.visitorEvents, dsB.visitorEvents);
});

test('2. Duplicate column breaks normal equation (non-finite, |w|>1e6 or cond>1e10) while SVD stays finite and accurate', () => {
  const ds = generateSalesDataset(DEFAULT_M2_SEED);
  const base = analyzeRevenueOls(ds.days, { includeHoliday: true, addDuplicateCol: false });
  const dup = analyzeRevenueOls(ds.days, { includeHoliday: true, addDuplicateCol: true });

  const normalBroken =
    !dup.normal.finite || dup.normal.maxAbsWeight > 1e6 || dup.normal.conditionNumber > 1e10;
  assert(
    normalBroken,
    `Expected normal eq breakdown; finite=${dup.normal.finite}, maxW=${dup.normal.maxAbsWeight}, cond=${dup.normal.conditionNumber}`,
  );

  assert(dup.svd.weights.every((w) => Number.isFinite(w)));
  for (const d of ds.days) {
    const pBase = base.svd.predict([1, d.adSpend, d.discount, d.isWeekend, d.isRainy]);
    const pDup = dup.svd.predict([1, d.adSpend, d.discount, d.isWeekend, d.isRainy, d.adSpend * 1000]);
    assert(Math.abs(pBase - pDup) < 1e-6, `SVD pred mismatch: ${pBase} vs ${pDup}`);
  }
});

test('3. Special holiday has highest leverage (> 2p/n) and removing it shifts adSpend slope by >= 10%', () => {
  const ds = generateSalesDataset(DEFAULT_M2_SEED);
  const res = analyzeRevenueOls(ds.days, { includeHoliday: true, addDuplicateCol: false });

  const holidayIdx = ds.days.findIndex((d) => d.isSpecialHoliday);
  assert(holidayIdx >= 0, 'Holiday day must exist');
  assert.equal(res.svd.maxLeverageIndex, holidayIdx);
  assert(
    res.svd.maxLeverageValue > res.svd.leverageThreshold,
    `Holiday leverage ${res.svd.maxLeverageValue} must exceed 2p/n = ${res.svd.leverageThreshold}`,
  );
  assert(
    res.adSlopeRelativeChange >= 0.1,
    `Expected adSpend slope shift >= 10%, got ${(res.adSlopeRelativeChange * 100).toFixed(2)}%`,
  );
});

test('4. With 30 noise features: lambda=0 test MSE exceeds best Ridge, and Lasso zeros >= 20/30 noise coefficients', () => {
  const ds = generateSalesDataset(DEFAULT_M2_SEED);
  const sweep = sweepRegularization(ds.days, {
    addNoiseFeatures: true,
    noiseCount: 30,
    selectedLambda: 2.0,
    seed: DEFAULT_M2_SEED,
  });

  assert(
    sweep.zeroLambdaTestMse > sweep.bestRidgeTestMse,
    `Expected lambda=0 test MSE (${sweep.zeroLambdaTestMse}) > best Ridge (${sweep.bestRidgeTestMse})`,
  );
  assert(
    sweep.lassoAtSelected.zeroNoiseCount >= 20,
    `Expected Lasso to zero at least 20/30 noise features, got ${sweep.lassoAtSelected.zeroNoiseCount}`,
  );
});

test('5. At logit 800: naive BCE & Softmax overflow, while stable versions stay finite and Softmax sums to 1', () => {
  const naiveBce = bceNaive([800], [1]);
  const stableBce = bceStable([800], [1]);
  assert(!Number.isFinite(naiveBce), `Expected naive BCE non-finite, got ${naiveBce}`);
  assert(Number.isFinite(stableBce), `Expected stable BCE finite, got ${stableBce}`);

  const naiveSm = softmaxNaive([800, 1, 0]);
  const stableSm = softmaxStable([800, 1, 0]);
  assert(naiveSm.some((v) => !Number.isFinite(v)), `Expected naive Softmax non-finite, got ${naiveSm}`);
  assert(stableSm.every((v) => Number.isFinite(v)), `Expected stable Softmax finite, got ${stableSm}`);
  const sum = stableSm.reduce((a, b) => a + b, 0);
  assert(Math.abs(sum - 1) < 1e-12, `Expected Softmax sum = 1, got ${sum}`);
});

test('6. OLS predicts negative orders on quiet days while Poisson GLM stays strictly positive', () => {
  const ds = generateSalesDataset(DEFAULT_M2_SEED);
  const cmp = fitOrderCountComparison(ds.days);

  assert(cmp.negativeOlsDays.length >= 1, 'Expected at least 1 day with negative OLS order prediction');
  assert(cmp.minOlsPred < 0, `Expected min OLS pred < 0, got ${cmp.minOlsPred}`);
  assert(cmp.minPoissonPred > 0, `Expected min Poisson pred > 0, got ${cmp.minPoissonPred}`);
});
