export const DEFAULT_M4_SEED = 42;
export const M4_NB_BINS = 8;
export const M4_NB_RANGE: readonly [number, number] = [-3, 4];
export const M4_KRR_LAMBDA = 1e-3;
export const M4_KRR_GAMMAS = [0.05, 0.1, 0.3, 1, 3, 10, 30, 100] as const;

export interface TumorPoint {
  id: number;
  x: number;
  y: number;
  label: 0 | 1;
}

export interface ScreeningSplit {
  train: TumorPoint[];
  test: TumorPoint[];
  trainIdx: number[];
  testIdx: number[];
}

export interface LdaModel {
  mu0: [number, number];
  mu1: [number, number];
  sigma: [[number, number], [number, number]];
  empiricalPrior: number;
  w: [number, number];
  bNoPrior: number;
}

export interface Logistic2DModel {
  w: [number, number];
  b: number;
}

export interface NaiveBayesBinnedModel {
  alpha: number;
  nBins: number;
  range: readonly [number, number];
  binEdges: number[];
  empiricalPrior: number;
  logPrior0: number;
  logPrior1: number;
  /** counts[cls][axis][bin] */
  counts: [number[][], number[][]];
  /** probs[cls][axis][bin] */
  probs: [number[][], number[][]];
  /** logProbs[cls][axis][bin] */
  logProbs: [number[][], number[][]];
}

export interface NaiveBayesPrediction {
  logJoint0: number;
  logJoint1: number;
  prob1: number;
  zeroVetoClass: null | 0 | 1 | 'both';
}

export interface SvmPrimalResult {
  C: number;
  w: [number, number];
  b: number;
  marginWidth: number;
  inMarginIdx: number[];
  violatingIdx: number[];
  objective: number;
  score: (x: number, y: number) => number;
  prob: (x: number, y: number) => number;
}

export interface SvmDualResult {
  C: number;
  alphas: number[];
  w: [number, number];
  b: number;
  marginWidth: number;
  supportCount: number;
}

export interface KernelRidgeRbfModel {
  gamma: number;
  lam: number;
  trainX: [number, number][];
  alpha: number[];
  score: (x: number, y: number) => number;
  prob: (x: number, y: number) => number;
}

export interface LinearClsBaselineModel {
  w: [number, number];
  b: number;
  score: (x: number, y: number) => number;
  prob: (x: number, y: number) => number;
}

export interface ScreeningMetrics {
  total: number;
  tp: number;
  fp: number;
  tn: number;
  fn: number;
  accuracy: number;
  recall: number;
  specificity: number;
  missedMalignant: number;
  falseAlarms: number;
  predictedMalignant: number;
}

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sigmoid(z: number): number {
  if (z >= 0) {
    const ez = Math.exp(-z);
    return 1 / (1 + ez);
  }
  const ez = Math.exp(z);
  return ez / (1 + ez);
}

function solve2x2(
  M: [[number, number], [number, number]],
  rhs: [number, number],
): [number, number] {
  const det = M[0][0] * M[1][1] - M[0][1] * M[1][0];
  if (Math.abs(det) < 1e-18) return [0, 0];
  return [
    (M[1][1] * rhs[0] - M[0][1] * rhs[1]) / det,
    (-M[1][0] * rhs[0] + M[0][0] * rhs[1]) / det,
  ];
}

function solve3x3(M: number[][], rhs: number[]): number[] {
  const A = M.map((r, i) => [...r, rhs[i]]);
  for (let col = 0; col < 3; col++) {
    let piv = col;
    for (let r = col + 1; r < 3; r++) {
      if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r;
    }
    if (piv !== col) {
      const tmp = A[col];
      A[col] = A[piv];
      A[piv] = tmp;
    }
    const p = A[col][col];
    if (Math.abs(p) < 1e-18) return [0, 0, 0];
    for (let c = col; c <= 3; c++) A[col][c] /= p;
    for (let r = 0; r < 3; r++) {
      if (r === col) continue;
      const f = A[r][col];
      for (let c = col; c <= 3; c++) A[r][c] -= f * A[col][c];
    }
  }
  return [A[0][3], A[1][3], A[2][3]];
}

