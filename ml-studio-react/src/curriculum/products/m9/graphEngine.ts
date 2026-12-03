import { gauss, rng, shuffled } from './paperGraph.ts';

export const DEFAULT_M9_SEED = 42;

export type EdgeList = readonly [number, number][];

function dot(a: readonly number[], b: readonly number[]): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

function norm2(a: readonly number[]): number {
  return Math.sqrt(dot(a, a));
}

export function cosineSim(a: readonly number[], b: readonly number[]): number {
  const denom = norm2(a) * norm2(b);
  if (denom <= 1e-12) return 0;
  return dot(a, b) / denom;
}

function centerColumns(H: readonly (readonly number[])[]): number[][] {
  const n = H.length;
  const d = H[0]?.length ?? 0;
  const mean = new Array(d).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < d; j++) mean[j] += H[i][j] / n;
  }
  return H.map((row) => row.map((v, j) => v - mean[j]));
}

function buildAdjacencyLists(n: number, edges: EdgeList): number[][] {
  const adj: number[][] = Array.from({ length: n }, () => []);
  for (const [u, v] of edges) {
    adj[u].push(v);
    adj[v].push(u);
  }
  return adj;
}

export function buildAdjacencyMatrix(n: number, edges: EdgeList): number[][] {
  const A = Array.from({ length: n }, () => new Array(n).fill(0));
  for (const [u, v] of edges) {
    A[u][v] = 1;
    A[v][u] = 1;
  }
  return A;
}

// =====================================================================
// u1: Laplacian chuẩn hóa, trị riêng (Jacobi), Dirichlet, phân cụm phổ
// =====================================================================

export function buildNormalizedLaplacian(n: number, edges: EdgeList): number[][] {
  const A = buildAdjacencyMatrix(n, edges);
  const deg = new Array(n).fill(0);
  for (const [u, v] of edges) {
    deg[u]++;
    deg[v]++;
  }
  const dInvSqrt = deg.map((d) => (d > 0 ? 1 / Math.sqrt(d) : 0));
  const L: number[][] = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    L[i][i] = 1;
    for (let j = i + 1; j < n; j++) {
      if (A[i][j] > 0) {
        const val = -dInvSqrt[i] * dInvSqrt[j];
        L[i][j] = val;
        L[j][i] = val;
      }
    }
  }
  return L;
}

export interface EigenDecomp {
  values: number[];
  vectors: number[][]; // vectors[k][i] = phần tử thứ i của vector riêng thứ k
}

/**
 * Phân rã trị riêng ma trận đối xứng N×N bằng phép quay Jacobi tuần hoàn.
 * Với N=60, 50 sweep hội tụ dưới sai số 1e-10 trong ~15 ms.
 */
export function jacobiEigenSymmetric(
  M: readonly (readonly number[])[],
  maxSweeps = 50,
  tol = 1e-10,
): EigenDecomp {
  const n = M.length;
  const a = M.map((row) => Float64Array.from(row));
  const V = Array.from({ length: n }, (_, i) => {
    const col = new Float64Array(n);
    col[i] = 1;
    return col;
  });

  for (let sweep = 0; sweep < maxSweeps; sweep++) {
    let maxOff = 0;
    for (let p = 0; p < n - 1; p++) {
      for (let q = p + 1; q < n; q++) {
        const apq = a[p][q];
        const absApq = Math.abs(apq);
        if (absApq > maxOff) maxOff = absApq;
        if (absApq < tol) continue;

        const app = a[p][p];
        const aqq = a[q][q];
        const tau = (aqq - app) / (2 * apq);
        const t =
          tau >= 0
            ? 1 / (tau + Math.sqrt(1 + tau * tau))
            : -1 / (-tau + Math.sqrt(1 + tau * tau));
        const c = 1 / Math.sqrt(1 + t * t);
        const s = t * c;

        a[p][p] = app - t * apq;
        a[q][q] = aqq + t * apq;
        a[p][q] = 0;
        a[q][p] = 0;

        for (let k = 0; k < n; k++) {
          if (k !== p && k !== q) {
            const akp = a[k][p];
            const akq = a[k][q];
            const nkp = c * akp - s * akq;
            const nkq = s * akp + c * akq;
            a[k][p] = nkp;
            a[p][k] = nkp;
            a[k][q] = nkq;
            a[q][k] = nkq;
          }
          const vkp = V[k][p];
          const vkq = V[k][q];
          V[k][p] = c * vkp - s * vkq;
          V[k][q] = s * vkp + c * vkq;
        }
      }
    }
    if (maxOff < tol) break;
  }

  const order = Array.from({ length: n }, (_, i) => i).sort(
    (i, j) => a[i][i] - a[j][j],
  );
  const values = order.map((idx) => (Math.abs(a[idx][idx]) < 1e-12 ? 0 : a[idx][idx]));
  const vectors = order.map((idx) => Array.from({ length: n }, (_, r) => V[r][idx]));
  return { values, vectors };
}

