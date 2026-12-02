import {
  DEFAULT_M5_SEED,
  LOAN_FEATURES,
  gauss,
  loanToVector,
  rng,
  type LoanRecord,
} from './loanData.ts';

export type KnnMetric = 'raw' | 'zscore' | 'mahalanobis';
export type TreeCriterion = 'gini' | 'entropy';

export interface Standardizer {
  mean: number[];
  std: number[];
}

export function fitStandardizer(X: number[][]): Standardizer {
  const n = X.length;
  const d = X[0]?.length ?? 0;
  const mean = new Array<number>(d).fill(0);
  const std = new Array<number>(d).fill(1);
  if (n === 0 || d === 0) return { mean, std };

  for (let i = 0; i < n; i++) {
    for (let j = 0; j < d; j++) mean[j] += X[i][j];
  }
  for (let j = 0; j < d; j++) mean[j] /= n;

  const variance = new Array<number>(d).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < d; j++) {
      const diff = X[i][j] - mean[j];
      variance[j] += diff * diff;
    }
  }
  for (let j = 0; j < d; j++) {
    const sd = Math.sqrt(variance[j] / n);
    std[j] = sd > 1e-12 ? sd : 1;
  }
  return { mean, std };
}

export function transformVector(x: number[], std: Standardizer): number[] {
  return x.map((v, j) => (v - std.mean[j]) / std.std[j]);
}

export function transformStandardizer(X: number[][], std: Standardizer): number[][] {
  return X.map((row) => transformVector(row, std));
}

function invertMatrix(M: number[][]): number[][] {
  const n = M.length;
  const aug = M.map((row, i) => [
    ...row,
    ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
  ]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let pivotVal = Math.abs(aug[col][col]);
    for (let r = col + 1; r < n; r++) {
      const val = Math.abs(aug[r][col]);
      if (val > pivotVal) {
        pivotVal = val;
        pivotRow = r;
      }
    }
    if (pivotRow !== col) {
      const tmp = aug[col];
      aug[col] = aug[pivotRow];
      aug[pivotRow] = tmp;
    }
    const diag = Math.abs(aug[col][col]) > 1e-12 ? aug[col][col] : 1e-12;
    for (let j = 0; j < 2 * n; j++) aug[col][j] /= diag;

    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = aug[r][col];
      if (factor === 0) continue;
      for (let j = 0; j < 2 * n; j++) {
        aug[r][j] -= factor * aug[col][j];
      }
    }
  }
  return aug.map((row) => row.slice(n));
}

function covarianceMatrix(X: number[][], reg = 1e-6): number[][] {
  const n = X.length;
  const d = X[0]?.length ?? 0;
  const mean = new Array<number>(d).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < d; j++) mean[j] += X[i][j];
  }
  for (let j = 0; j < d; j++) mean[j] /= Math.max(1, n);

  const cov = Array.from({ length: d }, () => new Array<number>(d).fill(0));
  for (let i = 0; i < n; i++) {
    for (let a = 0; a < d; a++) {
      const da = X[i][a] - mean[a];
      for (let b = a; b < d; b++) {
        cov[a][b] += da * (X[i][b] - mean[b]);
      }
    }
  }
  const denom = Math.max(1, n - 1);
  for (let a = 0; a < d; a++) {
    for (let b = a; b < d; b++) {
      const v = cov[a][b] / denom;
      cov[a][b] = v;
      cov[b][a] = v;
    }
    cov[a][a] += reg;
  }
  return cov;
}

export function augmentWithNoise(
  trainX: number[][],
  testX: number[][],
  noiseDims: number,
  noiseSeed = DEFAULT_M5_SEED,
  queryX?: number[],
): {
  train: number[][];
  test: number[][];
  query?: number[];
} {
  if (noiseDims <= 0) {
    return {
      train: trainX.map((r) => [...r]),
      test: testX.map((r) => [...r]),
      query: queryX ? [...queryX] : undefined,
    };
  }
  const r = rng(noiseSeed);
  const appendNoise = (vec: number[]) => {
    const out = [...vec];
    for (let k = 0; k < noiseDims; k++) out.push(gauss(r));
    return out;
  };
  return {
    train: trainX.map(appendNoise),
    test: testX.map(appendNoise),
    query: queryX ? appendNoise(queryX) : undefined,
  };
}

export interface KnnNeighbor {
  index: number;
  id: number;
  distance: number;
  defaulted: 0 | 1;
  row: LoanRecord;
}

export interface KnnQueryResult {
  prob: number;
  pred: 0 | 1;
  neighbors: KnnNeighbor[];
  dominantFeatureShare: {
    incomeAndLoanShare: number;
  };
}

function buildKnnSpace(
  trainRows: LoanRecord[],
  evalRows: LoanRecord[],
  metric: KnnMetric,
  noiseDims: number,
  noiseSeed: number,
  queryVec?: number[],
) {
  const trainRaw = trainRows.map((r) => loanToVector(r));
  const evalRaw = evalRows.map((r) => loanToVector(r));

  let trainBase: number[][];
  let evalBase: number[][];
  let queryBase: number[] | undefined;

  if (metric === 'raw') {
    trainBase = trainRaw;
    evalBase = evalRaw;
    queryBase = queryVec;
  } else {
    const std = fitStandardizer(trainRaw);
    trainBase = transformStandardizer(trainRaw, std);
    evalBase = transformStandardizer(evalRaw, std);
    queryBase = queryVec ? transformVector(queryVec, std) : undefined;
  }

  const aug = augmentWithNoise(trainBase, evalBase, noiseDims, noiseSeed, queryBase);
  let invCov: number[][] | null = null;
  if (metric === 'mahalanobis') {
    const cov = covarianceMatrix(aug.train, 1e-5);
    invCov = invertMatrix(cov);
  }
  return { ...aug, invCov };
}

