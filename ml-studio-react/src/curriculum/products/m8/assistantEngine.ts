import {
  COURSE_DOCS,
  COURSE_SAMPLE_QUESTIONS,
  splitSentencesVi,
  tokenizeVi,
  type CourseDoc,
  type CourseQuestion,
} from './courseDocs.ts';

export const DEFAULT_M8_SEED = 42;

export function createRng8(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function gauss8(r: () => number): number {
  return Math.sqrt(-2 * Math.log(r() || 1e-12)) * Math.cos(2 * Math.PI * r());
}

function sigmoid(z: number): number {
  const c = Math.max(-60, Math.min(60, z));
  return 1 / (1 + Math.exp(-c));
}

function log1pExpNeg(z: number): number {
  if (z >= 0) return Math.log1p(Math.exp(-z));
  return -z + Math.log1p(Math.exp(z));
}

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

function hashTokenSeed(token: string, baseSeed = 1337): number {
  let h = baseSeed >>> 0;
  for (let i = 0; i < token.length; i++) {
    h = Math.imul(h ^ token.charCodeAt(i), 2654435761) >>> 0;
  }
  return h;
}

function tokenUnitVec(token: string, dim: number, seed = DEFAULT_M8_SEED): number[] {
  const r = createRng8(hashTokenSeed(token, seed + 997));
  const v = new Array<number>(dim);
  let sq = 0;
  for (let i = 0; i < dim; i++) {
    const val = gauss8(r);
    v[i] = val;
    sq += val * val;
  }
  const inv = sq > 1e-12 ? 1 / Math.sqrt(sq) : 1;
  for (let i = 0; i < dim; i++) v[i] *= inv;
  return v;
}

/* ==================== u1: SGNS Word Embeddings ==================== */

export interface SgnsGrads {
  loss: number;
  gradVc: number[];
  gradUo: number[];
  gradUNegs: number[][];
}

export function sgnsPairLossAndGrads(
  vC: readonly number[],
  uO: readonly number[],
  uNegs: readonly (readonly number[])[],
): SgnsGrads {
  const dim = vC.length;
  const zPos = dot(uO, vC);
  let loss = log1pExpNeg(zPos);
  const sPos = sigmoid(zPos);

  const gradVc = new Array<number>(dim);
  const gradUo = new Array<number>(dim);
  for (let i = 0; i < dim; i++) {
    gradUo[i] = (sPos - 1) * vC[i];
    gradVc[i] = (sPos - 1) * uO[i];
  }

  const gradUNegs: number[][] = new Array(uNegs.length);
  for (let k = 0; k < uNegs.length; k++) {
    const uNeg = uNegs[k];
    const zNeg = -dot(uNeg, vC);
    loss += log1pExpNeg(zNeg);
    const coeff = 1 - sigmoid(zNeg); // sigmoid(+uNeg . vC)
    const gNeg = new Array<number>(dim);
    for (let i = 0; i < dim; i++) {
      gNeg[i] = coeff * vC[i];
      gradVc[i] += coeff * uNeg[i];
    }
    gradUNegs[k] = gNeg;
  }

  return { loss, gradVc, gradUo, gradUNegs };
}

export function checkSgnsGradient(
  vC: readonly number[],
  uO: readonly number[],
  uNegs: readonly (readonly number[])[],
  eps = 1e-6,
): { maxRelError: number; analyticLoss: number } {
  const { loss, gradVc, gradUo, gradUNegs } = sgnsPairLossAndGrads(vC, uO, uNegs);
  const vcCopy = vC.slice();
  const uoCopy = uO.slice();
  const negCopy = uNegs.map((row) => row.slice());

  let maxRelError = 0;
  const checkArr = (arr: number[], ana: number[], evalFn: () => number) => {
    for (let i = 0; i < arr.length; i++) {
      const orig = arr[i];
      arr[i] = orig + eps;
      const lp = evalFn();
      arr[i] = orig - eps;
      const lm = evalFn();
      arr[i] = orig;
      const num = (lp - lm) / (2 * eps);
      const denom = Math.max(1e-8, Math.abs(num) + Math.abs(ana[i]));
      const err = Math.abs(num - ana[i]) / denom;
      if (err > maxRelError) maxRelError = err;
    }
  };

  const evalCurrent = () => sgnsPairLossAndGrads(vcCopy, uoCopy, negCopy).loss;
  checkArr(vcCopy, gradVc, evalCurrent);
  checkArr(uoCopy, gradUo, evalCurrent);
  for (let k = 0; k < negCopy.length; k++) {
    checkArr(negCopy[k], gradUNegs[k], evalCurrent);
  }

  return { maxRelError, analyticLoss: loss };
}

export interface SgnsModel {
  vocab: string[];
  wordToIdx: Map<string, number>;
  counts: number[];
  centerEmb: number[][];
  contextEmb: number[][];
  pca2D: [number, number][];
  avgPairwiseCosine: number;
  pairCount: number;
  dim: number;
  negK: number;
  trainMs: number;
}

function project2DPca(vectors: readonly (readonly number[])[]): [number, number][] {
  const n = vectors.length;
  if (n === 0) return [];
  const d = vectors[0].length;
  const mean = new Array<number>(d).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < d; j++) mean[j] += vectors[i][j];
  }
  for (let j = 0; j < d; j++) mean[j] /= n;

  const centered = vectors.map((v) => v.map((x, j) => x - mean[j]));

  // Power iteration for top-2 principal components of X^T X
  const findTopVec = (mat: number[][], exclude?: number[]): number[] => {
    let v = new Array<number>(d);
    for (let j = 0; j < d; j++) v[j] = ((j * 7 + 3) % 11) - 5;
    if (exclude) {
      const p = dot(v, exclude);
      for (let j = 0; j < d; j++) v[j] -= p * exclude[j];
    }
    let nrm = norm2(v) || 1;
    for (let j = 0; j < d; j++) v[j] /= nrm;

    for (let it = 0; it < 30; it++) {
      // w = X^T (X v)
      const xv = mat.map((row) => dot(row, v));
      const next = new Array<number>(d).fill(0);
      for (let i = 0; i < n; i++) {
        const s = xv[i];
        const row = mat[i];
        for (let j = 0; j < d; j++) next[j] += s * row[j];
      }
      if (exclude) {
        const p = dot(next, exclude);
        for (let j = 0; j < d; j++) next[j] -= p * exclude[j];
      }
      nrm = norm2(next) || 1;
      for (let j = 0; j < d; j++) next[j] /= nrm;
      v = next;
    }
    return v;
  };

  const pc1 = findTopVec(centered);
  const pc2 = findTopVec(centered, pc1);
  return centered.map((row) => [dot(row, pc1), dot(row, pc2)]);
}

