export const DEFAULT_M1_SEED = 27;

export type FeatureTriple = [number, number, number];

export const FEATURE_NAMES = ['Tuổi nhà (năm)', 'Khoảng cách MRT (m)', 'Số cửa hàng'] as const;

export interface HousingRecord {
  id: number;
  ageYears: number;
  mrtDistanceM: number;
  stores: number;
  price: number;
}

export interface FeatureScaler {
  mu: FeatureTriple;
  sd: FeatureTriple;
}

export interface HousingSplit {
  train: HousingRecord[];
  val: HousingRecord[];
  test: HousingRecord[];
  trainIdx: number[];
  valIdx: number[];
  testIdx: number[];
}

export interface LinearGDResult {
  weights: FeatureTriple;
  bias: number;
  lossHistory: number[];
  finalLoss: number;
  diverged: boolean;
  standardized: boolean;
  lr: number;
  predict: (raw: FeatureTriple) => number;
}

export interface NearestNeighborItem {
  record: HousingRecord;
  distance: number;
  distanceSq: number;
  ageShare: number;
  mrtShare: number;
  storesShare: number;
}

export interface ResidualBin {
  center: number;
  count: number;
  density: number;
  gaussianPdf: number;
}

export interface BetaBinomialSummary {
  nChecked: number;
  hits: number;
  priorAlpha: number;
  priorBeta: number;
  mle: number;
  map: number;
  posteriorMean: number;
}

export interface NoiseCoverageSummary {
  sampleCount: number;
  sigma: number;
  halfWidth: number;
  testCoverage: number;
  testCoveredCount: number;
  testTotal: number;
  residuals: number[];
  bins: ResidualBin[];
  betaBinomial: BetaBinomialSummary;
}

export interface PolySweepEntry {
  degree: number;
  trainMse: number;
  testMse: number;
  coeffs: number[];
  predict: (mrtDistanceM: number) => number;
}

export interface PolySweepResult {
  entries: PolySweepEntry[];
  bestDegree: number;
  minTestMse: number;
  mrtMean: number;
  mrtStd: number;
}

export interface BiasVariancePoint {
  degree: number;
  meanPred: number;
  refValue: number;
  biasSq: number;
  variance: number;
  totalApprox: number;
}

export interface PipelineSplitSummary {
  seed: number;
  leakage: boolean;
  evaluateOnTrain: boolean;
  trainCount: number;
  valCount: number;
  testCount: number;
  trainOnlyScaler: FeatureScaler;
  activeScaler: FeatureScaler;
  trainMse: number;
  valMse: number;
  testMse: number;
  trainMae: number;
  valMae: number;
  testMae: number;
  reportedMse: number;
  reportedMae: number;
}

function makeRng(seed: number): () => number {
  let s = (Math.floor(seed) >>> 0) || 1;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function mean(arr: number[]): number {
  if (arr.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < arr.length; i++) sum += arr[i];
  return sum / arr.length;
}

export function parseHousingRows(rows: number[][]): HousingRecord[] {
  return rows.map((r) => ({
    id: r[0],
    ageYears: r[2],
    mrtDistanceM: r[3],
    stores: r[4],
    price: r[7],
  }));
}

export function recordToTriple(rec: HousingRecord): FeatureTriple {
  return [rec.ageYears, rec.mrtDistanceM, rec.stores];
}

export function splitHousing(
  records: HousingRecord[],
  seed = DEFAULT_M1_SEED,
): HousingSplit {
  const n = records.length;
  const order = Array.from({ length: n }, (_, i) => i);
  const rnd = makeRng(seed);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const t = Math.floor(n * 0.6);
  const v = Math.floor(n * 0.2);
  const trainIdx = order.slice(0, t);
  const valIdx = order.slice(t, t + v);
  const testIdx = order.slice(t + v);
  return {
    train: trainIdx.map((i) => records[i]),
    val: valIdx.map((i) => records[i]),
    test: testIdx.map((i) => records[i]),
    trainIdx,
    valIdx,
    testIdx,
  };
}

export function fitScaler(records: HousingRecord[]): FeatureScaler {
  if (records.length === 0) {
    return { mu: [0, 0, 0], sd: [1, 1, 1] };
  }
  const cols: [number[], number[], number[]] = [
    records.map((r) => r.ageYears),
    records.map((r) => r.mrtDistanceM),
    records.map((r) => r.stores),
  ];
  const mu: FeatureTriple = [mean(cols[0]), mean(cols[1]), mean(cols[2])];
  const sd: FeatureTriple = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    const variance = mean(cols[k].map((v) => (v - mu[k]) ** 2));
    const s = Math.sqrt(variance);
    sd[k] = s < 1e-12 ? 1 : s;
  }
  return { mu, sd };
}

