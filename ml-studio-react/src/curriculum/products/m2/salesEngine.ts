import {
  CATEGORY_NAMES,
  DEFAULT_M2_SEED,
  makeRng,
  randn,
  type SalesDay,
  type VisitorEvent,
} from './salesData.ts';

export type DayFeatureInput = {
  adSpend: number;
  discount: number;
  isWeekend: number;
  isRainy: number;
};

export interface NormalOlsResult {
  weights: number[];
  conditionNumber: number;
  maxAbsWeight: number;
  finite: boolean;
  predict: (x: number[]) => number;
}

export interface SvdOlsResult {
  weights: number[];
  rank: number;
  singularValues: number[];
  leverage: number[];
  leverageThreshold: number;
  maxLeverageIndex: number;
  maxLeverageValue: number;
  predict: (x: number[]) => number;
}

export interface RevenueOlsAnalysis {
  n: number;
  p: number;
  includeHoliday: boolean;
  addDuplicateCol: boolean;
  normal: NormalOlsResult;
  svd: SvdOlsResult;
  adSlopeWithHoliday: number;
  adSlopeWithoutHoliday: number;
  adSlopeRelativeChange: number;
  holidayDayIndex: number | null;
}

export interface RegSweepPoint {
  lambda: number;
  ridgeTrainMse: number;
  ridgeTestMse: number;
  lassoTrainMse: number;
  lassoTestMse: number;
  lassoNonZeroCount: number;
  lassoZeroNoiseCount: number;
}

export interface RegularizationSweepResult {
  featureNames: string[];
  noiseStartIndex: number;
  noiseCount: number;
  trainCount: number;
  testCount: number;
  points: RegSweepPoint[];
  bestRidgeLambda: number;
  bestRidgeTestMse: number;
  zeroLambdaTestMse: number;
  lassoAtSelected: {
    lambda: number;
    weights: number[];
    bias: number;
    zeroNoiseCount: number;
    keptFeatures: { name: string; weight: number; isNoise: boolean }[];
  };
}

export interface LogisticModel {
  mu: number[];
  sd: number[];
  weights: number[];
  bias: number;
  predictLogit: (day: DayFeatureInput) => number;
  predictProb: (day: DayFeatureInput) => number;
}

export interface SoftmaxModel {
  mu: number[];
  sd: number[];
  weights: number[][]; // 3 x 4
  biases: number[]; // 3
  predictLogits: (day: DayFeatureInput) => [number, number, number];
  predictProbs: (day: DayFeatureInput) => [number, number, number];
  topCategory: (day: DayFeatureInput) => { index: 0 | 1 | 2; name: string; prob: number };
}

export interface OrderCountComparison {
  olsWeights: number[];
  poissonWeights: number[];
  poissonMu: number[];
  poissonSd: number[];
  olsPreds: number[];
  poissonPreds: number[];
  minOlsPred: number;
  minPoissonPred: number;
  negativeOlsDays: { dayIndex: number; adSpend: number; isRainy: number; actual: number; olsPred: number; poissonPred: number }[];
  predictOls: (day: DayFeatureInput) => number;
  predictPoisson: (day: DayFeatureInput) => number;
}

function mean(arr: number[]): number {
  if (arr.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < arr.length; i++) sum += arr[i];
  return sum / arr.length;
}

function dot(a: number[], b: number[]): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

function solveLinearRaw(A: number[][], b: number[], relPivotTol = 0): number[] {
  const n = b.length;
  const diagScale = A.map((row, j) => Math.max(1, Math.abs(row[j])));
  const M = A.map((row, i) => [...row, b[i]]);
  for (let j = 0; j < n; j++) {
    let pivotRow = j;
    for (let i = j + 1; i < n; i++) {
      if (Math.abs(M[i][j]) > Math.abs(M[pivotRow][j])) pivotRow = i;
    }
    [M[pivotRow], M[j]] = [M[j], M[pivotRow]];
    const pivot = M[j][j];
    const minPivot = relPivotTol > 0 ? relPivotTol * diagScale[j] : 1e-16;
    if (!Number.isFinite(pivot) || Math.abs(pivot) < minPivot) {
      return new Array<number>(n).fill(Number.NaN);
    }
    for (let c = j; c <= n; c++) M[j][c] /= pivot;
    for (let i = 0; i < n; i++) {
      if (i === j) continue;
      const factor = M[i][j];
      for (let c = j; c <= n; c++) M[i][c] -= factor * M[j][c];
    }
  }
  return M.map((row) => row[n]);
}