export function trainSgns(
  docs: readonly CourseDoc[] = COURSE_DOCS,
  opts?: {
    dim?: number;
    window?: number;
    negK?: number;
    epochs?: number;
    lr?: number;
    seed?: number;
    minCount?: number;
  },
): SgnsModel {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const dim = opts?.dim ?? 16;
  const window = opts?.window ?? 2;
  const negK = opts?.negK ?? 5;
  const epochs = opts?.epochs ?? 25;
  const lr = opts?.lr ?? 0.08;
  const seed = opts?.seed ?? DEFAULT_M8_SEED;
  const minCount = opts?.minCount ?? 2;

  const docTokens = docs.map((d) => tokenizeVi(`${d.title} ${d.content}`));
  const freq = new Map<string, number>();
  for (const toks of docTokens) {
    for (const w of toks) freq.set(w, (freq.get(w) ?? 0) + 1);
  }

  const vocab: string[] = [];
  const counts: number[] = [];
  const wordToIdx = new Map<string, number>();
  for (const [w, c] of freq.entries()) {
    if (c >= minCount) {
      wordToIdx.set(w, vocab.length);
      vocab.push(w);
      counts.push(c);
    }
  }

  // Extract (center, context) pairs within window inside each document
  const pairs: [number, number][] = [];
  for (const toks of docTokens) {
    const ids = toks
      .map((w) => wordToIdx.get(w))
      .filter((id): id is number => id !== undefined);
    for (let i = 0; i < ids.length; i++) {
      const cId = ids[i];
      const lo = Math.max(0, i - window);
      const hi = Math.min(ids.length - 1, i + window);
      for (let j = lo; j <= hi; j++) {
        if (i !== j) pairs.push([cId, ids[j]]);
      }
    }
  }

  const V = vocab.length;
  const r = createRng8(seed);
  const scale = 0.25 / Math.sqrt(dim);
  const centerEmb = Array.from({ length: V }, () =>
    Array.from({ length: dim }, () => gauss8(r) * scale),
  );
  const contextEmb = Array.from({ length: V }, () =>
    Array.from({ length: dim }, () => gauss8(r) * scale),
  );

  // Unigram^(3/4) cumulative distribution table for negative sampling
  const negCdf = new Float64Array(V);
  let powSum = 0;
  for (let i = 0; i < V; i++) {
    powSum += Math.pow(counts[i], 0.75);
    negCdf[i] = powSum;
  }
  const sampleNegIdx = (forbidA: number, forbidB: number): number => {
    for (let tries = 0; tries < 6; tries++) {
      const target = r() * powSum;
      let lo = 0;
      let hi = V - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (negCdf[mid] < target) lo = mid + 1;
        else hi = mid;
      }
      if (lo !== forbidA && lo !== forbidB) return lo;
    }
    return Math.floor(r() * V);
  };

  for (let ep = 0; ep < epochs; ep++) {
    // Deterministic shuffled order per epoch
    const order = Array.from({ length: pairs.length }, (_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }

    for (let pi = 0; pi < order.length; pi++) {
      const [cIdx, oIdx] = pairs[order[pi]];
      const vC = centerEmb[cIdx];
      const uO = contextEmb[oIdx];

      const negIdx: number[] = [];
      for (let k = 0; k < negK; k++) negIdx.push(sampleNegIdx(cIdx, oIdx));
      const uNegs = negIdx.map((idx) => contextEmb[idx]);

      const { gradVc, gradUo, gradUNegs } = sgnsPairLossAndGrads(vC, uO, uNegs);

      for (let d = 0; d < dim; d++) {
        vC[d] -= lr * gradVc[d];
        uO[d] -= lr * gradUo[d];
      }
      for (let k = 0; k < negIdx.length; k++) {
        const uN = contextEmb[negIdx[k]];
        const gN = gradUNegs[k];
        for (let d = 0; d < dim; d++) uN[d] -= lr * gN[d];
      }
    }
  }

  // Average pairwise cosine across vocabulary (up to first 60 tokens for speed)
  const sampleLimit = Math.min(V, 60);
  let cosSum = 0;
  let cosCount = 0;
  for (let i = 0; i < sampleLimit; i++) {
    for (let j = i + 1; j < sampleLimit; j++) {
      cosSum += cosineSim(centerEmb[i], centerEmb[j]);
      cosCount++;
    }
  }
  const avgPairwiseCosine = cosCount > 0 ? cosSum / cosCount : 0;
  const pca2D = project2DPca(centerEmb);
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    vocab,
    wordToIdx,
    counts,
    centerEmb,
    contextEmb,
    pca2D,
    avgPairwiseCosine,
    pairCount: pairs.length,
    dim,
    negK,
    trainMs: t1 - t0,
  };
}

export function nearestWords(
  model: SgnsModel,
  word: string,
  topN = 5,
): Array<{ word: string; similarity: number }> {
  const idx = model.wordToIdx.get(word);
  if (idx === undefined) return [];
  const target = model.centerEmb[idx];
  const scored: Array<{ word: string; similarity: number }> = [];
  for (let i = 0; i < model.vocab.length; i++) {
    if (i === idx) continue;
    scored.push({
      word: model.vocab[i],
      similarity: cosineSim(target, model.centerEmb[i]),
    });
  }
  scored.sort((a, b) => b.similarity - a.similarity || a.word.localeCompare(b.word));
  return scored.slice(0, topN);
}

