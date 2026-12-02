export const DEFAULT_M3_SEED = 42;
export const M3_LOGISTIC_L2 = 1e-3;

export type M3TaskKind = 'regression' | 'classification';
export type M3OptimizerKind = 'gd' | 'armijo' | 'sgd' | 'momentum' | 'adam' | 'newton';

export interface M3Dataset {
  n: number;
  standardized: boolean;
  featureNames: readonly [string, string, string];
  means: [number, number, number];
  stds: [number, number, number];
  /** Design matrix rows: [age, mrt, stores, 1] */
  A: number[][];
  yReg: number[];
  yCls: number[];
  medianPrice: number;
  hessianMse: number[][];
  eigenvaluesMse: number[];
  muStrong: number;
  lSmooth: number;
  /** L = max eigenvalue of (1/n) A^T A = lSmooth / 2 */
  L: number;
  /** Safe GD learning rate threshold 1/L for gradient 2 A^T(Aw - y)/n */
  safeLr: number;
  kappaMse: number;
  wOptReg: number[];
  lossOptReg: number;
  wOptCls: number[];
  lossOptCls: number;
}

export interface TaskEvaluation {
  loss: number;
  grad: number[];
  hessian: number[][];
  gradNorm: number;
}

export interface OptimizerConfig {
  lr?: number;
  steps?: number;
  batchSize?: number;
  beta1?: number;
  beta2?: number;
  eps?: number;
  armijoC?: number;
  armijoBeta?: number;
  seed?: number;
  wInit?: number[];
}

export interface OptimizerState {
  kind: M3OptimizerKind;
  task: M3TaskKind;
  w: number[];
  t: number;
  lr: number;
  beta1: number;
  beta2: number;
  eps: number;
  batchSize: number;
  armijoC: number;
  armijoBeta: number;
  m: number[];
  v: number[];
  rngState: number;
  loss: number;
  gradNorm: number;
  distToOpt: number;
  gradEvals: number;
  lineSearchTries: number;
  diverged: boolean;
}

export interface OptimizerRunResult {
  kind: M3OptimizerKind;
  task: M3TaskKind;
  lr: number;
  steps: number;
  batchSize: number;
  lossHistory: number[];
  gradNormHistory: number[];
  distToOptHistory: number[];
  trajectory: [number, number][];
  finalW: number[];
  finalLoss: number;
  finalGradNorm: number;
  totalGradEvals: number;
  totalLineSearchTries: number;
  stepsTo1Pct: number | null;
  gradEvalsTo1Pct: number | null;
  status: 'converged' | 'slow' | 'diverged';
  statesSample: { step: number; loss: number; gradNorm: number; distToOpt: number }[];
}

export interface ContourSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  levelIdx: number;
}

export interface LossSurface2D {
  gridSize: number;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  xs: number[];
  ys: number[];
  /** grid[row][col] where row corresponds to ys[row] (w1) and col to xs[col] (w0) */
  grid: number[][];
  minLoss: number;
  maxLoss: number;
  levels: number[];
  segments: ContourSegment[];
}

function nextMulberry32(state: number): [number, number] {
  let a = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const val = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [val, a >>> 0];
}

function logAddExpZero(z: number): number {
  if (z > 30) return z + Math.log1p(Math.exp(-z));
  if (z < -30) return Math.log1p(Math.exp(z));
  return Math.log(1 + Math.exp(z));
}

function sigmoid(z: number): number {
  if (z >= 0) {
    const ez = Math.exp(-z);
    return 1 / (1 + ez);
  }
  const ez = Math.exp(z);
  return ez / (1 + ez);
}

function dot(a: number[], b: number[]): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

function norm2(v: number[]): number {
  let s = 0;
  for (let i = 0; i < v.length; i++) s += v[i] * v[i];
  return Math.sqrt(s);
}

export function matrixTrace(M: number[][]): number {
  let tr = 0;
  for (let i = 0; i < M.length; i++) tr += M[i][i];
  return tr;
}