export function oneHotLabels(topics: readonly number[], numClasses = 3): number[][] {
  return topics.map((t) =>
    Array.from({ length: numClasses }, (_, c) => (c === t ? 1 : 0)),
  );
}

export function dirichletEnergy(edges: EdgeList, Y: readonly (readonly number[])[]): number {
  let sum = 0;
  for (const [u, v] of edges) {
    const yu = Y[u];
    const yv = Y[v];
    for (let d = 0; d < yu.length; d++) {
      const diff = yu[d] - yv[d];
      sum += diff * diff;
    }
  }
  return 0.5 * sum;
}

export interface SpectralClusterResult {
  clusterAssignments: number[];
  mappedTopics: number[];
  accuracy: number;
}

export function spectralClustering3(
  eig: EigenDecomp,
  trueTopics: readonly number[],
): SpectralClusterResult {
  const n = trueTopics.length;
  const U3: number[][] = Array.from({ length: n }, (_, i) => {
    const v = [eig.vectors[0][i], eig.vectors[1][i], eig.vectors[2][i]];
    const nm = norm2(v);
    return nm > 1e-12 ? v.map((x) => x / nm) : [0, 0, 0];
  });

  // Khởi tạo k-means điểm xa nhất bắt đầu từ nút 0
  const centers: number[][] = [U3[0].slice()];
  for (let k = 1; k < 3; k++) {
    let bestIdx = 0;
    let bestDist = -1;
    for (let i = 0; i < n; i++) {
      let minDist = Infinity;
      for (const c of centers) {
        const d =
          (U3[i][0] - c[0]) ** 2 + (U3[i][1] - c[1]) ** 2 + (U3[i][2] - c[2]) ** 2;
        if (d < minDist) minDist = d;
      }
      if (minDist > bestDist) {
        bestDist = minDist;
        bestIdx = i;
      }
    }
    centers.push(U3[bestIdx].slice());
  }

  const assign = new Array(n).fill(0);
  for (let iter = 0; iter < 50; iter++) {
    let changed = false;
    for (let i = 0; i < n; i++) {
      let bestK = 0;
      let bestD = Infinity;
      for (let k = 0; k < 3; k++) {
        const d =
          (U3[i][0] - centers[k][0]) ** 2 +
          (U3[i][1] - centers[k][1]) ** 2 +
          (U3[i][2] - centers[k][2]) ** 2;
        if (d < bestD) {
          bestD = d;
          bestK = k;
        }
      }
      if (assign[i] !== bestK) {
        assign[i] = bestK;
        changed = true;
      }
    }
    if (!changed) break;
    for (let k = 0; k < 3; k++) {
      const sum = [0, 0, 0];
      let cnt = 0;
      for (let i = 0; i < n; i++) {
        if (assign[i] === k) {
          sum[0] += U3[i][0];
          sum[1] += U3[i][1];
          sum[2] += U3[i][2];
          cnt++;
        }
      }
      if (cnt > 0) {
        centers[k] = [sum[0] / cnt, sum[1] / cnt, sum[2] / cnt];
      }
    }
  }

  const perms = [
    [0, 1, 2],
    [0, 2, 1],
    [1, 0, 2],
    [1, 2, 0],
    [2, 0, 1],
    [2, 1, 0],
  ];
  let bestPerm = perms[0];
  let bestCorrect = -1;
  for (const p of perms) {
    let ok = 0;
    for (let i = 0; i < n; i++) {
      if (p[assign[i]] === trueTopics[i]) ok++;
    }
    if (ok > bestCorrect) {
      bestCorrect = ok;
      bestPerm = p;
    }
  }

  return {
    clusterAssignments: assign,
    mappedTopics: assign.map((c) => bestPerm[c]),
    accuracy: bestCorrect / n,
  };
}

export type PropagationMode = 'gcn_renorm' | 'mean' | 'unnormalized';

