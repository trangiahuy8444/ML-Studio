export const DEFAULT_M7_SEED = 2025;
export const DIGIT_CLASSES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export interface DigitSample {
  index: number;
  pixels: number[]; // 64 values in [0, 1]
  label: number; // 0..9
}

export interface DigitSplit {
  train: DigitSample[];
  test: DigitSample[];
  trainIdx: number[];
  testIdx: number[];
}

export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function gauss(r: () => number): number {
  return Math.sqrt(-2 * Math.log(r() || 1e-12)) * Math.cos(2 * Math.PI * r());
}

export function shuffleIndices(n: number, seed: number): number[] {
  const r = createRng(seed);
  const idx = Array.from({ length: n }, (_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx;
}

export function clamp01(v: number): number {
  if (v <= 0) return 0;
  if (v >= 1) return 1;
  return v;
}

export function parseDigitsDataset(raw: {
  pixels: number[][];
  label: number[];
}): DigitSample[] {
  const n = Math.min(raw.pixels.length, raw.label.length);
  const out: DigitSample[] = new Array(n);
  for (let i = 0; i < n; i++) {
    out[i] = {
      index: i,
      pixels: raw.pixels[i].map((v) => clamp01(v / 16)),
      label: raw.label[i],
    };
  }
  return out;
}

export function splitDigitsDataset(
  samples: DigitSample[],
  seed = DEFAULT_M7_SEED,
  trainCount = 300,
): DigitSplit {
  const order = shuffleIndices(samples.length, seed);
  const trainIdx = order.slice(0, trainCount);
  const testIdx = order.slice(trainCount);
  return {
    train: trainIdx.map((i) => samples[i]),
    test: testIdx.map((i) => samples[i]),
    trainIdx,
    testIdx,
  };
}

/* ==================== m7-u1: Preprocessing & 2D Filters ==================== */

export function downsample32to8(grid32: number[]): number[] {
  const out = new Array<number>(64);
  for (let by = 0; by < 8; by++) {
    for (let bx = 0; bx < 8; bx++) {
      let sum = 0;
      for (let dy = 0; dy < 4; dy++) {
        const rowOffset = (by * 4 + dy) * 32 + bx * 4;
        for (let dx = 0; dx < 4; dx++) {
          sum += grid32[rowOffset + dx] ?? 0;
        }
      }
      out[by * 8 + bx] = sum / 16;
    }
  }
  return out;
}

export function upsample8to32(grid8: number[]): number[] {
  const out = new Array<number>(1024);
  for (let y = 0; y < 32; y++) {
    const sy = Math.floor(y / 4);
    for (let x = 0; x < 32; x++) {
      const sx = Math.floor(x / 4);
      out[y * 32 + x] = clamp01(grid8[sy * 8 + sx] ?? 0);
    }
  }
  return out;
}

export function applyGrayPaper(img64: number[], bg: number): number[] {
  const b = clamp01(bg);
  return img64.map((x) => clamp01(x * (1 - b) + b));
}

export function addGaussianNoise(img64: number[], sigma: number, seed: number): number[] {
  if (sigma <= 0) return img64.slice();
  const r = createRng(seed);
  return img64.map((x) => clamp01(x + sigma * gauss(r)));
}

export function contrastStretch(img64: number[]): number[] {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < img64.length; i++) {
    if (img64[i] < min) min = img64[i];
    if (img64[i] > max) max = img64[i];
  }
  const span = max - min;
  if (span <= 1e-12) return img64.map(() => 0);
  return img64.map((v) => clamp01((v - min) / span));
}

export function histogramEqualize(img64: number[], levels = 256): number[] {
  const n = img64.length;
  const hist = new Int32Array(levels);
  const bins = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const b = Math.max(0, Math.min(levels - 1, Math.round(clamp01(img64[i]) * (levels - 1))));
    bins[i] = b;
    hist[b]++;
  }
  const cdf = new Int32Array(levels);
  let run = 0;
  let cdfMin = 0;
  for (let k = 0; k < levels; k++) {
    run += hist[k];
    cdf[k] = run;
    if (cdfMin === 0 && run > 0) cdfMin = run;
  }
  const denom = n - cdfMin;
  if (denom <= 0) return img64.map(() => 0);
  const out = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    out[i] = (cdf[bins[i]] - cdfMin) / denom;
  }
  return out;
}

export function computeHistogram(img64: number[], numBins = 16): number[] {
  const counts = new Array<number>(numBins).fill(0);
  for (let i = 0; i < img64.length; i++) {
    const b = Math.min(numBins - 1, Math.max(0, Math.floor(clamp01(img64[i]) * numBins)));
    counts[b]++;
  }
  return counts;
}

export type PreprocessMode = 'none' | 'stretch' | 'hist_eq';

export function preprocessDigit(img64: number[], mode: PreprocessMode): number[] {
  if (mode === 'stretch') return contrastStretch(img64);
  if (mode === 'hist_eq') return histogramEqualize(img64);
  return img64.slice();
}