export function parseBreastPoints(rawPoints: number[][]): TumorPoint[] {
  return rawPoints.map((p, idx) => ({
    id: idx + 1,
    x: p[0],
    y: p[1],
    label: p[2] === 1 ? 1 : 0,
  }));
}

export function splitScreeningData(
  points: TumorPoint[],
  seed = DEFAULT_M4_SEED,
  trainSize = 400,
): ScreeningSplit {
  const n = points.length;
  const clampedTrain = Math.max(1, Math.min(n - 1, trainSize));
  const rng = createMulberry32(seed);
  const idx = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = idx[i];
    idx[i] = idx[j];
    idx[j] = tmp;
  }
  const trainIdx = idx.slice(0, clampedTrain);
  const testIdx = idx.slice(clampedTrain);
  return {
    train: trainIdx.map((i) => points[i]),
    test: testIdx.map((i) => points[i]),
    trainIdx,
    testIdx,
  };
}

export function generateAnnulusData(
  n = 300,
  seed = DEFAULT_M4_SEED,
): ScreeningSplit {
  const rng = createMulberry32(seed);
  const nInner = Math.floor(n / 2);
  const innerPts: TumorPoint[] = [];
  const outerPts: TumorPoint[] = [];
  for (let i = 0; i < n; i++) {
    const isInner = i < nInner;
    const angle = rng() * 2 * Math.PI;
    const radius = isInner ? 0.1 + rng() * 0.65 : 1.55 + rng() * 0.8;
    const pt: TumorPoint = {
      id: i + 1,
      x: radius * Math.cos(angle),
      y: radius * Math.sin(angle),
      label: isInner ? 1 : 0,
    };
    if (isInner) innerPts.push(pt);
    else outerPts.push(pt);
  }
  const innerTrain = Math.round((innerPts.length * 2) / 3);
  const outerTrain = Math.round((outerPts.length * 2) / 3);
  const train = [...innerPts.slice(0, innerTrain), ...outerPts.slice(0, outerTrain)];
  const test = [...innerPts.slice(innerTrain), ...outerPts.slice(outerTrain)];
  const trainIdx = train.map((p) => p.id - 1);
  const testIdx = test.map((p) => p.id - 1);
  return { train, test, trainIdx, testIdx };
}

export function fitLda(train: TumorPoint[]): LdaModel {
  const n = train.length;
  const x0 = train.filter((p) => p.label === 0);
  const x1 = train.filter((p) => p.label === 1);
  const meanOf = (arr: TumorPoint[]): [number, number] => {
    let sx = 0;
    let sy = 0;
    for (const p of arr) {
      sx += p.x;
      sy += p.y;
    }
    const denom = Math.max(1, arr.length);
    return [sx / denom, sy / denom];
  };
  const mu0 = meanOf(x0);
  const mu1 = meanOf(x1);
  const empiricalPrior = x1.length / Math.max(1, n);

  let s00 = 0;
  let s01 = 0;
  let s11 = 0;
  for (const p of x0) {
    const dx = p.x - mu0[0];
    const dy = p.y - mu0[1];
    s00 += dx * dx;
    s01 += dx * dy;
    s11 += dy * dy;
  }
  for (const p of x1) {
    const dx = p.x - mu1[0];
    const dy = p.y - mu1[1];
    s00 += dx * dx;
    s01 += dx * dy;
    s11 += dy * dy;
  }
  const sigma: [[number, number], [number, number]] = [
    [s00 / n + 1e-6, s01 / n],
    [s01 / n, s11 / n + 1e-6],
  ];

  const invMu1 = solve2x2(sigma, mu1);
  const invMu0 = solve2x2(sigma, mu0);
  const w: [number, number] = [invMu1[0] - invMu0[0], invMu1[1] - invMu0[1]];
  const bNoPrior =
    -0.5 *
    (mu1[0] * invMu1[0] +
      mu1[1] * invMu1[1] -
      (mu0[0] * invMu0[0] + mu0[1] * invMu0[1]));

  return { mu0, mu1, sigma, empiricalPrior, w, bNoPrior };
}