export function buildPropagationMatrix(
  n: number,
  edges: EdgeList,
  mode: PropagationMode,
): number[][] {
  const M = Array.from({ length: n }, () => new Array(n).fill(0));
  const degT = new Array(n).fill(1);
  for (const [u, v] of edges) {
    degT[u]++;
    degT[v]++;
  }
  if (mode === 'unnormalized') {
    for (let i = 0; i < n; i++) M[i][i] = 1;
    for (const [u, v] of edges) {
      M[u][v] = 1;
      M[v][u] = 1;
    }
    return M;
  }
  if (mode === 'mean') {
    for (let i = 0; i < n; i++) M[i][i] = 1 / degT[i];
    for (const [u, v] of edges) {
      M[u][v] = 1 / degT[u];
      M[v][u] = 1 / degT[v];
    }
    return M;
  }
  // gcn_renorm: D~^-1/2 (A + I) D~^-1/2
  const inv = degT.map((d) => 1 / Math.sqrt(d));
  for (let i = 0; i < n; i++) M[i][i] = inv[i] * inv[i];
  for (const [u, v] of edges) {
    const w = inv[u] * inv[v];
    M[u][v] = w;
    M[v][u] = w;
  }
  return M;
}

function matmulDense(A: readonly (readonly number[])[], B: readonly (readonly number[])[]): number[][] {
  const m = A.length;
  const k = A[0]?.length ?? 0;
  const n = B[0]?.length ?? 0;
  const out = Array.from({ length: m }, () => new Array(n).fill(0));
  for (let i = 0; i < m; i++) {
    const ai = A[i];
    const oi = out[i];
    for (let t = 0; t < k; t++) {
      const a = ai[t];
      if (a === 0) continue;
      const bt = B[t];
      for (let j = 0; j < n; j++) oi[j] += a * bt[j];
    }
  }
  return out;
}

function transposeDense(A: readonly (readonly number[])[]): number[][] {
  const m = A.length;
  const n = A[0]?.length ?? 0;
  const out = Array.from({ length: n }, () => new Array(m).fill(0));
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) out[j][i] = A[i][j];
  }
  return out;
}

function frobeniusNorm(H: readonly (readonly number[])[]): number {
  let s = 0;
  for (let i = 0; i < H.length; i++) {
    for (let j = 0; j < H[i].length; j++) s += H[i][j] * H[i][j];
  }
  return Math.sqrt(s);
}

export interface CentroidPredictionResult {
  preds: number[];
  probs: number[][];
  unlabeledAcc: number;
  labeledAcc: number;
  confusion: number[][];
}

export function nearestCentroidPredict(
  H: readonly (readonly number[])[],
  labeledMask: readonly boolean[],
  topics: readonly number[],
): CentroidPredictionResult {
  const n = H.length;
  const d = H[0]?.length ?? 0;
  const centroids = [new Array(d).fill(0), new Array(d).fill(0), new Array(d).fill(0)];
  const counts = [0, 0, 0];

  for (let i = 0; i < n; i++) {
    if (!labeledMask[i]) continue;
    const c = topics[i];
    counts[c]++;
    for (let j = 0; j < d; j++) centroids[c][j] += H[i][j];
  }
  for (let c = 0; c < 3; c++) {
    if (counts[c] > 0) {
      for (let j = 0; j < d; j++) centroids[c][j] /= counts[c];
    }
  }

  const preds = new Array(n).fill(0);
  const probs: number[][] = new Array(n);
  const confusion = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  let unOk = 0;
  let unTot = 0;
  let lbOk = 0;
  let lbTot = 0;

  for (let i = 0; i < n; i++) {
    const dists = [0, 0, 0];
    let bestC = 0;
    let bestD = Infinity;
    for (let c = 0; c < 3; c++) {
      let s = 0;
      for (let j = 0; j < d; j++) {
        const diff = H[i][j] - centroids[c][j];
        s += diff * diff;
      }
      dists[c] = Math.sqrt(s);
      if (dists[c] < bestD) {
        bestD = dists[c];
        bestC = c;
      }
    }
    preds[i] = bestC;
    const logits = dists.map((dist) => -dist * 4);
    const m = Math.max(...logits);
    const ex = logits.map((v) => Math.exp(v - m));
    const sm = ex.reduce((a, b) => a + b, 0);
    probs[i] = ex.map((v) => v / sm);

    if (labeledMask[i]) {
      lbTot++;
      if (bestC === topics[i]) lbOk++;
    } else {
      unTot++;
      if (bestC === topics[i]) unOk++;
      confusion[topics[i]][bestC]++;
    }
  }

  return {
    preds,
    probs,
    unlabeledAcc: unTot > 0 ? unOk / unTot : 0,
    labeledAcc: lbTot > 0 ? lbOk / lbTot : 0,
    confusion,
  };
}

export interface PropagationTrace {
  states: number[][][];
  normRatios: number[];
  accByLayer: number[];
  predictionsByLayer: CentroidPredictionResult[];
}

