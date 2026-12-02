import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  DEFAULT_M1_SEED,
  estimateNoiseAndCoverage,
  evaluatePipelineSplit,
  findNearestHouses,
  fitPolynomialSweep,
  fitScaler,
  parseHousingRows,
  recordToTriple,
  splitHousing,
  trainLinearGD,
  transformVector,
} from '../src/curriculum/products/m1/pricingEngine.ts';

const rawJson = JSON.parse(
  fs.readFileSync(new URL('../src/data/housing.json', import.meta.url), 'utf8'),
);
const records = parseHousingRows(rawJson.rows);

test('1. Train standardization gives mean ~ 0, std ~ 1 and is independent of test rows', () => {
  const split = splitHousing(records, DEFAULT_M1_SEED);
  const scaler = fitScaler(split.train);
  const zTrain = split.train.map((r) => transformVector(recordToTriple(r), scaler, true));

  for (let col = 0; col < 3; col++) {
    const vals = zTrain.map((row) => row[col]);
    const mu = vals.reduce((s, v) => s + v, 0) / vals.length;
    const sd = Math.sqrt(vals.reduce((s, v) => s + (v - mu) ** 2, 0) / vals.length);
    assert(Math.abs(mu) < 1e-10, `col ${col} mean = ${mu}`);
    assert(Math.abs(sd - 1) < 1e-10, `col ${col} std = ${sd}`);
  }

  // Perturb test set strongly and confirm train scaler stays identical
  const mutatedRecords = records.map((r) => ({ ...r }));
  for (const idx of split.testIdx) {
    mutatedRecords[idx].mrtDistanceM += 50000;
    mutatedRecords[idx].ageYears += 90;
  }
  const splitMutated = splitHousing(mutatedRecords, DEFAULT_M1_SEED);
  const scalerMutated = fitScaler(splitMutated.train);
  assert.deepEqual(scaler.mu, scalerMutated.mu);
  assert.deepEqual(scaler.sd, scalerMutated.sd);
});

test('2. At least one house has different top-3 nearest neighbors with vs without standardization', () => {
  const split = splitHousing(records, DEFAULT_M1_SEED);
  const scaler = fitScaler(split.train);
  let foundDifference = false;

  for (const candidate of split.test) {
    const q = recordToTriple(candidate);
    const stdIds = findNearestHouses(q, split.train, scaler, { k: 3, standardized: true }).map(
      (n) => n.record.id,
    );
    const rawIds = findNearestHouses(q, split.train, scaler, { k: 3, standardized: false }).map(
      (n) => n.record.id,
    );
    if (stdIds.join(',') !== rawIds.join(',')) {
      foundDifference = true;
      break;
    }
  }
  assert(foundDifference, 'Expected raw Euclidean distance to change top-3 neighbors for at least one house');
});

test('3. Gradient descent with lr=1e-3 converges finitely when standardized, diverges/increases when raw', () => {
  const split = splitHousing(records, DEFAULT_M1_SEED);
  const scaler = fitScaler(split.train);
  const lr = 1e-3;

  const gdStd = trainLinearGD(split.train, scaler, { lr, steps: 60, standardized: true });
  assert(Number.isFinite(gdStd.finalLoss));
  assert(gdStd.finalLoss < gdStd.lossHistory[0], 'Standardized GD must decrease loss');

  const gdRaw = trainLinearGD(split.train, scaler, { lr, steps: 60, standardized: false });
  const rawFailed = !Number.isFinite(gdRaw.finalLoss) || gdRaw.finalLoss > gdRaw.lossHistory[0];
  assert(rawFailed, 'Unstandardized GD at lr=1e-3 must diverge or increase loss');
});

test('4. Sigma equals RMS training residual and 95% interval test coverage lies in [0.85, 0.99]', () => {
  const split = splitHousing(records, DEFAULT_M1_SEED);
  const scaler = fitScaler(split.train);
  const gd = trainLinearGD(split.train, scaler, { lr: 0.05, steps: 150, standardized: true });

  const summary = estimateNoiseAndCoverage(split.train, split.test, gd.predict);
  const expectedSigma = Math.sqrt(
    split.train
      .map((r) => (r.price - gd.predict(recordToTriple(r))) ** 2)
      .reduce((a, b) => a + b, 0) / split.train.length,
  );
  assert(Math.abs(summary.sigma - expectedSigma) < 1e-10);
  assert(
    summary.testCoverage >= 0.85 && summary.testCoverage <= 0.99,
    `Expected coverage in [0.85, 0.99], got ${summary.testCoverage}`,
  );
});

test('5. Polynomial sweep: train MSE non-increasing, best degree in [2, 7], deg 15 >= 10x minTestMse', () => {
  const split = splitHousing(records, DEFAULT_M1_SEED);
  const sweep = fitPolynomialSweep(split.train, split.test, { maxDegree: 15, maxTrainSamples: 120 });

  for (let i = 1; i < sweep.entries.length; i++) {
    assert(
      sweep.entries[i].trainMse <= sweep.entries[i - 1].trainMse + 1e-8,
      `Train MSE increased from deg ${i} (${sweep.entries[i - 1].trainMse}) to deg ${i + 1} (${sweep.entries[i].trainMse})`,
    );
  }
  assert(
    sweep.bestDegree >= 2 && sweep.bestDegree <= 7,
    `Expected best degree in 2..7, got ${sweep.bestDegree}`,
  );
  const deg15 = sweep.entries.find((e) => e.degree === 15);
  assert(deg15 && deg15.testMse >= sweep.minTestMse * 10, `deg 15 MSE = ${deg15?.testMse}, min = ${sweep.minTestMse}`);
});

test('6. Deterministic disjoint 60/20/20 split; leakage changes scaler; train eval reports lower error than test', () => {
  const splitA = splitHousing(records, DEFAULT_M1_SEED);
  const splitB = splitHousing(records, DEFAULT_M1_SEED);
  assert.deepEqual(splitA.trainIdx, splitB.trainIdx);
  assert.deepEqual(splitA.valIdx, splitB.valIdx);
  assert.deepEqual(splitA.testIdx, splitB.testIdx);

  assert.deepEqual([splitA.train.length, splitA.val.length, splitA.test.length], [248, 82, 84]);
  const union = new Set([...splitA.trainIdx, ...splitA.valIdx, ...splitA.testIdx]);
  assert.equal(union.size, 414);

  const clean = evaluatePipelineSplit(records, {
    seed: DEFAULT_M1_SEED,
    leakage: false,
    evaluateOnTrain: false,
  });
  const leaked = evaluatePipelineSplit(records, {
    seed: DEFAULT_M1_SEED,
    leakage: true,
    evaluateOnTrain: false,
  });
  const trainEval = evaluatePipelineSplit(records, {
    seed: DEFAULT_M1_SEED,
    leakage: false,
    evaluateOnTrain: true,
  });

  assert.notDeepEqual(clean.activeScaler.mu, leaked.activeScaler.mu);
  assert(
    trainEval.reportedMse < clean.testMse,
    `Expected train MSE (${trainEval.reportedMse}) < test MSE (${clean.testMse})`,
  );
});
