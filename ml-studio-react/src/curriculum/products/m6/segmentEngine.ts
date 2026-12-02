import {
  DEFAULT_M6_SEED,
  DEFAULT_MOONS_SEED,
  rng,
  type AnomalyCustomer,
  type CustomerRecord,
} from './customerData.ts';

export const DEFAULT_SPECTRAL_GAMMA = 30;

export interface CustomerScaler {
  mean: number[];
  std: number[];
}

export function fitCustomerScaler(X: number[][]): CustomerScaler {
  const n = X.length;
  const d = X[0]?.length ?? 0;
  const mean = new Array<number>(d).fill(0);
  const std = new Array<number>(d).fill(1);
  if (n === 0 || d === 0) return { mean, std };

  for (let i = 0; i < n; i++) {
    for (let j = 0; j < d; j++) mean[j] += X[i][j];
  }
  for (let j = 0; j < d; j++) mean[j] /= n;

  const v = new Array<number>(d).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < d; j++) {
      const diff = X[i][j] - mean[j];
      v[j] += diff * diff;
    }
  }
  for (let j = 0; j < d; j++) {
    const sd = Math.sqrt(v[j] / n);
    std[j] = sd > 1e-12 ? sd : 1;
  }
  return { mean, std };
}

export function transformPointWithScaler(
  x: number[],
  scaler: CustomerScaler,
  standardized: boolean,
): number[] {
  if (!standardized) return [...x];
  return x.map((v, j) => (v - scaler.mean[j]) / scaler.std[j]);
}

export function applyCustomerScaler(
  X: number[][],
  scaler: CustomerScaler,
  standardized: boolean,
): number[][] {
  return X.map((row) => transformPointWithScaler(row, scaler, standardized));
}

export function adjustedRandIndex(
  labelsTrue: readonly number[],
  labelsPred: readonly number[],
): number {
  const n = labelsTrue.length;
  if (n < 2) return 1;

  const mapA = new Map<number, number>();
  const mapB = new Map<number, number>();
  const a: number[] = [];
  const b: number[] = [];
  for (let i = 0; i < n; i++) {
    if (!mapA.has(labelsTrue[i])) mapA.set(labelsTrue[i], mapA.size);
    if (!mapB.has(labelsPred[i])) mapB.set(labelsPred[i], mapB.size);
    a.push(mapA.get(labelsTrue[i])!);
    b.push(mapB.get(labelsPred[i])!);
  }

  const r = mapA.size;
  const c = mapB.size;
  const nij = Array.from({ length: r }, () => new Int32Array(c));
  const ai = new Int32Array(r);
  const bj = new Int32Array(c);

  for (let i = 0; i < n; i++) {
    nij[a[i]][b[i]]++;
    ai[a[i]]++;
    bj[b[i]]++;
  }

  const comb2 = (m: number) => (m >= 2 ? (m * (m - 1)) / 2 : 0);
  let sumCombNij = 0;
  for (let i = 0; i < r; i++) {
    for (let j = 0; j < c; j++) sumCombNij += comb2(nij[i][j]);
  }
  let sumCombAi = 0;
  for (let i = 0; i < r; i++) sumCombAi += comb2(ai[i]);
  let sumCombBj = 0;
  for (let j = 0; j < c; j++) sumCombBj += comb2(bj[j]);

  const totalComb = comb2(n);
  const expectedIndex = (sumCombAi * sumCombBj) / totalComb;
  const maxIndex = 0.5 * (sumCombAi + sumCombBj);
  const denom = maxIndex - expectedIndex;
  if (Math.abs(denom) <= 1e-12) return 1;
  return (sumCombNij - expectedIndex) / denom;
}

export function suggestClusterName(
  avgRaw: readonly number[],
  globalMeans: readonly number[],
): string {
  const [freq, spend, age, web] = avgRaw;
  const [gFreq, gSpend, , gWeb] = globalMeans;

  if (freq >= gFreq * 1.15 && spend >= gSpend * 1.2) return 'VIP chi lớn, mua đều';
  if (spend >= gSpend * 1.15 && web <= gWeb * 0.7) return 'Mua ít lượt, chi lớn';
  if (age <= 26 && web >= gWeb * 1.25 && spend <= gSpend * 0.5) return 'Trẻ, xem web lâu, chi ít';
  if (freq <= gFreq * 0.55 && spend <= gSpend * 0.65) return 'Mua ít, chi nhỏ';
  if (spend >= gSpend * 1.1) return 'Nhóm chi tiêu cao';
  if (web >= gWeb * 1.15) return 'Nhóm hay lướt web';
  return 'Nhóm khách cân bằng';
}