export function propagateFeatures(
  X: readonly (readonly number[])[],
  edges: EdgeList,
  layers: number,
  mode: PropagationMode,
  labeledMask: readonly boolean[],
  topics: readonly number[],
): PropagationTrace {
  const n = X.length;
  const P = buildPropagationMatrix(n, edges, mode);
  const states: number[][][] = [X.map((row) => [...row])];
  const baseNorm = Math.max(1e-12, frobeniusNorm(states[0]));
  const normRatios: number[] = [1];
  const p0 = nearestCentroidPredict(states[0], labeledMask, topics);
  const accByLayer: number[] = [p0.unlabeledAcc];
  const predictionsByLayer: CentroidPredictionResult[] = [p0];

  for (let l = 0; l < layers; l++) {
    const next = matmulDense(P, states[l]);
    states.push(next);
    normRatios.push(frobeniusNorm(next) / baseNorm);
    const pred = nearestCentroidPredict(next, labeledMask, topics);
    accByLayer.push(pred.unlabeledAcc);
    predictionsByLayer.push(pred);
  }

  return { states, normRatios, accByLayer, predictionsByLayer };
}

export interface GraphPoint {
  x: number;
  y: number;
}

/**
 * Bố cục 2D tất định từ 2 vector riêng Fiedler (v1, v2) + đẩy nhau để tránh chồng nút.
 */
export function computeGraphLayout(
  eig: EigenDecomp,
  edges: EdgeList,
  width = 640,
  height = 380,
): GraphPoint[] {
  const n = eig.vectors[0]?.length ?? 60;
  const v1 = eig.vectors[1] ?? new Array(n).fill(0);
  const v2 = eig.vectors[2] ?? new Array(n).fill(0);
  const padX = 40;
  const padY = 34;

  const min1 = Math.min(...v1);
  const max1 = Math.max(...v1);
  const min2 = Math.min(...v2);
  const max2 = Math.max(...v2);
  const r1 = max1 - min1 || 1;
  const r2 = max2 - min2 || 1;

  const pts: GraphPoint[] = Array.from({ length: n }, (_, i) => ({
    x: padX + ((v1[i] - min1) / r1) * (width - 2 * padX),
    y: padY + ((v2[i] - min2) / r2) * (height - 2 * padY),
  }));

  // Đẩy nhẹ các cặp nút quá gần nhau, giữ nút cô lập và mọi nút trong khung
  for (let step = 0; step < 36; step++) {
    const fx = new Array(n).fill(0);
    const fy = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const dx = pts[i].x - pts[j].x;
        const dy = pts[i].y - pts[j].y;
        const dist = Math.hypot(dx, dy) || 0.5;
        if (dist < 30) {
          const push = ((30 - dist) / 30) * 2.2;
          const ux = dx / dist;
          const uy = dy / dist;
          fx[i] += ux * push;
          fy[i] += uy * push;
          fx[j] -= ux * push;
          fy[j] -= uy * push;
        }
      }
    }
    for (const [u, v] of edges) {
      const dx = pts[v].x - pts[u].x;
      const dy = pts[v].y - pts[u].y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist > 85) {
        const pull = (dist - 85) * 0.012;
        const ux = dx / dist;
        const uy = dy / dist;
        fx[u] += ux * pull;
        fy[u] += uy * pull;
        fx[v] -= ux * pull;
        fy[v] -= uy * pull;
      }
    }
    for (let i = 0; i < n; i++) {
      pts[i].x = Math.max(padX, Math.min(width - padX, pts[i].x + fx[i]));
      pts[i].y = Math.max(padY, Math.min(height - padY, pts[i].y + fy[i]));
    }
  }
  return pts;
}

// =====================================================================
// u2: Truyền thông điệp MPNN (tách nhánh tự thân) & Đẳng biến hoán vị
// =====================================================================

export function mpnnSelfMeanPropagate(
  X: readonly (readonly number[])[],
  edges: EdgeList,
  layers: number,
  selfWeight = 0.5,
): number[][][] {
  const n = X.length;
  const d = X[0]?.length ?? 0;
  const adj = buildAdjacencyLists(n, edges);
  const states: number[][][] = [X.map((row) => [...row])];

  for (let l = 0; l < layers; l++) {
    const prev = states[l];
    const next = prev.map((row, i) => {
      const nbs = adj[i];
      if (nbs.length === 0) return [...row]; // nút cô lập bậc 0: an toàn, không chia cho 0
      const mean = new Array(d).fill(0);
      for (const j of nbs) {
        for (let k = 0; k < d; k++) mean[k] += prev[j][k] / nbs.length;
      }
      return row.map((v, k) => selfWeight * v + (1 - selfWeight) * mean[k]);
    });
    states.push(next);
  }
  return states;
}