function knnDistance(
  a: number[],
  b: number[],
  invCov: number[][] | null,
): number {
  const d = a.length;
  if (!invCov) {
    let s = 0;
    for (let j = 0; j < d; j++) {
      const diff = a[j] - b[j];
      s += diff * diff;
    }
    return Math.sqrt(s);
  }
  const diff = new Array<number>(d);
  for (let j = 0; j < d; j++) diff[j] = a[j] - b[j];
  let quad = 0;
  for (let i = 0; i < d; i++) {
    let rowSum = 0;
    const invRow = invCov[i];
    for (let j = 0; j < d; j++) rowSum += invRow[j] * diff[j];
    quad += diff[i] * rowSum;
  }
  return Math.sqrt(Math.max(0, quad));
}

export function predictKnnQuery(
  trainRows: LoanRecord[],
  queryRow: Omit<LoanRecord, 'id' | 'defaulted'>,
  opts: { k: number; metric: KnnMetric; noiseDims?: number; noiseSeed?: number },
): KnnQueryResult {
  const noiseDims = opts.noiseDims ?? 0;
  const noiseSeed = opts.noiseSeed ?? DEFAULT_M5_SEED;
  const qVec = loanToVector(queryRow);
  const space = buildKnnSpace(trainRows, [], opts.metric, noiseDims, noiseSeed, qVec);
  const q = space.query!;

  const dists = space.train.map((tr, idx) => ({
    index: idx,
    distance: knnDistance(q, tr, space.invCov),
  }));
  dists.sort((a, b) => a.distance - b.distance);

  const k = Math.max(1, Math.min(opts.k, dists.length));
  const neighbors: KnnNeighbor[] = dists.slice(0, k).map((item) => ({
    index: item.index,
    id: trainRows[item.index].id,
    distance: item.distance,
    defaulted: trainRows[item.index].defaulted,
    row: trainRows[item.index],
  }));

  const pos = neighbors.reduce((s, nb) => s + nb.defaulted, 0);
  const prob = pos / k;

  // Đo tỷ trọng đóng góp bình phương của 2 cột tiền (income, loan) ở khoảng cách tới hàng xóm gần nhất
  let moneySq = 0;
  let totalSq = 0;
  const nearest = space.train[dists[0].index];
  for (let j = 0; j < q.length; j++) {
    const sq = (q[j] - nearest[j]) ** 2;
    totalSq += sq;
    if (j === 0 || j === 4) moneySq += sq;
  }

  return {
    prob,
    pred: prob >= 0.5 ? 1 : 0,
    neighbors,
    dominantFeatureShare: {
      incomeAndLoanShare: totalSq > 0 ? moneySq / totalSq : 0,
    },
  };
}

export function evaluateKnn(
  trainRows: LoanRecord[],
  testRows: LoanRecord[],
  opts: { k: number; metric: KnnMetric; noiseDims?: number; noiseSeed?: number },
): { accuracy: number; probs: number[]; preds: (0 | 1)[] } {
  const res = knnAccuracyByK(
    trainRows,
    testRows,
    [opts.k],
    opts.metric,
    opts.noiseDims ?? 0,
    opts.noiseSeed ?? DEFAULT_M5_SEED,
  )[0];
  return {
    accuracy: res.accuracy,
    probs: res.probs,
    preds: res.probs.map((p) => (p >= 0.5 ? 1 : 0)),
  };
}

export function knnAccuracyByK(
  trainRows: LoanRecord[],
  testRows: LoanRecord[],
  kList: number[],
  metric: KnnMetric,
  noiseDims = 0,
  noiseSeed = DEFAULT_M5_SEED,
): { k: number; accuracy: number; probs: number[] }[] {
  const space = buildKnnSpace(trainRows, testRows, metric, noiseDims, noiseSeed);
  const sortedNeighborsPerTest = space.test.map((te) => {
    const arr = space.train.map((tr, idx) => ({
      y: trainRows[idx].defaulted,
      d: knnDistance(te, tr, space.invCov),
    }));
    arr.sort((a, b) => a.d - b.d);
    return arr;
  });

  return kList.map((kRaw) => {
    const k = Math.max(1, Math.min(kRaw, trainRows.length));
    let correct = 0;
    const probs = sortedNeighborsPerTest.map((nbs, i) => {
      let pos = 0;
      for (let m = 0; m < k; m++) pos += nbs[m].y;
      const p = pos / k;
      const pred: 0 | 1 = p >= 0.5 ? 1 : 0;
      if (pred === testRows[i].defaulted) correct++;
      return p;
    });
    return {
      k,
      accuracy: testRows.length > 0 ? correct / testRows.length : 0,
      probs,
    };
  });
}

/* ==================== CART Decision Tree (m5-u2) ==================== */

export function giniImpurity(n0: number, n1: number): number {
  const total = n0 + n1;
  if (total === 0 || n0 === 0 || n1 === 0) return 0;
  const p0 = n0 / total;
  const p1 = n1 / total;
  return 1 - p0 * p0 - p1 * p1;
}

export function entropyImpurity(n0: number, n1: number): number {
  const total = n0 + n1;
  if (total === 0 || n0 === 0 || n1 === 0) return 0;
  const p0 = n0 / total;
  const p1 = n1 / total;
  return -(p0 * Math.log2(p0) + p1 * Math.log2(p1));
}

function nodeImpurity(n0: number, n1: number, criterion: TreeCriterion): number {
  return criterion === 'entropy' ? entropyImpurity(n0, n1) : giniImpurity(n0, n1);
}

export interface BestSplitResult {
  featureIdx: number;
  threshold: number;
  gain: number;
  weightedImpurity: number;
  leftIndices: number[];
  rightIndices: number[];
}