export function getLdaDecisionBoundary(
  lda: LdaModel,
  prior = lda.empiricalPrior,
): { w: [number, number]; b: number } {
  const clampedPrior = Math.max(1e-6, Math.min(1 - 1e-6, prior));
  const b = lda.bNoPrior + Math.log(clampedPrior / (1 - clampedPrior));
  return { w: lda.w, b };
}

export function predictLdaProb(
  lda: LdaModel,
  x: number,
  y: number,
  prior = lda.empiricalPrior,
): number {
  const { w, b } = getLdaDecisionBoundary(lda, prior);
  return sigmoid(w[0] * x + w[1] * y + b);
}

export function getLdaEllipsePoints(
  mu: [number, number],
  sigma: [[number, number], [number, number]],
  kSigma = 1.5,
  segments = 48,
): [number, number][] {
  const a = sigma[0][0];
  const b = sigma[0][1];
  const d = sigma[1][1];
  const tr = a + d;
  const diff = a - d;
  const disc = Math.sqrt(diff * diff + 4 * b * b);
  const l1 = Math.max(1e-8, 0.5 * (tr + disc));
  const l2 = Math.max(1e-8, 0.5 * (tr - disc));
  const angle = Math.abs(b) < 1e-12 ? (a >= d ? 0 : Math.PI / 2) : Math.atan2(l1 - a, b);
  const rx = kSigma * Math.sqrt(l1);
  const ry = kSigma * Math.sqrt(l2);
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);

  const pts: [number, number][] = [];
  for (let i = 0; i <= segments; i++) {
    const th = (i / segments) * 2 * Math.PI;
    const ex = rx * Math.cos(th);
    const ey = ry * Math.sin(th);
    pts.push([mu[0] + ex * cosA - ey * sinA, mu[1] + ex * sinA + ey * cosA]);
  }
  return pts;
}

export function fitLogistic2D(
  train: TumorPoint[],
  reg = 1e-3,
  steps = 15,
): Logistic2DModel {
  const n = train.length;
  let th = [0, 0, 0];
  for (let s = 0; s < steps; s++) {
    const g = [0, 0, 0];
    const H = [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ];
    for (const pt of train) {
      const z = th[0] * pt.x + th[1] * pt.y + th[2];
      const p = sigmoid(z);
      const diff = p - pt.label;
      const w = p * (1 - p);
      const row = [pt.x, pt.y, 1];
      for (let j = 0; j < 3; j++) {
        g[j] += row[j] * diff;
        for (let k = 0; k < 3; k++) H[j][k] += w * row[j] * row[k];
      }
    }
    for (let j = 0; j < 3; j++) {
      g[j] /= n;
      for (let k = 0; k < 3; k++) H[j][k] /= n;
    }
    g[0] += reg * th[0];
    g[1] += reg * th[1];
    H[0][0] += reg;
    H[1][1] += reg;
    const delta = solve3x3(H, g);
    th = [th[0] - delta[0], th[1] - delta[1], th[2] - delta[2]];
  }
  return { w: [th[0], th[1]], b: th[2] };
}

export function predictLogistic2D(
  model: Logistic2DModel,
  x: number,
  y: number,
): number {
  return sigmoid(model.w[0] * x + model.w[1] * y + model.b);
}

export function getBinIndex(
  value: number,
  nBins = M4_NB_BINS,
  range: readonly [number, number] = M4_NB_RANGE,
): number {
  const [lo, hi] = range;
  const raw = Math.floor(((value - lo) / (hi - lo)) * nBins);
  return Math.max(0, Math.min(nBins - 1, raw));
}