/* ==================== K-means Lloyd (m6-u1) ==================== */

function sqDist(a: readonly number[], b: readonly number[]): number {
  let s = 0;
  for (let j = 0; j < a.length; j++) {
    const d = a[j] - b[j];
    s += d * d;
  }
  return s;
}

export interface KmeansFrame {
  step: number;
  phase: 'assign' | 'move';
  labels: number[];
  centers: number[][];
  inertia: number;
}

export interface KmeansResult {
  k: number;
  seed: number;
  labels: number[];
  centers: number[][];
  inertia: number;
  inertiaHistory: number[];
  frames: KmeansFrame[];
  iterations: number;
}

export function runKmeansSingle(
  points: number[][],
  k: number,
  seed: number,
  maxIters = 100,
  relTol = 1e-8,
): KmeansResult {
  const n = points.length;
  const dim = points[0]?.length ?? 0;
  const r = rng(seed);

  const chosen: number[] = [];
  const used = new Set<number>();
  while (chosen.length < Math.min(k, n)) {
    const idx = Math.floor(r() * n);
    if (!used.has(idx)) {
      used.add(idx);
      chosen.push(idx);
    }
  }
  let centers = chosen.map((idx) => [...points[idx]]);
  let labels = new Array<number>(n).fill(0);
  const frames: KmeansFrame[] = [];
  const inertiaHistory: number[] = [];
  let prevInertia = Infinity;
  let iterations = 0;

  for (let it = 0; it < maxIters; it++) {
    iterations = it + 1;
    let assignInertia = 0;
    const nextLabels = new Array<number>(n);

    for (let i = 0; i < n; i++) {
      let bestK = 0;
      let bestD = sqDist(points[i], centers[0]);
      for (let c = 1; c < centers.length; c++) {
        const d = sqDist(points[i], centers[c]);
        if (d < bestD) {
          bestD = d;
          bestK = c;
        }
      }
      nextLabels[i] = bestK;
      assignInertia += bestD;
    }

    const sameLabels = it > 0 && nextLabels.every((v, i) => v === labels[i]);
    labels = nextLabels;
    frames.push({
      step: frames.length,
      phase: 'assign',
      labels: [...labels],
      centers: centers.map((c) => [...c]),
      inertia: assignInertia,
    });

    const sums = Array.from({ length: centers.length }, () => new Array<number>(dim).fill(0));
    const counts = new Int32Array(centers.length);
    for (let i = 0; i < n; i++) {
      const c = labels[i];
      counts[c]++;
      for (let j = 0; j < dim; j++) sums[c][j] += points[i][j];
    }

    let maxShiftSq = 0;
    let maxCenterSq = 1;
    const nextCenters = centers.map((oldC, c) => {
      const cNormSq = oldC.reduce((s, v) => s + v * v, 0);
      if (cNormSq > maxCenterSq) maxCenterSq = cNormSq;
      if (counts[c] === 0) return [...oldC];
      const moved = sums[c].map((v) => v / counts[c]);
      const shift = sqDist(moved, oldC);
      if (shift > maxShiftSq) maxShiftSq = shift;
      return moved;
    });

    let moveInertia = 0;
    for (let i = 0; i < n; i++) {
      moveInertia += sqDist(points[i], nextCenters[labels[i]]);
    }

    centers = nextCenters;
    inertiaHistory.push(moveInertia);
    frames.push({
      step: frames.length,
      phase: 'move',
      labels: [...labels],
      centers: centers.map((c) => [...c]),
      inertia: moveInertia,
    });

    const relDrop = prevInertia < Infinity ? (prevInertia - moveInertia) / Math.max(1, prevInertia) : 1;
    if (sameLabels || (relDrop <= relTol && maxShiftSq <= 1e-12 * maxCenterSq)) {
      break;
    }
    prevInertia = moveInertia;
  }

  return {
    k,
    seed,
    labels,
    centers,
    inertia: inertiaHistory[inertiaHistory.length - 1] ?? 0,
    inertiaHistory,
    frames,
    iterations,
  };
}