export function orderDependentPropagate(
  X: readonly (readonly number[])[],
  edges: EdgeList,
  layers: number,
): number[][][] {
  const n = X.length;
  const adj = buildAdjacencyLists(n, edges);
  const minNb = adj.map((nbs) => (nbs.length > 0 ? Math.min(...nbs) : -1));
  const states: number[][][] = [X.map((row) => [...row])];

  for (let l = 0; l < layers; l++) {
    const prev = states[l];
    const next = prev.map((row, i) => {
      const target = minNb[i];
      if (target < 0) return [...row];
      return row.map((v, k) => 0.5 * v + 0.5 * prev[target][k]);
    });
    states.push(next);
  }
  return states;
}

export interface EquivarianceCheckResult {
  perm: number[];
  meanChangedCount: number;
  orderChangedCount: number;
  meanAccOriginal: number;
  meanAccPermuted: number;
  orderAccOriginal: number;
  orderAccPermuted: number;
}

export function checkPermutationEquivariance(
  X: readonly (readonly number[])[],
  edges: EdgeList,
  labeledMask: readonly boolean[],
  topics: readonly number[],
  layers = 2,
  permSeed = 17,
): EquivarianceCheckResult {
  const n = X.length;
  const perm = shuffled(
    Array.from({ length: n }, (_, i) => i),
    permSeed,
  );
  // invPerm[oldIdx] = newIdx
  const invPerm = new Array(n).fill(0);
  for (let newIdx = 0; newIdx < n; newIdx++) invPerm[perm[newIdx]] = newIdx;

  const Xp = perm.map((oldIdx) => [...X[oldIdx]]);
  const labeledP = perm.map((oldIdx) => labeledMask[oldIdx]);
  const topicsP = perm.map((oldIdx) => topics[oldIdx]);
  const edgesP: [number, number][] = edges.map(([u, v]) => [invPerm[u], invPerm[v]]);

  const meanOrigH = mpnnSelfMeanPropagate(X, edges, layers)[layers];
  const meanPermH = mpnnSelfMeanPropagate(Xp, edgesP, layers)[layers];
  const meanPredOrig = nearestCentroidPredict(meanOrigH, labeledMask, topics);
  const meanPredPerm = nearestCentroidPredict(meanPermH, labeledP, topicsP);

  const ordOrigH = orderDependentPropagate(X, edges, layers)[layers];
  const ordPermH = orderDependentPropagate(Xp, edgesP, layers)[layers];
  const ordPredOrig = nearestCentroidPredict(ordOrigH, labeledMask, topics);
  const ordPredPerm = nearestCentroidPredict(ordPermH, labeledP, topicsP);

  let meanChangedCount = 0;
  let orderChangedCount = 0;
  for (let oldIdx = 0; oldIdx < n; oldIdx++) {
    const newIdx = invPerm[oldIdx];
    if (meanPredOrig.preds[oldIdx] !== meanPredPerm.preds[newIdx]) meanChangedCount++;
    if (ordPredOrig.preds[oldIdx] !== ordPredPerm.preds[newIdx]) orderChangedCount++;
  }

  return {
    perm,
    meanChangedCount,
    orderChangedCount,
    meanAccOriginal: meanPredOrig.unlabeledAcc,
    meanAccPermuted: meanPredPerm.unlabeledAcc,
    orderAccOriginal: ordPredOrig.unlabeledAcc,
    orderAccPermuted: ordPredPerm.unlabeledAcc,
  };
}

// =====================================================================
// u3: GCN 2 tầng, MLP không đồ thị, & Attention 1 đầu có/không mặt nạ
// =====================================================================

export interface GcnTrainOptions {
  seed?: number;
  hiddenDim?: number;
  lr?: number;
  weightDecay?: number;
  steps?: number;
  useGraph?: boolean;
}

export interface GcnTrainResult {
  probs: number[][];
  preds: number[];
  unlabeledAcc: number;
  labeledAcc: number;
  confusion: number[][];
  finalLoss: number;
}

