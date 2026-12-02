import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  DEFAULT_M4_SEED,
  M4_KRR_GAMMAS,
  M4_KRR_LAMBDA,
  evaluateScreeningMetrics,
  fitKernelRidgeRbf,
  fitLda,
  fitLinearClsBaseline,
  fitLinearSvmPrimal,
  fitNaiveBayesBinned,
  generateAnnulusData,
  parseBreastPoints,
  predictLdaProb,
  predictNaiveBayesBinned,
  rbfKernelMatrix,
  reconstructPrimalFromDual,
  splitScreeningData,
} from '../src/curriculum/products/m4/screeningEngine.ts';

const rawJson = JSON.parse(
  fs.readFileSync(new URL('../src/track-py/data/breast2d.json', import.meta.url), 'utf8'),
);
const allPoints = parseBreastPoints(rawJson.points);

test('1. Deterministic disjoint 400/169 split by seed', () => {
  const s1 = splitScreeningData(allPoints, DEFAULT_M4_SEED, 400);
  const s2 = splitScreeningData(allPoints, DEFAULT_M4_SEED, 400);
  assert.deepEqual(s1.trainIdx, s2.trainIdx);
  assert.deepEqual(s1.testIdx, s2.testIdx);
  assert.equal(s1.train.length, 400);
  assert.equal(s1.test.length, 169);
  const union = new Set([...s1.trainIdx, ...s1.testIdx]);
  assert.equal(union.size, 569);
});

test('2. LDA test accuracy >= 0.88; reducing pi to 0.01 reduces predicted malignant without retraining', () => {
  const split = splitScreeningData(allPoints, DEFAULT_M4_SEED, 400);
  const lda = fitLda(split.train);
  const mu0Before = lda.mu0.slice();
  const sigmaBefore = lda.sigma.map((r) => r.slice());

  const probsDefault = split.test.map((p) => predictLdaProb(lda, p.x, p.y));
  const mDefault = evaluateScreeningMetrics(split.test, probsDefault, 0.5);
  assert(mDefault.accuracy >= 0.88, `Expected LDA test acc >= 0.88, got ${mDefault.accuracy}`);

  const probsLowPrior = split.test.map((p) => predictLdaProb(lda, p.x, p.y, 0.01));
  const mLow = evaluateScreeningMetrics(split.test, probsLowPrior, 0.5);
  assert(
    mLow.predictedMalignant < mDefault.predictedMalignant,
    `Expected fewer predicted positives (${mLow.predictedMalignant}) than default (${mDefault.predictedMalignant})`,
  );
  assert.deepEqual(lda.mu0, mu0Before);
  assert.deepEqual(lda.sigma, sigmaBefore);
});

test('3. Naive Bayes: alpha=0 causes -Infinity log-prob in at least one test sample; alpha=1 has all finite log-probs', () => {
  const split = splitScreeningData(allPoints, DEFAULT_M4_SEED, 400);
  const nb0 = fitNaiveBayesBinned(split.train, 0);
  const preds0 = split.test.map((p) => predictNaiveBayesBinned(nb0, p.x, p.y));
  const infHits = preds0.filter(
    (r) => r.logJoint0 === -Infinity || r.logJoint1 === -Infinity,
  );
  assert(infHits.length >= 1, 'Expected at least 1 test case with -Infinity log prob at alpha=0');

  const nb1 = fitNaiveBayesBinned(split.train, 1);
  const preds1 = split.test.map((p) => predictNaiveBayesBinned(nb1, p.x, p.y));
  for (const r of preds1) {
    assert(Number.isFinite(r.logJoint0) && Number.isFinite(r.logJoint1));
  }
});

test('4. SVM margin width does not increase as C goes 0.01 -> 1 -> 100; dual reconstruction matches sum(alpha_i y_i x_i)', () => {
  const split = splitScreeningData(allPoints, DEFAULT_M4_SEED, 400);
  const s001 = fitLinearSvmPrimal(split.train, 0.01);
  const s1 = fitLinearSvmPrimal(split.train, 1);
  const s100 = fitLinearSvmPrimal(split.train, 100);

  assert(
    s001.marginWidth >= s1.marginWidth - 0.05 && s1.marginWidth >= s100.marginWidth - 0.05,
    `Expected non-increasing margin width: 0.01=${s001.marginWidth}, 1=${s1.marginWidth}, 100=${s100.marginWidth}`,
  );

  // Known analytic solution: +/- [1, 1] -> w = [0.5, 0.5], b = 0, alphas = [0.25, 0.25, 0, 0]
  const Xsmall = [
    [1, 1],
    [-1, -1],
    [3, 3],
    [-3, -4],
  ];
  const ySmall = [1, -1, 1, -1];
  const alphasSmall = [0.25, 0.25, 0, 0];
  const rec = reconstructPrimalFromDual(Xsmall, ySmall, alphasSmall, 10);
  assert(Math.abs(rec.w[0] - 0.5) < 1e-9 && Math.abs(rec.w[1] - 0.5) < 1e-9);
  assert(Math.abs(rec.b) < 1e-9);
});