export function findBestSplit(
  X: number[][],
  y: (0 | 1)[],
  indices: number[],
  featureSubset: number[],
  minSamplesLeaf = 1,
  criterion: TreeCriterion = 'gini',
): BestSplitResult | null {
  const n = indices.length;
  if (n < 2 * minSamplesLeaf || n < 2) return null;

  let total1 = 0;
  for (let i = 0; i < n; i++) total1 += y[indices[i]];
  const total0 = n - total1;
  const parentImp = nodeImpurity(total0, total1, criterion);
  if (parentImp <= 1e-12) return null;

  let bestFeature = -1;
  let bestThreshold = 0;
  let bestGain = 0;
  let bestWeightedImp = parentImp;

  for (let fi = 0; fi < featureSubset.length; fi++) {
    const f = featureSubset[fi];
    const sorted = [...indices].sort((a, b) => X[a][f] - X[b][f]);
    let left0 = 0;
    let left1 = 0;

    for (let i = 0; i < n - 1; i++) {
      const idx = sorted[i];
      if (y[idx] === 1) left1++;
      else left0++;

      const vCurr = X[idx][f];
      const vNext = X[sorted[i + 1]][f];
      if (vCurr === vNext) continue;

      const leftCount = i + 1;
      const rightCount = n - leftCount;
      if (leftCount < minSamplesLeaf || rightCount < minSamplesLeaf) continue;

      const right0 = total0 - left0;
      const right1 = total1 - left1;
      const impL = nodeImpurity(left0, left1, criterion);
      const impR = nodeImpurity(right0, right1, criterion);
      const weightedImp = (leftCount * impL + rightCount * impR) / n;
      const gain = parentImp - weightedImp;

      if (gain > bestGain + 1e-12) {
        bestGain = gain;
        bestWeightedImp = weightedImp;
        bestFeature = f;
        bestThreshold = 0.5 * (vCurr + vNext);
      }
    }
  }

  if (bestFeature === -1 || bestGain <= 1e-12 * Math.max(1, parentImp)) {
    return null;
  }

  const leftIndices: number[] = [];
  const rightIndices: number[] = [];
  for (let i = 0; i < n; i++) {
    const idx = indices[i];
    if (X[idx][bestFeature] <= bestThreshold) leftIndices.push(idx);
    else rightIndices.push(idx);
  }

  return {
    featureIdx: bestFeature,
    threshold: bestThreshold,
    gain: bestGain,
    weightedImpurity: bestWeightedImp,
    leftIndices,
    rightIndices,
  };
}

export interface TreeNode {
  id: number;
  depth: number;
  featureIdx: number | null;
  threshold: number | null;
  gini: number;
  entropy: number;
  nSamples: number;
  nPos: number;
  prob: number;
  pred: 0 | 1;
  isLeaf: boolean;
  left: TreeNode | null;
  right: TreeNode | null;
}

export interface DecisionTreeResult {
  root: TreeNode;
  leafCount: number;
  nodeCount: number;
  actualMaxDepth: number;
  trainAcc: number;
  prunedNodesCount: number;
}

function summarizeTree(root: TreeNode): {
  leafCount: number;
  nodeCount: number;
  actualMaxDepth: number;
} {
  let leafCount = 0;
  let nodeCount = 0;
  let actualMaxDepth = 0;
  const walk = (node: TreeNode) => {
    nodeCount++;
    if (node.depth > actualMaxDepth) actualMaxDepth = node.depth;
    if (node.isLeaf || !node.left || !node.right) {
      leafCount++;
      return;
    }
    walk(node.left);
    walk(node.right);
  };
  walk(root);
  return { leafCount, nodeCount, actualMaxDepth };
}

export function predictTreeProb(root: TreeNode, x: number[]): number {
  let node = root;
  while (!node.isLeaf && node.left && node.right && node.featureIdx !== null && node.threshold !== null) {
    node = x[node.featureIdx] <= node.threshold ? node.left : node.right;
  }
  return node.prob;
}

export function evaluateTreeAccuracy(
  root: TreeNode,
  X: number[][],
  y: (0 | 1)[],
): { accuracy: number; probs: number[] } {
  let correct = 0;
  const probs = X.map((x, i) => {
    const p = predictTreeProb(root, x);
    if ((p >= 0.5 ? 1 : 0) === y[i]) correct++;
    return p;
  });
  return { accuracy: X.length > 0 ? correct / X.length : 0, probs };
}

export function fitDecisionTree(
  X: number[][],
  y: (0 | 1)[],
  opts: {
    maxDepth: number | null;
    minSamplesLeaf?: number;
    criterion?: TreeCriterion;
    maxFeatures?: number | null;
    rngFn?: () => number;
  } = { maxDepth: 5 },
): DecisionTreeResult {
  const n = X.length;
  const d = X[0]?.length ?? 0;
  const maxDepth = opts.maxDepth === null ? 30 : opts.maxDepth;
  const minSamplesLeaf = opts.minSamplesLeaf ?? 1;
  const criterion = opts.criterion ?? 'gini';
  const maxFeatures = opts.maxFeatures ?? null;
  const r = opts.rngFn;

  let nextId = 1;
  const allFeatures = Array.from({ length: d }, (_, j) => j);

  const pickFeatures = (): number[] => {
    if (!maxFeatures || maxFeatures >= d || !r) return allFeatures;
    const pool = [...allFeatures];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, maxFeatures);
  };

  const build = (indices: number[], depth: number): TreeNode => {
    let nPos = 0;
    for (let i = 0; i < indices.length; i++) nPos += y[indices[i]];
    const nSamples = indices.length;
    const nNeg = nSamples - nPos;
    const prob = nSamples > 0 ? nPos / nSamples : 0;
    const pred: 0 | 1 = prob >= 0.5 ? 1 : 0;
    const gini = giniImpurity(nNeg, nPos);
    const entropy = entropyImpurity(nNeg, nPos);
    const id = nextId++;

    if (depth >= maxDepth || gini <= 1e-12 || nSamples < 2 * minSamplesLeaf) {
      return {
        id,
        depth,
        featureIdx: null,
        threshold: null,
        gini,
        entropy,
        nSamples,
        nPos,
        prob,
        pred,
        isLeaf: true,
        left: null,
        right: null,
      };
    }

    const split = findBestSplit(X, y, indices, pickFeatures(), minSamplesLeaf, criterion);
    if (!split) {
      return {
        id,
        depth,
        featureIdx: null,
        threshold: null,
        gini,
        entropy,
        nSamples,
        nPos,
        prob,
        pred,
        isLeaf: true,
        left: null,
        right: null,
      };
    }

    return {
      id,
      depth,
      featureIdx: split.featureIdx,
      threshold: split.threshold,
      gini,
      entropy,
      nSamples,
      nPos,
      prob,
      pred,
      isLeaf: false,
      left: build(split.leftIndices, depth + 1),
      right: build(split.rightIndices, depth + 1),
    };
  };

  const allIdx = Array.from({ length: n }, (_, i) => i);
  const root = build(allIdx, 0);
  const stats = summarizeTree(root);
  const trainAcc = evaluateTreeAccuracy(root, X, y).accuracy;
  return {
    root,
    ...stats,
    trainAcc,
    prunedNodesCount: 0,
  };
}