export const M7_KERNELS = {
  sobelX: {
    name: 'Cạnh dọc (Sobel X)',
    values: [-1, 0, 1, -2, 0, 2, -1, 0, 1],
  },
  sobelY: {
    name: 'Cạnh ngang (Sobel Y)',
    values: [-1, -2, -1, 0, 0, 0, 1, 2, 1],
  },
  blur: {
    name: 'Làm mờ 3×3 (Box)',
    values: [1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9],
  },
} as const;

export type M7FilterKey = keyof typeof M7_KERNELS;

export function conv2dValid(
  image: number[],
  h: number,
  w: number,
  kernel: readonly number[],
  kh: number,
  kw: number,
): number[] {
  const outH = h - kh + 1;
  const outW = w - kw + 1;
  if (outH <= 0 || outW <= 0) return [];
  const out = new Array<number>(outH * outW);
  for (let i = 0; i < outH; i++) {
    for (let j = 0; j < outW; j++) {
      let s = 0;
      for (let u = 0; u < kh; u++) {
        const imgRow = (i + u) * w + j;
        const kerRow = u * kw;
        for (let v = 0; v < kw; v++) {
          s += image[imgRow + v] * kernel[kerRow + v];
        }
      }
      out[i * outW + j] = s;
    }
  }
  return out;
}

export function applyBoxBlur8x8(img64: number[]): number[] {
  const out = new Array<number>(64);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      let s = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= 8) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= 8) continue;
          s += img64[yy * 8 + xx];
        }
      }
      out[y * 8 + x] = s / 9;
    }
  }
  return out;
}

/* ==================== m7-u2 & m7-u3: MLP 64 -> 32 -> 10 ==================== */

export type MlpInitMode = 'he' | 'zero' | 'large';

export interface MlpParams {
  inputDim: number; // 64
  hiddenDim: number; // 32
  numClasses: number; // 10
  W1: Float64Array; // 64 * 32
  b1: Float64Array; // 32
  W2: Float64Array; // 32 * 10
  b2: Float64Array; // 10
  useBatchNorm: boolean;
  gamma: Float64Array; // 32
  beta: Float64Array; // 32
  runningMean: Float64Array; // 32
  runningVar: Float64Array; // 32
}

export interface MlpTrainOptions {
  initMode?: MlpInitMode;
  steps?: number;
  lr?: number;
  seed?: number;
  dropoutRate?: number;
  useBatchNorm?: boolean;
  bnMomentum?: number;
  weightDecay?: number;
}

export interface MlpModel {
  params: MlpParams;
  initMode: MlpInitMode;
  dropoutRate: number;
  useBatchNorm: boolean;
  lossHistory: number[];
  stepsRun: number;
  trainAcc: number;
  testAcc: number;
  trainMs: number;
}

export interface MlpPredictResult {
  pred: number;
  probs: number[];
  logits: number[];
  hiddenActivations: number[];
}

export interface MlpGradCheckRow {
  param: string;
  analytic: number;
  numeric: number;
  relError: number;
}

export interface MlpGradCheckResult {
  maxRelError: number;
  meanRelError: number;
  rows: MlpGradCheckRow[];
}

function stableSoftmaxInto(logits: Float64Array | number[], out: number[] | Float64Array): void {
  let maxV = -Infinity;
  for (let i = 0; i < logits.length; i++) {
    if (logits[i] > maxV) maxV = logits[i];
  }
  let sum = 0;
  for (let i = 0; i < logits.length; i++) {
    const e = Math.exp(logits[i] - maxV);
    out[i] = e;
    sum += e;
  }
  const inv = sum > 0 ? 1 / sum : 1 / logits.length;
  for (let i = 0; i < logits.length; i++) {
    out[i] *= inv;
  }
}

export function initMlpParams(
  initMode: MlpInitMode,
  seed = DEFAULT_M7_SEED,
  useBatchNorm = false,
): MlpParams {
  const inputDim = 64;
  const hiddenDim = 32;
  const numClasses = 10;
  const W1 = new Float64Array(inputDim * hiddenDim);
  const b1 = new Float64Array(hiddenDim);
  const W2 = new Float64Array(hiddenDim * numClasses);
  const b2 = new Float64Array(numClasses);
  const gamma = new Float64Array(hiddenDim).fill(1);
  const beta = new Float64Array(hiddenDim).fill(0);
  const runningMean = new Float64Array(hiddenDim).fill(0);
  const runningVar = new Float64Array(hiddenDim).fill(1);

  if (initMode !== 'zero') {
    const r = createRng(seed + 101);
    const std1 = initMode === 'large' ? 5.0 : Math.sqrt(2 / inputDim);
    const std2 = initMode === 'large' ? 5.0 : Math.sqrt(2 / hiddenDim);
    for (let i = 0; i < W1.length; i++) W1[i] = gauss(r) * std1;
    for (let i = 0; i < W2.length; i++) W2[i] = gauss(r) * std2;
  }

  return {
    inputDim,
    hiddenDim,
    numClasses,
    W1,
    b1,
    W2,
    b2,
    useBatchNorm,
    gamma,
    beta,
    runningMean,
    runningVar,
  };
}