const VI_STOPWORDS = new Set([
  'tại', 'sao', 'vì', 'thế', 'nào', 'ra', 'gì', 'là', 'có', 'cần', 'nên',
  'khi', 'trong', 'trên', 'dưới', 'với', 'bằng', 'cho', 'của', 'các', 'những',
  'một', 'hai', 'ba', 'và', 'hay', 'hoặc', 'nhưng', 'nếu', 'thì', 'để', 'làm',
  'được', 'bị', 'hơn', 'nhất', 'rất', 'đều', 'cùng', 'đã', 'đang', 'sẽ', 'từ',
  'về', 'qua', 'theo', 'giữa', 'như', 'mà', 'này', 'đó', 'mỗi', 'mọi', 'nơi',
]);

export function expandQueryTokens(
  tokens: readonly string[],
  model: SgnsModel,
  topPerToken = 2,
): { expanded: string[]; added: string[] } {
  const seen = new Set(tokens);
  const added: string[] = [];
  for (const tok of tokens) {
    if (tok.length <= 2 || VI_STOPWORDS.has(tok)) continue;
    const neighbors = nearestWords(model, tok, topPerToken);
    for (const nb of neighbors) {
      if (!seen.has(nb.word) && !VI_STOPWORDS.has(nb.word)) {
        seen.add(nb.word);
        added.push(nb.word);
      }
    }
  }
  return {
    expanded: [...tokens, ...added],
    added,
  };
}

/* ==================== u2: RNN vs LSTM Encoder & Jacobian Influence ==================== */

export interface TokenInfluence {
  index: number;
  token: string;
  rnnInfluence: number;
  lstmInfluence: number;
}

export interface LengthInfluencePoint {
  length: number;
  rnnFirstInfluence: number;
  lstmFirstInfluence: number;
}

function spectralNormApprox(mat: number[][], rows: number, cols: number): number {
  let v = new Array<number>(cols).fill(1 / Math.sqrt(cols));
  for (let it = 0; it < 20; it++) {
    const mv = new Array<number>(rows).fill(0);
    for (let r = 0; r < rows; r++) mv[r] = dot(mat[r], v);
    const mtmv = new Array<number>(cols).fill(0);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) mtmv[c] += mat[r][c] * mv[r];
    }
    const nrm = norm2(mtmv) || 1;
    for (let c = 0; c < cols; c++) v[c] = mtmv[c] / nrm;
  }
  const mv = mat.map((row) => dot(row, v));
  return norm2(mv);
}

function frobeniusNormMatrix(mat: number[][]): number {
  let sq = 0;
  for (let i = 0; i < mat.length; i++) {
    for (let j = 0; j < mat[i].length; j++) sq += mat[i][j] * mat[i][j];
  }
  return Math.sqrt(sq);
}