export function runKmeansMulti(
  points: number[][],
  k: number,
  nInit = 10,
  baseSeed = 100,
): {
  best: KmeansResult;
  worst: KmeansResult;
  runs: KmeansResult[];
} {
  const runs: KmeansResult[] = [];
  for (let s = 0; s < nInit; s++) {
    runs.push(runKmeansSingle(points, k, baseSeed + s * 17 + k * 7));
  }
  let best = runs[0];
  let worst = runs[0];
  for (let i = 1; i < runs.length; i++) {
    if (runs[i].inertia < best.inertia) best = runs[i];
    if (runs[i].inertia > worst.inertia) worst = runs[i];
  }
  return { best, worst, runs };
}

/* ==================== Spectral Clustering (m6-u1) ==================== */

function jacobiSymmetric(A: number[][], maxSweeps = 100): {
  eigenvalues: number[];
  eigenvectors: number[][];
  sweeps: number;
} {
  const d = A.length;
  const M = A.map((row) => [...row]);
  const V: number[][] = Array.from({ length: d }, (_, i) =>
    Array.from({ length: d }, (_, j): number => (i === j ? 1 : 0)),
  );
  let sweeps = 0;

  for (let sw = 0; sw < maxSweeps; sw++) {
    sweeps = sw + 1;
    let maxOff = 0;
    let p = 0;
    let q = 1;
    for (let i = 0; i < d; i++) {
      for (let j = i + 1; j < d; j++) {
        const val = Math.abs(M[i][j]);
        if (val > maxOff) {
          maxOff = val;
          p = i;
          q = j;
        }
      }
    }
    if (maxOff <= 1e-13) break;

    const app = M[p][p];
    const aqq = M[q][q];
    const apq = M[p][q];
    const tau = (aqq - app) / (2 * apq);
    const t = tau >= 0 ? 1 / (tau + Math.sqrt(1 + tau * tau)) : -1 / (-tau + Math.sqrt(1 + tau * tau));
    const c = 1 / Math.sqrt(1 + t * t);
    const s = t * c;

    M[p][p] = app - t * apq;
    M[q][q] = aqq + t * apq;
    M[p][q] = 0;
    M[q][p] = 0;

    for (let r = 0; r < d; r++) {
      if (r === p || r === q) continue;
      const mrp = M[r][p];
      const mrq = M[r][q];
      M[r][p] = c * mrp - s * mrq;
      M[p][r] = M[r][p];
      M[r][q] = s * mrp + c * mrq;
      M[q][r] = M[r][q];
    }

    for (let r = 0; r < d; r++) {
      const vrp = V[r][p];
      const vrq = V[r][q];
      V[r][p] = c * vrp - s * vrq;
      V[r][q] = s * vrp + c * vrq;
    }
  }

  const pairs = Array.from({ length: d }, (_, j) => ({
    val: M[j][j],
    vec: V.map((row) => row[j]),
  }));
  pairs.sort((a, b) => b.val - a.val);

  const eigenvalues = pairs.map((p) => p.val);
  const eigenvectors = pairs.map((p) => {
    let maxIdx = 0;
    for (let i = 1; i < p.vec.length; i++) {
      if (Math.abs(p.vec[i]) > Math.abs(p.vec[maxIdx])) maxIdx = i;
    }
    const sign = p.vec[maxIdx] < 0 ? -1 : 1;
    return p.vec.map((x) => x * sign);
  });

  return { eigenvalues, eigenvectors, sweeps };
}