function packSamples(samples: DigitSample[]): { X: Float64Array; y: Int32Array; N: number } {
  const N = samples.length;
  const X = new Float64Array(N * 64);
  const y = new Int32Array(N);
  for (let i = 0; i < N; i++) {
    const px = samples[i].pixels;
    const off = i * 64;
    for (let j = 0; j < 64; j++) X[off + j] = px[j];
    y[i] = samples[i].label;
  }
  return { X, y, N };
}

export function mlpForwardBackwardBatch(
  X: Float64Array,
  y: Int32Array,
  N: number,
  params: MlpParams,
  opts?: {
    buggyReluGrad?: boolean;
    dropoutRate?: number;
    dropoutRng?: () => number;
    bnMomentum?: number;
  },
): {
  loss: number;
  dW1: Float64Array;
  db1: Float64Array;
  dW2: Float64Array;
  db2: Float64Array;
  dGamma: Float64Array;
  dBeta: Float64Array;
} {
  const D = params.inputDim;
  const H = params.hiddenDim;
  const C = params.numClasses;
  const { W1, b1, W2, b2, useBatchNorm, gamma, beta, runningMean, runningVar } = params;
  const eps = 1e-5;
  const momentum = opts?.bnMomentum ?? 0.1;
  const pDrop = opts?.dropoutRate ?? 0;
  const keepProb = 1 - pDrop;

  const Z1 = new Float64Array(N * H);
  const Zhat = new Float64Array(N * H);
  const BNOut = new Float64Array(N * H);
  const A1 = new Float64Array(N * H);
  const dropMask = pDrop > 0 ? new Float64Array(N * H) : null;
  const mean = new Float64Array(H);
  const invStd = new Float64Array(H);

  // Linear 1: Z1 = X @ W1 + b1
  for (let n = 0; n < N; n++) {
    const xOff = n * D;
    const zOff = n * H;
    for (let h = 0; h < H; h++) {
      let s = b1[h];
      for (let d = 0; d < D; d++) {
        s += X[xOff + d] * W1[d * H + h];
      }
      Z1[zOff + h] = s;
    }
  }

  // Optional BatchNorm before ReLU
  if (useBatchNorm) {
    for (let h = 0; h < H; h++) {
      let m = 0;
      for (let n = 0; n < N; n++) m += Z1[n * H + h];
      m /= N;
      mean[h] = m;
      let v = 0;
      for (let n = 0; n < N; n++) {
        const diff = Z1[n * H + h] - m;
        v += diff * diff;
      }
      v /= N;
      const istd = 1 / Math.sqrt(v + eps);
      invStd[h] = istd;
      runningMean[h] = (1 - momentum) * runningMean[h] + momentum * m;
      runningVar[h] = (1 - momentum) * runningVar[h] + momentum * v;
      for (let n = 0; n < N; n++) {
        const idx = n * H + h;
        const zh = (Z1[idx] - m) * istd;
        Zhat[idx] = zh;
        BNOut[idx] = gamma[h] * zh + beta[h];
      }
    }
  } else {
    BNOut.set(Z1);
  }

  // ReLU + optional Inverted Dropout
  const rngFn = opts?.dropoutRng;
  for (let i = 0; i < N * H; i++) {
    const val = BNOut[i] > 0 ? BNOut[i] : 0;
    if (dropMask && rngFn) {
      const m = rngFn() < keepProb ? 1 / keepProb : 0;
      dropMask[i] = m;
      A1[i] = val * m;
    } else {
      A1[i] = val;
    }
  }

  // Linear 2 + Softmax + Cross-Entropy
  const logits = new Float64Array(C);
  const probs = new Float64Array(C);
  const dLogits = new Float64Array(N * C);
  let totalLoss = 0;
  const invN = 1 / N;

  for (let n = 0; n < N; n++) {
    const aOff = n * H;
    for (let c = 0; c < C; c++) {
      let s = b2[c];
      for (let h = 0; h < H; h++) {
        s += A1[aOff + h] * W2[h * C + c];
      }
      logits[c] = s;
    }
    stableSoftmaxInto(logits, probs);
    const label = y[n];
    totalLoss -= Math.log(Math.max(probs[label], 1e-15));
    const dOff = n * C;
    for (let c = 0; c < C; c++) {
      dLogits[dOff + c] = (probs[c] - (c === label ? 1 : 0)) * invN;
    }
  }

  // Backprop Linear 2
  const dW2 = new Float64Array(H * C);
  const db2 = new Float64Array(C);
  const dA1 = new Float64Array(N * H);

  for (let n = 0; n < N; n++) {
    const dOff = n * C;
    const aOff = n * H;
    for (let c = 0; c < C; c++) {
      const dl = dLogits[dOff + c];
      db2[c] += dl;
      for (let h = 0; h < H; h++) {
        dW2[h * C + c] += A1[aOff + h] * dl;
        dA1[aOff + h] += dl * W2[h * C + c];
      }
    }
  }

  // Backprop Dropout + ReLU
  const dBNOut = new Float64Array(N * H);
  const buggy = opts?.buggyReluGrad === true;
  for (let i = 0; i < N * H; i++) {
    let g = dA1[i];
    if (dropMask) g *= dropMask[i];
    dBNOut[i] = buggy ? g : BNOut[i] > 0 ? g : 0;
  }

  // Backprop BatchNorm (if enabled)
  const dGamma = new Float64Array(H);
  const dBeta = new Float64Array(H);
  const dZ1 = new Float64Array(N * H);

  if (useBatchNorm) {
    for (let h = 0; h < H; h++) {
      let dg = 0;
      let db = 0;
      let sumDzhat = 0;
      let sumDzhatZhat = 0;
      for (let n = 0; n < N; n++) {
        const idx = n * H + h;
        const g = dBNOut[idx];
        db += g;
        dg += g * Zhat[idx];
        const dzh = g * gamma[h];
        sumDzhat += dzh;
        sumDzhatZhat += dzh * Zhat[idx];
      }
      dGamma[h] = dg;
      dBeta[h] = db;
      const factor = invStd[h] * invN;
      for (let n = 0; n < N; n++) {
        const idx = n * H + h;
        const dzh = dBNOut[idx] * gamma[h];
        dZ1[idx] = factor * (N * dzh - sumDzhat - Zhat[idx] * sumDzhatZhat);
      }
    }
  } else {
    dZ1.set(dBNOut);
  }

  // Backprop Linear 1
  const dW1 = new Float64Array(D * H);
  const db1 = new Float64Array(H);
  for (let n = 0; n < N; n++) {
    const xOff = n * D;
    const dzOff = n * H;
    for (let h = 0; h < H; h++) {
      const dz = dZ1[dzOff + h];
      db1[h] += dz;
      for (let d = 0; d < D; d++) {
        dW1[d * H + h] += X[xOff + d] * dz;
      }
    }
  }

  return {
    loss: totalLoss * invN,
    dW1,
    db1,
    dW2,
    db2,
    dGamma,
    dBeta,
  };
}