export function analyzeEncoderInfluence(
  tokens: readonly string[],
  opts?: { hiddenDim?: number; seed?: number; forgetBias?: number; rnnScale?: number },
): TokenInfluence[] {
  const T = tokens.length;
  if (T === 0) return [];
  const H = opts?.hiddenDim ?? 16;
  const D = 16;
  const seed = opts?.seed ?? DEFAULT_M8_SEED;
  const forgetBias = opts?.forgetBias ?? 3.5; // sigmoid(3.5) ≈ 0.9707
  const rnnTargetNorm = opts?.rnnScale ?? 0.65;

  const X = tokens.map((tok, t) => tokenUnitVec(`${tok}#${t}`, D, seed));
  const r = createRng8(seed + 505);

  // --- 1. Vanilla RNN: h_t = tanh(x_t W_x + h_{t-1} W_h) ---
  const WxRnn = Array.from({ length: D }, () =>
    Array.from({ length: H }, () => gauss8(r) * 0.2),
  );
  const WhRnnRaw = Array.from({ length: H }, () =>
    Array.from({ length: H }, () => gauss8(r)),
  );
  const whSpec = spectralNormApprox(WhRnnRaw, H, H) || 1;
  const WhRnn = WhRnnRaw.map((row) => row.map((v) => (v / whSpec) * rnnTargetNorm));

  const rnnH: number[][] = [];
  let hPrev = new Array<number>(H).fill(0);
  for (let t = 0; t < T; t++) {
    const hNext = new Array<number>(H);
    for (let j = 0; j < H; j++) {
      let s = 0;
      for (let i = 0; i < D; i++) s += X[t][i] * WxRnn[i][j];
      for (let i = 0; i < H; i++) s += hPrev[i] * WhRnn[i][j];
      hNext[j] = Math.tanh(s);
    }
    rnnH.push(hNext);
    hPrev = hNext;
  }

  // Exact BPTT Jacobian d(h_{T-1}) / d(h_t) and d(h_{T-1}) / d(x_t)
  // Row r of J_h represents sensitivity of output neuron h_{T-1}[r] to h_t[j]
  const rnnInf = new Array<number>(T);
  let Jh: number[][] = Array.from({ length: H }, (_, i) =>
    Array.from({ length: H }, (__, j) => (i === j ? 1 : 0)),
  );
  for (let t = T - 1; t >= 0; t--) {
    const ht = rnnH[t];
    // dz_t = J_h * diag(1 - ht^2)
    const dZ = Jh.map((row) => row.map((v, j) => v * (1 - ht[j] * ht[j])));
    // dX_t = dZ @ WxRnn^T (shape H x D)
    const dX = Array.from({ length: H }, (_, rIdx) => {
      const out = new Array<number>(D).fill(0);
      for (let i = 0; i < D; i++) {
        let s = 0;
        for (let j = 0; j < H; j++) s += dZ[rIdx][j] * WxRnn[i][j];
        out[i] = s;
      }
      return out;
    });
    // Also scale by ||J_h||_F / sqrt(H) or ||dX||_F / ||dX_{T-1}||_F
    rnnInf[t] = frobeniusNormMatrix(dX);

    // Propagate J_h_prev = dZ @ WhRnn^T
    Jh = Array.from({ length: H }, (_, rIdx) => {
      const out = new Array<number>(H).fill(0);
      for (let i = 0; i < H; i++) {
        let s = 0;
        for (let j = 0; j < H; j++) s += dZ[rIdx][j] * WhRnn[i][j];
        out[i] = s;
      }
      return out;
    });
  }

  // --- 2. LSTM: [i, f, g, o] with forget gate bias ≈ +3.5 (f ≈ 0.97) ---
  const WxLstm = Array.from({ length: D }, () =>
    Array.from({ length: 4 * H }, () => gauss8(r) * 0.04),
  );
  const WhLstm = Array.from({ length: H }, () =>
    Array.from({ length: 4 * H }, () => gauss8(r) * 0.01),
  );
  const bLstm = new Array<number>(4 * H).fill(0);
  for (let j = H; j < 2 * H; j++) bLstm[j] = forgetBias; // forget gate
  for (let j = 3 * H; j < 4 * H; j++) bLstm[j] = 1.5; // output gate open

  const lstmStates: Array<{
    i: number[];
    f: number[];
    g: number[];
    o: number[];
    c: number[];
    cPrev: number[];
    h: number[];
  }> = [];

  let hL = new Array<number>(H).fill(0);
  let cL = new Array<number>(H).fill(0);
  for (let t = 0; t < T; t++) {
    const gates = new Array<number>(4 * H);
    for (let j = 0; j < 4 * H; j++) {
      let s = bLstm[j];
      for (let i = 0; i < D; i++) s += X[t][i] * WxLstm[i][j];
      for (let i = 0; i < H; i++) s += hL[i] * WhLstm[i][j];
      gates[j] = s;
    }
    const iGate = gates.slice(0, H).map(sigmoid);
    const fGate = gates.slice(H, 2 * H).map(sigmoid);
    const gGate = gates.slice(2 * H, 3 * H).map(Math.tanh);
    const oGate = gates.slice(3 * H, 4 * H).map(sigmoid);
    const cNext = new Array<number>(H);
    const hNext = new Array<number>(H);
    for (let j = 0; j < H; j++) {
      cNext[j] = fGate[j] * cL[j] + iGate[j] * gGate[j];
      hNext[j] = oGate[j] * Math.tanh(cNext[j]);
    }
    lstmStates.push({
      i: iGate,
      f: fGate,
      g: gGate,
      o: oGate,
      c: cNext,
      cPrev: cL,
      h: hNext,
    });
    hL = hNext;
    cL = cNext;
  }

  const lstmInf = new Array<number>(T);
  let dH: number[][] = Array.from({ length: H }, (_, i) =>
    Array.from({ length: H }, (__, j) => (i === j ? 1 : 0)),
  );
  let dC = Array.from({ length: H }, () => new Array<number>(H).fill(0));

  for (let t = T - 1; t >= 0; t--) {
    const st = lstmStates[t];
    const dGates = Array.from({ length: H }, () => new Array<number>(4 * H).fill(0));
    const dCPrev = Array.from({ length: H }, () => new Array<number>(H).fill(0));

    for (let rIdx = 0; rIdx < H; rIdx++) {
      for (let j = 0; j < H; j++) {
        const tanhC = Math.tanh(st.c[j]);
        const dHVal = dH[rIdx][j];
        const dCTot = dC[rIdx][j] + dHVal * st.o[j] * (1 - tanhC * tanhC);

        dGates[rIdx][j] = dCTot * st.g[j] * st.i[j] * (1 - st.i[j]); // i
        dGates[rIdx][H + j] = dCTot * st.cPrev[j] * st.f[j] * (1 - st.f[j]); // f
        dGates[rIdx][2 * H + j] = dCTot * st.i[j] * (1 - st.g[j] * st.g[j]); // g
        dGates[rIdx][3 * H + j] = dHVal * tanhC * st.o[j] * (1 - st.o[j]); // o
        dCPrev[rIdx][j] = dCTot * st.f[j];
      }
    }

    const dX = Array.from({ length: H }, (_, rIdx) => {
      const out = new Array<number>(D).fill(0);
      for (let i = 0; i < D; i++) {
        let s = 0;
        for (let j = 0; j < 4 * H; j++) s += dGates[rIdx][j] * WxLstm[i][j];
        out[i] = s;
      }
      return out;
    });
    lstmInf[t] = frobeniusNormMatrix(dX);

    dH = Array.from({ length: H }, (_, rIdx) => {
      const out = new Array<number>(H).fill(0);
      for (let i = 0; i < H; i++) {
        let s = 0;
        for (let j = 0; j < 4 * H; j++) s += dGates[rIdx][j] * WhLstm[i][j];
        out[i] = s;
      }
      return out;
    });
    dC = dCPrev;
  }

  const rnnBase = rnnInf[T - 1] || 1;
  const lstmBase = lstmInf[T - 1] || 1;

  return tokens.map((token, idx) => ({
    index: idx,
    token,
    rnnInfluence: rnnInf[idx] / rnnBase,
    lstmInfluence: lstmInf[idx] / lstmBase,
  }));
}

export function benchmarkInfluenceByLength(
  lengths: readonly number[] = [5, 10, 20, 40],
  seed = DEFAULT_M8_SEED,
): LengthInfluencePoint[] {
  return lengths.map((len) => {
    const toks = Array.from({ length: len }, (_, i) => (i === 0 ? 'từ_khóa' : `ngữ_cảnh_${i % 7}`));
    const res = analyzeEncoderInfluence(toks, { seed });
    return {
      length: len,
      rnnFirstInfluence: res[0]?.rnnInfluence ?? 0,
      lstmFirstInfluence: res[0]?.lstmInfluence ?? 0,
    };
  });
}

/* ==================== u3: Bahdanau Additive Attention ==================== */

export interface BahdanauResult {
  queryTokens: string[];
  docTokens: string[];
  matrix: number[][]; // T_q x T_d
  weights: number[]; // length T_d, sums to 1
  entropy: number;
  maxEntropy: number;
  sentences: Array<{
    text: string;
    score: number;
    tokens: string[];
  }>;
  bestSentence: string;
}