test('5. Kernel RBF: symmetric with diag=1; max UI gamma overfits (train>=0.99, test drops>=3pp); annulus linear<=0.65, RBF>=0.95', () => {
  const split = splitScreeningData(allPoints, DEFAULT_M4_SEED, 400);
  const sampleX = split.train.slice(0, 20).map((p) => [p.x, p.y]);
  const K = rbfKernelMatrix(sampleX, sampleX, 1.0);
  for (let i = 0; i < 20; i++) {
    assert(Math.abs(K[i][i] - 1) < 1e-12);
    for (let j = 0; j < 20; j++) {
      assert(Math.abs(K[i][j] - K[j][i]) < 1e-12);
    }
  }

  let bestTestAcc = 0;
  for (const g of M4_KRR_GAMMAS) {
    const m = fitKernelRidgeRbf(split.train, g, M4_KRR_LAMBDA);
    const teAcc = evaluateScreeningMetrics(
      split.test,
      split.test.map((p) => m.prob(p.x, p.y)),
      0.5,
    ).accuracy;
    if (teAcc > bestTestAcc) bestTestAcc = teAcc;
  }

  const maxGamma = M4_KRR_GAMMAS[M4_KRR_GAMMAS.length - 1];
  const mMax = fitKernelRidgeRbf(split.train, maxGamma, M4_KRR_LAMBDA);
  const trainAccMax = evaluateScreeningMetrics(
    split.train,
    split.train.map((p) => mMax.prob(p.x, p.y)),
    0.5,
  ).accuracy;
  const testAccMax = evaluateScreeningMetrics(
    split.test,
    split.test.map((p) => mMax.prob(p.x, p.y)),
    0.5,
  ).accuracy;
  assert(trainAccMax >= 0.99, `Expected trainAcc >= 0.99 at gamma=${maxGamma}, got ${trainAccMax}`);
  assert(
    testAccMax <= bestTestAcc - 0.03,
    `Expected testAcc (${testAccMax}) <= bestTestAcc - 0.03 (${bestTestAcc - 0.03})`,
  );

  const ann = generateAnnulusData(300, DEFAULT_M4_SEED);
  const linAnn = fitLinearClsBaseline(ann.train, M4_KRR_LAMBDA);
  const rbfAnn = fitKernelRidgeRbf(ann.train, 1.0, M4_KRR_LAMBDA);
  const linAcc = evaluateScreeningMetrics(
    ann.test,
    ann.test.map((p) => linAnn.prob(p.x, p.y)),
    0.5,
  ).accuracy;
  const rbfAcc = evaluateScreeningMetrics(
    ann.test,
    ann.test.map((p) => rbfAnn.prob(p.x, p.y)),
    0.5,
  ).accuracy;
  assert(linAcc <= 0.65, `Expected annulus linear acc <= 0.65, got ${linAcc}`);
  assert(rbfAcc >= 0.95, `Expected annulus RBF acc >= 0.95, got ${rbfAcc}`);
});

test('6. Lowering threshold never increases missed malignant cases (FN)', () => {
  const split = splitScreeningData(allPoints, DEFAULT_M4_SEED, 400);
  const lda = fitLda(split.train);
  const probs = split.test.map((p) => predictLdaProb(lda, p.x, p.y));
  const mHigh = evaluateScreeningMetrics(split.test, probs, 0.7);
  const mMid = evaluateScreeningMetrics(split.test, probs, 0.5);
  const mLow = evaluateScreeningMetrics(split.test, probs, 0.25);

  assert(
    mLow.missedMalignant <= mMid.missedMalignant &&
      mMid.missedMalignant <= mHigh.missedMalignant,
    `Expected FN non-decreasing with threshold: 0.25->${mLow.missedMalignant}, 0.5->${mMid.missedMalignant}, 0.7->${mHigh.missedMalignant}`,
  );
});