export function checkMlpGradients(
  samples: DigitSample[],
  params: MlpParams,
  opts?: { buggyReluGrad?: boolean; eps?: number },
): MlpGradCheckResult {
  const batch = samples.slice(0, Math.min(4, samples.length));
  const { X, y, N } = packSamples(batch);
  const eps = opts?.eps ?? 1e-6;

  // Clone params so checking never mutates caller's running stats
  const clone: MlpParams = {
    ...params,
    W1: new Float64Array(params.W1),
    b1: new Float64Array(params.b1),
    W2: new Float64Array(params.W2),
    b2: new Float64Array(params.b2),
    gamma: new Float64Array(params.gamma),
    beta: new Float64Array(params.beta),
    runningMean: new Float64Array(params.runningMean),
    runningVar: new Float64Array(params.runningVar),
    useBatchNorm: false,
  };

  const grads = mlpForwardBackwardBatch(X, y, N, clone, {
    buggyReluGrad: opts?.buggyReluGrad,
  });

  // Pick representative indices where Z1 has positive activations so ReLU is differentiable
  const probes: Array<{ label: string; arr: Float64Array; gradArr: Float64Array; idx: number }> = [];
  for (let h = 0; h < clone.hiddenDim && probes.length < 4; h++) {
    const idx = 27 * clone.hiddenDim + h; // center pixel (row 3, col 3) usually active
    if (Math.abs(grads.dW1[idx]) > 1e-7 || probes.length < 2) {
      probes.push({ label: `W1[27, ${h}]`, arr: clone.W1, gradArr: grads.dW1, idx });
    }
  }
  for (let h = 0; h < 3; h++) {
    probes.push({ label: `b1[${h}]`, arr: clone.b1, gradArr: grads.db1, idx: h });
  }
  for (let c = 0; c < 3; c++) {
    probes.push({ label: `W2[${c}, ${c}]`, arr: clone.W2, gradArr: grads.dW2, idx: c * clone.numClasses + c });
  }
  probes.push({ label: 'b2[0]', arr: clone.b2, gradArr: grads.db2, idx: 0 });
  probes.push({ label: 'b2[3]', arr: clone.b2, gradArr: grads.db2, idx: 3 });

  const rows: MlpGradCheckRow[] = [];
  let maxRelError = 0;
  let sumRel = 0;

  for (const p of probes) {
    const orig = p.arr[p.idx];
    p.arr[p.idx] = orig + eps;
    const lp = mlpForwardBackwardBatch(X, y, N, clone).loss;
    p.arr[p.idx] = orig - eps;
    const lm = mlpForwardBackwardBatch(X, y, N, clone).loss;
    p.arr[p.idx] = orig;

    const numeric = (lp - lm) / (2 * eps);
    const analytic = p.gradArr[p.idx];
    const denom = Math.max(1e-8, Math.abs(numeric) + Math.abs(analytic));
    const relError = Math.abs(numeric - analytic) / denom;
    if (relError > maxRelError) maxRelError = relError;
    sumRel += relError;
    rows.push({ param: p.label, analytic, numeric, relError });
  }

  return {
    maxRelError,
    meanRelError: rows.length > 0 ? sumRel / rows.length : 0,
    rows,
  };
}