export function transformVector(
  raw: FeatureTriple,
  scaler: FeatureScaler,
  standardized: boolean,
): FeatureTriple {
  if (!standardized) return [raw[0], raw[1], raw[2]];
  return [
    (raw[0] - scaler.mu[0]) / scaler.sd[0],
    (raw[1] - scaler.mu[1]) / scaler.sd[1],
    (raw[2] - scaler.mu[2]) / scaler.sd[2],
  ];
}

/** Householder QR least-squares solver for tall matrices (m >= p). */
export function solveLinearQR(A: number[][], b: number[]): number[] {
  const m = A.length;
  const p = A[0]?.length ?? 0;
  if (m === 0 || p === 0) return [];
  const R = A.map((row) => Float64Array.from(row));
  const y = Float64Array.from(b);

  for (let k = 0; k < p; k++) {
    let normSq = 0;
    for (let i = k; i < m; i++) normSq += R[i][k] * R[i][k];
    const norm = Math.sqrt(normSq);
    if (norm < 1e-14) continue;
    const sign = R[k][k] >= 0 ? 1 : -1;
    const u0 = R[k][k] + sign * norm;
    const v = new Float64Array(m - k);
    v[0] = 1;
    for (let i = k + 1; i < m; i++) v[i - k] = R[i][k] / u0;
    let vNormSq = 0;
    for (let i = 0; i < v.length; i++) vNormSq += v[i] * v[i];
    const beta = 2 / vNormSq;

    for (let j = k; j < p; j++) {
      let dot = 0;
      for (let i = k; i < m; i++) dot += v[i - k] * R[i][j];
      const scale = beta * dot;
      for (let i = k; i < m; i++) R[i][j] -= scale * v[i - k];
    }
    let dotY = 0;
    for (let i = k; i < m; i++) dotY += v[i - k] * y[i];
    const scaleY = beta * dotY;
    for (let i = k; i < m; i++) y[i] -= scaleY * v[i - k];
  }

  const x = new Array<number>(p).fill(0);
  for (let i = p - 1; i >= 0; i--) {
    let rhs = y[i];
    for (let j = i + 1; j < p; j++) rhs -= R[i][j] * x[j];
    x[i] = Math.abs(R[i][i]) > 1e-14 ? rhs / R[i][i] : 0;
  }
  return x;
}

export function trainLinearGD(
  trainRecords: HousingRecord[],
  scaler: FeatureScaler,
  options: { lr?: number; steps?: number; standardized?: boolean } = {},
): LinearGDResult {
  const lr = options.lr ?? 0.05;
  const steps = options.steps ?? 150;
  const standardized = options.standardized ?? true;
  const n = trainRecords.length;
  const X = trainRecords.map((r) => transformVector(recordToTriple(r), scaler, standardized));
  const y = trainRecords.map((r) => r.price);

  let w: FeatureTriple = [0, 0, 0];
  let b = 0;
  const lossHistory: number[] = [];

  for (let step = 0; step <= steps; step++) {
    let mseSum = 0;
    let g0 = 0;
    let g1 = 0;
    let g2 = 0;
    let gb = 0;
    for (let i = 0; i < n; i++) {
      const pred = w[0] * X[i][0] + w[1] * X[i][1] + w[2] * X[i][2] + b;
      const err = pred - y[i];
      mseSum += err * err;
      g0 += err * X[i][0];
      g1 += err * X[i][1];
      g2 += err * X[i][2];
      gb += err;
    }
    const loss = mseSum / n;
    lossHistory.push(loss);
    if (!Number.isFinite(loss) || loss > 1e18) {
      w = [Number.NaN, Number.NaN, Number.NaN];
      b = Number.NaN;
      break;
    }
    if (step < steps) {
      const scale = 2 / n;
      w = [
        w[0] - lr * scale * g0,
        w[1] - lr * scale * g1,
        w[2] - lr * scale * g2,
      ];
      b = b - lr * scale * gb;
    }
  }

  const finalLoss = lossHistory[lossHistory.length - 1] ?? Number.NaN;
  const diverged = !Number.isFinite(finalLoss) || finalLoss > lossHistory[0] * 1.5;

  const predict = (raw: FeatureTriple): number => {
    const z = transformVector(raw, scaler, standardized);
    return w[0] * z[0] + w[1] * z[1] + w[2] * z[2] + b;
  };

  return {
    weights: w,
    bias: b,
    lossHistory,
    finalLoss,
    diverged,
    standardized,
    lr,
    predict,
  };
}