export function spectralClusteringRbf(
  points: number[][],
  k = 2,
  gamma = DEFAULT_SPECTRAL_GAMMA,
  seed = DEFAULT_MOONS_SEED,
): {
  labels: number[];
  embedding: number[][];
  similarityEigenvalues: number[];
  iterations: number;
} {
  const n = points.length;
  const W = Array.from({ length: n }, () => new Float64Array(n));
  const deg = new Float64Array(n);

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const w = Math.exp(-gamma * sqDist(points[i], points[j]));
      W[i][j] = w;
      W[j][i] = w;
      deg[i] += w;
      deg[j] += w;
    }
  }

  const invSqrtDeg = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    invSqrtDeg[i] = deg[i] > 1e-12 ? 1 / Math.sqrt(deg[i]) : 0;
  }

  // S = D^{-1/2} W D^{-1/2} (có trị riêng lớn nhất bằng với L_sym = I - S trị riêng nhỏ nhất)
  const S = Array.from({ length: n }, () => new Float64Array(n));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      S[i][j] = invSqrtDeg[i] * W[i][j] * invSqrtDeg[j];
    }
  }

  // Dịch phổ S + 2I để mọi trị riêng > 0, tìm không gian con bất biến m chiều bằng lặp trực giao
  const m = Math.min(n, k + 6);
  const r = rng(seed);
  // Q: n x m (lưu theo cột m x n cho gọn phép nhân)
  let cols: Float64Array[] = Array.from({ length: m }, () => {
    const col = new Float64Array(n);
    for (let i = 0; i < n; i++) col[i] = r() - 0.5;
    return col;
  });

  const orthoCols = (arr: Float64Array[]) => {
    for (let c = 0; c < arr.length; c++) {
      const v = arr[c];
      for (let prev = 0; prev < c; prev++) {
        const u = arr[prev];
        let dot = 0;
        for (let i = 0; i < n; i++) dot += v[i] * u[i];
        for (let i = 0; i < n; i++) v[i] -= dot * u[i];
      }
      let norm = 0;
      for (let i = 0; i < n; i++) norm += v[i] * v[i];
      norm = Math.sqrt(norm);
      if (norm > 1e-12) {
        for (let i = 0; i < n; i++) v[i] /= norm;
      }
    }
  };
  orthoCols(cols);

  const multiplyShiftedS = (v: Float64Array): Float64Array => {
    const out = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const row = S[i];
      let sum = 2 * v[i];
      for (let j = 0; j < n; j++) sum += row[j] * v[j];
      out[i] = sum;
    }
    return out;
  };

  let iterations = 0;
  let prevTopValSum = 0;
  let simVals: number[] = [];

  for (let it = 0; it < 70; it++) {
    iterations = it + 1;
    const Y = cols.map(multiplyShiftedS);
    orthoCols(Y);
    cols = Y;

    // Rayleigh-Ritz: B = Q^T S Q (kích thước m x m nhỏ)
    const SQ = cols.map((col) => {
      const out = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        const row = S[i];
        let s = 0;
        for (let j = 0; j < n; j++) s += row[j] * col[j];
        out[i] = s;
      }
      return out;
    });

    const B = Array.from({ length: m }, (_, a) =>
      Array.from({ length: m }, (_, b) => {
        let dot = 0;
        for (let i = 0; i < n; i++) dot += cols[a][i] * SQ[b][i];
        return dot;
      }),
    );

    const rr = jacobiSymmetric(B, 40);
    simVals = rr.eigenvalues;
    const rotated = rr.eigenvectors.map((coef) => {
      const vec = new Float64Array(n);
      for (let c = 0; c < m; c++) {
        const w = coef[c];
        const col = cols[c];
        for (let i = 0; i < n; i++) vec[i] += w * col[i];
      }
      return vec;
    });
    cols = rotated;

    const topSum = simVals.slice(0, k).reduce((s, v) => s + v, 0);
    if (it > 4 && Math.abs(topSum - prevTopValSum) <= 1e-8 * Math.max(1, Math.abs(topSum))) {
      break;
    }
    prevTopValSum = topSum;
  }

  // Chuẩn hóa từng hàng của ma trận vector riêng n x k (Ng-Jordan-Weiss)
  const embedding: number[][] = Array.from({ length: n }, (_, i) => {
    const row = new Array<number>(k);
    let norm = 0;
    for (let c = 0; c < k; c++) {
      const val = cols[c][i];
      row[c] = val;
      norm += val * val;
    }
    norm = Math.sqrt(norm);
    if (norm > 1e-12) {
      for (let c = 0; c < k; c++) row[c] /= norm;
    }
    return row;
  });

  const km = runKmeansMulti(embedding, k, 10, seed);
  return {
    labels: km.best.labels,
    embedding,
    similarityEigenvalues: simVals.slice(0, k),
    iterations,
  };
}

/* ==================== KDE & GMM / EM (m6-u2 & m6-u3) ==================== */