export function trainMlp(
  train: DigitSample[],
  test: DigitSample[],
  opts?: MlpTrainOptions,
): MlpModel {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const initMode: MlpInitMode = opts?.initMode ?? 'he';
  const steps = opts?.steps ?? 260;
  const lr = opts?.lr ?? 0.5;
  const seed = opts?.seed ?? DEFAULT_M7_SEED;
  const dropoutRate = opts?.dropoutRate ?? 0;
  const useBatchNorm = opts?.useBatchNorm ?? false;
  const bnMomentum = opts?.bnMomentum ?? 0.1;
  const weightDecay = opts?.weightDecay ?? 0;

  const params = initMlpParams(initMode, seed, useBatchNorm);
  const { X, y, N } = packSamples(train);
  const dropRng = dropoutRate > 0 ? createRng(seed + 777) : undefined;
  const lossHistory: number[] = [];

  let prevLoss = Infinity;
  let stepsRun = 0;
  for (let s = 0; s < steps; s++) {
    const { loss, dW1, db1, dW2, db2, dGamma, dBeta } = mlpForwardBackwardBatch(X, y, N, params, {
      dropoutRate,
      dropoutRng: dropRng,
      bnMomentum,
    });
    if (s % 10 === 0 || s === steps - 1) lossHistory.push(loss);
    stepsRun = s + 1;

    for (let i = 0; i < params.W1.length; i++) {
      params.W1[i] -= lr * (dW1[i] + weightDecay * params.W1[i]);
    }
    for (let i = 0; i < params.b1.length; i++) params.b1[i] -= lr * db1[i];
    for (let i = 0; i < params.W2.length; i++) {
      params.W2[i] -= lr * (dW2[i] + weightDecay * params.W2[i]);
    }
    for (let i = 0; i < params.b2.length; i++) params.b2[i] -= lr * db2[i];
    if (useBatchNorm) {
      for (let i = 0; i < params.gamma.length; i++) params.gamma[i] -= lr * dGamma[i];
      for (let i = 0; i < params.beta.length; i++) params.beta[i] -= lr * dBeta[i];
    }

    // Float64-safe relative convergence check (skip step 0 and zero-init where weights don't move)
    if (s >= 40 && initMode !== 'zero' && Math.abs(prevLoss - loss) / Math.max(1, prevLoss) < 1e-8) {
      if (lossHistory[lossHistory.length - 1] !== loss) lossHistory.push(loss);
      break;
    }
    prevLoss = loss;
  }

  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const modelBase: MlpModel = {
    params,
    initMode,
    dropoutRate,
    useBatchNorm,
    lossHistory,
    stepsRun,
    trainAcc: 0,
    testAcc: 0,
    trainMs: t1 - t0,
  };
  modelBase.trainAcc = evaluateMlp(modelBase, train);
  modelBase.testAcc = evaluateMlp(modelBase, test);
  return modelBase;
}

export function predictMlp(
  model: MlpModel,
  img64: number[],
  opts?: {
    dropoutMode?: 'eval' | 'train';
    dropoutSeed?: number;
    bnMode?: 'eval' | 'single-batch-bug';
  },
): MlpPredictResult {
  const { params, dropoutRate, useBatchNorm } = model;
  const { inputDim: D, hiddenDim: H, numClasses: C, W1, b1, W2, b2, gamma, beta, runningMean, runningVar } = params;
  const eps = 1e-5;
  const hiddenActivations = new Array<number>(H);

  const dropMode = opts?.dropoutMode ?? 'eval';
  const dropRng = dropMode === 'train' && dropoutRate > 0 ? createRng(opts?.dropoutSeed ?? 1) : null;
  const keepProb = 1 - dropoutRate;
  const bnMode = opts?.bnMode ?? 'eval';

  for (let h = 0; h < H; h++) {
    let z = b1[h];
    for (let d = 0; d < D; d++) {
      z += img64[d] * W1[d * H + h];
    }
    let bn = z;
    if (useBatchNorm) {
      if (bnMode === 'single-batch-bug') {
        // Lô 1 ảnh: mean = z, var = 0 => (z - mean)/sqrt(eps) = 0 => đầu ra thành beta[h] hằng số!
        const zHat = (z - z) / Math.sqrt(0 + eps);
        bn = gamma[h] * zHat + beta[h];
      } else {
        bn = gamma[h] * ((z - runningMean[h]) / Math.sqrt(runningVar[h] + eps)) + beta[h];
      }
    }
    let a = bn > 0 ? bn : 0;
    if (dropRng) {
      a = dropRng() < keepProb ? a / keepProb : 0;
    }
    hiddenActivations[h] = a;
  }

  const logits = new Array<number>(C);
  for (let c = 0; c < C; c++) {
    let s = b2[c];
    for (let h = 0; h < H; h++) {
      s += hiddenActivations[h] * W2[h * C + c];
    }
    logits[c] = s;
  }
  const probs = new Array<number>(C);
  stableSoftmaxInto(logits, probs);
  let pred = 0;
  for (let c = 1; c < C; c++) {
    if (probs[c] > probs[pred]) pred = c;
  }
  return { pred, probs, logits, hiddenActivations };
}