function cloneTree(node: TreeNode): TreeNode {
  return {
    ...node,
    left: node.left ? cloneTree(node.left) : null,
    right: node.right ? cloneTree(node.right) : null,
  };
}

export function pruneTreeCostComplexity(
  root: TreeNode,
  alpha: number,
  totalSamples: number,
  X?: number[][],
  y?: (0 | 1)[],
): DecisionTreeResult {
  const cloned = cloneTree(root);
  let prunedNodesCount = 0;

  if (alpha > 0 && totalSamples > 0) {
    while (true) {
      let bestNode: TreeNode | null = null;
      let bestG = Infinity;

      const evalSubtree = (
        node: TreeNode,
      ): { leafCount: number; leafCost: number } => {
        if (node.isLeaf || !node.left || !node.right) {
          return {
            leafCount: 1,
            leafCost: (node.nSamples / totalSamples) * node.gini,
          };
        }
        const L = evalSubtree(node.left);
        const R = evalSubtree(node.right);
        const leafCount = L.leafCount + R.leafCount;
        const leafCost = L.leafCost + R.leafCost;
        const nodeCost = (node.nSamples / totalSamples) * node.gini;
        const g = (nodeCost - leafCost) / Math.max(1, leafCount - 1);
        if (g < bestG) {
          bestG = g;
          bestNode = node;
        }
        return { leafCount, leafCost };
      };

      evalSubtree(cloned);
      if (!bestNode || bestG > alpha + 1e-12 * Math.max(1, alpha)) break;

      const target = bestNode as TreeNode;
      target.isLeaf = true;
      target.left = null;
      target.right = null;
      target.featureIdx = null;
      target.threshold = null;
      prunedNodesCount++;
    }
  }

  const stats = summarizeTree(cloned);
  const trainAcc = X && y ? evaluateTreeAccuracy(cloned, X, y).accuracy : 0;
  return {
    root: cloned,
    ...stats,
    trainAcc,
    prunedNodesCount,
  };
}

export interface TreePathStep {
  nodeId: number;
  depth: number;
  featureIdx: number | null;
  featureLabel: string;
  threshold: number | null;
  value: number | null;
  direction: 'left' | 'right' | 'leaf';
  gini: number;
  nSamples: number;
  prob: number;
}

export function traceTreePath(
  root: TreeNode,
  x: number[],
): { prob: number; pred: 0 | 1; steps: TreePathStep[]; visitedIds: Set<number> } {
  const steps: TreePathStep[] = [];
  const visitedIds = new Set<number>();
  let node = root;

  while (true) {
    visitedIds.add(node.id);
    if (node.isLeaf || !node.left || !node.right || node.featureIdx === null || node.threshold === null) {
      steps.push({
        nodeId: node.id,
        depth: node.depth,
        featureIdx: null,
        featureLabel: 'Lá kết luận',
        threshold: null,
        value: null,
        direction: 'leaf',
        gini: node.gini,
        nSamples: node.nSamples,
        prob: node.prob,
      });
      return {
        prob: node.prob,
        pred: node.prob >= 0.5 ? 1 : 0,
        steps,
        visitedIds,
      };
    }

    const fIdx = node.featureIdx;
    const val = x[fIdx];
    const goLeft = val <= node.threshold;
    steps.push({
      nodeId: node.id,
      depth: node.depth,
      featureIdx: fIdx,
      featureLabel: LOAN_FEATURES[fIdx]?.label ?? `X${fIdx}`,
      threshold: node.threshold,
      value: val,
      direction: goLeft ? 'left' : 'right',
      gini: node.gini,
      nSamples: node.nSamples,
      prob: node.prob,
    });
    node = goLeft ? node.left : node.right;
  }
}

export function evaluateTreeDepthCurve(
  trainX: number[][],
  trainY: (0 | 1)[],
  testX: number[][],
  testY: (0 | 1)[],
  depths: (number | null)[] = [1, 2, 3, 4, 5, 6, 8, 10, null],
  criterion: TreeCriterion = 'gini',
): {
  maxDepth: number | null;
  label: string;
  trainAcc: number;
  testAcc: number;
  leafCount: number;
}[] {
  return depths.map((d) => {
    const tree = fitDecisionTree(trainX, trainY, {
      maxDepth: d,
      minSamplesLeaf: 1,
      criterion,
    });
    const testAcc = evaluateTreeAccuracy(tree.root, testX, testY).accuracy;
    return {
      maxDepth: d,
      label: d === null ? 'Không giới hạn' : String(d),
      trainAcc: tree.trainAcc,
      testAcc,
      leafCount: tree.leafCount,
    };
  });
}

/* ==================== Bagging & Random Forest (m5-u3) ==================== */

export function bootstrapSample(
  n: number,
  r: () => number,
): { inBag: number[]; oob: number[]; oobRatio: number } {
  const inBag = new Array<number>(n);
  const seen = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const idx = Math.floor(r() * n);
    inBag[i] = idx;
    seen[idx] = 1;
  }
  const oob: number[] = [];
  for (let i = 0; i < n; i++) {
    if (seen[i] === 0) oob.push(i);
  }
  return {
    inBag,
    oob,
    oobRatio: n > 0 ? oob.length / n : 0,
  };
}

export interface RandomForestResult {
  trees: TreeNode[];
  oobRatios: number[];
  meanOobRatio: number;
  oobAccCurve: number[];
  testAccCurve: number[];
  finalOobAcc: number;
  finalTestAcc: number;
  testProbs: number[];
}