export function trainGcn2Layer(
  X: readonly (readonly number[])[],
  edges: EdgeList,
  labeledMask: readonly boolean[],
  topics: readonly number[],
  opts: GcnTrainOptions = {},
): GcnTrainResult {
  const seed = opts.seed ?? DEFAULT_M9_SEED;
  const hiddenDim = opts.hiddenDim ?? 16;
  const lr = opts.lr ?? 0.2;
  const wd = opts.weightDecay ?? 5e-4;
  const steps = opts.steps ?? 300;
  const useGraph = opts.useGraph ?? true;

  const n = X.length;
  const d = X[0]?.length ?? 8;
  const C = 3;

  const Ahat = useGraph
    ? buildPropagationMatrix(n, edges, 'gcn_renorm')
    : Array.from({ length: n }, (_, i) =>
        Array.from({ length: n }, (__, j) => (i === j ? 1 : 0)),
      );
  const AX = matmulDense(Ahat, X);

  const r = rng(seed);
  const s1 = Math.sqrt(2 / d);
  const s2 = Math.sqrt(2 / hiddenDim);
  const W1 = Array.from({ length: d }, () =>
    Array.from({ length: hiddenDim }, () => gauss(r) * s1),
  );
  const W2 = Array.from({ length: hiddenDim }, () =>
    Array.from({ length: C }, () => gauss(r) * s2),
  );

  const trainIdx: number[] = [];
  for (let i = 0; i < n; i++) if (labeledMask[i]) trainIdx.push(i);
  const nTrain = Math.max(1, trainIdx.length);

  let probs: number[][] = Array.from({ length: n }, () => [1 / 3, 1 / 3, 1 / 3]);
  let finalLoss = 0;

  for (let step = 0; step < steps; step++) {
    const Z1 = matmulDense(AX, W1);
    const H1 = Z1.map((row) => row.map((v) => (v > 0 ? v : 0)));
    const AH1 = matmulDense(Ahat, H1);
    const logits = matmulDense(AH1, W2);

    probs = logits.map((row) => {
      const m = Math.max(row[0], row[1], row[2]);
      const e0 = Math.exp(row[0] - m);
      const e1 = Math.exp(row[1] - m);
      const e2 = Math.exp(row[2] - m);
      const sm = e0 + e1 + e2;
      return [e0 / sm, e1 / sm, e2 / sm];
    });

    const dLogits = Array.from({ length: n }, () => [0, 0, 0]);
    let ce = 0;
    for (const i of trainIdx) {
      const y = topics[i];
      ce -= Math.log(Math.max(1e-12, probs[i][y]));
      for (let c = 0; c < C; c++) {
        dLogits[i][c] = (probs[i][c] - (c === y ? 1 : 0)) / nTrain;
      }
    }
    finalLoss = ce / nTrain;

    const dW2 = matmulDense(transposeDense(AH1), dLogits);
    const dAH1 = matmulDense(dLogits, transposeDense(W2));
    const dH1 = matmulDense(Ahat, dAH1); // Ahat đối xứng
    const dZ1 = dH1.map((row, i) => row.map((v, j) => (Z1[i][j] > 0 ? v : 0)));
    const dW1 = matmulDense(transposeDense(AX), dZ1);

    for (let i = 0; i < d; i++) {
      for (let j = 0; j < hiddenDim; j++) {
        W1[i][j] -= lr * (dW1[i][j] + wd * W1[i][j]);
      }
    }
    for (let i = 0; i < hiddenDim; i++) {
      for (let j = 0; j < C; j++) {
        W2[i][j] -= lr * (dW2[i][j] + wd * W2[i][j]);
      }
    }
  }

  const preds = new Array(n).fill(0);
  const confusion = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  let unOk = 0;
  let unTot = 0;
  let lbOk = 0;
  let lbTot = 0;
  for (let i = 0; i < n; i++) {
    const p = probs[i];
    const pred = p[0] >= p[1] && p[0] >= p[2] ? 0 : p[1] >= p[2] ? 1 : 2;
    preds[i] = pred;
    if (labeledMask[i]) {
      lbTot++;
      if (pred === topics[i]) lbOk++;
    } else {
      unTot++;
      if (pred === topics[i]) unOk++;
      confusion[topics[i]][pred]++;
    }
  }

  return {
    probs,
    preds,
    unlabeledAcc: unTot > 0 ? unOk / unTot : 0,
    labeledAcc: lbTot > 0 ? lbOk / lbTot : 0,
    confusion,
    finalLoss,
  };
}

export interface AttentionAnalysis {
  weights: number[][];
  avgSameWeight: number;
  avgCrossWeight: number;
  gcnAvgSameWeight: number;
  gcnAvgCrossWeight: number;
  outOfNeighborShare: number;
  masked: boolean;
}