export function matrixDeterminant(M: number[][]): number {
  const n = M.length;
  const A = M.map((row) => row.slice());
  let det = 1;
  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxAbs = Math.abs(A[col][col]);
    for (let r = col + 1; r < n; r++) {
      const val = Math.abs(A[r][col]);
      if (val > maxAbs) {
        maxAbs = val;
        pivotRow = r;
      }
    }
    if (maxAbs < 1e-18) return 0;
    if (pivotRow !== col) {
      const tmp = A[col];
      A[col] = A[pivotRow];
      A[pivotRow] = tmp;
      det = -det;
    }
    const pivot = A[col][col];
    det *= pivot;
    for (let r = col + 1; r < n; r++) {
      const factor = A[r][col] / pivot;
      for (let c = col; c < n; c++) {
        A[r][c] -= factor * A[col][c];
      }
    }
  }
  return det;
}

export function solveLinearSystem(M: number[][], rhs: number[]): number[] {
  const n = rhs.length;
  const A = M.map((row, i) => [...row, rhs[i]]);
  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxAbs = Math.abs(A[col][col]);
    for (let r = col + 1; r < n; r++) {
      const val = Math.abs(A[r][col]);
      if (val > maxAbs) {
        maxAbs = val;
        pivotRow = r;
      }
    }
    if (maxAbs < 1e-18) {
      return new Array(n).fill(NaN);
    }
    if (pivotRow !== col) {
      const tmp = A[col];
      A[col] = A[pivotRow];
      A[pivotRow] = tmp;
    }
    const pivot = A[col][col];
    for (let c = col; c <= n; c++) {
      A[col][c] /= pivot;
    }
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = A[r][col];
      if (factor === 0) continue;
      for (let c = col; c <= n; c++) {
        A[r][c] -= factor * A[col][c];
      }
    }
  }
  return A.map((row) => row[n]);
}

/**
 * Symmetric Jacobi eigenvalue solver for small matrices (e.g., 4x4 Hessian).
 * Returns eigenvalues sorted in ascending order and corresponding eigenvectors.
 */
export function jacobiEigenSymmetric(
  M: number[][],
  maxSweeps = 80,
): { eigenvalues: number[]; eigenvectors: number[][] } {
  const n = M.length;
  const A = M.map((row) => row.slice());
  const V: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
  );

  // Scale tolerance relative to Frobenius norm so both small and ~1e7 matrices converge accurately
  let frob = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) frob += A[i][j] * A[i][j];
  }
  const tol = Math.max(1e-15, Math.sqrt(frob) * 1e-14);

  for (let sweep = 0; sweep < maxSweeps; sweep++) {
    let p = 0;
    let q = 1;
    let maxOff = 0;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const val = Math.abs(A[i][j]);
        if (val > maxOff) {
          maxOff = val;
          p = i;
          q = j;
        }
      }
    }
    if (maxOff <= tol) break;

    const app = A[p][p];
    const aqq = A[q][q];
    const apq = A[p][q];
    const tau = (aqq - app) / (2 * apq);
    const t =
      tau >= 0
        ? 1 / (tau + Math.sqrt(1 + tau * tau))
        : -1 / (-tau + Math.sqrt(1 + tau * tau));
    const c = 1 / Math.sqrt(1 + t * t);
    const s = t * c;

    A[p][p] = app - t * apq;
    A[q][q] = aqq + t * apq;
    A[p][q] = 0;
    A[q][p] = 0;

    for (let r = 0; r < n; r++) {
      if (r === p || r === q) continue;
      const arp = A[r][p];
      const arq = A[r][q];
      const newRp = c * arp - s * arq;
      const newRq = s * arp + c * arq;
      A[r][p] = newRp;
      A[p][r] = newRp;
      A[r][q] = newRq;
      A[q][r] = newRq;
    }

    for (let r = 0; r < n; r++) {
      const vrp = V[r][p];
      const vrq = V[r][q];
      V[r][p] = c * vrp - s * vrq;
      V[r][q] = s * vrp + c * vrq;
    }
  }

  const pairs = Array.from({ length: n }, (_, idx) => ({
    val: A[idx][idx],
    vec: V.map((row) => row[idx]),
  })).sort((a, b) => a.val - b.val);

  return {
    eigenvalues: pairs.map((p) => p.val),
    eigenvectors: pairs.map((p) => p.vec),
  };
}