export function evaluateMlp(
  model: MlpModel,
  samples: DigitSample[],
  opts?: {
    dropoutMode?: 'eval' | 'train';
    dropoutSeed?: number;
    bnMode?: 'eval' | 'single-batch-bug';
  },
): number {
  if (samples.length === 0) return 0;
  let correct = 0;
  for (let i = 0; i < samples.length; i++) {
    const r = predictMlp(model, samples[i].pixels, {
      ...opts,
      dropoutSeed: opts?.dropoutSeed !== undefined ? opts.dropoutSeed + i : undefined,
    });
    if (r.pred === samples[i].label) correct++;
  }
  return correct / samples.length;
}

export function evaluateDropoutInstability(
  model: MlpModel,
  samples: DigitSample[],
  runs = 20,
  baseSeed = 500,
): { meanAcc: number; changedFraction: number; evalAcc: number } {
  const evalAcc = evaluateMlp(model, samples, { dropoutMode: 'eval' });
  const firstPreds = samples.map(
    (s, idx) => predictMlp(model, s.pixels, { dropoutMode: 'train', dropoutSeed: baseSeed + idx }).pred,
  );
  const changed = new Uint8Array(samples.length);
  let accSum = 0;
  for (let r = 0; r < runs; r++) {
    let correct = 0;
    const runSeed = baseSeed + r * 1009;
    for (let i = 0; i < samples.length; i++) {
      const p = predictMlp(model, samples[i].pixels, {
        dropoutMode: 'train',
        dropoutSeed: runSeed + i,
      }).pred;
      if (p === samples[i].label) correct++;
      if (p !== firstPreds[i]) changed[i] = 1;
    }
    accSum += correct / samples.length;
  }
  let nChanged = 0;
  for (let i = 0; i < samples.length; i++) nChanged += changed[i];
  return {
    meanAcc: accSum / runs,
    changedFraction: nChanged / Math.max(1, samples.length),
    evalAcc,
  };
}

export function measureHiddenColumnSpread(params: MlpParams): number {
  const D = params.inputDim;
  const H = params.hiddenDim;
  let maxDiff = 0;
  for (let d = 0; d < D; d++) {
    const ref = params.W1[d * H];
    for (let h = 1; h < H; h++) {
      const diff = Math.abs(params.W1[d * H + h] - ref);
      if (diff > maxDiff) maxDiff = diff;
    }
  }
  return maxDiff;
}

/* ==================== m7-u4: Small CNN & Receptive Field ==================== */

export interface CnnModel {
  numFilters: number; // 8
  filters: Float64Array; // 8 * 9
  convBias: Float64Array; // 8
  W: Float64Array; // 72 * 10
  b: Float64Array; // 10
  lossHistory: number[];
  trainAcc: number;
  testAcc: number;
  trainMs: number;
}

export interface CnnPredictResult {
  pred: number;
  probs: number[];
  logits: number[];
  convMaps: number[][]; // 8 x 36
  reluMaps: number[][]; // 8 x 36
  poolMaps: number[][]; // 8 x 9
}

