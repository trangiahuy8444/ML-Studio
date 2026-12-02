import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  DEFAULT_M3_SEED,
  buildM3Dataset,
  initOptimizerState,
  matrixDeterminant,
  matrixTrace,
  runOptimizer,
  stepOptimizer,
} from '../src/curriculum/products/m3/trainerEngine.ts';

const rawJson = JSON.parse(
  fs.readFileSync(new URL('../src/data/housing.json', import.meta.url), 'utf8'),
);
const rows = rawJson.rows;
const dsStd = buildM3Dataset(rows, true);
const dsRaw = buildM3Dataset(rows, false);

test('1. Condition number kappa raw > 1e6, standardized < 20; eigenvalues match trace and det (< 1e-6 rel err)', () => {
  assert(dsRaw.kappaMse > 1e6, `Expected raw kappa > 1e6, got ${dsRaw.kappaMse}`);
  assert(dsStd.kappaMse < 20, `Expected std kappa < 20, got ${dsStd.kappaMse}`);

  for (const [label, ds] of [
    ['raw', dsRaw],
    ['std', dsStd],
  ]) {
    const eigSum = ds.eigenvaluesMse.reduce((s, v) => s + v, 0);
    const eigProd = ds.eigenvaluesMse.reduce((s, v) => s * v, 1);
    const tr = matrixTrace(ds.hessianMse);
    const det = matrixDeterminant(ds.hessianMse);
    const relTr = Math.abs(eigSum - tr) / Math.max(1e-12, Math.abs(tr));
    const relDet = Math.abs(eigProd - det) / Math.max(1e-12, Math.abs(det));
    assert(relTr < 1e-6, `${label} trace rel error = ${relTr}`);
    assert(relDet < 1e-6, `${label} det rel error = ${relDet}`);
  }
});

test('2. Standardized GD 100 steps: lr = 0.9/L converges within 0.1% of optimum; lr = 1.1/L diverges', () => {
  const safeRun = runOptimizer(dsStd, 'regression', 'gd', {
    lr: 0.9 / dsStd.L,
    steps: 100,
  });
  assert(Number.isFinite(safeRun.finalLoss));
  assert(
    safeRun.finalLoss <= dsStd.lossOptReg * 1.001,
    `Expected MSE <= ${dsStd.lossOptReg * 1.001}, got ${safeRun.finalLoss}`,
  );

  const badRun = runOptimizer(dsStd, 'regression', 'gd', {
    lr: 1.1 / dsStd.L,
    steps: 100,
  });
  const diverged =
    !Number.isFinite(badRun.finalLoss) || badRun.finalLoss > dsStd.lossOptReg * 1e6;
  assert(diverged, `Expected divergence at 1.1/L, got ${badRun.finalLoss}`);
});

test('3. Armijo starting at lr = 5/L decreases loss monotonically and converges to optimum', () => {
  const armijoRun = runOptimizer(dsStd, 'regression', 'armijo', {
    lr: 5 / dsStd.L,
    steps: 100,
  });
  for (let t = 1; t < armijoRun.lossHistory.length; t++) {
    assert(
      armijoRun.lossHistory[t] <= armijoRun.lossHistory[t - 1] + 1e-10,
      `Armijo loss increased at step ${t}: ${armijoRun.lossHistory[t - 1]} -> ${armijoRun.lossHistory[t]}`,
    );
  }
  assert(
    armijoRun.finalLoss <= dsStd.lossOptReg * 1.001,
    `Expected Armijo finalLoss <= ${dsStd.lossOptReg * 1.001}, got ${armijoRun.finalLoss}`,
  );
});

test('4. Unstandardized 1000 steps: GD (0.9/L) > 5x opt; Adam has MSE < GD / 5', () => {
  const gdRaw = runOptimizer(dsRaw, 'regression', 'gd', {
    lr: 0.9 / dsRaw.L,
    steps: 1000,
  });
  const adamRaw = runOptimizer(dsRaw, 'regression', 'adam', {
    lr: 1.0,
    steps: 1000,
  });
  assert(
    gdRaw.finalLoss > 5 * dsRaw.lossOptReg,
    `Expected raw GD MSE > 5x opt (${5 * dsRaw.lossOptReg}), got ${gdRaw.finalLoss}`,
  );
  assert(
    adamRaw.finalLoss < gdRaw.finalLoss / 5,
    `Expected raw Adam MSE (${adamRaw.finalLoss}) < GD/5 (${gdRaw.finalLoss / 5})`,
  );
});

test('5. Adam step 1 has |dw_j| ~ alpha due to bias correction; SGD is deterministic by seed', () => {
  const alpha = 0.05;
  const s0 = initOptimizerState(dsStd, 'regression', 'adam', { lr: alpha });
  const s1 = stepOptimizer(s0, dsStd);
  for (let j = 0; j < s1.w.length; j++) {
    const stepMag = Math.abs(s1.w[j] - s0.w[j]);
    assert(
      Math.abs(stepMag - alpha) < 1e-4,
      `Expected |dw_${j}| ~ ${alpha} at t=1, got ${stepMag}`,
    );
  }

  const sgdA = runOptimizer(dsStd, 'regression', 'sgd', {
    lr: 0.05,
    steps: 40,
    batchSize: 16,
    seed: DEFAULT_M3_SEED,
  });
  const sgdB = runOptimizer(dsStd, 'regression', 'sgd', {
    lr: 0.05,
    steps: 40,
    batchSize: 16,
    seed: DEFAULT_M3_SEED,
  });
  assert.deepEqual(sgdA.finalW, sgdB.finalW);
  assert.deepEqual(sgdA.lossHistory, sgdB.lossHistory);
});

test('6. Newton/IRLS on logistic reaches ||g|| < 1e-6 in <= 8 steps and beats GD 200 steps; Newton on MSE solves in 1 step', () => {
  const newtonCls = runOptimizer(dsStd, 'classification', 'newton', { steps: 8 });
  assert(
    newtonCls.finalGradNorm < 1e-6,
    `Expected Newton grad norm < 1e-6 in 8 steps, got ${newtonCls.finalGradNorm}`,
  );

  const gdCls = runOptimizer(dsStd, 'classification', 'gd', { lr: 0.5, steps: 200 });
  assert(
    gdCls.finalLoss > newtonCls.finalLoss,
    `Expected GD 200-step loss (${gdCls.finalLoss}) > Newton loss (${newtonCls.finalLoss})`,
  );

  const newtonReg = runOptimizer(dsStd, 'regression', 'newton', { steps: 1 });
  for (let j = 0; j < dsStd.wOptReg.length; j++) {
    const err = Math.abs(newtonReg.finalW[j] - dsStd.wOptReg[j]);
    assert(err < 1e-8, `Expected 1-step Newton MSE w[${j}] error < 1e-8, got ${err}`);
  }
});