function buildHessianMse(A: number[][]): number[][] {
  const n = A.length;
  const d = A[0].length;
  const H = Array.from({ length: d }, () => new Array(d).fill(0));
  for (let i = 0; i < n; i++) {
    const row = A[i];
    for (let j = 0; j < d; j++) {
      for (let k = j; k < d; k++) {
        H[j][k] += row[j] * row[k];
      }
    }
  }
  const scale = 2 / n;
  for (let j = 0; j < d; j++) {
    for (let k = j; k < d; k++) {
      H[j][k] *= scale;
      H[k][j] = H[j][k];
    }
  }
  return H;
}

export function evaluateTask(
  dataset: M3Dataset,
  task: M3TaskKind,
  w: number[],
): TaskEvaluation {
  const { A, n } = dataset;
  const d = w.length;

  if (task === 'regression') {
    const { yReg, hessianMse } = dataset;
    let sqSum = 0;
    const grad = new Array(d).fill(0);
    for (let i = 0; i < n; i++) {
      const row = A[i];
      const err = dot(row, w) - yReg[i];
      sqSum += err * err;
      for (let j = 0; j < d; j++) {
        grad[j] += row[j] * err;
      }
    }
    const scale = 2 / n;
    for (let j = 0; j < d; j++) grad[j] *= scale;
    const loss = sqSum / n;
    return {
      loss,
      grad,
      hessian: hessianMse,
      gradNorm: norm2(grad),
    };
  }

  // Binary logistic regression with L2 penalty on weights w[0..2] (NOT intercept w[3])
  const { yCls } = dataset;
  let lossSum = 0;
  const grad = new Array(d).fill(0);
  const H = Array.from({ length: d }, () => new Array(d).fill(0));

  for (let i = 0; i < n; i++) {
    const row = A[i];
    const z = dot(row, w);
    const y = yCls[i];
    lossSum += logAddExpZero(z) - y * z;
    const p = sigmoid(z);
    const diff = p - y;
    const s = p * (1 - p);
    for (let j = 0; j < d; j++) {
      grad[j] += row[j] * diff;
      for (let k = j; k < d; k++) {
        H[j][k] += s * row[j] * row[k];
      }
    }
  }

  const invN = 1 / n;
  let regLoss = 0;
  for (let j = 0; j < d; j++) {
    grad[j] *= invN;
    for (let k = j; k < d; k++) {
      H[j][k] *= invN;
      H[k][j] = H[j][k];
    }
  }
  for (let j = 0; j < d - 1; j++) {
    regLoss += 0.5 * M3_LOGISTIC_L2 * w[j] * w[j];
    grad[j] += M3_LOGISTIC_L2 * w[j];
    H[j][j] += M3_LOGISTIC_L2;
  }

  return {
    loss: lossSum * invN + regLoss,
    grad,
    hessian: H,
    gradNorm: norm2(grad),
  };
}

function evaluateLossOnly(
  dataset: M3Dataset,
  task: M3TaskKind,
  w: number[],
): number {
  const { A, n } = dataset;
  if (task === 'regression') {
    const { yReg } = dataset;
    let sqSum = 0;
    for (let i = 0; i < n; i++) {
      const err = dot(A[i], w) - yReg[i];
      sqSum += err * err;
    }
    return sqSum / n;
  }
  const { yCls } = dataset;
  let lossSum = 0;
  for (let i = 0; i < n; i++) {
    const z = dot(A[i], w);
    lossSum += logAddExpZero(z) - yCls[i] * z;
  }
  let regLoss = 0;
  for (let j = 0; j < w.length - 1; j++) {
    regLoss += 0.5 * M3_LOGISTIC_L2 * w[j] * w[j];
  }
  return lossSum / n + regLoss;
}