export function fitNaiveBayesBinned(
  train: TumorPoint[],
  alpha = 1.0,
  nBins = M4_NB_BINS,
  range: readonly [number, number] = M4_NB_RANGE,
): NaiveBayesBinnedModel {
  const counts: [number[][], number[][]] = [
    [new Array(nBins).fill(0), new Array(nBins).fill(0)],
    [new Array(nBins).fill(0), new Array(nBins).fill(0)],
  ];
  let nPos = 0;
  for (const pt of train) {
    const c = pt.label;
    if (c === 1) nPos += 1;
    const bx = getBinIndex(pt.x, nBins, range);
    const by = getBinIndex(pt.y, nBins, range);
    counts[c][0][bx] += 1;
    counts[c][1][by] += 1;
  }
  const n = Math.max(1, train.length);
  const nNeg = n - nPos;
  const empiricalPrior = nPos / n;
  const logPrior0 = nNeg > 0 ? Math.log(nNeg / n) : -Infinity;
  const logPrior1 = nPos > 0 ? Math.log(nPos / n) : -Infinity;

  const probs: [number[][], number[][]] = [
    [new Array(nBins).fill(0), new Array(nBins).fill(0)],
    [new Array(nBins).fill(0), new Array(nBins).fill(0)],
  ];
  const logProbs: [number[][], number[][]] = [
    [new Array(nBins).fill(-Infinity), new Array(nBins).fill(-Infinity)],
    [new Array(nBins).fill(-Infinity), new Array(nBins).fill(-Infinity)],
  ];

  const safeAlpha = Math.max(0, alpha);
  for (const cls of [0, 1] as const) {
    const classTotal = cls === 0 ? nNeg : nPos;
    const denom = classTotal + safeAlpha * nBins;
    for (const axis of [0, 1] as const) {
      for (let b = 0; b < nBins; b++) {
        const num = counts[cls][axis][b] + safeAlpha;
        const p = denom > 0 ? num / denom : 0;
        probs[cls][axis][b] = p;
        logProbs[cls][axis][b] = p > 0 ? Math.log(p) : -Infinity;
      }
    }
  }

  const step = (range[1] - range[0]) / nBins;
  const binEdges = Array.from({ length: nBins + 1 }, (_, i) => range[0] + i * step);

  return {
    alpha: safeAlpha,
    nBins,
    range,
    binEdges,
    empiricalPrior,
    logPrior0,
    logPrior1,
    counts,
    probs,
    logProbs,
  };
}

export function predictNaiveBayesBinned(
  model: NaiveBayesBinnedModel,
  x: number,
  y: number,
): NaiveBayesPrediction {
  const bx = getBinIndex(x, model.nBins, model.range);
  const by = getBinIndex(y, model.nBins, model.range);
  const logJoint0 = model.logPrior0 + model.logProbs[0][0][bx] + model.logProbs[0][1][by];
  const logJoint1 = model.logPrior1 + model.logProbs[1][0][bx] + model.logProbs[1][1][by];

  const fin0 = Number.isFinite(logJoint0);
  const fin1 = Number.isFinite(logJoint1);

  if (!fin0 && !fin1) {
    return {
      logJoint0,
      logJoint1,
      prob1: model.empiricalPrior,
      zeroVetoClass: 'both',
    };
  }
  if (!fin0) {
    return { logJoint0, logJoint1, prob1: 1, zeroVetoClass: 0 };
  }
  if (!fin1) {
    return { logJoint0, logJoint1, prob1: 0, zeroVetoClass: 1 };
  }
  const prob1 = sigmoid(logJoint1 - logJoint0);
  return { logJoint0, logJoint1, prob1, zeroVetoClass: null };
}