function logSumExp(arr: number[]): number {
  let maxVal = -Infinity;
  for (let i = 0; i < arr.length; i++) {
    if (arr[i] > maxVal) maxVal = arr[i];
  }
  if (!Number.isFinite(maxVal)) return maxVal;
  let sum = 0;
  for (let i = 0; i < arr.length; i++) {
    sum += Math.exp(arr[i] - maxVal);
  }
  return maxVal + Math.log(sum);
}

function quantileSorted(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export interface AnomalyDetectionResult {
  normalLogDensities: number[];
  anomalyLogDensities: number[];
  threshold: number;
  anomalyFlagged: boolean[];
  normalFlaggedCount: number;
  anomalyRanks: number[]; // số khách bình thường có log-mật độ thấp hơn điểm bất thường
}

export function evaluateKdeAnomalies(
  normalPts: number[][],
  anomalyPts: number[][],
  bandwidth: number,
): AnomalyDetectionResult {
  const n = normalPts.length;
  const d = normalPts[0]?.length ?? 1;
  const h = Math.max(0.02, bandwidth);
  const normConst = -d * Math.log(h) - 0.5 * d * Math.log(2 * Math.PI);
  const inv2h2 = 0.5 / (h * h);

  const normalLogDensities = normalPts.map((x, i) => {
    const terms: number[] = [];
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      terms.push(normConst - inv2h2 * sqDist(x, normalPts[j]));
    }
    return logSumExp(terms) - Math.log(Math.max(1, n - 1));
  });

  const sorted = [...normalLogDensities].sort((a, b) => a - b);
  const threshold = quantileSorted(sorted, 0.05);

  const anomalyLogDensities = anomalyPts.map((x) => {
    const terms = normalPts.map((p) => normConst - inv2h2 * sqDist(x, p));
    return logSumExp(terms) - Math.log(Math.max(1, n));
  });

  const anomalyFlagged = anomalyLogDensities.map((ld) => ld < threshold);
  const normalFlaggedCount = normalLogDensities.filter((ld) => ld < threshold).length;
  const anomalyRanks = anomalyLogDensities.map(
    (ld) => normalLogDensities.filter((v) => v < ld).length,
  );

  return {
    normalLogDensities,
    anomalyLogDensities,
    threshold,
    anomalyFlagged,
    normalFlaggedCount,
    anomalyRanks,
  };
}

export interface GmmModel {
  k: number;
  weights: number[];
  means: number[][];
  variances: number[][];
  responsibilities: number[][];
  labels: number[];
  llHistory: number[];
  finalLl: number;
  iterations: number;
  collapsed: boolean;
  collapseIter: number | null;
  minVariance: number;
}

export function gmmLogDensityPoint(
  weights: readonly number[],
  means: readonly number[][],
  variances: readonly number[][],
  x: readonly number[],
): { logDensity: number; componentLogs: number[]; collapsed: boolean } {
  const k = weights.length;
  const d = x.length;
  const componentLogs = new Array<number>(k);

  for (let c = 0; c < k; c++) {
    let quad = 0;
    let logDet = 0;
    for (let j = 0; j < d; j++) {
      const v = variances[c][j];
      if (!(v > 0) || !Number.isFinite(v)) {
        // Suy biến khi sàn phương sai = 0 và thành phần co về một điểm đơn độc
        return {
          logDensity: NaN,
          componentLogs: new Array<number>(k).fill(NaN),
          collapsed: true,
        };
      }
      const diff = x[j] - means[c][j];
      quad += (diff * diff) / v;
      logDet += Math.log(v);
    }
    const logGauss = -0.5 * (d * Math.log(2 * Math.PI) + logDet + quad);
    componentLogs[c] = Math.log(Math.max(1e-300, weights[c])) + logGauss;
  }

  return {
    logDensity: logSumExp(componentLogs),
    componentLogs,
    collapsed: false,
  };
}