export function findNearestHouses(
  query: FeatureTriple,
  candidates: HousingRecord[],
  scaler: FeatureScaler,
  options: { k?: number; standardized?: boolean } = {},
): NearestNeighborItem[] {
  const k = options.k ?? 3;
  const standardized = options.standardized ?? true;
  const qVec = transformVector(query, scaler, standardized);

  const scored: NearestNeighborItem[] = candidates.map((record) => {
    const cVec = transformVector(recordToTriple(record), scaler, standardized);
    const d0 = (qVec[0] - cVec[0]) ** 2;
    const d1 = (qVec[1] - cVec[1]) ** 2;
    const d2 = (qVec[2] - cVec[2]) ** 2;
    const distanceSq = d0 + d1 + d2;
    const denom = distanceSq > 1e-12 ? distanceSq : 1;
    return {
      record,
      distance: Math.sqrt(distanceSq),
      distanceSq,
      ageShare: d0 / denom,
      mrtShare: d1 / denom,
      storesShare: d2 / denom,
    };
  });

  scored.sort((a, b) => a.distanceSq - b.distanceSq || a.record.id - b.record.id);
  return scored.slice(0, k);
}

export function estimateNoiseAndCoverage(
  trainRecords: HousingRecord[],
  testRecords: HousingRecord[],
  predict: (raw: FeatureTriple) => number,
  options: {
    sampleCount?: number;
    nChecked?: number;
    priorAlpha?: number;
    priorBeta?: number;
  } = {},
): NoiseCoverageSummary {
  const sampleCount = Math.max(
    3,
    Math.min(trainRecords.length, options.sampleCount ?? trainRecords.length),
  );
  const subset = trainRecords.slice(0, sampleCount);
  const residuals = subset.map((r) => r.price - predict(recordToTriple(r)));
  const sigma = Math.sqrt(mean(residuals.map((e) => e * e)));
  const safeSigma = Math.max(sigma, 1e-6);
  const halfWidth = 1.96 * sigma;

  let testCoveredCount = 0;
  for (const r of testRecords) {
    const pred = predict(recordToTriple(r));
    if (Math.abs(r.price - pred) <= halfWidth) testCoveredCount++;
  }
  const testCoverage = testRecords.length > 0 ? testCoveredCount / testRecords.length : 0;

  // Build residual histogram around 0
  const binCount = 15;
  const bound = Math.max(25, Math.ceil(safeSigma * 3));
  const width = (2 * bound) / binCount;
  const counts = new Array<number>(binCount).fill(0);
  for (const e of residuals) {
    const idx = Math.min(binCount - 1, Math.max(0, Math.floor((e + bound) / width)));
    counts[idx]++;
  }
  const bins: ResidualBin[] = counts.map((count, i) => {
    const center = -bound + (i + 0.5) * width;
    const density = count / (residuals.length * width);
    const gaussianPdf =
      (1 / (safeSigma * Math.sqrt(2 * Math.PI))) *
      Math.exp(-0.5 * (center / safeSigma) ** 2);
    return { center, count, density, gaussianPdf };
  });

  const nChecked = Math.max(1, Math.min(testRecords.length, options.nChecked ?? 8));
  let hits = 0;
  for (let i = 0; i < nChecked; i++) {
    const r = testRecords[i];
    if (Math.abs(r.price - predict(recordToTriple(r))) <= halfWidth) hits++;
  }
  const priorAlpha = options.priorAlpha ?? 10;
  const priorBeta = options.priorBeta ?? 2;
  const mle = hits / nChecked;
  const mapDenom = nChecked + priorAlpha + priorBeta - 2;
  const map = mapDenom > 0 ? (hits + priorAlpha - 1) / mapDenom : mle;
  const posteriorMean = (hits + priorAlpha) / (nChecked + priorAlpha + priorBeta);

  return {
    sampleCount,
    sigma,
    halfWidth,
    testCoverage,
    testCoveredCount,
    testTotal: testRecords.length,
    residuals,
    bins,
    betaBinomial: {
      nChecked,
      hits,
      priorAlpha,
      priorBeta,
      mle,
      map,
      posteriorMean,
    },
  };
}