export function computeMaskedAttention(
  X: readonly (readonly number[])[],
  edges: EdgeList,
  topics: readonly number[],
  opts: { tau?: number; masked?: boolean } = {},
): AttentionAnalysis {
  const n = X.length;
  const tau = opts.tau ?? 0.2;
  const masked = opts.masked ?? true;

  const Ahat = buildPropagationMatrix(n, edges, 'gcn_renorm');
  const H2 = matmulDense(Ahat, matmulDense(Ahat, X));
  const Z = centerColumns(H2);

  const neighborMask = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (__, j) => i === j),
  );
  for (const [u, v] of edges) {
    neighborMask[u][v] = true;
    neighborMask[v][u] = true;
  }

  const weights = Array.from({ length: n }, () => new Array(n).fill(0));
  let sameSum = 0;
  let sameCnt = 0;
  let crossSum = 0;
  let crossCnt = 0;
  let gcnSameSum = 0;
  let gcnCrossSum = 0;
  let outOfNeighborTotal = 0;

  for (let i = 0; i < n; i++) {
    const activeCols: number[] = [];
    for (let j = 0; j < n; j++) {
      if (!masked || neighborMask[i][j]) activeCols.push(j);
    }
    const logits = activeCols.map((j) => cosineSim(Z[i], Z[j]) / tau);
    const maxL = Math.max(...logits);
    const ex = logits.map((v) => Math.exp(v - maxL));
    const sm = ex.reduce((a, b) => a + b, 0);

    for (let k = 0; k < activeCols.length; k++) {
      const j = activeCols[k];
      const w = ex[k] / sm;
      weights[i][j] = w;
      if (!neighborMask[i][j]) {
        outOfNeighborTotal += w;
      } else if (j !== i) {
        if (topics[i] === topics[j]) {
          sameSum += w;
          sameCnt++;
          gcnSameSum += Ahat[i][j];
        } else {
          crossSum += w;
          crossCnt++;
          gcnCrossSum += Ahat[i][j];
        }
      }
    }
  }

  return {
    weights,
    avgSameWeight: sameCnt > 0 ? sameSum / sameCnt : 0,
    avgCrossWeight: crossCnt > 0 ? crossSum / crossCnt : 0,
    gcnAvgSameWeight: sameCnt > 0 ? gcnSameSum / sameCnt : 0,
    gcnAvgCrossWeight: crossCnt > 0 ? gcnCrossSum / crossCnt : 0,
    outOfNeighborShare: outOfNeighborTotal / n,
    masked,
  };
}

export interface NoiseSweepPoint {
  noiseCount: number;
  gcnAcc: number;
  prop2Acc: number;
  attnSameWeight: number;
  attnCrossWeight: number;
}

export function evaluateNoiseSweep(
  X: readonly (readonly number[])[],
  baseEdges: EdgeList,
  noiseEdges: EdgeList,
  labeledMask: readonly boolean[],
  topics: readonly number[],
  seed = DEFAULT_M9_SEED,
  levels: readonly number[] = [0, 20, 40, 60],
): NoiseSweepPoint[] {
  return levels.map((cnt) => {
    const combined: [number, number][] = [...baseEdges, ...noiseEdges.slice(0, cnt)];
    const gcn = trainGcn2Layer(X, combined, labeledMask, topics, { seed, useGraph: true });
    const prop = propagateFeatures(X, combined, 2, 'gcn_renorm', labeledMask, topics);
    const attn = computeMaskedAttention(X, combined, topics, { masked: true });
    return {
      noiseCount: cnt,
      gcnAcc: gcn.unlabeledAcc,
      prop2Acc: prop.accByLayer[2],
      attnSameWeight: attn.avgSameWeight,
      attnCrossWeight: attn.avgCrossWeight,
    };
  });
}

// =====================================================================
// u4: Dự đoán liên kết (Link Prediction ROC-AUC) & Gợi ý trích dẫn
// =====================================================================

export interface LinkPairScore {
  u: number;
  v: number;
  isPositive: boolean;
  honestScore: number;
  leakyScore: number;
  rawScore: number;
}

export interface RocPoint {
  fpr: number;
  tpr: number;
}

export interface LinkPredictionEval {
  trainEdges: [number, number][];
  testPosEdges: [number, number][];
  testNegEdges: [number, number][];
  honestZ: number[][];
  leakyZ: number[][];
  aucHonest: number;
  aucLeaky: number;
  aucRaw: number;
  aucCommonNeighbors: number;
  rocHonest: RocPoint[];
  rocLeaky: RocPoint[];
  testPairs: LinkPairScore[];
}

export function computeMannWhitneyAuc(
  posScores: readonly number[],
  negScores: readonly number[],
): number {
  let wins = 0;
  for (const p of posScores) {
    for (const n of negScores) {
      if (p > n) wins += 1;
      else if (p === n) wins += 0.5;
    }
  }
  return posScores.length > 0 && negScores.length > 0
    ? wins / (posScores.length * negScores.length)
    : 0.5;
}

function buildRocCurve(posScores: readonly number[], negScores: readonly number[]): RocPoint[] {
  const all = [
    ...posScores.map((s) => ({ s, pos: true })),
    ...negScores.map((s) => ({ s, pos: false })),
  ].sort((a, b) => b.s - a.s);
  const P = Math.max(1, posScores.length);
  const N = Math.max(1, negScores.length);
  let tp = 0;
  let fp = 0;
  const pts: RocPoint[] = [{ fpr: 0, tpr: 0 }];
  for (const item of all) {
    if (item.pos) tp++;
    else fp++;
    pts.push({ fpr: fp / N, tpr: tp / P });
  }
  return pts;
}