/** One-sided Jacobi thin SVD for tall/square matrix X (n x p, n >= p). */
export function svdThin(X: number[][]): {
  Ucols: Float64Array[];
  sigma: number[];
  Vcols: Float64Array[];
} {
  const n = X.length;
  const p = X[0]?.length ?? 0;
  const A = Array.from({ length: p }, (_, j) => Float64Array.from(X, (row) => row[j]));
  const V = Array.from({ length: p }, (_, j) => {
    const col = new Float64Array(p);
    col[j] = 1;
    return col;
  });

  for (let sweep = 0; sweep < 40; sweep++) {
    let converged = true;
    for (let i = 0; i < p - 1; i++) {
      for (let j = i + 1; j < p; j++) {
        const ci = A[i];
        const cj = A[j];
        let aii = 0;
        let ajj = 0;
        let aij = 0;
        for (let k = 0; k < n; k++) {
          aii += ci[k] * ci[k];
          ajj += cj[k] * cj[k];
          aij += ci[k] * cj[k];
        }
        if (Math.abs(aij) <= 1e-14 * Math.sqrt(aii * ajj)) continue;
        converged = false;
        const tau = (ajj - aii) / (2 * aij);
        const t = Math.sign(tau || 1) / (Math.abs(tau) + Math.sqrt(1 + tau * tau));
        const c = 1 / Math.sqrt(1 + t * t);
        const s = t * c;
        for (let k = 0; k < n; k++) {
          const vi = ci[k];
          const vj = cj[k];
          ci[k] = c * vi - s * vj;
          cj[k] = s * vi + c * vj;
        }
        const viCol = V[i];
        const vjCol = V[j];
        for (let k = 0; k < p; k++) {
          const vi = viCol[k];
          const vj = vjCol[k];
          viCol[k] = c * vi - s * vj;
          vjCol[k] = s * vi + c * vj;
        }
      }
    }
    if (converged) break;
  }

  const norms = A.map((col) => {
    let s2 = 0;
    for (let k = 0; k < n; k++) s2 += col[k] * col[k];
    return Math.sqrt(s2);
  });
  const order = Array.from({ length: p }, (_, j) => j).sort((a, b) => norms[b] - norms[a]);
  const sigma = order.map((j) => norms[j]);
  const Ucols = order.map((j, idx) => {
    const sc = sigma[idx];
    const col = new Float64Array(n);
    if (sc > 1e-14) {
      for (let k = 0; k < n; k++) col[k] = A[j][k] / sc;
    }
    return col;
  });
  const Vcols = order.map((j) => V[j]);
  return { Ucols, sigma, Vcols };
}

export function fitOlsNormal(X: number[][], y: number[]): NormalOlsResult {
  const n = X.length;
  const p = X[0]?.length ?? 0;
  const XtX = Array.from({ length: p }, (_, i) =>
    Array.from({ length: p }, (_, j) => {
      let s = 0;
      for (let k = 0; k < n; k++) s += X[k][i] * X[k][j];
      return s;
    }),
  );
  const Xty = Array.from({ length: p }, (_, i) => {
    let s = 0;
    for (let k = 0; k < n; k++) s += X[k][i] * y[k];
    return s;
  });

  const { sigma } = svdThin(X);
  const sMax = sigma[0] ?? 0;
  const sMin = sigma[sigma.length - 1] ?? 0;
  const conditionNumber =
    sMin <= 1e-15 ? Number.POSITIVE_INFINITY : (sMax / sMin) ** 2;

  const weights = solveLinearRaw(XtX, Xty, 1e-10);
  const finite = weights.every((w) => Number.isFinite(w));
  const maxAbsWeight = finite
    ? Math.max(...weights.map((w) => Math.abs(w)))
    : Number.POSITIVE_INFINITY;

  return {
    weights,
    conditionNumber,
    maxAbsWeight,
    finite,
    predict: (row: number[]) => dot(row, weights),
  };
}