export function fitLinearSvmPrimal(
  train: TumorPoint[],
  C: number,
  steps = 3000,
): SvmPrimalResult {
  const n = train.length;
  const safeC = Math.max(1e-4, C);
  const lam = 1 / (n * safeC);
  let w0 = 0;
  let w1 = 0;
  let b = 0;

  let bestObj = Infinity;
  let bestW: [number, number] = [0, 0];
  let bestB = 0;

  for (let t = 1; t <= steps; t++) {
    let hingeSum = 0;
    let sumYx = 0;
    let sumYy = 0;
    let sumY = 0;

    for (let i = 0; i < n; i++) {
      const pt = train[i];
      const yPm = pt.label === 1 ? 1 : -1;
      const margin = yPm * (w0 * pt.x + w1 * pt.y + b);
      if (margin < 1) {
        hingeSum += 1 - margin;
        sumYx += yPm * pt.x;
        sumYy += yPm * pt.y;
        sumY += yPm;
      }
    }

    const obj = 0.5 * (w0 * w0 + w1 * w1) + safeC * hingeSum;
    if (obj < bestObj) {
      bestObj = obj;
      bestW = [w0, w1];
      bestB = b;
    }

    const gw0 = lam * w0 - sumYx / n;
    const gw1 = lam * w1 - sumYy / n;
    const gb = -sumY / n;
    const eta = Math.min(0.5 / Math.sqrt(t), 1 / (lam * (t + 20)));
    w0 -= eta * gw0;
    w1 -= eta * gw1;
    b -= eta * gb;
  }

  const wNorm = Math.hypot(bestW[0], bestW[1]);
  const marginWidth = wNorm > 1e-12 ? 2 / wNorm : Infinity;
  const inMarginIdx: number[] = [];
  const violatingIdx: number[] = [];
  for (let i = 0; i < n; i++) {
    const pt = train[i];
    const yPm = pt.label === 1 ? 1 : -1;
    const margin = yPm * (bestW[0] * pt.x + bestW[1] * pt.y + bestB);
    if (margin <= 1.02) inMarginIdx.push(i);
    if (margin < 1.0) violatingIdx.push(i);
  }

  const score = (x: number, y: number) => bestW[0] * x + bestW[1] * y + bestB;
  const prob = (x: number, y: number) => sigmoid(score(x, y));

  return {
    C: safeC,
    w: bestW,
    b: bestB,
    marginWidth,
    inMarginIdx,
    violatingIdx,
    objective: bestObj,
    score,
    prob,
  };
}

export function reconstructPrimalFromDual(
  X: [number, number][],
  yPm1: number[],
  alphas: number[],
  C: number,
): { w: [number, number]; b: number } {
  let w0 = 0;
  let w1 = 0;
  for (let i = 0; i < X.length; i++) {
    const ay = alphas[i] * yPm1[i];
    w0 += ay * X[i][0];
    w1 += ay * X[i][1];
  }
  const freeIdx: number[] = [];
  const positiveIdx: number[] = [];
  for (let i = 0; i < alphas.length; i++) {
    if (alphas[i] > 1e-6) {
      positiveIdx.push(i);
      if (alphas[i] < C - 1e-6) freeIdx.push(i);
    }
  }
  const useIdx = freeIdx.length > 0 ? freeIdx : positiveIdx;
  let b = 0;
  if (useIdx.length > 0) {
    let bSum = 0;
    for (const i of useIdx) {
      bSum += yPm1[i] - (w0 * X[i][0] + w1 * X[i][1]);
    }
    b = bSum / useIdx.length;
  }
  return { w: [w0, w1], b };
}

/**
 * Deterministic Platt SMO solver for the linear SVM dual,
 * keeping sum(alpha_i y_i) = 0 and 0 <= alpha_i <= C, then reconstructing (w, b).
 */