export function evaluateLinkPrediction(
  X: readonly (readonly number[])[],
  edges: EdgeList,
  opts: { splitSeed?: number; testRatio?: number } = {},
): LinkPredictionEval {
  const splitSeed = opts.splitSeed ?? 4;
  const testRatio = opts.testRatio ?? 0.15;
  const n = X.length;

  // Fisher–Yates đúng theo rng(4)
  const r = rng(splitSeed);
  const shuf: [number, number][] = edges.map(([u, v]) => [u, v]);
  for (let i = shuf.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [shuf[i], shuf[j]] = [shuf[j], shuf[i]];
  }

  const nTest = Math.floor(shuf.length * testRatio);
  const testPosEdges = shuf.slice(0, nTest);
  const trainEdges = shuf.slice(nTest);

  const allEdgeSet = new Set(edges.map(([u, v]) => `${Math.min(u, v)},${Math.max(u, v)}`));
  const negSet = new Set<string>();
  const testNegEdges: [number, number][] = [];
  let guard = 0;
  while (testNegEdges.length < nTest && guard < 10000) {
    guard++;
    const i = Math.floor(r() * n);
    const j = Math.floor(r() * n);
    if (i === j) continue;
    const u = Math.min(i, j);
    const v = Math.max(i, j);
    const key = `${u},${v}`;
    if (allEdgeSet.has(key) || negSet.has(key)) continue;
    negSet.add(key);
    testNegEdges.push([u, v]);
  }

  const prop2Centered = (edgeSubset: EdgeList): number[][] => {
    const Ahat = buildPropagationMatrix(n, edgeSubset, 'gcn_renorm');
    const H2 = matmulDense(Ahat, matmulDense(Ahat, X));
    return centerColumns(H2);
  };

  const honestZ = prop2Centered(trainEdges);
  const leakyZ = prop2Centered(edges);
  const rawZ = centerColumns(X);

  const trainAdj = buildAdjacencyLists(n, trainEdges).map((lst) => new Set(lst));
  const commonNbCount = (u: number, v: number): number => {
    let c = 0;
    for (const w of trainAdj[u]) if (trainAdj[v].has(w)) c++;
    return c;
  };

  const posHonest = testPosEdges.map(([u, v]) => cosineSim(honestZ[u], honestZ[v]));
  const negHonest = testNegEdges.map(([u, v]) => cosineSim(honestZ[u], honestZ[v]));
  const posLeaky = testPosEdges.map(([u, v]) => cosineSim(leakyZ[u], leakyZ[v]));
  const negLeaky = testNegEdges.map(([u, v]) => cosineSim(leakyZ[u], leakyZ[v]));
  const posRaw = testPosEdges.map(([u, v]) => cosineSim(rawZ[u], rawZ[v]));
  const negRaw = testNegEdges.map(([u, v]) => cosineSim(rawZ[u], rawZ[v]));
  const posCN = testPosEdges.map(([u, v]) => commonNbCount(u, v));
  const negCN = testNegEdges.map(([u, v]) => commonNbCount(u, v));

  const testPairs: LinkPairScore[] = testPosEdges.map(([u, v], idx) => ({
    u,
    v,
    isPositive: true,
    honestScore: posHonest[idx],
    leakyScore: posLeaky[idx],
    rawScore: posRaw[idx],
  }));

  return {
    trainEdges,
    testPosEdges,
    testNegEdges,
    honestZ,
    leakyZ,
    aucHonest: computeMannWhitneyAuc(posHonest, negHonest),
    aucLeaky: computeMannWhitneyAuc(posLeaky, negLeaky),
    aucRaw: computeMannWhitneyAuc(posRaw, negRaw),
    aucCommonNeighbors: computeMannWhitneyAuc(posCN, negCN),
    rocHonest: buildRocCurve(posHonest, negHonest),
    rocLeaky: buildRocCurve(posLeaky, negLeaky),
    testPairs,
  };
}

export interface CitationSuggestion {
  targetId: number;
  score: number;
}

export function recommendCitationsForNode(
  nodeIdx: number,
  Z: readonly (readonly number[])[],
  edges: EdgeList,
  topK = 3,
): CitationSuggestion[] {
  const connected = new Set<number>([nodeIdx]);
  for (const [u, v] of edges) {
    if (u === nodeIdx) connected.add(v);
    if (v === nodeIdx) connected.add(u);
  }
  const cands: CitationSuggestion[] = [];
  for (let j = 0; j < Z.length; j++) {
    if (connected.has(j)) continue;
    cands.push({ targetId: j, score: cosineSim(Z[nodeIdx], Z[j]) });
  }
  cands.sort((a, b) => b.score - a.score);
  return cands.slice(0, topK);
}