export function fitOlsSvd(X: number[][], y: number[]): SvdOlsResult {
  const n = X.length;
  const p = X[0]?.length ?? 0;
  const { Ucols, sigma, Vcols } = svdThin(X);
  const tol = 1e-10 * (sigma[0] ?? 1);
  const weights = new Array<number>(p).fill(0);
  const leverage = new Array<number>(n).fill(0);
  let rank = 0;

  for (let j = 0; j < p; j++) {
    if (sigma[j] <= tol) continue;
    rank++;
    let uty = 0;
    for (let i = 0; i < n; i++) {
      uty += Ucols[j][i] * y[i];
      leverage[i] += Ucols[j][i] * Ucols[j][i];
    }
    const scale = uty / sigma[j];
    for (let k = 0; k < p; k++) weights[k] += scale * Vcols[j][k];
  }

  let maxLeverageIndex = 0;
  let maxLeverageValue = leverage[0] ?? 0;
  for (let i = 1; i < n; i++) {
    if (leverage[i] > maxLeverageValue) {
      maxLeverageValue = leverage[i];
      maxLeverageIndex = i;
    }
  }

  return {
    weights,
    rank,
    singularValues: sigma,
    leverage,
    leverageThreshold: n > 0 ? (2 * rank) / n : 0,
    maxLeverageIndex,
    maxLeverageValue,
    predict: (row: number[]) => dot(row, weights),
  };
}

function dayToDesignRow(d: SalesDay, addDuplicateCol: boolean): number[] {
  const base = [1, d.adSpend, d.discount, d.isWeekend, d.isRainy];
  // Cột trùng lặp: chi quảng cáo tính bằng nghìn đồng (= 1000 × triệu đồng)
  return addDuplicateCol ? [...base, d.adSpend * 1000] : base;
}

export function analyzeRevenueOls(
  days: SalesDay[],
  options: { includeHoliday?: boolean; addDuplicateCol?: boolean } = {},
): RevenueOlsAnalysis {
  const includeHoliday = options.includeHoliday ?? true;
  const addDuplicateCol = options.addDuplicateCol ?? false;

  const activeDays = includeHoliday ? days : days.filter((d) => !d.isSpecialHoliday);
  const X = activeDays.map((d) => dayToDesignRow(d, addDuplicateCol));
  const y = activeDays.map((d) => d.revenue);

  const normal = fitOlsNormal(X, y);
  const svd = fitOlsSvd(X, y);

  // So sánh độ dốc chi quảng cáo khi có vs không có ngày đặc biệt
  const fullSvd = fitOlsSvd(
    days.map((d) => dayToDesignRow(d, false)),
    days.map((d) => d.revenue),
  );
  const noHolidayDays = days.filter((d) => !d.isSpecialHoliday);
  const noHolidaySvd = fitOlsSvd(
    noHolidayDays.map((d) => dayToDesignRow(d, false)),
    noHolidayDays.map((d) => d.revenue),
  );

  const adSlopeWithHoliday = fullSvd.weights[1] ?? 0;
  const adSlopeWithoutHoliday = noHolidaySvd.weights[1] ?? 0;
  const adSlopeRelativeChange =
    Math.abs(adSlopeWithHoliday) > 1e-12
      ? Math.abs(adSlopeWithoutHoliday - adSlopeWithHoliday) / Math.abs(adSlopeWithHoliday)
      : 0;

  const maxDay = activeDays[svd.maxLeverageIndex];

  return {
    n: activeDays.length,
    p: X[0]?.length ?? 0,
    includeHoliday,
    addDuplicateCol,
    normal,
    svd,
    adSlopeWithHoliday,
    adSlopeWithoutHoliday,
    adSlopeRelativeChange,
    holidayDayIndex: maxDay ? maxDay.dayIndex : null,
  };
}

function standardizeMatrix(XTrain: number[][]): {
  ZTrain: number[][];
  mu: number[];
  sd: number[];
} {
  const n = XTrain.length;
  const p = XTrain[0]?.length ?? 0;
  const mu = new Array<number>(p).fill(0);
  const sd = new Array<number>(p).fill(1);
  for (let j = 0; j < p; j++) {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += XTrain[i][j];
    mu[j] = sum / n;
    let varSum = 0;
    for (let i = 0; i < n; i++) varSum += (XTrain[i][j] - mu[j]) ** 2;
    const s = Math.sqrt(varSum / n);
    sd[j] = s < 1e-12 ? 1 : s;
  }
  const ZTrain = XTrain.map((row) => row.map((v, j) => (v - mu[j]) / sd[j]));
  return { ZTrain, mu, sd };
}