export function computeBahdanauAlignment(
  queryText: string,
  docText: string,
  sgnsModel?: SgnsModel,
  opts?: { uniform?: boolean; seed?: number },
): BahdanauResult {
  const qToks = tokenizeVi(queryText);
  const dToks = tokenizeVi(docText);
  const queryTokens = qToks.length > 0 ? qToks : ['hỏi'];
  const docTokens = dToks.length > 0 ? dToks : ['tài_liệu'];
  const seed = opts?.seed ?? DEFAULT_M8_SEED;
  const dim = sgnsModel?.dim ?? 16;

  const getVec = (tok: string): number[] => {
    const idx = sgnsModel?.wordToIdx.get(tok);
    if (idx !== undefined && sgnsModel) {
      const v = sgnsModel.centerEmb[idx];
      const nrm = norm2(v) || 1;
      return v.map((x) => x / nrm);
    }
    return tokenUnitVec(tok, dim, seed);
  };

  const qSet = new Set(queryTokens);
  const qVecs = queryTokens.map(getVec);
  const dVecs = docTokens.map(getVec);

  // Additive alignment matrices W_a, U_a, v_a (deterministic)
  const attnDim = 8;
  const r = createRng8(seed + 711);
  const Wa = Array.from({ length: dim }, () =>
    Array.from({ length: attnDim }, () => gauss8(r) * 0.4),
  );
  const Ua = Array.from({ length: dim }, () =>
    Array.from({ length: attnDim }, () => gauss8(r) * 0.4),
  );
  const va = Array.from({ length: attnDim }, () => gauss8(r) * 0.6);

  const projQ = qVecs.map((qv) =>
    Array.from({ length: attnDim }, (_, k) =>
      qv.reduce((s, val, d) => s + val * Wa[d][k], 0),
    ),
  );
  const projD = dVecs.map((dv) =>
    Array.from({ length: attnDim }, (_, k) =>
      dv.reduce((s, val, d) => s + val * Ua[d][k], 0),
    ),
  );

  const nDoc = docTokens.length;
  const matrix: number[][] = [];
  const avgWeights = new Array<number>(nDoc).fill(0);

  if (opts?.uniform) {
    const u = 1 / nDoc;
    for (let qi = 0; qi < queryTokens.length; qi++) {
      matrix.push(new Array<number>(nDoc).fill(u));
    }
    avgWeights.fill(u);
  } else {
    for (let qi = 0; qi < queryTokens.length; qi++) {
      const scores = new Array<number>(nDoc);
      let maxS = -Infinity;
      for (let di = 0; di < nDoc; di++) {
        let e = 0;
        for (let k = 0; k < attnDim; k++) {
          e += Math.tanh(projQ[qi][k] + projD[di][k]) * va[k];
        }
        // Semantic + exact lexical alignment signal
        const lexBoost =
          docTokens[di] === queryTokens[qi]
            ? 5.0
            : qSet.has(docTokens[di])
              ? 2.5
              : 0;
        const simBoost = 2.0 * cosineSim(qVecs[qi], dVecs[di]);
        const sc = e + lexBoost + simBoost;
        scores[di] = sc;
        if (sc > maxS) maxS = sc;
      }
      let sumExp = 0;
      const row = new Array<number>(nDoc);
      for (let di = 0; di < nDoc; di++) {
        const w = Math.exp(scores[di] - maxS);
        row[di] = w;
        sumExp += w;
      }
      for (let di = 0; di < nDoc; di++) {
        row[di] /= sumExp;
        avgWeights[di] += row[di] / queryTokens.length;
      }
      matrix.push(row);
    }
  }

  let entropy = 0;
  for (let i = 0; i < nDoc; i++) {
    if (avgWeights[i] > 1e-15) {
      entropy -= avgWeights[i] * Math.log(avgWeights[i]);
    }
  }
  const maxEntropy = Math.log(nDoc);

  // Score sentences using attention weights aligned to tokens in each sentence
  const rawSents = splitSentencesVi(docText);
  const sentences = (rawSents.length > 0 ? rawSents : [docText]).map((sent) => {
    const sToks = tokenizeVi(sent);
    const sSet = new Set(sToks);
    let score = 0;
    for (let di = 0; di < nDoc; di++) {
      if (sSet.has(docTokens[di])) score += avgWeights[di];
    }
    return {
      text: sent,
      score: sToks.length > 0 ? score / Math.sqrt(sToks.length) : 0,
      tokens: sToks,
    };
  });

  let bestSentence = sentences[0]?.text ?? docText;
  let bestScore = -Infinity;
  for (const s of sentences) {
    if (s.score > bestScore) {
      bestScore = s.score;
      bestSentence = s.text;
    }
  }

  return {
    queryTokens,
    docTokens,
    matrix,
    weights: avgWeights,
    entropy,
    maxEntropy,
    sentences,
    bestSentence,
  };
}

/* ==================== u4: Transformer Block ==================== */

export function sinusoidalPositionalEncoding(
  maxLen: number,
  dModel: number,
): number[][] {
  const pe = Array.from({ length: maxLen }, () => new Array<number>(dModel).fill(0));
  for (let pos = 0; pos < maxLen; pos++) {
    for (let i = 0; i < dModel; i += 2) {
      const div = Math.exp((i / dModel) * -Math.log(10000));
      pe[pos][i] = Math.sin(pos * div);
      if (i + 1 < dModel) pe[pos][i + 1] = Math.cos(pos * div);
    }
  }
  return pe;
}

export function layerNormRows(X: readonly (readonly number[])[], eps = 1e-5): number[][] {
  return X.map((row) => {
    const d = row.length;
    let mean = 0;
    for (let j = 0; j < d; j++) mean += row[j];
    mean /= d;
    let varSum = 0;
    for (let j = 0; j < d; j++) {
      const diff = row[j] - mean;
      varSum += diff * diff;
    }
    const invStd = 1 / Math.sqrt(varSum / d + eps);
    return row.map((v) => (v - mean) * invStd);
  });
}