export function trainCnn(
  train: DigitSample[],
  test: DigitSample[],
  opts?: { epochs?: number; lr?: number; seed?: number; batchSize?: number },
): CnnModel {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const F = 8;
  const K = 3;
  const outHW = 6; // 8 - 3 + 1
  const outArea = outHW * outHW; // 36
  const poolHW = 3; // 6 / 2
  const poolArea = poolHW * poolHW; // 9
  const flatDim = F * poolArea; // 72
  const C = 10;

  const epochs = opts?.epochs ?? 32;
  const lr = opts?.lr ?? 0.18;
  const seed = opts?.seed ?? DEFAULT_M7_SEED;
  const batchSize = opts?.batchSize ?? 30;
  const momentum = 0.8;

  const r = createRng(seed + 303);
  const filters = new Float64Array(F * 9);
  const convBias = new Float64Array(F);
  const W = new Float64Array(flatDim * C);
  const b = new Float64Array(C);

  const stdF = Math.sqrt(2 / 9);
  const stdW = Math.sqrt(2 / flatDim);
  for (let i = 0; i < filters.length; i++) filters[i] = gauss(r) * stdF;
  for (let i = 0; i < W.length; i++) W[i] = gauss(r) * stdW;

  const vFilters = new Float64Array(F * 9);
  const vConvBias = new Float64Array(F);
  const vW = new Float64Array(flatDim * C);
  const vb = new Float64Array(C);

  const gFilters = new Float64Array(F * 9);
  const gConvBias = new Float64Array(F);
  const gW = new Float64Array(flatDim * C);
  const gb = new Float64Array(C);

  const reluAct = new Float64Array(F * outArea);
  const poolFlat = new Float64Array(flatDim);
  const poolArgmax = new Int32Array(flatDim);
  const logits = new Float64Array(C);
  const probs = new Float64Array(C);
  const dPool = new Float64Array(flatDim);
  const dRelu = new Float64Array(F * outArea);

  const lossHistory: number[] = [];
  const N = train.length;

  for (let ep = 0; ep < epochs; ep++) {
    const perm = shuffleIndices(N, seed + ep * 97);
    let epLoss = 0;

    for (let start = 0; start < N; start += batchSize) {
      const end = Math.min(N, start + batchSize);
      const bLen = end - start;
      const invB = 1 / bLen;

      gFilters.fill(0);
      gConvBias.fill(0);
      gW.fill(0);
      gb.fill(0);

      for (let bi = start; bi < end; bi++) {
        const sample = train[perm[bi]];
        const img = sample.pixels;

        // Conv 3x3 + ReLU + MaxPool 2x2
        for (let f = 0; f < F; f++) {
          const fOff = f * 9;
          const mOff = f * outArea;
          const bias = convBias[f];
          for (let y = 0; y < outHW; y++) {
            for (let x = 0; x < outHW; x++) {
              let s = bias;
              for (let ky = 0; ky < K; ky++) {
                const iRow = (y + ky) * 8 + x;
                const kRow = fOff + ky * 3;
                s += img[iRow] * filters[kRow] + img[iRow + 1] * filters[kRow + 1] + img[iRow + 2] * filters[kRow + 2];
              }
              reluAct[mOff + y * outHW + x] = s > 0 ? s : 0;
            }
          }

          const pOff = f * poolArea;
          for (let py = 0; py < poolHW; py++) {
            const y0 = py * 2;
            for (let px = 0; px < poolHW; px++) {
              const x0 = px * 2;
              const i00 = mOff + y0 * outHW + x0;
              const i01 = i00 + 1;
              const i10 = i00 + outHW;
              const i11 = i10 + 1;

              let bestIdx = i00;
              let bestVal = reluAct[i00];
              if (reluAct[i01] > bestVal) {
                bestVal = reluAct[i01];
                bestIdx = i01;
              }
              if (reluAct[i10] > bestVal) {
                bestVal = reluAct[i10];
                bestIdx = i10;
              }
              if (reluAct[i11] > bestVal) {
                bestVal = reluAct[i11];
                bestIdx = i11;
              }
              const pIdx = pOff + py * poolHW + px;
              poolFlat[pIdx] = bestVal;
              poolArgmax[pIdx] = bestIdx;
            }
          }
        }

        // Dense 72 -> 10
        for (let c = 0; c < C; c++) {
          let s = b[c];
          for (let j = 0; j < flatDim; j++) {
            s += poolFlat[j] * W[j * C + c];
          }
          logits[c] = s;
        }
        stableSoftmaxInto(logits, probs);
        epLoss -= Math.log(Math.max(probs[sample.label], 1e-15));

        dPool.fill(0);
        for (let c = 0; c < C; c++) {
          const dl = (probs[c] - (c === sample.label ? 1 : 0)) * invB;
          gb[c] += dl;
          for (let j = 0; j < flatDim; j++) {
            gW[j * C + c] += poolFlat[j] * dl;
            dPool[j] += dl * W[j * C + c];
          }
        }

        // Backprop MaxPool + ReLU + Conv
        dRelu.fill(0);
        for (let j = 0; j < flatDim; j++) {
          const idx = poolArgmax[j];
          if (reluAct[idx] > 0) dRelu[idx] += dPool[j];
        }

        for (let f = 0; f < F; f++) {
          const fOff = f * 9;
          const mOff = f * outArea;
          let bSum = 0;
          for (let y = 0; y < outHW; y++) {
            for (let x = 0; x < outHW; x++) {
              const g = dRelu[mOff + y * outHW + x];
              if (g === 0) continue;
              bSum += g;
              for (let ky = 0; ky < K; ky++) {
                const iRow = (y + ky) * 8 + x;
                const kRow = fOff + ky * 3;
                gFilters[kRow] += img[iRow] * g;
                gFilters[kRow + 1] += img[iRow + 1] * g;
                gFilters[kRow + 2] += img[iRow + 2] * g;
              }
            }
          }
          gConvBias[f] += bSum;
        }
      }

      // Momentum SGD update
      for (let i = 0; i < filters.length; i++) {
        vFilters[i] = momentum * vFilters[i] + lr * gFilters[i];
        filters[i] -= vFilters[i];
      }
      for (let i = 0; i < convBias.length; i++) {
        vConvBias[i] = momentum * vConvBias[i] + lr * gConvBias[i];
        convBias[i] -= vConvBias[i];
      }
      for (let i = 0; i < W.length; i++) {
        vW[i] = momentum * vW[i] + lr * gW[i];
        W[i] -= vW[i];
      }
      for (let i = 0; i < b.length; i++) {
        vb[i] = momentum * vb[i] + lr * gb[i];
        b[i] -= vb[i];
      }
    }
    lossHistory.push(epLoss / N);
  }

  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const model: CnnModel = {
    numFilters: F,
    filters,
    convBias,
    W,
    b,
    lossHistory,
    trainAcc: 0,
    testAcc: 0,
    trainMs: t1 - t0,
  };
  model.trainAcc = evaluateCnn(model, train);
  model.testAcc = evaluateCnn(model, test);
  return model;
}