export function fitRandomForest(
  trainX: number[][],
  trainY: (0 | 1)[],
  testX: number[][],
  testY: (0 | 1)[],
  opts: {
    nTrees?: number;
    maxDepth?: number | null;
    minSamplesLeaf?: number;
    maxFeatures?: number;
    seed?: number;
  } = {},
): RandomForestResult {
  const n = trainX.length;
  const p = trainX[0]?.length ?? 1;
  const nTrees = Math.max(1, Math.min(100, opts.nTrees ?? 60));
  const maxDepth = opts.maxDepth === undefined ? 10 : opts.maxDepth;
  const minSamplesLeaf = opts.minSamplesLeaf ?? 2;
  const maxFeatures = opts.maxFeatures ?? Math.max(1, Math.floor(Math.sqrt(p)));
  const r = rng(opts.seed ?? DEFAULT_M5_SEED);

  const trees: TreeNode[] = [];
  const oobRatios: number[] = [];
  const oobProbSum = new Float64Array(n);
  const oobCount = new Int32Array(n);
  const testProbSum = new Float64Array(testX.length);
  const oobAccCurve: number[] = [];
  const testAccCurve: number[] = [];

  for (let t = 0; t < nTrees; t++) {
    const boot = bootstrapSample(n, r);
    oobRatios.push(boot.oobRatio);

    const bx = boot.inBag.map((idx) => trainX[idx]);
    const by = boot.inBag.map((idx) => trainY[idx]);
    const tree = fitDecisionTree(bx, by, {
      maxDepth,
      minSamplesLeaf,
      criterion: 'gini',
      maxFeatures,
      rngFn: r,
    });
    trees.push(tree.root);

    for (let k = 0; k < boot.oob.length; k++) {
      const idx = boot.oob[k];
      oobProbSum[idx] += predictTreeProb(tree.root, trainX[idx]);
      oobCount[idx]++;
    }
    let oobCorrect = 0;
    let oobEvaluated = 0;
    for (let i = 0; i < n; i++) {
      if (oobCount[i] > 0) {
        oobEvaluated++;
        const pred: 0 | 1 = oobProbSum[i] / oobCount[i] >= 0.5 ? 1 : 0;
        if (pred === trainY[i]) oobCorrect++;
      }
    }
    oobAccCurve.push(oobEvaluated > 0 ? oobCorrect / oobEvaluated : 0);

    let teCorrect = 0;
    for (let i = 0; i < testX.length; i++) {
      testProbSum[i] += predictTreeProb(tree.root, testX[i]);
      const pred: 0 | 1 = testProbSum[i] / (t + 1) >= 0.5 ? 1 : 0;
      if (pred === testY[i]) teCorrect++;
    }
    testAccCurve.push(testX.length > 0 ? teCorrect / testX.length : 0);
  }

  const testProbs = Array.from(testProbSum, (s) => s / nTrees);
  const meanOobRatio =
    oobRatios.reduce((s, v) => s + v, 0) / Math.max(1, oobRatios.length);

  return {
    trees,
    oobRatios,
    meanOobRatio,
    oobAccCurve,
    testAccCurve,
    finalOobAcc: oobAccCurve[oobAccCurve.length - 1] ?? 0,
    finalTestAcc: testAccCurve[testAccCurve.length - 1] ?? 0,
    testProbs,
  };
}

export function predictForestOne(
  trees: TreeNode[],
  x: number[],
): {
  prob: number;
  pred: 0 | 1;
  treeProbs: number[];
  treeVotes: (0 | 1)[];
  probStd: number;
  positiveVotes: number;
} {
  const treeProbs = trees.map((tree) => predictTreeProb(tree, x));
  const treeVotes = treeProbs.map((p) => (p >= 0.5 ? 1 : 0));
  const mean = treeProbs.reduce((s, v) => s + v, 0) / Math.max(1, treeProbs.length);
  const variance =
    treeProbs.reduce((s, v) => s + (v - mean) ** 2, 0) / Math.max(1, treeProbs.length);
  const positiveVotes = treeVotes.reduce<number>((s, v) => s + v, 0);
  return {
    prob: mean,
    pred: mean >= 0.5 ? 1 : 0,
    treeProbs,
    treeVotes,
    probStd: Math.sqrt(variance),
    positiveVotes,
  };
}

export function runSingleTreeBootstrapStability(
  trainX: number[][],
  trainY: (0 | 1)[],
  testX: number[][],
  testY: (0 | 1)[],
  queryX: number[],
  nModels = 20,
  baseSeed = DEFAULT_M5_SEED,
): {
  seeds: number[];
  testAccs: number[];
  meanTestAcc: number;
  queryProbs: number[];
  queryProbStd: number;
  trees: TreeNode[];
} {
  const n = trainX.length;
  const seeds: number[] = [];
  const testAccs: number[] = [];
  const queryProbs: number[] = [];
  const trees: TreeNode[] = [];

  for (let m = 0; m < nModels; m++) {
    const seed = baseSeed + m * 97;
    seeds.push(seed);
    const r = rng(seed);
    const boot = bootstrapSample(n, r);
    const bx = boot.inBag.map((idx) => trainX[idx]);
    const by = boot.inBag.map((idx) => trainY[idx]);
    const tree = fitDecisionTree(bx, by, {
      maxDepth: null,
      minSamplesLeaf: 1,
      criterion: 'gini',
      maxFeatures: null,
    });
    trees.push(tree.root);
    testAccs.push(evaluateTreeAccuracy(tree.root, testX, testY).accuracy);
    queryProbs.push(predictTreeProb(tree.root, queryX));
  }

  const meanTestAcc = testAccs.reduce((s, v) => s + v, 0) / Math.max(1, testAccs.length);
  const meanQ = queryProbs.reduce((s, v) => s + v, 0) / Math.max(1, queryProbs.length);
  const varQ =
    queryProbs.reduce((s, v) => s + (v - meanQ) ** 2, 0) / Math.max(1, queryProbs.length);

  return {
    seeds,
    testAccs,
    meanTestAcc,
    queryProbs,
    queryProbStd: Math.sqrt(varQ),
    trees,
  };
}