export function solveLinearSvmDual(
  train: TumorPoint[],
  C: number,
  maxPasses = 20,
): SvmDualResult {
  const n = train.length;
  const safeC = Math.max(1e-4, C);
  const X: [number, number][] = train.map((p) => [p.x, p.y]);
  const yPm1 = train.map((p) => (p.label === 1 ? 1 : -1));
  const alphas = new Array(n).fill(0);
  const tol = 1e-3;
  let w0 = 0;
  let w1 = 0;
  let b = 0;

  const takeStep = (i: number, j: number): boolean => {
    if (i === j) return false;
    const xi0 = X[i][0];
    const xi1 = X[i][1];
    const yi = yPm1[i];
    const xj0 = X[j][0];
    const xj1 = X[j][1];
    const yj = yPm1[j];
    const aiOld = alphas[i];
    const ajOld = alphas[j];
    const ei = w0 * xi0 + w1 * xi1 + b - yi;
    const ej = w0 * xj0 + w1 * xj1 + b - yj;

    let L: number;
    let H: number;
    if (yi !== yj) {
      L = Math.max(0, ajOld - aiOld);
      H = Math.min(safeC, safeC + ajOld - aiOld);
    } else {
      L = Math.max(0, aiOld + ajOld - safeC);
      H = Math.min(safeC, aiOld + ajOld);
    }
    if (H - L < 1e-12) return false;

    const kii = xi0 * xi0 + xi1 * xi1;
    const kjj = xj0 * xj0 + xj1 * xj1;
    const kij = xi0 * xj0 + xi1 * xj1;
    const eta = kii + kjj - 2 * kij;
    if (eta <= 1e-12) return false;

    let ajNew = ajOld + (yj * (ei - ej)) / eta;
    if (ajNew > H) ajNew = H;
    else if (ajNew < L) ajNew = L;
    if (Math.abs(ajNew - ajOld) < 1e-5 * (ajNew + ajOld + 1e-5)) return false;

    const aiNew = aiOld + yi * yj * (ajOld - ajNew);
    const dAi = (aiNew - aiOld) * yi;
    const dAj = (ajNew - ajOld) * yj;

    const b1 = b - ei - dAi * kii - dAj * kij;
    const b2 = b - ej - dAi * kij - dAj * kjj;
    if (aiNew > 0 && aiNew < safeC) b = b1;
    else if (ajNew > 0 && ajNew < safeC) b = b2;
    else b = 0.5 * (b1 + b2);

    alphas[i] = aiNew;
    alphas[j] = ajNew;
    w0 += dAi * xi0 + dAj * xj0;
    w1 += dAi * xi1 + dAj * xj1;
    return true;
  };

  let passes = 0;
  let outer = 0;
  while (passes < maxPasses && outer < 200) {
    outer += 1;
    let numChanged = 0;
    for (let i = 0; i < n; i++) {
      const ei = w0 * X[i][0] + w1 * X[i][1] + b - yPm1[i];
      const r = yPm1[i] * ei;
      if ((r < -tol && alphas[i] < safeC) || (r > tol && alphas[i] > 0)) {
        let bestJ = -1;
        let bestDiff = -1;
        for (let k = 0; k < n; k++) {
          if (alphas[k] > 0 && alphas[k] < safeC) {
            const ek = w0 * X[k][0] + w1 * X[k][1] + b - yPm1[k];
            const d = Math.abs(ei - ek);
            if (d > bestDiff) {
              bestDiff = d;
              bestJ = k;
            }
          }
        }
        if (bestJ >= 0 && takeStep(i, bestJ)) {
          numChanged += 1;
          continue;
        }
        const start = (i * 17 + outer) % n;
        let done = false;
        for (let t = 0; t < n; t++) {
          const j = (start + t) % n;
          if (alphas[j] > 0 && alphas[j] < safeC && takeStep(i, j)) {
            numChanged += 1;
            done = true;
            break;
          }
        }
        if (done) continue;
        for (let t = 0; t < n; t++) {
          const j = (start + t) % n;
          if (takeStep(i, j)) {
            numChanged += 1;
            break;
          }
        }
      }
    }
    if (numChanged === 0) passes += 1;
    else passes = 0;
  }

  const rec = reconstructPrimalFromDual(X, yPm1, alphas, safeC);
  const wNorm = Math.hypot(rec.w[0], rec.w[1]);
  const marginWidth = wNorm > 1e-12 ? 2 / wNorm : Infinity;
  const supportCount = alphas.filter((a) => a > 1e-6).length;

  return {
    C: safeC,
    alphas,
    w: rec.w,
    b: rec.b,
    marginWidth,
    supportCount,
  };
}

export function rbfKernelMatrix(
  A: [number, number][],
  B: [number, number][],
  gamma: number,
): number[][] {
  const n = A.length;
  const m = B.length;
  const K: number[][] = Array.from({ length: n }, () => new Array(m));
  for (let i = 0; i < n; i++) {
    const ax = A[i][0];
    const ay = A[i][1];
    const row = K[i];
    for (let j = 0; j < m; j++) {
      const dx = ax - B[j][0];
      const dy = ay - B[j][1];
      row[j] = Math.exp(-gamma * (dx * dx + dy * dy));
    }
  }
  return K;
}