export function fitRidgeCentered(
  XTrain: number[][],
  yTrain: number[],
  lambda: number,
): {
  weights: number[];
  bias: number;
  mu: number[];
  sd: number[];
  predict: (row: number[]) => number;
} {
  const n = XTrain.length;
  const p = XTrain[0]?.length ?? 0;
  const yMean = mean(yTrain);
  const yCentered = yTrain.map((v) => v - yMean);
  const { ZTrain, mu, sd } = standardizeMatrix(XTrain);

  const A = Array.from({ length: p }, (_, i) =>
    Array.from({ length: p }, (_, j) => {
      let s = 0;
      for (let k = 0; k < n; k++) s += ZTrain[k][i] * ZTrain[k][j];
      return s + (i === j ? lambda : 0);
    }),
  );
  const rhs = Array.from({ length: p }, (_, i) => {
    let s = 0;
    for (let k = 0; k < n; k++) s += ZTrain[k][i] * yCentered[k];
    return s;
  });

  const weights = lambda <= 1e-12 ? fitOlsSvd(ZTrain, yCentered).weights : solveLinearRaw(A, rhs);

  const predict = (row: number[]) => {
    let s = yMean;
    for (let j = 0; j < p; j++) s += weights[j] * ((row[j] - mu[j]) / sd[j]);
    return s;
  };

  return { weights, bias: yMean, mu, sd, predict };
}

export function softThreshold(z: number, gamma: number): number {
  if (z > gamma) return z - gamma;
  if (z < -gamma) return z + gamma;
  return 0;
}

export function fitLassoCoordinateDescent(
  XTrain: number[][],
  yTrain: number[],
  lambda: number,
  maxIter = 250,
): {
  weights: number[];
  bias: number;
  mu: number[];
  sd: number[];
  predict: (row: number[]) => number;
} {
  const n = XTrain.length;
  const p = XTrain[0]?.length ?? 0;
  const yMean = mean(yTrain);
  const yCentered = yTrain.map((v) => v - yMean);
  const { ZTrain, mu, sd } = standardizeMatrix(XTrain);

  // Z_j^T Z_j / n for each column
  const colNormSq = new Array<number>(p).fill(0);
  for (let j = 0; j < p; j++) {
    let s = 0;
    for (let i = 0; i < n; i++) s += ZTrain[i][j] * ZTrain[i][j];
    colNormSq[j] = s / n;
  }

  const weights = new Array<number>(p).fill(0);
  const residual = [...yCentered]; // yCentered - Z w

  for (let iter = 0; iter < maxIter; iter++) {
    let maxDelta = 0;
    for (let j = 0; j < p; j++) {
      const denom = colNormSq[j];
      if (denom < 1e-12) continue;
      const oldW = weights[j];
      // Add back oldW * Z_{i,j} to get partial residual
      let rho = 0;
      for (let i = 0; i < n; i++) {
        const partial = residual[i] + oldW * ZTrain[i][j];
        rho += ZTrain[i][j] * partial;
      }
      rho /= n;
      const newW = softThreshold(rho, lambda) / denom;
      const diff = newW - oldW;
      if (Math.abs(diff) > 1e-12) {
        for (let i = 0; i < n; i++) residual[i] -= diff * ZTrain[i][j];
        weights[j] = newW;
        if (Math.abs(diff) > maxDelta) maxDelta = Math.abs(diff);
      }
    }
    if (maxDelta < 1e-6) break;
  }

  const predict = (row: number[]) => {
    let s = yMean;
    for (let j = 0; j < p; j++) s += weights[j] * ((row[j] - mu[j]) / sd[j]);
    return s;
  };

  return { weights, bias: yMean, mu, sd, predict };
}

export function generateNoiseFeatures(n: number, count = 30, seed = 101): number[][] {
  const rng = makeRng(seed);
  return Array.from({ length: n }, () =>
    Array.from({ length: count }, () => randn(rng)),
  );
}