function evalPoly(coeffs: number[], z: number): number {
  let sum = 0;
  let zp = 1;
  for (let d = 0; d < coeffs.length; d++) {
    sum += coeffs[d] * zp;
    zp *= z;
  }
  return sum;
}

export function fitPolynomialSweep(
  trainRecords: HousingRecord[],
  testRecords: HousingRecord[],
  options: { maxDegree?: number; maxTrainSamples?: number } = {},
): PolySweepResult {
  const maxDegree = options.maxDegree ?? 15;
  const maxTrainSamples = Math.min(trainRecords.length, options.maxTrainSamples ?? 120);
  const subTrain = trainRecords.slice(0, maxTrainSamples);

  const mrtVals = subTrain.map((r) => r.mrtDistanceM);
  const mrtMean = mean(mrtVals);
  const mrtStd = Math.max(1e-9, Math.sqrt(mean(mrtVals.map((v) => (v - mrtMean) ** 2))));

  const zTrain = subTrain.map((r) => (r.mrtDistanceM - mrtMean) / mrtStd);
  const yTrain = subTrain.map((r) => r.price);
  const zTest = testRecords.map((r) => (r.mrtDistanceM - mrtMean) / mrtStd);
  const yTest = testRecords.map((r) => r.price);

  const entries: PolySweepEntry[] = [];
  let bestDegree = 1;
  let minTestMse = Number.POSITIVE_INFINITY;

  for (let degree = 1; degree <= maxDegree; degree++) {
    const Phi = zTrain.map((z) => {
      const row = new Array<number>(degree + 1);
      let zp = 1;
      for (let p = 0; p <= degree; p++) {
        row[p] = zp;
        zp *= z;
      }
      return row;
    });
    const coeffs = solveLinearQR(Phi, yTrain);
    const trainMse = mean(zTrain.map((z, i) => (yTrain[i] - evalPoly(coeffs, z)) ** 2));
    const testMse = mean(zTest.map((z, i) => (yTest[i] - evalPoly(coeffs, z)) ** 2));
    const predict = (mrtDistanceM: number) => evalPoly(coeffs, (mrtDistanceM - mrtMean) / mrtStd);

    entries.push({ degree, trainMse, testMse, coeffs, predict });
    if (testMse < minTestMse) {
      minTestMse = testMse;
      bestDegree = degree;
    }
  }

  return { entries, bestDegree, minTestMse, mrtMean, mrtStd };
}