export interface SelfAttentionResult {
  out: number[][];
  weights: number[][];
  maxWeight: number;
  meanEntropy: number;
  futureWeightSum: number;
}

export function scaledDotProductAttention(
  Q: readonly (readonly number[])[],
  K: readonly (readonly number[])[],
  V: readonly (readonly number[])[],
  opts?: { scaleSqrtD?: boolean; causalMask?: boolean },
): SelfAttentionResult {
  const Tq = Q.length;
  const Tk = K.length;
  const dk = Q[0]?.length ?? 1;
  const dv = V[0]?.length ?? 1;
  const scale = opts?.scaleSqrtD === false ? 1 : Math.sqrt(dk);
  const causal = opts?.causalMask === true;

  const weights: number[][] = Array.from({ length: Tq }, () => new Array<number>(Tk).fill(0));
  const out: number[][] = Array.from({ length: Tq }, () => new Array<number>(dv).fill(0));

  let maxWeight = 0;
  let entropySum = 0;
  let futureWeightSum = 0;

  for (let i = 0; i < Tq; i++) {
    const rowScores = new Array<number>(Tk);
    let maxS = -Infinity;
    for (let j = 0; j < Tk; j++) {
      if (causal && j > i) {
        rowScores[j] = -Infinity;
        continue;
      }
      const s = dot(Q[i], K[j]) / scale;
      rowScores[j] = s;
      if (s > maxS) maxS = s;
    }
    let sumExp = 0;
    for (let j = 0; j < Tk; j++) {
      if (rowScores[j] === -Infinity) {
        weights[i][j] = 0;
      } else {
        const e = Math.exp(rowScores[j] - maxS);
        weights[i][j] = e;
        sumExp += e;
      }
    }
    let rowEntropy = 0;
    for (let j = 0; j < Tk; j++) {
      const w = sumExp > 0 ? weights[i][j] / sumExp : 0;
      weights[i][j] = w;
      if (w > maxWeight) maxWeight = w;
      if (w > 1e-15) rowEntropy -= w * Math.log(w);
      if (j > i) futureWeightSum += w;
      for (let d = 0; d < dv; d++) {
        out[i][d] += w * V[j][d];
      }
    }
    entropySum += rowEntropy;
  }

  return {
    out,
    weights,
    maxWeight,
    meanEntropy: Tq > 0 ? entropySum / Tq : 0,
    futureWeightSum,
  };
}

export function runScaleCollapseDemo(
  d = 256,
  nTokens = 8,
  seed = DEFAULT_M8_SEED,
): {
  scaled: SelfAttentionResult;
  unscaled: SelfAttentionResult;
} {
  const r = createRng8(seed + 808);
  const Q = Array.from({ length: nTokens }, () =>
    Array.from({ length: d }, () => gauss8(r)),
  );
  const K = Array.from({ length: nTokens }, () =>
    Array.from({ length: d }, () => gauss8(r)),
  );
  const V = Array.from({ length: nTokens }, () =>
    Array.from({ length: d }, () => gauss8(r)),
  );

  return {
    scaled: scaledDotProductAttention(Q, K, V, { scaleSqrtD: true, causalMask: false }),
    unscaled: scaledDotProductAttention(Q, K, V, { scaleSqrtD: false, causalMask: false }),
  };
}

export function compareWordOrderSensitivity(
  sentA = 'chó cắn người',
  sentB = 'người cắn chó',
  opts?: { usePositionalEncoding?: boolean; dModel?: number; seed?: number },
): {
  l2Diff: number;
  cosine: number;
  pooledA: number[];
  pooledB: number[];
} {
  const dModel = opts?.dModel ?? 16;
  const seed = opts?.seed ?? DEFAULT_M8_SEED;
  const usePE = opts?.usePositionalEncoding !== false;
  const pe = sinusoidalPositionalEncoding(16, dModel);

  const encode = (sent: string): number[] => {
    const toks = tokenizeVi(sent);
    const X = toks.map((tok, pos) => {
      const base = tokenUnitVec(tok, dModel, seed);
      if (!usePE) return base;
      return base.map((v, j) => v + 0.6 * pe[pos][j]);
    });
    const attn = scaledDotProductAttention(X, X, X, { scaleSqrtD: true, causalMask: false });
    const normed = layerNormRows(attn.out);
    const pooled = new Array<number>(dModel).fill(0);
    for (let i = 0; i < normed.length; i++) {
      for (let j = 0; j < dModel; j++) pooled[j] += normed[i][j] / normed.length;
    }
    return pooled;
  };

  const pooledA = encode(sentA);
  const pooledB = encode(sentB);
  let sq = 0;
  for (let j = 0; j < dModel; j++) {
    const diff = pooledA[j] - pooledB[j];
    sq += diff * diff;
  }
  return {
    l2Diff: Math.sqrt(sq),
    cosine: cosineSim(pooledA, pooledB),
    pooledA,
    pooledB,
  };
}

export function runQuestionTransformer(
  question: string,
  opts?: {
    scaleSqrtD?: boolean;
    causalMask?: boolean;
    usePositionalEncoding?: boolean;
    dModel?: number;
    seed?: number;
  },
): {
  tokens: string[];
  attn: SelfAttentionResult;
} {
  const rawToks = tokenizeVi(question);
  const tokens = rawToks.length > 0 ? rawToks.slice(0, 10) : ['tại_sao', 'cần', 'mặt_nạ'];
  const dModel = opts?.dModel ?? 64;
  const seed = opts?.seed ?? DEFAULT_M8_SEED;
  const pe = sinusoidalPositionalEncoding(tokens.length, dModel);

  const X = tokens.map((tok, pos) => {
    const base = tokenUnitVec(tok, dModel, seed).map((v) => v * Math.sqrt(dModel));
    if (opts?.usePositionalEncoding === false) return base;
    return base.map((v, j) => v + pe[pos][j]);
  });

  // Deterministic Q/K projections so off-diagonal tokens interact naturally
  const r = createRng8(seed + 404);
  const projScale = 1 / Math.sqrt(dModel);
  const Wq = Array.from({ length: dModel }, () =>
    Array.from({ length: dModel }, () => gauss8(r) * projScale),
  );
  const Wk = Array.from({ length: dModel }, () =>
    Array.from({ length: dModel }, () => gauss8(r) * projScale),
  );
  const Q = X.map((row) =>
    Array.from({ length: dModel }, (_, j) => {
      let s = 0;
      for (let i = 0; i < dModel; i++) s += row[i] * Wq[i][j];
      return s;
    }),
  );
  const K = X.map((row) =>
    Array.from({ length: dModel }, (_, j) => {
      let s = 0;
      for (let i = 0; i < dModel; i++) s += row[i] * Wk[i][j];
      return s;
    }),
  );

  const attn = scaledDotProductAttention(Q, K, X, {
    scaleSqrtD: opts?.scaleSqrtD !== false,
    causalMask: opts?.causalMask !== false,
  });
  return { tokens, attn };
}