export function sweepRegularization(
  days: SalesDay[],
  options: {
    addNoiseFeatures?: boolean;
    noiseCount?: number;
    selectedLambda?: number;
    seed?: number;
  } = {},
): RegularizationSweepResult {
  const addNoiseFeatures = options.addNoiseFeatures ?? true;
  const noiseCount = addNoiseFeatures ? (options.noiseCount ?? 30) : 0;
  const seed = options.seed ?? DEFAULT_M2_SEED;
  const selectedLambda = options.selectedLambda ?? 2.0;

  // Dùng các ngày thường (loại ngày lễ ngoại lệ để đo lỗi tổng quát hóa sạch, nhưng vẫn giữ đủ mẫu)
  const regularDays = days.filter((d) => !d.isSpecialHoliday);
  const noiseAll = noiseCount > 0 ? generateNoiseFeatures(regularDays.length, noiseCount, seed + 505) : [];

  const featureNames = [
    'Chi quảng cáo',
    'Giảm giá (%)',
    'Cuối tuần',
    'Trời mưa',
    ...Array.from({ length: noiseCount }, (_, i) => `Nhiễu #${i + 1}`),
  ];

  // Chia train/test theo seed (50/50 để OLS trên 34 đặc trưng gần quá khớp mạnh khi không điều chuẩn)
  const order = Array.from({ length: regularDays.length }, (_, i) => i);
  const rng = makeRng(seed + 99);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const splitAt = Math.floor(regularDays.length * 0.45);
  const trainIdx = order.slice(0, splitAt);
  const testIdx = order.slice(splitAt);

  const buildRow = (idx: number) => {
    const d = regularDays[idx];
    const base = [d.adSpend, d.discount, d.isWeekend, d.isRainy];
    return noiseCount > 0 ? [...base, ...noiseAll[idx]] : base;
  };

  const XTrain = trainIdx.map(buildRow);
  const yTrain = trainIdx.map((i) => regularDays[i].revenue);
  const XTest = testIdx.map(buildRow);
  const yTest = testIdx.map((i) => regularDays[i].revenue);

  const lambdas = [0, 0.25, 0.5, 1, 2, 4, 8, 15, 30, 60];
  const points: RegSweepPoint[] = lambdas.map((lambda) => {
    const ridge = fitRidgeCentered(XTrain, yTrain, lambda);
    const lasso = fitLassoCoordinateDescent(XTrain, yTrain, lambda * 0.4, 250);
    const mseOf = (rows: number[][], targets: number[], predFn: (r: number[]) => number) =>
      mean(rows.map((r, i) => (targets[i] - predFn(r)) ** 2));

    const lassoNonZeroCount = lasso.weights.filter((w) => Math.abs(w) > 1e-6).length;
    const lassoZeroNoiseCount = lasso.weights
      .slice(4)
      .filter((w) => Math.abs(w) <= 1e-6).length;

    return {
      lambda,
      ridgeTrainMse: mseOf(XTrain, yTrain, ridge.predict),
      ridgeTestMse: mseOf(XTest, yTest, ridge.predict),
      lassoTrainMse: mseOf(XTrain, yTrain, lasso.predict),
      lassoTestMse: mseOf(XTest, yTest, lasso.predict),
      lassoNonZeroCount,
      lassoZeroNoiseCount,
    };
  });

  let bestRidgeLambda = points[0].lambda;
  let bestRidgeTestMse = points[0].ridgeTestMse;
  for (const pt of points) {
    if (pt.ridgeTestMse < bestRidgeTestMse) {
      bestRidgeTestMse = pt.ridgeTestMse;
      bestRidgeLambda = pt.lambda;
    }
  }

  const lassoSel = fitLassoCoordinateDescent(XTrain, yTrain, selectedLambda, 250);
  const zeroNoiseCount = lassoSel.weights
    .slice(4)
    .filter((w) => Math.abs(w) <= 1e-6).length;

  return {
    featureNames,
    noiseStartIndex: 4,
    noiseCount,
    trainCount: XTrain.length,
    testCount: XTest.length,
    points,
    bestRidgeLambda,
    bestRidgeTestMse,
    zeroLambdaTestMse: points[0].ridgeTestMse,
    lassoAtSelected: {
      lambda: selectedLambda,
      weights: lassoSel.weights,
      bias: lassoSel.bias,
      zeroNoiseCount,
      keptFeatures: featureNames.map((name, idx) => ({
        name,
        weight: lassoSel.weights[idx] ?? 0,
        isNoise: idx >= 4,
      })),
    },
  };
}

// --- M2-U3: Logistic & Softmax (Naive vs Stable) ---