export function bootstrapBiasVariance(
  allRecords: HousingRecord[],
  trainRecords: HousingRecord[],
  queryMrt: number,
  options: {
    degrees?: number[];
    numBootstraps?: number;
    maxTrainSamples?: number;
    seed?: number;
  } = {},
): BiasVariancePoint[] {
  const degrees = options.degrees ?? [1, 2, 3, 4, 5, 6, 8, 10];
  const numBootstraps = options.numBootstraps ?? 40;
  const maxTrainSamples = Math.min(trainRecords.length, options.maxTrainSamples ?? 120);
  const rnd = makeRng((options.seed ?? DEFAULT_M1_SEED) + 777);

  // Smooth degree-4 reference curve fitted on full dataset to define f(x_0)
  const allMrt = allRecords.map((r) => r.mrtDistanceM);
  const allMean = mean(allMrt);
  const allStd = Math.max(1e-9, Math.sqrt(mean(allMrt.map((v) => (v - allMean) ** 2))));
  const zAll = allRecords.map((r) => (r.mrtDistanceM - allMean) / allStd);
  const refPhi = zAll.map((z) => [1, z, z ** 2, z ** 3, z ** 4]);
  const refCoeffs = solveLinearQR(refPhi, allRecords.map((r) => r.price));
  const refValue = evalPoly(refCoeffs, (queryMrt - allMean) / allStd);

  // Pre-generate bootstrap samples for reproducibility across degrees
  const samples: HousingRecord[][] = [];
  for (let b = 0; b < numBootstraps; b++) {
    const sample: HousingRecord[] = [];
    for (let i = 0; i < maxTrainSamples; i++) {
      const idx = Math.floor(rnd() * trainRecords.length);
      sample.push(trainRecords[idx]);
    }
    samples.push(sample);
  }

  return degrees.map((degree) => {
    const preds: number[] = [];
    for (const sample of samples) {
      const m = mean(sample.map((r) => r.mrtDistanceM));
      const s = Math.max(1e-9, Math.sqrt(mean(sample.map((r) => (r.mrtDistanceM - m) ** 2))));
      const Phi = sample.map((r) => {
        const z = (r.mrtDistanceM - m) / s;
        const row = new Array<number>(degree + 1);
        let zp = 1;
        for (let p = 0; p <= degree; p++) {
          row[p] = zp;
          zp *= z;
        }
        return row;
      });
      const coeffs = solveLinearQR(Phi, sample.map((r) => r.price));
      preds.push(evalPoly(coeffs, (queryMrt - m) / s));
    }
    const meanPred = mean(preds);
    const biasSq = (meanPred - refValue) ** 2;
    const variance = mean(preds.map((p) => (p - meanPred) ** 2));
    return {
      degree,
      meanPred,
      refValue,
      biasSq,
      variance,
      totalApprox: biasSq + variance,
    };
  });
}

export function evaluatePipelineSplit(
  records: HousingRecord[],
  options: {
    seed?: number;
    leakage?: boolean;
    evaluateOnTrain?: boolean;
    lr?: number;
    steps?: number;
  } = {},
): PipelineSplitSummary {
  const seed = options.seed ?? DEFAULT_M1_SEED;
  const leakage = options.leakage ?? false;
  const evaluateOnTrain = options.evaluateOnTrain ?? false;
  const split = splitHousing(records, seed);

  const trainOnlyScaler = fitScaler(split.train);
  const activeScaler = leakage ? fitScaler(records) : trainOnlyScaler;
  const gd = trainLinearGD(split.train, activeScaler, {
    lr: options.lr ?? 0.05,
    steps: options.steps ?? 150,
    standardized: true,
  });

  const metricsFor = (subset: HousingRecord[]) => {
    const errs = subset.map((r) => r.price - gd.predict(recordToTriple(r)));
    return {
      mse: mean(errs.map((e) => e * e)),
      mae: mean(errs.map((e) => Math.abs(e))),
    };
  };

  const tr = metricsFor(split.train);
  const va = metricsFor(split.val);
  const te = metricsFor(split.test);

  return {
    seed,
    leakage,
    evaluateOnTrain,
    trainCount: split.train.length,
    valCount: split.val.length,
    testCount: split.test.length,
    trainOnlyScaler,
    activeScaler,
    trainMse: tr.mse,
    valMse: va.mse,
    testMse: te.mse,
    trainMae: tr.mae,
    valMae: va.mae,
    testMae: te.mae,
    reportedMse: evaluateOnTrain ? tr.mse : te.mse,
    reportedMae: evaluateOnTrain ? tr.mae : te.mae,
  };
}
