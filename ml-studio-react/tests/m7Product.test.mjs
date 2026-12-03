import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  DEFAULT_M7_SEED,
  M7_KERNELS,
  applyGrayPaper,
  checkMlpGradients,
  computeReceptiveField,
  conv2dValid,
  downsample32to8,
  evaluateCnn,
  evaluateMlp,
  histogramEqualize,
  measureHiddenColumnSpread,
  parseDigitsDataset,
  predictMlp,
  preprocessDigit,
  shiftImage8x8,
  splitDigitsDataset,
  trainCnn,
  trainMlp,
} from '../src/curriculum/products/m7/digitEngine.ts';

const rawDigits = JSON.parse(
  fs.readFileSync(new URL('../src/track-py/data/digits.json', import.meta.url), 'utf8'),
);
const allSamples = parseDigitsDataset(rawDigits.samples);

test('1. Deterministic disjoint 300/100 split by seed; 32x32 -> 8x8 downsample preserves total intensity', () => {
  assert.equal(allSamples.length, 400);
  const s1 = splitDigitsDataset(allSamples, DEFAULT_M7_SEED, 300);
  const s2 = splitDigitsDataset(allSamples, DEFAULT_M7_SEED, 300);
  assert.deepEqual(s1.trainIdx, s2.trainIdx);
  assert.deepEqual(s1.testIdx, s2.testIdx);
  assert.equal(s1.train.length, 300);
  assert.equal(s1.test.length, 100);
  const union = new Set([...s1.trainIdx, ...s1.testIdx]);
  assert.equal(union.size, 400);

  const grid32 = Array.from({ length: 1024 }, (_, i) => ((i * 13 + 7) % 17) / 16);
  const down8 = downsample32to8(grid32);
  assert.equal(down8.length, 64);
  const sum32 = grid32.reduce((a, b) => a + b, 0);
  const sum8Scaled = down8.reduce((a, b) => a + b, 0) * 16;
  assert(Math.abs(sum32 - sum8Scaled) < 1e-9, `Expected sum preserved: ${sum32} vs ${sum8Scaled}`);
});

test('2. Valid 2D conv 8x8 with 3x3 gives 6x6 matching hand calculation; histogram equalization in [0,1] and monotonic', () => {
  const img4 = [
    10, 10, 50, 50,
    10, 10, 50, 50,
    10, 10, 50, 50,
    10, 10, 50, 50,
  ];
  const conv4 = conv2dValid(img4, 4, 4, M7_KERNELS.sobelX.values, 3, 3);
  assert.deepEqual(conv4, [160, 160, 160, 160]);

  const conv8 = conv2dValid(allSamples[0].pixels, 8, 8, M7_KERNELS.sobelY.values, 3, 3);
  assert.equal(conv8.length, 36);

  const grayImg = applyGrayPaper(allSamples[0].pixels, 0.6);
  const eq = histogramEqualize(grayImg);
  assert.equal(eq.length, 64);
  for (let i = 0; i < 64; i++) {
    assert(eq[i] >= 0 && eq[i] <= 1, `eq[${i}] out of [0,1]: ${eq[i]}`);
    for (let j = 0; j < 64; j++) {
      if (grayImg[i] < grayImg[j] - 1e-12) {
        assert(eq[i] <= eq[j] + 1e-12, `Monotonicity violated at ${i},${j}`);
      }
    }
  }
});

test('3. Gray paper bg=0.6: raw MLP test accuracy drops >= 10pp vs histogram equalization', () => {
  const { train, test: testSet } = splitDigitsDataset(allSamples, DEFAULT_M7_SEED, 300);
  const mlp = trainMlp(train, testSet, { initMode: 'he', steps: 260, lr: 0.5, seed: DEFAULT_M7_SEED });
  const grayRaw = testSet.map((s) => ({ ...s, pixels: applyGrayPaper(s.pixels, 0.6) }));
  const grayEq = testSet.map((s) => ({
    ...s,
    pixels: preprocessDigit(applyGrayPaper(s.pixels, 0.6), 'hist_eq'),
  }));
  const accRaw = evaluateMlp(mlp, grayRaw);
  const accEq = evaluateMlp(mlp, grayEq);
  assert(
    accEq - accRaw >= 0.1,
    `Expected hist_eq (${accEq}) - raw (${accRaw}) >= 0.10`,
  );
});

test('4. Gradient check: rel error < 1e-5 with correct backprop and > 1e-2 when forgetting ReLU grad', () => {
  const { train, test: testSet } = splitDigitsDataset(allSamples, DEFAULT_M7_SEED, 300);
  const mlp = trainMlp(train, testSet, { initMode: 'he', steps: 40, lr: 0.5, seed: DEFAULT_M7_SEED });
  const okCheck = checkMlpGradients(train, mlp.params, { buggyReluGrad: false });
  assert(okCheck.maxRelError < 1e-5, `Expected < 1e-5, got ${okCheck.maxRelError}`);

  const badCheck = checkMlpGradients(train, mlp.params, { buggyReluGrad: true });
  assert(badCheck.maxRelError > 1e-2, `Expected > 1e-2, got ${badCheck.maxRelError}`);
});