/* ==================== u5: RAG Retrieval & Temperature Decoding ==================== */

export interface TfIdfIndex {
  docs: readonly CourseDoc[];
  idf: Map<string, number>;
  docVecs: Map<string, number>[];
}

export function buildTfIdfIndex(docs: readonly CourseDoc[] = COURSE_DOCS): TfIdfIndex {
  const N = docs.length;
  const df = new Map<string, number>();
  const tfList = docs.map((d) => {
    const toks = tokenizeVi(`${d.title} ${d.title} ${d.content}`);
    const tf = new Map<string, number>();
    for (const w of toks) tf.set(w, (tf.get(w) ?? 0) + 1);
    for (const w of tf.keys()) df.set(w, (df.get(w) ?? 0) + 1);
    return tf;
  });

  const idf = new Map<string, number>();
  for (const [w, count] of df.entries()) {
    idf.set(w, Math.log((N + 1) / (count + 1)) + 1);
  }

  const docVecs = tfList.map((tf) => {
    const vec = new Map<string, number>();
    let sq = 0;
    for (const [w, count] of tf.entries()) {
      const weight = (1 + Math.log(count)) * (idf.get(w) ?? 1);
      vec.set(w, weight);
      sq += weight * weight;
    }
    const nrm = Math.sqrt(sq) || 1;
    for (const [w, val] of vec.entries()) vec.set(w, val / nrm);
    return vec;
  });

  return { docs, idf, docVecs };
}

export interface RetrievedDoc {
  doc: CourseDoc;
  score: number;
}

export interface RagAnswerResult {
  found: boolean;
  answer: string;
  sourceDoc: CourseDoc | null;
  topDocs: RetrievedDoc[];
  queryTokens: string[];
  expandedTokens: string[];
  attentionWeights: number[];
  docTokens: string[];
}

function vectorizeQuery(
  tokens: readonly string[],
  addedTokens: readonly string[],
  idf: Map<string, number>,
  docCount: number,
): Map<string, number> {
  const vec = new Map<string, number>();
  for (const w of tokens) {
    vec.set(w, (vec.get(w) ?? 0) + 1);
  }
  for (const w of addedTokens) {
    vec.set(w, (vec.get(w) ?? 0) + 0.4);
  }
  const oovIdf = Math.log(docCount + 1) + 1;
  let sq = 0;
  for (const [w, tf] of vec.entries()) {
    const wIdf = idf.get(w);
    if (wIdf === undefined) {
      // Account for OOV content tokens in the query norm so 1 accidental keyword match cannot score high
      if (!VI_STOPWORDS.has(w)) {
        const oovVal = tf * oovIdf;
        sq += oovVal * oovVal;
      }
      vec.delete(w);
      continue;
    }
    const val = tf * wIdf;
    vec.set(w, val);
    sq += val * val;
  }
  const nrm = Math.sqrt(sq);
  if (nrm > 1e-12) {
    for (const [w, val] of vec.entries()) vec.set(w, val / nrm);
  }
  return vec;
}

function sparseCosine(qVec: Map<string, number>, dVec: Map<string, number>): number {
  let s = 0;
  for (const [w, val] of qVec.entries()) {
    const dv = dVec.get(w);
    if (dv !== undefined) s += val * dv;
  }
  return s;
}

export function retrieveAndAnswer(
  query: string,
  index: TfIdfIndex,
  opts?: {
    topK?: number;
    minScore?: number;
    useExpansion?: boolean;
    sgnsModel?: SgnsModel;
  },
): RagAnswerResult {
  const topK = opts?.topK ?? 3;
  const minScore = opts?.minScore ?? 0.16;
  const queryTokens = tokenizeVi(query);

  if (topK <= 0) {
    return {
      found: false,
      answer:
        'Không tìm thấy trong tài liệu (truy hồi đang đặt k = 0). Không có đoạn căn cứ nên trợ lý từ chối trả lời thay vì bịa đặt.',
      sourceDoc: null,
      topDocs: [],
      queryTokens,
      expandedTokens: [],
      attentionWeights: [],
      docTokens: [],
    };
  }

  let addedTokens: string[] = [];
  if (opts?.useExpansion && opts.sgnsModel) {
    addedTokens = expandQueryTokens(queryTokens, opts.sgnsModel, 2).added;
  }

  const qVec = vectorizeQuery(queryTokens, addedTokens, index.idf, index.docs.length);
  const scored: RetrievedDoc[] = index.docs.map((doc, i) => ({
    doc,
    score: sparseCosine(qVec, index.docVecs[i]),
  }));
  scored.sort((a, b) => b.score - a.score || a.doc.id.localeCompare(b.doc.id));
  const topDocs = scored.slice(0, topK);

  if (topDocs.length === 0 || topDocs[0].score < minScore) {
    return {
      found: false,
      answer:
        'Không tìm thấy trong tài liệu khóa học (điểm tương đồng thấp hơn ngưỡng tin cậy). Trợ lý chỉ trả lời dựa trên kho tài liệu hiện có.',
      sourceDoc: null,
      topDocs,
      queryTokens,
      expandedTokens: addedTokens,
      attentionWeights: [],
      docTokens: [],
    };
  }

  const best = topDocs[0].doc;
  const attn = computeBahdanauAlignment(query, best.content, opts?.sgnsModel);

  return {
    found: true,
    answer: attn.bestSentence,
    sourceDoc: best,
    topDocs,
    queryTokens,
    expandedTokens: addedTokens,
    attentionWeights: attn.weights,
    docTokens: attn.docTokens,
  };
}