export function buildM3Dataset(rows: number[][], standardized: boolean): M3Dataset {
  const n = rows.length;
  const rawFeatures: [number, number, number][] = rows.map((r) => [r[2], r[3], r[4]]);
  const yReg = rows.map((r) => r[7]);

  const means: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    means[0] += rawFeatures[i][0];
    means[1] += rawFeatures[i][1];
    means[2] += rawFeatures[i][2];
  }
  means[0] /= n;
  means[1] /= n;
  means[2] /= n;

  const stds: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    stds[0] += (rawFeatures[i][0] - means[0]) ** 2;
    stds[1] += (rawFeatures[i][1] - means[1]) ** 2;
    stds[2] += (rawFeatures[i][2] - means[2]) ** 2;
  }
  stds[0] = Math.sqrt(stds[0] / n) || 1;
  stds[1] = Math.sqrt(stds[1] / n) || 1;
  stds[2] = Math.sqrt(stds[2] / n) || 1;

  const A = rawFeatures.map((f) =>
    standardized
      ? [
          (f[0] - means[0]) / stds[0],
          (f[1] - means[1]) / stds[1],
          (f[2] - means[2]) / stds[2],
          1,
        ]
      : [f[0], f[1], f[2], 1],
  );

  const sortedY = yReg.slice().sort((a, b) => a - b);
  const mid = Math.floor(n / 2);
  const medianPrice =
    n % 2 === 0 ? (sortedY[mid - 1] + sortedY[mid]) / 2 : sortedY[mid];
  const yCls = yReg.map((v) => (v > medianPrice ? 1 : 0));

  const hessianMse = buildHessianMse(A);
  const { eigenvalues } = jacobiEigenSymmetric(hessianMse);
  const muStrong = eigenvalues[0];
  const lSmooth = eigenvalues[eigenvalues.length - 1];
  const L = lSmooth / 2;
  const safeLr = L > 0 ? 1 / L : 1;
  const kappaMse = muStrong > 1e-18 ? lSmooth / muStrong : Infinity;

  // Normal equation for optimal regression solution: (2/n A^T A) w = (2/n A^T y)
  const rhsReg = new Array(4).fill(0);
  for (let i = 0; i < n; i++) {
    const row = A[i];
    const y = yReg[i];
    for (let j = 0; j < 4; j++) rhsReg[j] += row[j] * y;
  }
  for (let j = 0; j < 4; j++) rhsReg[j] *= 2 / n;
  const wOptReg = solveLinearSystem(hessianMse, rhsReg);

  const partialDataset: M3Dataset = {
    n,
    standardized,
    featureNames: ['Tuổi nhà (năm)', 'Khoảng cách MRT (m)', 'Số cửa hàng'],
    means,
    stds,
    A,
    yReg,
    yCls,
    medianPrice,
    hessianMse,
    eigenvaluesMse: eigenvalues,
    muStrong,
    lSmooth,
    L,
    safeLr,
    kappaMse,
    wOptReg,
    lossOptReg: 0,
    wOptCls: [0, 0, 0, 0],
    lossOptCls: 0,
  };

  partialDataset.lossOptReg = evaluateLossOnly(partialDataset, 'regression', wOptReg);

  // Reference optimal classification solution via Newton/IRLS to convergence
  let wCls = [0, 0, 0, 0];
  for (let step = 0; step < 15; step++) {
    const ev = evaluateTask(partialDataset, 'classification', wCls);
    if (ev.gradNorm < 1e-13) break;
    const delta = solveLinearSystem(ev.hessian, ev.grad);
    if (!delta.every(Number.isFinite)) break;
    wCls = wCls.map((v, j) => v - delta[j]);
  }
  partialDataset.wOptCls = wCls;
  partialDataset.lossOptCls = evaluateLossOnly(partialDataset, 'classification', wCls);

  return partialDataset;
}

export function getTaskOptimum(
  dataset: M3Dataset,
  task: M3TaskKind,
): { wOpt: number[]; lossOpt: number } {
  return task === 'regression'
    ? { wOpt: dataset.wOptReg, lossOpt: dataset.lossOptReg }
    : { wOpt: dataset.wOptCls, lossOpt: dataset.lossOptCls };
}