test('5. Init zero/sigma=5, Dropout train/eval, and BatchNorm EMA vs single-sample stats', () => {
  const { train, test: testSet } = splitDigitsDataset(allSamples, DEFAULT_M7_SEED, 300);
  const mHe = trainMlp(train, testSet, { initMode: 'he', steps: 260, lr: 0.5, seed: DEFAULT_M7_SEED });
  const mZero = trainMlp(train, testSet, { initMode: 'zero', steps: 260, lr: 0.5, seed: DEFAULT_M7_SEED });
  const mLarge = trainMlp(train, testSet, { initMode: 'large', steps: 350, lr: 0.45, seed: DEFAULT_M7_SEED });

  assert(mZero.trainAcc < 0.3, `Zero init trainAcc ${mZero.trainAcc} should be < 0.30`);
  assert.equal(measureHiddenColumnSpread(mZero.params), 0);
  assert(
    mHe.testAcc - mLarge.testAcc >= 0.1,
    `Expected He testAcc (${mHe.testAcc}) - large (${mLarge.testAcc}) >= 0.10`,
  );

  const mDrop = trainMlp(train, testSet, {
    initMode: 'he',
    steps: 260,
    lr: 0.5,
    dropoutRate: 0.3,
    seed: DEFAULT_M7_SEED,
  });
  const e1 = predictMlp(mDrop, testSet[0].pixels, { dropoutMode: 'eval', dropoutSeed: 1 });
  const e2 = predictMlp(mDrop, testSet[0].pixels, { dropoutMode: 'eval', dropoutSeed: 999 });
  assert.deepEqual(e1.probs, e2.probs);

  // With dropout enabled during prediction, different seeds produce different outputs
  let sawDiff = false;
  for (let s = 1; s <= 10; s++) {
    const t1 = predictMlp(mDrop, testSet[0].pixels, { dropoutMode: 'train', dropoutSeed: s });
    const t2 = predictMlp(mDrop, testSet[0].pixels, { dropoutMode: 'train', dropoutSeed: s + 100 });
    if (Math.abs(t1.probs[0] - t2.probs[0]) > 1e-6) {
      sawDiff = true;
      break;
    }
  }
  assert(sawDiff, 'Dropout in train mode at eval time must vary with seed');

  const mBn = trainMlp(train, testSet, {
    initMode: 'he',
    steps: 260,
    lr: 0.5,
    useBatchNorm: true,
    seed: DEFAULT_M7_SEED,
  });
  const bnEval0 = predictMlp(mBn, testSet[0].pixels, { bnMode: 'eval' });
  const bnEval1 = predictMlp(mBn, testSet[1].pixels, { bnMode: 'eval' });
  assert(
    bnEval0.probs.some((p, k) => Math.abs(p - bnEval1.probs[k]) > 1e-3),
    'BatchNorm eval mode using EMA should distinguish samples',
  );

  const bnBug0 = predictMlp(mBn, testSet[0].pixels, { bnMode: 'single-batch-bug' });
  const bnBug1 = predictMlp(mBn, testSet[1].pixels, { bnMode: 'single-batch-bug' });
  for (let k = 0; k < 10; k++) {
    assert(
      Math.abs(bnBug0.probs[k] - bnBug1.probs[k]) < 1e-12,
      'Single-sample BatchNorm bug collapses output to constant vector',
    );
  }
});

test('6. Receptive field matches analytic formula and CNN beats MLP under 1-pixel shift', () => {
  const vgg = computeReceptiveField([
    { k: 3, s: 1, d: 1 },
    { k: 3, s: 1, d: 1 },
    { k: 3, s: 1, d: 1 },
  ]);
  assert.equal(vgg.rf, 7);
  assert.equal(vgg.jump, 1);

  const dil = computeReceptiveField([
    { k: 3, s: 2, d: 1 },
    { k: 3, s: 1, d: 2 },
    { k: 3, s: 1, d: 1 },
  ]);
  assert.equal(dil.rf, 15);
  assert.equal(dil.jump, 2);

  const { train, test: testSet } = splitDigitsDataset(allSamples, DEFAULT_M7_SEED, 300);
  const mlp = trainMlp(train, testSet, { initMode: 'he', steps: 260, lr: 0.5, seed: DEFAULT_M7_SEED });
  const cnn = trainCnn(train, testSet, { epochs: 32, lr: 0.18, seed: DEFAULT_M7_SEED });

  const shiftedX1 = testSet.map((s) => ({ ...s, pixels: shiftImage8x8(s.pixels, 1, 0) }));
  const mlpShiftAcc = evaluateMlp(mlp, shiftedX1);
  const cnnShiftAcc = evaluateCnn(cnn, shiftedX1);
  assert(
    cnnShiftAcc > mlpShiftAcc,
    `Expected CNN (${cnnShiftAcc}) > MLP (${mlpShiftAcc}) on 1px horizontal shift`,
  );
});