export function fitGmmDiag(
  points: number[][],
  k: number,
  opts: {
    maxIters?: number;
    relTol?: number;
    varFloor?: number;
    seed?: number;
    initMeans?: number[][];
    initVars?: number[][];
    initWeights?: number[];
  } = {},
): GmmModel {
  const n = points.length;
  const d = points[0]?.length ?? 1;
  const maxIters = opts.maxIters ?? 120;
  const relTol = opts.relTol ?? 1e-8;
  const varFloor = opts.varFloor ?? 1e-3;
  const seed = opts.seed ?? DEFAULT_M6_SEED;

  let means: number[][];
  let variances: number[][];
  let weights: number[];

  if (opts.initMeans) {
    means = opts.initMeans.map((m) => [...m]);
    weights = opts.initWeights
      ? [...opts.initWeights]
      : new Array<number>(k).fill(1 / k);
    variances = opts.initVars
      ? opts.initVars.map((v) => v.map((x) => Math.max(varFloor, x)))
      : Array.from({ length: k }, () => new Array<number>(d).fill(Math.max(varFloor, 0.5)));
  } else {
    const km = runKmeansMulti(points, k, 8, seed).best;
    means = km.centers.map((c) => [...c]);
    weights = new Array<number>(k).fill(0);
    variances = Array.from({ length: k }, () => new Array<number>(d).fill(0));
    const counts = new Int32Array(k);
    for (let i = 0; i < n; i++) counts[km.labels[i]]++;
    for (let i = 0; i < n; i++) {
      const c = km.labels[i];
      for (let j = 0; j < d; j++) {
        variances[c][j] += (points[i][j] - means[c][j]) ** 2;
      }
    }
    for (let c = 0; c < k; c++) {
      weights[c] = counts[c] > 0 ? counts[c] / n : 1 / k;
      for (let j = 0; j < d; j++) {
        const rawV = counts[c] > 1 ? variances[c][j] / counts[c] : 0.25;
        variances[c][j] = Math.max(varFloor, rawV);
      }
    }
  }

  let responsibilities = Array.from({ length: n }, () => new Array<number>(k).fill(1 / k));
  const llHistory: number[] = [];
  let collapsed = false;
  let collapseIter: number | null = null;
  let prevLl = -Infinity;
  let iterations = 0;

  for (let it = 0; it < maxIters; it++) {
    iterations = it + 1;
    let totalLl = 0;
    const nextResp = Array.from({ length: n }, () => new Array<number>(k).fill(0));

    // E-step
    for (let i = 0; i < n; i++) {
      const evalPt = gmmLogDensityPoint(weights, means, variances, points[i]);
      if (evalPt.collapsed || !Number.isFinite(evalPt.logDensity)) {
        collapsed = true;
        collapseIter = it + 1;
        totalLl = NaN;
        break;
      }
      totalLl += evalPt.logDensity;
      for (let c = 0; c < k; c++) {
        nextResp[i][c] = Math.exp(evalPt.componentLogs[c] - evalPt.logDensity);
      }
    }

    llHistory.push(totalLl);
    if (collapsed) break;
    responsibilities = nextResp;

    if (it > 0 && Math.abs(totalLl - prevLl) <= relTol * Math.max(1, Math.abs(prevLl))) {
      break;
    }
    prevLl = totalLl;

    // M-step
    const nk = new Array<number>(k).fill(0);
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < k; c++) nk[c] += responsibilities[i][c];
    }

    const nextMeans = Array.from({ length: k }, () => new Array<number>(d).fill(0));
    const nextVars = Array.from({ length: k }, () => new Array<number>(d).fill(0));
    const nextWeights = new Array<number>(k).fill(0);

    for (let c = 0; c < k; c++) {
      if (nk[c] <= 1e-12) {
        nextWeights[c] = 1 / (n * k);
        nextMeans[c] = [...means[c]];
        nextVars[c] = variances[c].map((v) => Math.max(varFloor, v));
        continue;
      }
      nextWeights[c] = nk[c] / n;
      for (let i = 0; i < n; i++) {
        const rik = responsibilities[i][c];
        for (let j = 0; j < d; j++) {
          nextMeans[c][j] += rik * points[i][j];
        }
      }
      for (let j = 0; j < d; j++) nextMeans[c][j] /= nk[c];

      for (let i = 0; i < n; i++) {
        const rik = responsibilities[i][c];
        for (let j = 0; j < d; j++) {
          const diff = points[i][j] - nextMeans[c][j];
          nextVars[c][j] += rik * diff * diff;
        }
      }
      for (let j = 0; j < d; j++) {
        const v = nextVars[c][j] / nk[c];
        // Khi varFloor === 0 và một thành phần co về đúng 1 điểm đơn độc, phương sai bằng 0
        nextVars[c][j] = varFloor > 0 ? Math.max(varFloor, v) : v <= 1e-12 ? 0 : v;
      }
    }

    const wSum = nextWeights.reduce((s, w) => s + w, 0);
    weights = nextWeights.map((w) => w / wSum);
    means = nextMeans;
    variances = nextVars;
  }

  let minVariance = Infinity;
  for (let c = 0; c < k; c++) {
    for (let j = 0; j < d; j++) {
      if (variances[c][j] < minVariance) minVariance = variances[c][j];
    }
  }

  const labels = responsibilities.map((row) => {
    let bestC = 0;
    for (let c = 1; c < row.length; c++) {
      if (row[c] > row[bestC]) bestC = c;
    }
    return bestC;
  });

  return {
    k,
    weights,
    means,
    variances,
    responsibilities,
    labels,
    llHistory,
    finalLl: llHistory[llHistory.length - 1] ?? NaN,
    iterations,
    collapsed,
    collapseIter,
    minVariance,
  };
}