export function initOptimizerState(
  dataset: M3Dataset,
  task: M3TaskKind,
  kind: M3OptimizerKind,
  config: OptimizerConfig = {},
): OptimizerState {
  const wInit = config.wInit ? config.wInit.slice() : [0, 0, 0, 0];
  const { wOpt } = getTaskOptimum(dataset, task);
  const ev = evaluateTask(dataset, task, wInit);
  const distToOpt = norm2(wInit.map((v, i) => v - wOpt[i]));
  return {
    kind,
    task,
    w: wInit,
    t: 0,
    lr: config.lr ?? 0.1,
    beta1: config.beta1 ?? 0.9,
    beta2: config.beta2 ?? 0.999,
    eps: config.eps ?? 1e-8,
    batchSize: Math.max(1, Math.min(dataset.n, Math.round(config.batchSize ?? 32))),
    armijoC: config.armijoC ?? 1e-4,
    armijoBeta: config.armijoBeta ?? 0.5,
    m: new Array(wInit.length).fill(0),
    v: new Array(wInit.length).fill(0),
    rngState: (config.seed ?? DEFAULT_M3_SEED) >>> 0,
    loss: ev.loss,
    gradNorm: ev.gradNorm,
    distToOpt,
    gradEvals: 0,
    lineSearchTries: 0,
    diverged: false,
  };
}

function sampleMiniBatchIndices(
  n: number,
  batchSize: number,
  rngState: number,
): { indices: number[]; nextRngState: number } {
  if (batchSize >= n) {
    return {
      indices: Array.from({ length: n }, (_, i) => i),
      nextRngState: rngState,
    };
  }
  const picked = new Set<number>();
  let s = rngState;
  const indices: number[] = [];
  while (indices.length < batchSize) {
    const [u, nextS] = nextMulberry32(s);
    s = nextS;
    const idx = Math.floor(u * n);
    if (!picked.has(idx)) {
      picked.add(idx);
      indices.push(idx);
    }
  }
  return { indices, nextRngState: s };
}

function computeMiniBatchGradient(
  dataset: M3Dataset,
  task: M3TaskKind,
  w: number[],
  indices: number[],
): number[] {
  const { A, yReg, yCls } = dataset;
  const d = w.length;
  const b = indices.length;
  const grad = new Array(d).fill(0);

  if (task === 'regression') {
    for (let m = 0; m < b; m++) {
      const i = indices[m];
      const row = A[i];
      const err = dot(row, w) - yReg[i];
      for (let j = 0; j < d; j++) grad[j] += row[j] * err;
    }
    const scale = 2 / b;
    for (let j = 0; j < d; j++) grad[j] *= scale;
    return grad;
  }

  for (let m = 0; m < b; m++) {
    const i = indices[m];
    const row = A[i];
    const p = sigmoid(dot(row, w));
    const diff = p - yCls[i];
    for (let j = 0; j < d; j++) grad[j] += row[j] * diff;
  }
  const invB = 1 / b;
  for (let j = 0; j < d; j++) grad[j] *= invB;
  for (let j = 0; j < d - 1; j++) grad[j] += M3_LOGISTIC_L2 * w[j];
  return grad;
}