function solveSymmetricCholeskyFlat(
  A: Float64Array,
  rhs: number[],
  n: number,
): number[] {
  const L = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let sum = A[i * n + j];
      for (let k = 0; k < j; k++) {
        sum -= L[i * n + k] * L[j * n + k];
      }
      if (i === j) {
        L[i * n + j] = Math.sqrt(Math.max(sum, 1e-14));
      } else {
        L[i * n + j] = sum / L[j * n + j];
      }
    }
  }
  // Forward substitution: L z = rhs
  const z = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let sum = rhs[i];
    for (let k = 0; k < i; k++) sum -= L[i * n + k] * z[k];
    z[i] = sum / L[i * n + i];
  }
  // Backward substitution: L^T x = z
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let sum = z[i];
    for (let k = i + 1; k < n; k++) sum -= L[k * n + i] * x[k];
    x[i] = sum / L[i * n + i];
  }
  return x;
}

export function fitKernelRidgeRbf(
  train: TumorPoint[],
  gamma: number,
  lam = M4_KRR_LAMBDA,
): KernelRidgeRbfModel {
  const n = train.length;
  const trainX: [number, number][] = train.map((p) => [p.x, p.y]);
  const yPm1 = train.map((p) => (p.label === 1 ? 1 : -1));
  const A = new Float64Array(n * n);

  for (let i = 0; i < n; i++) {
    const ax = trainX[i][0];
    const ay = trainX[i][1];
    A[i * n + i] = 1 + lam;
    for (let j = i + 1; j < n; j++) {
      const dx = ax - trainX[j][0];
      const dy = ay - trainX[j][1];
      const val = Math.exp(-gamma * (dx * dx + dy * dy));
      A[i * n + j] = val;
      A[j * n + i] = val;
    }
  }

  const alpha = solveSymmetricCholeskyFlat(A, yPm1, n);
  const score = (x: number, y: number) => {
    let s = 0;
    for (let i = 0; i < n; i++) {
      const dx = x - trainX[i][0];
      const dy = y - trainX[i][1];
      s += alpha[i] * Math.exp(-gamma * (dx * dx + dy * dy));
    }
    return s;
  };
  const prob = (x: number, y: number) => sigmoid(2.5 * score(x, y));

  return { gamma, lam, trainX, alpha, score, prob };
}

export function predictKernelRidgeRbf(
  model: KernelRidgeRbfModel,
  points: TumorPoint[],
): number[] {
  return points.map((p) => model.score(p.x, p.y));
}

export function fitLinearClsBaseline(
  train: TumorPoint[],
  lam = M4_KRR_LAMBDA,
): LinearClsBaselineModel {
  const n = train.length;
  const M = [
    [lam, 0, 0],
    [0, lam, 0],
    [0, 0, 0],
  ];
  const rhs = [0, 0, 0];
  for (const pt of train) {
    const yPm = pt.label === 1 ? 1 : -1;
    const row = [pt.x, pt.y, 1];
    for (let j = 0; j < 3; j++) {
      rhs[j] += row[j] * yPm;
      for (let k = 0; k < 3; k++) M[j][k] += row[j] * row[k];
    }
  }
  for (let j = 0; j < 3; j++) {
    rhs[j] /= n;
    for (let k = 0; k < 3; k++) M[j][k] /= n;
  }
  const th = solve3x3(M, rhs);
  const score = (x: number, y: number) => th[0] * x + th[1] * y + th[2];
  const prob = (x: number, y: number) => sigmoid(2.5 * score(x, y));
  return { w: [th[0], th[1]], b: th[2], score, prob };
}

export function evaluateScreeningMetrics(
  points: TumorPoint[],
  probs: number[],
  threshold = 0.5,
): ScreeningMetrics {
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;
  for (let i = 0; i < points.length; i++) {
    const pred = probs[i] >= threshold ? 1 : 0;
    const actual = points[i].label;
    if (pred === 1 && actual === 1) tp += 1;
    else if (pred === 1 && actual === 0) fp += 1;
    else if (pred === 0 && actual === 1) fn += 1;
    else tn += 1;
  }
  const total = Math.max(1, points.length);
  return {
    total: points.length,
    tp,
    fp,
    tn,
    fn,
    accuracy: (tp + tn) / total,
    recall: tp / Math.max(1, tp + fn),
    specificity: tn / Math.max(1, tn + fp),
    missedMalignant: fn,
    falseAlarms: fp,
    predictedMalignant: tp + fp,
  };
}