/* ==================== AdaBoost & XGBoost (m5-u4) ==================== */

export function flipTrainLabels(
  y: (0 | 1)[],
  noiseRate: number,
  seed = DEFAULT_M5_SEED,
): { yNoisy: (0 | 1)[]; flippedIndices: Set<number> } {
  const yNoisy = [...y];
  const count = Math.round(y.length * Math.max(0, Math.min(0.5, noiseRate)));
  const flippedIndices = new Set<number>();
  if (count <= 0) return { yNoisy, flippedIndices };

  const idx = Array.from({ length: y.length }, (_, i) => i);
  const r = rng(seed);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  for (let k = 0; k < count; k++) {
    const i = idx[k];
    yNoisy[i] = yNoisy[i] === 1 ? 0 : 1;
    flippedIndices.add(i);
  }
  return { yNoisy, flippedIndices };
}

export interface AdaBoostStump {
  featureIdx: number;
  threshold: number;
  polarity: 1 | -1;
  alpha: number;
  weightedError: number;
  noisyWeightShare: number;
  trainAcc: number;
  testAcc: number;
}

export interface AdaBoostResult {
  stumps: AdaBoostStump[];
  actualRounds: number;
  weights: number[];
  weightSumHistory: number[];
  flippedIndices: Set<number>;
  noisyWeightShare: number;
  trainAcc: number;
  testAcc: number;
  topWeighted: { index: number; weight: number; isNoisy: boolean; noisyLabel: 0 | 1; trueLabel: 0 | 1 }[];
}

function stumpPredict(stump: Pick<AdaBoostStump, 'featureIdx' | 'threshold' | 'polarity'>, x: number[]): 1 | -1 {
  const leftVal = stump.polarity;
  return x[stump.featureIdx] <= stump.threshold ? leftVal : (leftVal === 1 ? -1 : 1);
}