export function stepOptimizer(
  state: OptimizerState,
  dataset: M3Dataset,
): OptimizerState {
  if (state.diverged) {
    return {
      ...state,
      t: state.t + 1,
    };
  }

  const d = state.w.length;
  const tNext = state.t + 1;
  let wNext = state.w.slice();
  let mNext = state.m.slice();
  let vNext = state.v.slice();
  let rngNext = state.rngState;
  let gradEvalsAdded = 1;
  let lineTriesAdded = 0;

  if (state.kind === 'sgd') {
    const { indices, nextRngState } = sampleMiniBatchIndices(
      dataset.n,
      state.batchSize,
      state.rngState,
    );
    rngNext = nextRngState;
    const gBatch = computeMiniBatchGradient(dataset, state.task, state.w, indices);
    for (let j = 0; j < d; j++) {
      wNext[j] = state.w[j] - state.lr * gBatch[j];
    }
  } else {
    const ev = evaluateTask(dataset, state.task, state.w);
    const g = ev.grad;

    if (state.kind === 'gd') {
      for (let j = 0; j < d; j++) wNext[j] = state.w[j] - state.lr * g[j];
    } else if (state.kind === 'armijo') {
      const gnorm2 = dot(g, g);
      if (gnorm2 > 1e-28) {
        let eta = state.lr;
        let tries = 0;
        let candidate = wNext;
        // Dung sai làm tròn số thực: khi đã sát đáy, mức giảm Armijo đòi hỏi nhỏ hơn độ chính xác
        // của float64, nên nếu không có dung sai thì mỗi bước sẽ thử vô ích hàng chục lần.
        const roundTol = 1e-12 * Math.max(1, Math.abs(ev.loss));
        while (tries < 60) {
          tries += 1;
          candidate = state.w.map((wj, j) => wj - eta * g[j]);
          const fCand = evaluateLossOnly(dataset, state.task, candidate);
          if (
            Number.isFinite(fCand) &&
            fCand <= ev.loss - state.armijoC * eta * gnorm2 + roundTol
          ) {
            break;
          }
          eta *= state.armijoBeta;
          if (eta < 1e-16) break;
        }
        wNext = candidate;
        lineTriesAdded = tries;
      }
    } else if (state.kind === 'momentum') {
      for (let j = 0; j < d; j++) {
        vNext[j] = state.beta1 * state.v[j] + g[j];
        wNext[j] = state.w[j] - state.lr * vNext[j];
      }
    } else if (state.kind === 'adam') {
      const b1Pow = Math.pow(state.beta1, tNext);
      const b2Pow = Math.pow(state.beta2, tNext);
      for (let j = 0; j < d; j++) {
        mNext[j] = state.beta1 * state.m[j] + (1 - state.beta1) * g[j];
        vNext[j] = state.beta2 * state.v[j] + (1 - state.beta2) * g[j] * g[j];
        const mHat = mNext[j] / (1 - b1Pow);
        const vHat = vNext[j] / (1 - b2Pow);
        wNext[j] = state.w[j] - (state.lr * mHat) / (Math.sqrt(vHat) + state.eps);
      }
    } else if (state.kind === 'newton') {
      const delta = solveLinearSystem(ev.hessian, g);
      if (!delta.every(Number.isFinite)) {
        return {
          ...state,
          t: tNext,
          loss: Infinity,
          gradNorm: Infinity,
          distToOpt: Infinity,
          gradEvals: state.gradEvals + gradEvalsAdded,
          diverged: true,
        };
      }
      for (let j = 0; j < d; j++) wNext[j] = state.w[j] - delta[j];
    }
  }

  const hasBadWeight = wNext.some((v) => !Number.isFinite(v) || Math.abs(v) > 1e100);
  if (hasBadWeight) {
    return {
      ...state,
      t: tNext,
      w: wNext,
      m: mNext,
      v: vNext,
      rngState: rngNext,
      loss: Infinity,
      gradNorm: Infinity,
      distToOpt: Infinity,
      gradEvals: state.gradEvals + gradEvalsAdded,
      lineSearchTries: state.lineSearchTries + lineTriesAdded,
      diverged: true,
    };
  }

  const evNext = evaluateTask(dataset, state.task, wNext);
  if (!Number.isFinite(evNext.loss) || evNext.loss > 1e150) {
    return {
      ...state,
      t: tNext,
      w: wNext,
      m: mNext,
      v: vNext,
      rngState: rngNext,
      loss: Infinity,
      gradNorm: Infinity,
      distToOpt: Infinity,
      gradEvals: state.gradEvals + gradEvalsAdded,
      lineSearchTries: state.lineSearchTries + lineTriesAdded,
      diverged: true,
    };
  }

  const { wOpt } = getTaskOptimum(dataset, state.task);
  const distToOpt = norm2(wNext.map((v, i) => v - wOpt[i]));

  return {
    ...state,
    t: tNext,
    w: wNext,
    m: mNext,
    v: vNext,
    rngState: rngNext,
    loss: evNext.loss,
    gradNorm: evNext.gradNorm,
    distToOpt,
    gradEvals: state.gradEvals + gradEvalsAdded,
    lineSearchTries: state.lineSearchTries + lineTriesAdded,
    diverged: false,
  };
}