export function evaluateGmmAnomalies(
  normalPts: number[][],
  anomalyPts: number[][],
  k: number,
  seed = DEFAULT_M6_SEED,
  varFloor = 1e-3,
): AnomalyDetectionResult & { model: GmmModel } {
  const model = fitGmmDiag(normalPts, k, { seed, varFloor });
  const normalLogDensities = normalPts.map(
    (x) => gmmLogDensityPoint(model.weights, model.means, model.variances, x).logDensity,
  );
  const sorted = [...normalLogDensities].sort((a, b) => a - b);
  const threshold = quantileSorted(sorted, 0.05);

  const anomalyLogDensities = anomalyPts.map(
    (x) => gmmLogDensityPoint(model.weights, model.means, model.variances, x).logDensity,
  );
  const anomalyFlagged = anomalyLogDensities.map((ld) => ld < threshold);
  const normalFlaggedCount = normalLogDensities.filter((ld) => ld < threshold).length;
  const anomalyRanks = anomalyLogDensities.map(
    (ld) => normalLogDensities.filter((v) => v < ld).length,
  );

  return {
    model,
    normalLogDensities,
    anomalyLogDensities,
    threshold,
    anomalyFlagged,
    normalFlaggedCount,
    anomalyRanks,
  };
}

export function runEmCollapseDemo(
  normalPts: number[][],
  anomaliesPts: number[][], // [A1, A2, A3]
  varFloor: number,
  pinToOutlier: boolean,
): {
  model: GmmModel;
  pointsCount: number;
  outlierIndex: number;
} {
  // 90 khách bình thường + 2 khách bất thường đầu (A1, A2) đúng như đặc tả
  const combined = [...normalPts, anomaliesPts[0], anomaliesPts[1]];
  const outlierIndex = combined.length - 1; // A2

  const km4 = runKmeansMulti(normalPts, 4, 8, DEFAULT_M6_SEED).best;
  const initMeans = km4.centers.map((c) => [...c]);
  initMeans.push(pinToOutlier ? [...anomaliesPts[1]] : [...normalPts[0]]);

  const initVars = Array.from({ length: 5 }, (_, c) =>
    new Array<number>(normalPts[0].length).fill(c === 4 && pinToOutlier ? 0.05 : 0.4),
  );
  const initWeights = [0.22, 0.22, 0.22, 0.22, 0.12];

  const model = fitGmmDiag(combined, 5, {
    maxIters: 80,
    relTol: 1e-8,
    varFloor,
    initMeans,
    initVars,
    initWeights,
  });

  return {
    model,
    pointsCount: combined.length,
    outlierIndex,
  };
}

/* ==================== PCA via Jacobi SVD & Eckart-Young (m6-u4) ==================== */

export interface PcaReconRow {
  r: number;
  reconErrorSq: number;
  eckartYoungSum: number;
  relDiff: number;
  varianceKept: number;
}

export interface PcaResult {
  mean: number[];
  components: number[][];
  singularValues: number[];
  eigenvalues: number[];
  explainedVarianceRatio: number[];
  projections2d: [number, number][];
  reconstructionTable: PcaReconRow[];
  jacobiSweeps: number;
}