export function bceNaive(logits: number[], targets: number[]): number {
  let sum = 0;
  for (let i = 0; i < logits.length; i++) {
    // Công thức ngây thơ log(1 + exp(z)) - y * z bị tràn số mũ tại z >= 710
    sum += Math.log(1 + Math.exp(logits[i])) - targets[i] * logits[i];
  }
  return sum / logits.length;
}

export function bceStable(logits: number[], targets: number[]): number {
  let sum = 0;
  for (let i = 0; i < logits.length; i++) {
    const z = logits[i];
    const m = Math.max(z, 0);
    sum += m + Math.log(Math.exp(-m) + Math.exp(z - m)) - targets[i] * z;
  }
  return sum / logits.length;
}

export function softmaxNaive(logits: number[]): number[] {
  const exps = logits.map((z) => Math.exp(z));
  const denom = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / denom);
}

export function softmaxStable(logits: number[]): number[] {
  const m = Math.max(...logits);
  const exps = logits.map((z) => Math.exp(z - m));
  const denom = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / denom);
}

export function crossEntropyStable(logits: number[], targetIdx: number): number {
  const m = Math.max(...logits);
  let sumExp = 0;
  for (let i = 0; i < logits.length; i++) sumExp += Math.exp(logits[i] - m);
  const logSumExp = m + Math.log(sumExp);
  return logSumExp - logits[targetIdx];
}

function stableSigmoid(z: number): number {
  if (z >= 0) {
    const ez = Math.exp(-z);
    return 1 / (1 + ez);
  }
  const ez = Math.exp(z);
  return ez / (1 + ez);
}

function dayInputToArray(d: DayFeatureInput): number[] {
  return [Math.min(d.adSpend, 14), d.discount, d.isWeekend, d.isRainy];
}

export function fitLogisticModel(visitors: VisitorEvent[]): LogisticModel {
  const X = visitors.map((v) => dayInputToArray(v));
  const y = visitors.map((v) => v.purchased);
  const { ZTrain, mu, sd } = standardizeMatrix(X);
  const n = ZTrain.length;
  const weights = [0, 0, 0, 0];
  let bias = 0;
  const lr = 0.25;

  for (let iter = 0; iter < 200; iter++) {
    const gradW = [0, 0, 0, 0];
    let gradB = 0;
    for (let i = 0; i < n; i++) {
      const z = dot(ZTrain[i], weights) + bias;
      const err = stableSigmoid(z) - y[i];
      for (let j = 0; j < 4; j++) gradW[j] += err * ZTrain[i][j];
      gradB += err;
    }
    for (let j = 0; j < 4; j++) weights[j] -= (lr * gradW[j]) / n;
    bias -= (lr * gradB) / n;
  }

  const predictLogit = (day: DayFeatureInput) => {
    const raw = dayInputToArray(day);
    let z = bias;
    for (let j = 0; j < 4; j++) z += weights[j] * ((raw[j] - mu[j]) / sd[j]);
    return z;
  };

  return {
    mu,
    sd,
    weights,
    bias,
    predictLogit,
    predictProb: (day: DayFeatureInput) => stableSigmoid(predictLogit(day)),
  };
}

export function fitSoftmaxModel(visitors: VisitorEvent[]): SoftmaxModel {
  const X = visitors.map((v) => dayInputToArray(v));
  const { ZTrain, mu, sd } = standardizeMatrix(X);
  const n = ZTrain.length;
  const weights = [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];
  const biases = [0, 0, 0];
  const lr = 0.25;

  for (let iter = 0; iter < 220; iter++) {
    const gradW = [
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ];
    const gradB = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      const logits = [
        dot(ZTrain[i], weights[0]) + biases[0],
        dot(ZTrain[i], weights[1]) + biases[1],
        dot(ZTrain[i], weights[2]) + biases[2],
      ];
      const probs = softmaxStable(logits);
      const target = visitors[i].category;
      for (let c = 0; c < 3; c++) {
        const err = probs[c] - (c === target ? 1 : 0);
        for (let j = 0; j < 4; j++) gradW[c][j] += err * ZTrain[i][j];
        gradB[c] += err;
      }
    }
    for (let c = 0; c < 3; c++) {
      for (let j = 0; j < 4; j++) weights[c][j] -= (lr * gradW[c][j]) / n;
      biases[c] -= (lr * gradB[c]) / n;
    }
  }

  const predictLogits = (day: DayFeatureInput): [number, number, number] => {
    const raw = dayInputToArray(day);
    const z = raw.map((v, j) => (v - mu[j]) / sd[j]);
    return [
      dot(z, weights[0]) + biases[0],
      dot(z, weights[1]) + biases[1],
      dot(z, weights[2]) + biases[2],
    ];
  };

  const predictProbs = (day: DayFeatureInput): [number, number, number] => {
    const p = softmaxStable(predictLogits(day));
    return [p[0], p[1], p[2]];
  };

  const topCategory = (day: DayFeatureInput) => {
    const probs = predictProbs(day);
    let best: 0 | 1 | 2 = 0;
    if (probs[1] > probs[best]) best = 1;
    if (probs[2] > probs[best]) best = 2;
    return { index: best, name: CATEGORY_NAMES[best], prob: probs[best] };
  };

  return { mu, sd, weights, biases, predictLogits, predictProbs, topCategory };
}