export function runOptimizer(
  dataset: M3Dataset,
  task: M3TaskKind,
  kind: M3OptimizerKind,
  config: OptimizerConfig = {},
): OptimizerRunResult {
  const steps = Math.max(1, Math.round(config.steps ?? 100));
  const { lossOpt } = getTaskOptimum(dataset, task);
  let state = initOptimizerState(dataset, task, kind, config);

  const lossHistory: number[] = [state.loss];
  const gradNormHistory: number[] = [state.gradNorm];
  const distToOptHistory: number[] = [state.distToOpt];
  const trajectory: [number, number][] = [[state.w[0], state.w[1]]];
  const statesSample: { step: number; loss: number; gradNorm: number; distToOpt: number }[] = [
    { step: 0, loss: state.loss, gradNorm: state.gradNorm, distToOpt: state.distToOpt },
  ];

  let stepsTo1Pct: number | null = state.loss <= lossOpt * 1.01 ? 0 : null;
  let gradEvalsTo1Pct: number | null = stepsTo1Pct === 0 ? 0 : null;

  for (let s = 1; s <= steps; s++) {
    state = stepOptimizer(state, dataset);
    lossHistory.push(state.loss);
    gradNormHistory.push(state.gradNorm);
    distToOptHistory.push(state.distToOpt);
    trajectory.push([state.w[0], state.w[1]]);
    if (s <= 10 || s === steps) {
      statesSample.push({
        step: s,
        loss: state.loss,
        gradNorm: state.gradNorm,
        distToOpt: state.distToOpt,
      });
    }
    if (stepsTo1Pct === null && Number.isFinite(state.loss) && state.loss <= lossOpt * 1.01) {
      stepsTo1Pct = s;
      gradEvalsTo1Pct = state.gradEvals;
    }
  }

  let status: 'converged' | 'slow' | 'diverged';
  if (
    state.diverged ||
    !Number.isFinite(state.loss) ||
    state.loss > lossHistory[0] * 1.5
  ) {
    status = 'diverged';
  } else if (stepsTo1Pct !== null) {
    status = 'converged';
  } else {
    status = 'slow';
  }

  return {
    kind,
    task,
    lr: state.lr,
    steps,
    batchSize: state.batchSize,
    lossHistory,
    gradNormHistory,
    distToOptHistory,
    trajectory,
    finalW: state.w,
    finalLoss: state.loss,
    finalGradNorm: state.gradNorm,
    totalGradEvals: state.gradEvals,
    totalLineSearchTries: state.lineSearchTries,
    stepsTo1Pct,
    gradEvalsTo1Pct,
    status,
    statesSample,
  };
}

function interpolateSegment(
  xA: number,
  yA: number,
  vA: number,
  xB: number,
  yB: number,
  vB: number,
  level: number,
): [number, number] {
  const denom = vB - vA;
  const t = Math.abs(denom) < 1e-18 ? 0.5 : (level - vA) / denom;
  const clamped = Math.max(0, Math.min(1, t));
  return [xA + clamped * (xB - xA), yA + clamped * (yB - yA)];
}

/**
 * Computes a 2D loss slice over (w[0], w[1]) holding w[2], w[3] at the optimal reference.
 */