export function fitPca(points: number[][]): PcaResult {
  const n = points.length;
  const d = points[0]?.length ?? 0;
  const mean = new Array<number>(d).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < d; j++) mean[j] += points[i][j];
  }
  for (let j = 0; j < d; j++) mean[j] /= Math.max(1, n);

  const Xc = points.map((row) => row.map((v, j) => v - mean[j]));

  // Gram matrix G = Xc^T Xc -> trị riêng bằng σ_j^2
  const G = Array.from({ length: d }, () => new Array<number>(d).fill(0));
  for (let i = 0; i < n; i++) {
    for (let a = 0; a < d; a++) {
      for (let b = a; b < d; b++) {
        G[a][b] += Xc[i][a] * Xc[i][b];
      }
    }
  }
  for (let a = 0; a < d; a++) {
    for (let b = a + 1; b < d; b++) G[b][a] = G[a][b];
  }

  const jac = jacobiSymmetric(G, 100);
  const gramVals = jac.eigenvalues.map((v) => Math.max(0, v));
  const singularValues = gramVals.map((v) => Math.sqrt(v));
  const totalGram = gramVals.reduce((s, v) => s + v, 0);
  const eigenvalues = gramVals.map((v) => v / Math.max(1, n));
  const explainedVarianceRatio = gramVals.map((v) => (totalGram > 0 ? v / totalGram : 0));
  const components = jac.eigenvectors;

  const projections2d: [number, number][] = Xc.map((row) => {
    const z0 = components[0]
      ? row.reduce((s, v, j) => s + v * components[0][j], 0)
      : 0;
    const z1 = components[1]
      ? row.reduce((s, v, j) => s + v * components[1][j], 0)
      : 0;
    return [z0, z1];
  });

  const reconstructionTable: PcaReconRow[] = [];
  for (let r = 1; r <= d; r++) {
    let reconErrorSq = 0;
    for (let i = 0; i < n; i++) {
      const recon = new Array<number>(d).fill(0);
      for (let c = 0; c < r; c++) {
        let score = 0;
        for (let j = 0; j < d; j++) score += Xc[i][j] * components[c][j];
        for (let j = 0; j < d; j++) recon[j] += score * components[c][j];
      }
      for (let j = 0; j < d; j++) {
        const diff = Xc[i][j] - recon[j];
        reconErrorSq += diff * diff;
      }
    }
    let eckartYoungSum = 0;
    for (let c = r; c < d; c++) eckartYoungSum += gramVals[c];
    const relDiff =
      Math.abs(reconErrorSq - eckartYoungSum) / Math.max(1, totalGram);
    const varianceKept = explainedVarianceRatio
      .slice(0, r)
      .reduce((s, v) => s + v, 0);
    reconstructionTable.push({
      r,
      reconErrorSq,
      eckartYoungSum,
      relDiff,
      varianceKept,
    });
  }

  return {
    mean,
    components,
    singularValues,
    eigenvalues,
    explainedVarianceRatio,
    projections2d,
    reconstructionTable,
    jacobiSweeps: jac.sweeps,
  };
}

export function buildCustomerClusterProfiles(
  customers: readonly CustomerRecord[],
  labels: readonly number[],
  k: number,
  globalMeans: readonly number[],
): {
  cluster: number;
  count: number;
  avgRaw: [number, number, number, number];
  suggestedName: string;
}[] {
  return Array.from({ length: k }, (_, c) => {
    const members = customers.filter((_, i) => labels[i] === c);
    const avgRaw = [0, 0, 0, 0] as [number, number, number, number];
    if (members.length > 0) {
      for (const m of members) {
        for (let j = 0; j < 4; j++) avgRaw[j] += m.features[j];
      }
      for (let j = 0; j < 4; j++) avgRaw[j] /= members.length;
    }
    return {
      cluster: c,
      count: members.length,
      avgRaw,
      suggestedName:
        members.length > 0 ? suggestClusterName(avgRaw, globalMeans) : `Nhóm trống ${c + 1}`,
    };
  });
}

export function describeAnomalyAlert(
  anomalies: readonly AnomalyCustomer[],
  res: AnomalyDetectionResult,
): { anomaly: AnomalyCustomer; logDensity: number; flagged: boolean; rankAmongNormal: number }[] {
  return anomalies.map((anomaly, idx) => ({
    anomaly,
    logDensity: res.anomalyLogDensities[idx],
    flagged: res.anomalyFlagged[idx],
    rankAmongNormal: res.anomalyRanks[idx],
  }));
}