// --- M2-U4: Poisson GLM vs OLS on Order Counts ---

export function fitOrderCountComparison(days: SalesDay[]): OrderCountComparison {
  const XRaw = days.map((d) => [1, d.adSpend, d.discount, d.isWeekend, d.isRainy]);
  const y = days.map((d) => d.orders);
  const olsRes = fitOlsSvd(XRaw, y);

  // Poisson GLM với hàm liên kết log trên đặc trưng chuẩn hóa (ổn định số)
  const XFeats = days.map((d) => dayInputToArray(d));
  const { ZTrain, mu: poissonMu, sd: poissonSd } = standardizeMatrix(XFeats);
  const Z = ZTrain.map((r) => [1, ...r]);
  const n = Z.length;
  const p = Z[0].length;
  let wP = [Math.log(Math.max(1, mean(y))), 0, 0, 0, 0];

  for (let iter = 0; iter < 30; iter++) {
    const mus = Z.map((r) => Math.exp(Math.max(-15, Math.min(15, dot(r, wP)))));
    const g = Array.from({ length: p }, (_, j) => {
      let s = 0;
      for (let i = 0; i < n; i++) s += Z[i][j] * (mus[i] - y[i]);
      return s / n;
    });
    const H = Array.from({ length: p }, (_, j) =>
      Array.from({ length: p }, (_, k) => {
        let s = 0;
        for (let i = 0; i < n; i++) s += Z[i][j] * Z[i][k] * mus[i];
        return s / n + (j === k ? 1e-6 : 0);
      }),
    );
    const step = solveLinearRaw(H, g);
    if (step.some((v) => !Number.isFinite(v))) break;
    wP = wP.map((v, j) => v - 0.8 * step[j]);
  }

  const predictOls = (day: DayFeatureInput) =>
    dot([1, day.adSpend, day.discount, day.isWeekend, day.isRainy], olsRes.weights);

  const predictPoisson = (day: DayFeatureInput) => {
    const raw = dayInputToArray(day);
    const zRow = [1, ...raw.map((v, j) => (v - poissonMu[j]) / poissonSd[j])];
    return Math.exp(Math.max(-15, Math.min(15, dot(zRow, wP))));
  };

  const olsPreds = days.map((d) => predictOls(d));
  const poissonPreds = days.map((d) => predictPoisson(d));

  const negativeOlsDays = days
    .map((d, idx) => ({
      dayIndex: d.dayIndex,
      adSpend: d.adSpend,
      isRainy: d.isRainy,
      actual: d.orders,
      olsPred: olsPreds[idx],
      poissonPred: poissonPreds[idx],
    }))
    .filter((row) => row.olsPred < 0);

  return {
    olsWeights: olsRes.weights,
    poissonWeights: wP,
    poissonMu,
    poissonSd,
    olsPreds,
    poissonPreds,
    minOlsPred: Math.min(...olsPreds),
    minPoissonPred: Math.min(...poissonPreds),
    negativeOlsDays,
    predictOls,
    predictPoisson,
  };
}

export function getDefaultRevenuePrediction(
  days: SalesDay[],
  day: DayFeatureInput,
): number {
  const analysis = analyzeRevenueOls(days, { includeHoliday: false, addDuplicateCol: false });
  return analysis.svd.predict([1, day.adSpend, day.discount, day.isWeekend, day.isRainy]);
}

export { DEFAULT_M2_SEED, CATEGORY_NAMES };