export function computeLossSurface2D(
  dataset: M3Dataset,
  task: M3TaskKind,
  trajectories: [number, number][][] = [],
  gridSize = 40,
): LossSurface2D {
  const { wOpt } = getTaskOptimum(dataset, task);
  const clampedGrid = Math.max(12, Math.min(60, gridSize));

  let minX = Math.min(0, wOpt[0]);
  let maxX = Math.max(0, wOpt[0]);
  let minY = Math.min(0, wOpt[1]);
  let maxY = Math.max(0, wOpt[1]);

  const maxSpan = Math.max(
    Math.abs(wOpt[0]) + 1,
    Math.abs(wOpt[1]) + 1,
    dataset.standardized ? 8 : 3,
  );
  const clipBoundX = Math.max(10, Math.abs(wOpt[0]) * 4 + maxSpan);
  const clipBoundY = Math.max(10, Math.abs(wOpt[1]) * 4 + maxSpan);

  for (const traj of trajectories) {
    for (const [x, y] of traj) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      if (Math.abs(x - wOpt[0]) > clipBoundX || Math.abs(y - wOpt[1]) > clipBoundY) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }

  const spanX = Math.max(maxX - minX, dataset.standardized ? 4 : 0.6);
  const spanY = Math.max(maxY - minY, dataset.standardized ? 4 : 0.04);
  const padX = spanX * 0.28;
  const padY = spanY * 0.28;
  const xMin = minX - padX;
  const xMax = maxX + padX;
  const yMin = minY - padY;
  const yMax = maxY + padY;

  const xs = Array.from(
    { length: clampedGrid },
    (_, c) => xMin + (c / (clampedGrid - 1)) * (xMax - xMin),
  );
  const ys = Array.from(
    { length: clampedGrid },
    (_, r) => yMin + (r / (clampedGrid - 1)) * (yMax - yMin),
  );

  const wWork = wOpt.slice();
  const grid: number[][] = [];
  let minLoss = Infinity;
  let maxLoss = -Infinity;

  for (let r = 0; r < clampedGrid; r++) {
    const rowVals: number[] = [];
    wWork[1] = ys[r];
    for (let c = 0; c < clampedGrid; c++) {
      wWork[0] = xs[c];
      const val = evaluateLossOnly(dataset, task, wWork);
      rowVals.push(val);
      if (val < minLoss) minLoss = val;
      if (val > maxLoss) maxLoss = val;
    }
    grid.push(rowVals);
  }

  const levels: number[] = [];
  const numLevels = 10;
  const range = Math.max(maxLoss - minLoss, 1e-6);
  for (let k = 1; k <= numLevels; k++) {
    const frac = k / (numLevels + 1);
    // Log-like spacing emphasizes elliptical rings near the optimum
    const lvl = minLoss + range * Math.pow(frac, 2.2);
    levels.push(lvl);
  }

  const segments: ContourSegment[] = [];
  for (let lIdx = 0; lIdx < levels.length; lIdx++) {
    const level = levels[lIdx];
    for (let r = 0; r < clampedGrid - 1; r++) {
      const y0 = ys[r];
      const y1 = ys[r + 1];
      for (let c = 0; c < clampedGrid - 1; c++) {
        const x0 = xs[c];
        const x1 = xs[c + 1];
        const v00 = grid[r][c];
        const v10 = grid[r][c + 1];
        const v11 = grid[r + 1][c + 1];
        const v01 = grid[r + 1][c];

        const pts: [number, number][] = [];
        if ((v00 >= level) !== (v10 >= level)) {
          pts.push(interpolateSegment(x0, y0, v00, x1, y0, v10, level));
        }
        if ((v10 >= level) !== (v11 >= level)) {
          pts.push(interpolateSegment(x1, y0, v10, x1, y1, v11, level));
        }
        if ((v11 >= level) !== (v01 >= level)) {
          pts.push(interpolateSegment(x1, y1, v11, x0, y1, v01, level));
        }
        if ((v01 >= level) !== (v00 >= level)) {
          pts.push(interpolateSegment(x0, y1, v01, x0, y0, v00, level));
        }

        if (pts.length === 2) {
          segments.push({
            x1: pts[0][0],
            y1: pts[0][1],
            x2: pts[1][0],
            y2: pts[1][1],
            levelIdx: lIdx,
          });
        } else if (pts.length === 4) {
          segments.push(
            { x1: pts[0][0], y1: pts[0][1], x2: pts[1][0], y2: pts[1][1], levelIdx: lIdx },
            { x1: pts[2][0], y1: pts[2][1], x2: pts[3][0], y2: pts[3][1], levelIdx: lIdx },
          );
        }
      }
    }
  }

  return {
    gridSize: clampedGrid,
    xMin,
    xMax,
    yMin,
    yMax,
    xs,
    ys,
    grid,
    minLoss,
    maxLoss,
    levels,
    segments,
  };
}