export interface RecallReport {
  recalls: Record<number, number>;
  details: Array<{
    question: CourseQuestion;
    topIds: string[];
    rank: number | null;
    hitAt3: boolean;
  }>;
}

export function evaluateRagRecall(
  index: TfIdfIndex,
  questions: readonly CourseQuestion[] = COURSE_SAMPLE_QUESTIONS,
  ks: readonly number[] = [1, 3, 5],
  opts?: { useExpansion?: boolean; sgnsModel?: SgnsModel },
): RecallReport {
  const maxK = Math.max(...ks, 5);
  const hits: Record<number, number> = {};
  for (const k of ks) hits[k] = 0;

  const details = questions.map((q) => {
    const res = retrieveAndAnswer(q.question, index, {
      topK: maxK,
      minScore: 0,
      useExpansion: opts?.useExpansion,
      sgnsModel: opts?.sgnsModel,
    });
    const topIds = res.topDocs.map((d) => d.doc.id);
    const pos = topIds.indexOf(q.targetDocId);
    const rank = pos >= 0 ? pos + 1 : null;
    for (const k of ks) {
      if (rank !== null && rank <= k) hits[k]++;
    }
    return {
      question: q,
      topIds,
      rank,
      hitAt3: rank !== null && rank <= 3,
    };
  });

  const recalls: Record<number, number> = {};
  for (const k of ks) {
    recalls[k] = questions.length > 0 ? hits[k] / questions.length : 0;
  }
  return { recalls, details };
}

export function softmaxTempTopK(
  logits: readonly number[],
  temperature: number,
  topK?: number,
): number[] {
  const n = logits.length;
  if (n === 0) return [];

  // Keep only topK indices if specified
  let allowed: Set<number> | null = null;
  if (topK !== undefined && topK > 0 && topK < n) {
    const idx = Array.from({ length: n }, (_, i) => i).sort(
      (a, b) => logits[b] - logits[a] || a - b,
    );
    allowed = new Set(idx.slice(0, topK));
  }

  if (temperature <= 1e-6) {
    let bestIdx = 0;
    let bestVal = -Infinity;
    for (let i = 0; i < n; i++) {
      if (allowed && !allowed.has(i)) continue;
      if (logits[i] > bestVal) {
        bestVal = logits[i];
        bestIdx = i;
      }
    }
    return logits.map((_, i) => (i === bestIdx ? 1 : 0));
  }

  let maxScaled = -Infinity;
  const scaled = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    if (allowed && !allowed.has(i)) {
      scaled[i] = -Infinity;
      continue;
    }
    const v = logits[i] / temperature;
    scaled[i] = v;
    if (v > maxScaled) maxScaled = v;
  }

  const probs = new Array<number>(n).fill(0);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    if (scaled[i] === -Infinity) continue;
    const e = Math.exp(scaled[i] - maxScaled);
    probs[i] = e;
    sum += e;
  }
  const inv = sum > 0 ? 1 / sum : 1;
  for (let i = 0; i < n; i++) probs[i] *= inv;
  return probs;
}

export function generateDemoSequence(
  contextText: string,
  opts: {
    temperature: number;
    topK?: number;
    seed?: number;
    length?: number;
    available?: boolean;
  },
): { tokens: string[]; text: string; topProbMax: number } {
  if (opts.available === false) {
    return {
      tokens: [],
      text: 'Không có đoạn tài liệu truy hồi nào (k = 0) — trợ lý từ chối sinh câu trả lời để tránh bịa đặt.',
      topProbMax: 0,
    };
  }

  const length = opts.length ?? 10;
  const seed = opts.seed ?? DEFAULT_M8_SEED;
  const r = createRng8(seed + 909);

  // Build candidate pool from context words + extra off-topic vocab words for high-T demo
  const ctxWords = contextText
    .replace(/[.,!?;:()]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0);
  const poolSet = new Set<string>(ctxWords);
  const noisePool = [
    'bầu_trời',
    'cá_vàng',
    'đàn_ghi_ta',
    'cà_phê',
    'xe_đạp',
    'mùa_hè',
    'ngẫu_nhiên',
    'vô_nghĩa',
  ];
  for (const w of noisePool) poolSet.add(w);
  const candidates = Array.from(poolSet);
  const ctxSet = new Set(ctxWords);

  const freq = new Map<string, number>();
  for (const w of ctxWords) freq.set(w, (freq.get(w) ?? 0) + 1);

  let topWord = '';
  let topScore = -Infinity;
  for (const [w, f] of freq.entries()) {
    const sc = f * 100 + w.length;
    if (sc > topScore) {
      topScore = sc;
      topWord = w;
    }
  }

  const baseLogits = candidates.map((w) => {
    const f = freq.get(w) ?? 0;
    return ctxSet.has(w) ? 1.5 + 0.7 * f + (w === topWord ? 0.5 : 0) : -1.2;
  });

  const probs = softmaxTempTopK(baseLogits, opts.temperature, opts.topK);
  const topProbMax = Math.max(...probs);
  const outTokens: string[] = [];

  for (let step = 0; step < length; step++) {
    // At very low temperature (<= 0.1), greedy/low-temp keeps repeating top-1 token if no diversity
    const u = r();
    let cdf = 0;
    let chosen = candidates[candidates.length - 1];
    for (let i = 0; i < probs.length; i++) {
      cdf += probs[i];
      if (u <= cdf) {
        chosen = candidates[i];
        break;
      }
    }
    outTokens.push(chosen);
  }

  return {
    tokens: outTokens,
    text: outTokens.join(' '),
    topProbMax,
  };
}