export function fitAdaBoost(
  trainX: number[][],
  trainY: (0 | 1)[],
  testX: number[][],
  testY: (0 | 1)[],
  opts: {
    nRounds?: number;
    labelNoiseRate?: number;
    noiseSeed?: number;
  } = {},
): AdaBoostResult {
  const n = trainX.length;
  const d = trainX[0]?.length ?? 0;
  const nRounds = Math.max(1, Math.min(200, opts.nRounds ?? 40));
  const noiseRate = opts.labelNoiseRate ?? 0;
  const { yNoisy, flippedIndices } = flipTrainLabels(
    trainY,
    noiseRate,
    opts.noiseSeed ?? DEFAULT_M5_SEED,
  );
  const ySigned = yNoisy.map((v) => (v === 1 ? 1 : -1));

  // Tiền sắp xếp chỉ số theo từng đặc trưng để tìm stump nhanh O(d * n) mỗi vòng
  const sortedByFeature = Array.from({ length: d }, (_, f) =>
    Array.from({ length: n }, (_, i) => i).sort((a, b) => trainX[a][f] - trainX[b][f]),
  );

  let weights = new Array<number>(n).fill(1 / n);
  const stumps: AdaBoostStump[] = [];
  const weightSumHistory: number[] = [];
  const trainScores = new Float64Array(n);
  const testScores = new Float64Array(testX.length);

  for (let m = 0; m < nRounds; m++) {
    let bestErr = Infinity;
    let bestFeature = 0;
    let bestThreshold = 0;
    let bestPolarity: 1 | -1 = 1;

    let totalPosW = 0;
    for (let i = 0; i < n; i++) {
      if (ySigned[i] === 1) totalPosW += weights[i];
    }
    const totalNegW = 1 - totalPosW;

    for (let f = 0; f < d; f++) {
      const order = sortedByFeature[f];
      let leftPosW = 0;
      let leftNegW = 0;

      for (let pos = 0; pos < n; pos++) {
        const idx = order[pos];
        if (ySigned[idx] === 1) leftPosW += weights[idx];
        else leftNegW += weights[idx];

        const currVal = trainX[idx][f];
        const nextVal = pos < n - 1 ? trainX[order[pos + 1]][f] : currVal + 1;
        if (pos < n - 1 && currVal === nextVal) continue;

        const threshold = pos < n - 1 ? 0.5 * (currVal + nextVal) : currVal + 1e-6;
        // polarity = +1: x <= thr => +1, x > thr => -1
        const errPolPos = leftNegW + (totalPosW - leftPosW);
        // polarity = -1: x <= thr => -1, x > thr => +1
        const errPolNeg = leftPosW + (totalNegW - leftNegW);

        if (errPolPos < bestErr) {
          bestErr = errPolPos;
          bestFeature = f;
          bestThreshold = threshold;
          bestPolarity = 1;
        }
        if (errPolNeg < bestErr) {
          bestErr = errPolNeg;
          bestFeature = f;
          bestThreshold = threshold;
          bestPolarity = -1;
        }
      }
    }

    if (bestErr >= 0.5 - 1e-12 || bestErr <= 1e-12) {
      break;
    }

    const alpha = 0.5 * Math.log((1 - bestErr) / bestErr);
    let sumW = 0;
    for (let i = 0; i < n; i++) {
      const pred = stumpPredict(
        { featureIdx: bestFeature, threshold: bestThreshold, polarity: bestPolarity },
        trainX[i],
      );
      trainScores[i] += alpha * pred;
      weights[i] *= Math.exp(-alpha * ySigned[i] * pred);
      sumW += weights[i];
    }
    for (let i = 0; i < n; i++) weights[i] /= sumW;

    const normSum = weights.reduce((s, w) => s + w, 0);
    weightSumHistory.push(normSum);

    let noisyW = 0;
    flippedIndices.forEach((idx) => {
      noisyW += weights[idx];
    });

    let trCorrect = 0;
    for (let i = 0; i < n; i++) {
      if ((trainScores[i] >= 0 ? 1 : 0) === yNoisy[i]) trCorrect++;
    }
    let teCorrect = 0;
    for (let i = 0; i < testX.length; i++) {
      const pred = stumpPredict(
        { featureIdx: bestFeature, threshold: bestThreshold, polarity: bestPolarity },
        testX[i],
      );
      testScores[i] += alpha * pred;
      if ((testScores[i] >= 0 ? 1 : 0) === testY[i]) teCorrect++;
    }

    stumps.push({
      featureIdx: bestFeature,
      threshold: bestThreshold,
      polarity: bestPolarity,
      alpha,
      weightedError: bestErr,
      noisyWeightShare: noisyW,
      trainAcc: n > 0 ? trCorrect / n : 0,
      testAcc: testX.length > 0 ? teCorrect / testX.length : 0,
    });
  }

  let noisyWeightShare = 0;
  flippedIndices.forEach((idx) => {
    noisyWeightShare += weights[idx];
  });

  const topWeighted = weights
    .map((weight, index) => ({
      index,
      weight,
      isNoisy: flippedIndices.has(index),
      noisyLabel: yNoisy[index],
      trueLabel: trainY[index],
    }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 12);

  const last = stumps[stumps.length - 1];
  return {
    stumps,
    actualRounds: stumps.length,
    weights,
    weightSumHistory,
    flippedIndices,
    noisyWeightShare,
    trainAcc: last?.trainAcc ?? 0,
    testAcc: last?.testAcc ?? 0,
    topWeighted,
  };
}

export function predictAdaBoostOne(
  model: AdaBoostResult,
  x: number[],
): {
  score: number;
  prob: number;
  pred: 0 | 1;
  roundContributions: { round: number; featureIdx: number; contribution: number; vote: 1 | -1 }[];
} {
  let score = 0;
  const roundContributions = model.stumps.map((stump, idx) => {
    const vote = stumpPredict(stump, x);
    const contribution = stump.alpha * vote;
    score += contribution;
    return {
      round: idx + 1,
      featureIdx: stump.featureIdx,
      contribution,
      vote,
    };
  });
  const prob = 1 / (1 + Math.exp(-2 * score));
  return {
    score,
    prob,
    pred: score >= 0 ? 1 : 0,
    roundContributions,
  };
}

/* ==================== XGBoost Logistic 2nd-order (m5-u4) ==================== */

export function xgbLeafWeight(G: number, H: number, lambda: number): number {
  const denom = H + lambda;
  return -G / (denom === 0 ? 1e-9 : denom);
}

export function xgbSplitGain(
  GL: number,
  HL: number,
  GR: number,
  HR: number,
  lambda: number,
  gamma = 0,
): number {
  const score = (G: number, H: number) => {
    const denom = H + lambda;
    return (G * G) / (denom === 0 ? 1e-9 : denom);
  };
  return 0.5 * (score(GL, HL) + score(GR, HR) - score(GL + GR, HL + HR)) - gamma;
}

export interface XgbNode {
  isLeaf: boolean;
  featureIdx: number | null;
  threshold: number | null;
  weight: number;
  G: number;
  H: number;
  nSamples: number;
  left: XgbNode | null;
  right: XgbNode | null;
}

export interface XgbRoundStats {
  round: number;
  trainLoss: number;
  trainAcc: number;
  testAcc: number;
  maxAbsLeafWeight: number;
}

export interface XgbResult {
  baseMargin: number;
  learningRate: number;
  lambda: number;
  trees: XgbNode[];
  rounds: XgbRoundStats[];
  actualRounds: number;
  finalTrainAcc: number;
  finalTestAcc: number;
  maxAbsLeafWeight: number;
  testProbs: number[];
}

function sigmoid(z: number): number {
  if (z >= 0) {
    const e = Math.exp(-z);
    return 1 / (1 + e);
  }
  const e = Math.exp(z);
  return e / (1 + e);
}

function logLoss(y: (0 | 1)[], logits: Float64Array): number {
  let sum = 0;
  for (let i = 0; i < y.length; i++) {
    const z = logits[i];
    const softplus = z > 0 ? z + Math.log1p(Math.exp(-z)) : Math.log1p(Math.exp(z));
    sum += softplus - y[i] * z;
  }
  return y.length > 0 ? sum / y.length : 0;
}

function buildXgbTree(
  X: number[][],
  g: Float64Array,
  h: Float64Array,
  indices: number[],
  depth: number,
  maxDepth: number,
  minSamplesLeaf: number,
  lambda: number,
  gamma: number,
): { node: XgbNode; maxAbsWeight: number } {
  const n = indices.length;
  let G = 0;
  let H = 0;
  for (let i = 0; i < n; i++) {
    const idx = indices[i];
    G += g[idx];
    H += h[idx];
  }
  const weight = xgbLeafWeight(G, H, lambda);

  if (depth >= maxDepth || n < 2 * minSamplesLeaf || n < 2) {
    return {
      node: {
        isLeaf: true,
        featureIdx: null,
        threshold: null,
        weight,
        G,
        H,
        nSamples: n,
        left: null,
        right: null,
      },
      maxAbsWeight: Math.abs(weight),
    };
  }

  const d = X[0]?.length ?? 0;
  let bestGain = 0;
  let bestFeature = -1;
  let bestThreshold = 0;

  for (let f = 0; f < d; f++) {
    const sorted = [...indices].sort((a, b) => X[a][f] - X[b][f]);
    let GL = 0;
    let HL = 0;

    for (let i = 0; i < n - 1; i++) {
      const idx = sorted[i];
      GL += g[idx];
      HL += h[idx];
      const currV = X[idx][f];
      const nextV = X[sorted[i + 1]][f];
      if (currV === nextV) continue;

      const leftCount = i + 1;
      const rightCount = n - leftCount;
      if (leftCount < minSamplesLeaf || rightCount < minSamplesLeaf) continue;

      const gain = xgbSplitGain(GL, HL, G - GL, H - HL, lambda, gamma);
      if (gain > bestGain + 1e-12) {
        bestGain = gain;
        bestFeature = f;
        bestThreshold = 0.5 * (currV + nextV);
      }
    }
  }

  if (bestFeature === -1 || bestGain <= 1e-12) {
    return {
      node: {
        isLeaf: true,
        featureIdx: null,
        threshold: null,
        weight,
        G,
        H,
        nSamples: n,
        left: null,
        right: null,
      },
      maxAbsWeight: Math.abs(weight),
    };
  }

  const leftIdx: number[] = [];
  const rightIdx: number[] = [];
  for (let i = 0; i < n; i++) {
    const idx = indices[i];
    if (X[idx][bestFeature] <= bestThreshold) leftIdx.push(idx);
    else rightIdx.push(idx);
  }

  const L = buildXgbTree(X, g, h, leftIdx, depth + 1, maxDepth, minSamplesLeaf, lambda, gamma);
  const R = buildXgbTree(X, g, h, rightIdx, depth + 1, maxDepth, minSamplesLeaf, lambda, gamma);

  return {
    node: {
      isLeaf: false,
      featureIdx: bestFeature,
      threshold: bestThreshold,
      weight,
      G,
      H,
      nSamples: n,
      left: L.node,
      right: R.node,
    },
    maxAbsWeight: Math.max(L.maxAbsWeight, R.maxAbsWeight),
  };
}

function evalXgbLeaf(node: XgbNode, x: number[]): { weight: number; nSamples: number; H: number } {
  let cur = node;
  while (!cur.isLeaf && cur.left && cur.right && cur.featureIdx !== null && cur.threshold !== null) {
    cur = x[cur.featureIdx] <= cur.threshold ? cur.left : cur.right;
  }
  return { weight: cur.weight, nSamples: cur.nSamples, H: cur.H };
}

export function fitXgboost(
  trainX: number[][],
  trainY: (0 | 1)[],
  testX: number[][],
  testY: (0 | 1)[],
  opts: {
    nRounds?: number;
    learningRate?: number;
    lambda?: number;
    gamma?: number;
    maxDepth?: number;
    minSamplesLeaf?: number;
  } = {},
): XgbResult {
  const n = trainX.length;
  const nRounds = Math.max(1, Math.min(200, opts.nRounds ?? 60));
  const learningRate = opts.learningRate ?? 0.12;
  const lambda = opts.lambda ?? 1.0;
  const gamma = opts.gamma ?? 0;
  const maxDepth = opts.maxDepth ?? 3;
  const minSamplesLeaf = opts.minSamplesLeaf ?? 1;

  const posRate = Math.min(0.99, Math.max(0.01, trainY.reduce<number>((s, v) => s + v, 0) / Math.max(1, n)));
  const baseMargin = Math.log(posRate / (1 - posRate));
  const trainLogits = new Float64Array(n).fill(baseMargin);
  const testLogits = new Float64Array(testX.length).fill(baseMargin);
  const g = new Float64Array(n);
  const h = new Float64Array(n);
  const allIdx = Array.from({ length: n }, (_, i) => i);

  const trees: XgbNode[] = [];
  const rounds: XgbRoundStats[] = [];
  let globalMaxAbsW = 0;
  let prevLoss = logLoss(trainY, trainLogits);

  for (let m = 0; m < nRounds; m++) {
    for (let i = 0; i < n; i++) {
      const p = sigmoid(trainLogits[i]);
      g[i] = p - trainY[i];
      h[i] = Math.max(1e-9, p * (1 - p));
    }

    const { node, maxAbsWeight } = buildXgbTree(
      trainX,
      g,
      h,
      allIdx,
      0,
      maxDepth,
      minSamplesLeaf,
      lambda,
      gamma,
    );
    trees.push(node);
    if (maxAbsWeight > globalMaxAbsW) globalMaxAbsW = maxAbsWeight;

    let trCorrect = 0;
    for (let i = 0; i < n; i++) {
      trainLogits[i] += learningRate * evalXgbLeaf(node, trainX[i]).weight;
      if ((sigmoid(trainLogits[i]) >= 0.5 ? 1 : 0) === trainY[i]) trCorrect++;
    }
    let teCorrect = 0;
    for (let i = 0; i < testX.length; i++) {
      testLogits[i] += learningRate * evalXgbLeaf(node, testX[i]).weight;
      if ((sigmoid(testLogits[i]) >= 0.5 ? 1 : 0) === testY[i]) teCorrect++;
    }

    const loss = logLoss(trainY, trainLogits);
    rounds.push({
      round: m + 1,
      trainLoss: loss,
      trainAcc: n > 0 ? trCorrect / n : 0,
      testAcc: testX.length > 0 ? teCorrect / testX.length : 0,
      maxAbsLeafWeight: maxAbsWeight,
    });

    if (m > 2 && Math.abs(prevLoss - loss) <= 1e-10 * Math.max(1, prevLoss) && maxAbsWeight < 1e-8) {
      break;
    }
    prevLoss = loss;
  }

  const last = rounds[rounds.length - 1];
  const testProbs = Array.from(testLogits, (z) => sigmoid(z));

  return {
    baseMargin,
    learningRate,
    lambda,
    trees,
    rounds,
    actualRounds: trees.length,
    finalTrainAcc: last?.trainAcc ?? 0,
    finalTestAcc: last?.testAcc ?? 0,
    maxAbsLeafWeight: globalMaxAbsW,
    testProbs,
  };
}

export function predictXgboostOne(
  model: XgbResult,
  x: number[],
): {
  baseMargin: number;
  logit: number;
  prob: number;
  pred: 0 | 1;
  contributions: { round: number; leafWeight: number; deltaLogit: number; leafSamples: number; leafH: number }[];
} {
  let logit = model.baseMargin;
  const contributions = model.trees.map((tree, idx) => {
    const leaf = evalXgbLeaf(tree, x);
    const deltaLogit = model.learningRate * leaf.weight;
    logit += deltaLogit;
    return {
      round: idx + 1,
      leafWeight: leaf.weight,
      deltaLogit,
      leafSamples: leaf.nSamples,
      leafH: leaf.H,
    };
  });
  const prob = sigmoid(logit);
  return {
    baseMargin: model.baseMargin,
    logit,
    prob,
    pred: prob >= 0.5 ? 1 : 0,
    contributions,
  };
}