export function predictCnn(model: CnnModel, img64: number[]): CnnPredictResult {
  const F = model.numFilters;
  const outHW = 6;
  const poolHW = 3;
  const flatDim = F * 9;
  const convMaps: number[][] = [];
  const reluMaps: number[][] = [];
  const poolMaps: number[][] = [];
  const flat = new Array<number>(flatDim);

  for (let f = 0; f < F; f++) {
    const fOff = f * 9;
    const bias = model.convBias[f];
    const cMap = new Array<number>(36);
    const rMap = new Array<number>(36);
    for (let y = 0; y < outHW; y++) {
      for (let x = 0; x < outHW; x++) {
        let s = bias;
        for (let ky = 0; ky < 3; ky++) {
          const iRow = (y + ky) * 8 + x;
          const kRow = fOff + ky * 3;
          s +=
            img64[iRow] * model.filters[kRow] +
            img64[iRow + 1] * model.filters[kRow + 1] +
            img64[iRow + 2] * model.filters[kRow + 2];
        }
        const idx = y * outHW + x;
        cMap[idx] = s;
        rMap[idx] = s > 0 ? s : 0;
      }
    }
    convMaps.push(cMap);
    reluMaps.push(rMap);

    const pMap = new Array<number>(9);
    for (let py = 0; py < poolHW; py++) {
      const y0 = py * 2;
      for (let px = 0; px < poolHW; px++) {
        const x0 = px * 2;
        const m = Math.max(
          rMap[y0 * outHW + x0],
          rMap[y0 * outHW + x0 + 1],
          rMap[(y0 + 1) * outHW + x0],
          rMap[(y0 + 1) * outHW + x0 + 1],
        );
        const pIdx = py * poolHW + px;
        pMap[pIdx] = m;
        flat[f * 9 + pIdx] = m;
      }
    }
    poolMaps.push(pMap);
  }

  const logits = new Array<number>(10);
  for (let c = 0; c < 10; c++) {
    let s = model.b[c];
    for (let j = 0; j < flatDim; j++) s += flat[j] * model.W[j * 10 + c];
    logits[c] = s;
  }
  const probs = new Array<number>(10);
  stableSoftmaxInto(logits, probs);
  let pred = 0;
  for (let c = 1; c < 10; c++) {
    if (probs[c] > probs[pred]) pred = c;
  }
  return { pred, probs, logits, convMaps, reluMaps, poolMaps };
}

export function evaluateCnn(model: CnnModel, samples: DigitSample[]): number {
  if (samples.length === 0) return 0;
  let correct = 0;
  for (let i = 0; i < samples.length; i++) {
    if (predictCnn(model, samples[i].pixels).pred === samples[i].label) correct++;
  }
  return correct / samples.length;
}

export function shiftImage8x8(img64: number[], dx: number, dy: number): number[] {
  const out = new Array<number>(64).fill(0);
  for (let y = 0; y < 8; y++) {
    const sy = y - dy;
    if (sy < 0 || sy >= 8) continue;
    for (let x = 0; x < 8; x++) {
      const sx = x - dx;
      if (sx < 0 || sx >= 8) continue;
      out[y * 8 + x] = img64[sy * 8 + sx];
    }
  }
  return out;
}

export interface ReceptiveLayerSpec {
  name?: string;
  k: number;
  s: number;
  d: number;
}

export interface ReceptiveLayerOut extends ReceptiveLayerSpec {
  rf: number;
  jump: number;
}

export function computeReceptiveField(layers: ReceptiveLayerSpec[]): {
  rf: number;
  jump: number;
  trace: ReceptiveLayerOut[];
} {
  let rf = 1;
  let jump = 1;
  const trace: ReceptiveLayerOut[] = [];
  for (const layer of layers) {
    rf = rf + layer.d * (layer.k - 1) * jump;
    jump = jump * layer.s;
    trace.push({ ...layer, rf, jump });
  }
  return { rf, jump, trace };
}
