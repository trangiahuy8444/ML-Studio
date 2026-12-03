import {
  BANDIT_DAYS,
  BEST_ROUTE_IDX,
  COUNTER,
  DEPOT,
  NUM_STATES,
  ROUTE_TRUE_PROBS,
  STREET_ROUTES,
  WAREHOUSE_COLS,
  WAREHOUSE_ROWS,
  isForklift,
  isTerminal,
  isWall,
  rng,
  sampleBeta,
  stateIndex,
  stepWarehouse,
} from './warehouseEnv.ts';

export const DEFAULT_M10_SEED = 0;

// =====================================================================
// u1: Multi-Armed Bandit (Tuyến giao ngoài phố)
// =====================================================================

export type BanditStrategy = 'greedy' | 'eps_greedy' | 'ucb1' | 'thompson';

export interface BanditSingleRun {
  strategy: BanditStrategy;
  counts: number[];
  estimates: number[];
  regretCurve: number[];
  totalRegret: number;
  chosenBestMost: boolean;
  recommendedRoute: number;
}

export function runBanditSingle(
  strategy: BanditStrategy,
  seed: number,
  days = BANDIT_DAYS,
  eps = 0.1,
): BanditSingleRun {
  const r = rng(seed);
  const K = STREET_ROUTES.length;
  const counts = new Array(K).fill(0);
  const estimates = new Array(K).fill(0);
  const alphas = new Array(K).fill(1);
  const betas = new Array(K).fill(1);
  const regretCurve: number[] = [];
  const pBest = ROUTE_TRUE_PROBS[BEST_ROUTE_IDX];
  let totalRegret = 0;

  for (let t = 1; t <= days; t++) {
    let arm = 0;
    if (strategy === 'greedy') {
      let best = -Infinity;
      for (let k = 0; k < K; k++) {
        if (estimates[k] > best) {
          best = estimates[k];
          arm = k;
        }
      }
    } else if (strategy === 'eps_greedy') {
      if (r() < eps) {
        arm = Math.floor(r() * K);
      } else {
        let best = -Infinity;
        for (let k = 0; k < K; k++) {
          if (estimates[k] > best) {
            best = estimates[k];
            arm = k;
          }
        }
      }
    } else if (strategy === 'ucb1') {
      const unvisited = counts.indexOf(0);
      if (unvisited >= 0) {
        arm = unvisited;
      } else {
        let best = -Infinity;
        for (let k = 0; k < K; k++) {
          const score = estimates[k] + Math.sqrt((2 * Math.log(t)) / counts[k]);
          if (score > best) {
            best = score;
            arm = k;
          }
        }
      }
    } else {
      // Thompson Sampling (Beta-Bernoulli)
      let best = -Infinity;
      for (let k = 0; k < K; k++) {
        const sample = sampleBeta(alphas[k], betas[k], r);
        if (sample > best) {
          best = sample;
          arm = k;
        }
      }
    }

    const reward = r() < ROUTE_TRUE_PROBS[arm] ? 1 : 0;
    counts[arm]++;
    estimates[arm] += (reward - estimates[arm]) / counts[arm];
    alphas[arm] += reward;
    betas[arm] += 1 - reward;

    totalRegret += pBest - ROUTE_TRUE_PROBS[arm];
    regretCurve.push(totalRegret);
  }

  let mostArm = 0;
  for (let k = 1; k < K; k++) {
    if (counts[k] > counts[mostArm]) mostArm = k;
  }

  return {
    strategy,
    counts,
    estimates,
    regretCurve,
    totalRegret,
    chosenBestMost: mostArm === BEST_ROUTE_IDX,
    recommendedRoute: mostArm,
  };
}

export interface BanditStrategySummary {
  strategy: BanditStrategy;
  label: string;
  meanRegretCurve: number[];
  meanFinalRegret: number;
  foundBestRate: number;
  meanCounts: number[];
  meanEstimates: number[];
}

export function evaluateBanditBenchmark(
  nSeeds = 200,
  days = BANDIT_DAYS,
): Record<BanditStrategy, BanditStrategySummary> {
  const defs: { strategy: BanditStrategy; label: string }[] = [
    { strategy: 'greedy', label: 'Tham lam (ε = 0)' },
    { strategy: 'eps_greedy', label: 'ε-greedy (0,1)' },
    { strategy: 'ucb1', label: 'UCB1' },
    { strategy: 'thompson', label: 'Thompson Sampling' },
  ];

  const out = {} as Record<BanditStrategy, BanditStrategySummary>;
  for (const def of defs) {
    const curveSum = new Array(days).fill(0);
    const countSum = [0, 0, 0, 0];
    const estSum = [0, 0, 0, 0];
    let bestCount = 0;

    for (let s = 0; s < nSeeds; s++) {
      const res = runBanditSingle(def.strategy, 1000 + s, days);
      for (let d = 0; d < days; d++) curveSum[d] += res.regretCurve[d];
      for (let k = 0; k < 4; k++) {
        countSum[k] += res.counts[k];
        estSum[k] += res.estimates[k];
      }
      if (res.chosenBestMost) bestCount++;
    }

    out[def.strategy] = {
      strategy: def.strategy,
      label: def.label,
      meanRegretCurve: curveSum.map((v) => v / nSeeds),
      meanFinalRegret: curveSum[days - 1] / nSeeds,
      foundBestRate: bestCount / nSeeds,
      meanCounts: countSum.map((v) => v / nSeeds),
      meanEstimates: estSum.map((v) => v / nSeeds),
    };
  }
  return out;
}

// =====================================================================
// u2: Quy hoạch động MDP (Value Iteration)
// =====================================================================

export interface ViSnapshot {
  iter: number;
  V: number[];
  policy: number[];
  maxDiff: number;
}

export interface ValueIterationResult {
  V: number[];
  policy: number[];
  snapshots: ViSnapshot[];
  iterations: number;
  bellmanResidual: number;
  path: [number, number][];
  reachedCounter: boolean;
  fellForklift: boolean;
  steps: number;
}

function greedyPolicyFromV(V: readonly number[], gamma: number, slip: number): {
  policy: number[];
  Vnext: number[];
} {
  const policy = new Array(NUM_STATES).fill(0);
  const Vnext = new Array(NUM_STATES).fill(0);

  for (let r = 0; r < WAREHOUSE_ROWS; r++) {
    for (let c = 0; c < WAREHOUSE_COLS; c++) {
      const s = stateIndex(r, c);
      if (isWall(r, c) || isTerminal(r, c)) continue;

      let bestQ = -Infinity;
      let bestA = 0;
      for (let a = 0; a < 4; a++) {
        let q = 0;
        for (let ea = 0; ea < 4; ea++) {
          const p = (ea === a ? 1 - slip : 0) + slip * 0.25;
          if (p === 0) continue;
          const out = stepWarehouse(r, c, ea, 0);
          q += p * (out.reward + (out.done ? 0 : gamma * V[out.state]));
        }
        if (q > bestQ + 1e-12) {
          bestQ = q;
          bestA = a;
        }
      }
      Vnext[s] = bestQ;
      policy[s] = bestA;
    }
  }
  return { policy, Vnext };
}

export function rolloutDeterministicPolicy(
  policy: readonly number[],
  maxSteps = 40,
): { path: [number, number][]; reachedCounter: boolean; fellForklift: boolean } {
  const path: [number, number][] = [[DEPOT[0], DEPOT[1]]];
  let r = DEPOT[0];
  let c = DEPOT[1];
  for (let st = 0; st < maxSteps; st++) {
    const a = policy[stateIndex(r, c)];
    const out = stepWarehouse(r, c, a, 0);
    r = out.row;
    c = out.col;
    path.push([r, c]);
    if (out.reachedCounter) return { path, reachedCounter: true, fellForklift: false };
    if (out.fellForklift) return { path, reachedCounter: false, fellForklift: true };
  }
  return { path, reachedCounter: false, fellForklift: false };
}

export function runValueIteration(opts: {
  gamma?: number;
  slip?: number;
  maxIter?: number;
  tol?: number;
} = {}): ValueIterationResult {
  const gamma = opts.gamma ?? 0.95;
  const slip = opts.slip ?? 0;
  const maxIter = opts.maxIter ?? 500;
  const tol = opts.tol ?? 1e-9;

  let V = new Array(NUM_STATES).fill(0);
  const snapshots: ViSnapshot[] = [
    { iter: 0, V: [...V], policy: new Array(NUM_STATES).fill(0), maxDiff: 0 },
  ];

  let iterations = 0;
  for (let it = 1; it <= maxIter; it++) {
    iterations = it;
    const { Vnext, policy } = greedyPolicyFromV(V, gamma, slip);
    let maxDiff = 0;
    for (let s = 0; s < NUM_STATES; s++) {
      const diff = Math.abs(Vnext[s] - V[s]);
      if (diff > maxDiff) maxDiff = diff;
    }
    V = Vnext;
    snapshots.push({ iter: it, V: [...V], policy, maxDiff });
    if (maxDiff < tol) break;
  }

  const finalStep = greedyPolicyFromV(V, gamma, slip);
  let bellmanResidual = 0;
  for (let s = 0; s < NUM_STATES; s++) {
    const diff = Math.abs(finalStep.Vnext[s] - V[s]);
    if (diff > bellmanResidual) bellmanResidual = diff;
  }

  const rollout = rolloutDeterministicPolicy(finalStep.policy, 40);

  return {
    V,
    policy: finalStep.policy,
    snapshots,
    iterations,
    bellmanResidual,
    path: rollout.path,
    reachedCounter: rollout.reachedCounter,
    fellForklift: rollout.fellForklift,
    steps: rollout.path.length - 1,
  };
}

// =====================================================================
// u3: TD Learning (Q-learning & SARSA)
// =====================================================================

export type TdAlgo = 'q_learning' | 'sarsa';

export interface TdRunResult {
  algo: TdAlgo;
  seed: number;
  Q: number[][];
  V: number[];
  policy: number[];
  falls: number;
  episodeReturns: number[];
  meanReturn: number;
  path: [number, number][];
  reachedCounter: boolean;
  steps: number;
}

function argmaxAction(qRow: readonly number[]): number {
  let best = -Infinity;
  let bestA = 0;
  for (let a = 0; a < 4; a++) {
    if (qRow[a] > best) {
      best = qRow[a];
      bestA = a;
    }
  }
  return bestA;
}

export function runTdLearning(
  algo: TdAlgo,
  opts: {
    seed?: number;
    episodes?: number;
    maxSteps?: number;
    alpha?: number;
    eps?: number;
    gamma?: number;
    slip?: number;
  } = {},
): TdRunResult {
  const seed = opts.seed ?? DEFAULT_M10_SEED;
  const episodes = opts.episodes ?? 500;
  const maxSteps = opts.maxSteps ?? 200;
  const alpha = opts.alpha ?? 0.5;
  const eps = opts.eps ?? 0.1;
  const gamma = opts.gamma ?? 1.0;
  const slip = opts.slip ?? 0;

  const r = rng(seed);
  const Q = Array.from({ length: NUM_STATES }, () => [0, 0, 0, 0]);
  const pickEpsGreedy = (s: number): number => {
    if (r() < eps) return Math.floor(r() * 4);
    return argmaxAction(Q[s]);
  };

  let falls = 0;
  const episodeReturns: number[] = [];
  let sumRet = 0;

  for (let ep = 0; ep < episodes; ep++) {
    let row = DEPOT[0];
    let col = DEPOT[1];
    let s = stateIndex(row, col);
    let a = algo === 'sarsa' ? pickEpsGreedy(s) : 0;
    let epRet = 0;

    for (let step = 0; step < maxSteps; step++) {
      if (algo === 'q_learning') a = pickEpsGreedy(s);
      const out = stepWarehouse(row, col, a, slip, r);
      epRet += out.reward;
      if (out.fellForklift) falls++;

      const ns = out.state;
      if (algo === 'q_learning') {
        const nextMax = out.done ? 0 : Math.max(...Q[ns]);
        Q[s][a] += alpha * (out.reward + gamma * nextMax - Q[s][a]);
      } else {
        const na = out.done ? 0 : pickEpsGreedy(ns);
        const nextVal = out.done ? 0 : Q[ns][na];
        Q[s][a] += alpha * (out.reward + gamma * nextVal - Q[s][a]);
        a = na;
      }

      row = out.row;
      col = out.col;
      s = ns;
      if (out.done) break;
    }
    episodeReturns.push(epRet);
    sumRet += epRet;
  }

  const policy = Q.map((qRow) => argmaxAction(qRow));
  const V = Q.map((qRow) => Math.max(...qRow));
  const rollout = rolloutDeterministicPolicy(policy, 40);

  return {
    algo,
    seed,
    Q,
    V,
    policy,
    falls,
    episodeReturns,
    meanReturn: sumRet / episodes,
    path: rollout.path,
    reachedCounter: rollout.reachedCounter,
    steps: rollout.path.length - 1,
  };
}

// =====================================================================
// u4: GAE & Tabular PPO (Có clip vs Tắt clip)
// =====================================================================

export function computeGae(
  rewards: readonly number[],
  values: readonly number[],
  nextValue: number,
  dones: readonly number[],
  gamma = 0.99,
  lam = 0.95,
): { advantages: number[]; returns: number[] } {
  const T = rewards.length;
  const advantages = new Array(T).fill(0);
  let gae = 0;
  for (let t = T - 1; t >= 0; t--) {
    const nonTerm = 1 - dones[t];
    const vNext = t === T - 1 ? nextValue : values[t + 1];
    const delta = rewards[t] + gamma * vNext * nonTerm - values[t];
    gae = delta + gamma * lam * nonTerm * gae;
    advantages[t] = gae;
  }
  const returns = advantages.map((adv, t) => adv + values[t]);
  return { advantages, returns };
}

export function ppoClippedObjective(
  logpNew: readonly number[],
  logpOld: readonly number[],
  advantages: readonly number[],
  clipEps = 0.2,
): number {
  let sum = 0;
  for (let i = 0; i < logpNew.length; i++) {
    const ratio = Math.exp(logpNew[i] - logpOld[i]);
    const surr1 = ratio * advantages[i];
    const clipped = Math.max(1 - clipEps, Math.min(1 + clipEps, ratio));
    const surr2 = clipped * advantages[i];
    sum += Math.min(surr1, surr2);
  }
  return logpNew.length > 0 ? sum / logpNew.length : 0;
}

function softmax4(logits: readonly number[]): [number, number, number, number] {
  const m = Math.max(logits[0], logits[1], logits[2], logits[3]);
  const e0 = Math.exp(logits[0] - m);
  const e1 = Math.exp(logits[1] - m);
  const e2 = Math.exp(logits[2] - m);
  const e3 = Math.exp(logits[3] - m);
  const sm = e0 + e1 + e2 + e3;
  return [e0 / sm, e1 / sm, e2 / sm, e3 / sm];
}

function entropy4(probs: readonly number[]): number {
  let h = 0;
  for (let k = 0; k < 4; k++) {
    if (probs[k] > 1e-12) h -= probs[k] * Math.log(probs[k]);
  }
  return h;
}

export interface PpoRunResult {
  seed: number;
  useClip: boolean;
  theta: number[][];
  V: number[];
  policy: number[];
  roundReturns: number[];
  depotEntropyByRound: number[];
  maxRatioByRound: number[];
  round1Entropy: number;
  maxRatioOverall: number;
  fallsDuringTrain: number;
  path: [number, number][];
  reachedCounter: boolean;
  steps: number;
}

export function runTabularPpo(opts: {
  seed?: number;
  useClip?: boolean;
  rounds?: number;
  episodesPerRound?: number;
  maxSteps?: number;
  epochs?: number;
  lr?: number;
  clipEps?: number;
  gamma?: number;
  lam?: number;
  vLr?: number;
} = {}): PpoRunResult {
  const seed = opts.seed ?? DEFAULT_M10_SEED;
  const useClip = opts.useClip ?? true;
  const rounds = opts.rounds ?? 50;
  const episodesPerRound = opts.episodesPerRound ?? 16;
  const maxSteps = opts.maxSteps ?? 100;
  const epochs = opts.epochs ?? 10;
  const lr = opts.lr ?? 0.05;
  const clipEps = opts.clipEps ?? 0.2;
  const gamma = opts.gamma ?? 0.99;
  const lam = opts.lam ?? 0.95;
  const vLr = opts.vLr ?? 0.1;

  const r = rng(seed);
  const theta = Array.from({ length: NUM_STATES }, () => [0, 0, 0, 0]);
  const V = new Array(NUM_STATES).fill(0);
  const depotIdx = stateIndex(DEPOT[0], DEPOT[1]);

  const roundReturns: number[] = [];
  const depotEntropyByRound: number[] = [];
  const maxRatioByRound: number[] = [];
  let maxRatioOverall = 1;
  let fallsDuringTrain = 0;

  for (let round = 0; round < rounds; round++) {
    const states: number[] = [];
    const actions: number[] = [];
    const oldLogP: number[] = [];
    const advs: number[] = [];
    const rets: number[] = [];
    let sumRet = 0;

    for (let ep = 0; ep < episodesPerRound; ep++) {
      let row = DEPOT[0];
      let col = DEPOT[1];
      let epRet = 0;
      const epS: number[] = [];
      const epA: number[] = [];
      const epLP: number[] = [];
      const epR: number[] = [];
      const epD: number[] = [];
      const epV: number[] = [];

      for (let st = 0; st < maxSteps; st++) {
        const s = stateIndex(row, col);
        const probs = softmax4(theta[s]);
        const u = r();
        let a = 3;
        let acc = 0;
        for (let k = 0; k < 4; k++) {
          acc += probs[k];
          if (u <= acc) {
            a = k;
            break;
          }
        }
        const out = stepWarehouse(row, col, a, 0);
        epRet += out.reward;
        if (out.fellForklift) fallsDuringTrain++;
        epS.push(s);
        epA.push(a);
        epLP.push(Math.log(Math.max(probs[a], 1e-12)));
        epR.push(out.reward);
        epD.push(out.done ? 1 : 0);
        epV.push(V[s]);
        row = out.row;
        col = out.col;
        if (out.done) break;
      }

      sumRet += epRet;
      const lastDone = epD[epD.length - 1] === 1;
      const nextV = lastDone ? 0 : V[stateIndex(row, col)];
      const { advantages: epAdv, returns: epRetVec } = computeGae(
        epR,
        epV,
        nextV,
        epD,
        gamma,
        lam,
      );

      for (let t = 0; t < epS.length; t++) {
        states.push(epS[t]);
        actions.push(epA[t]);
        oldLogP.push(epLP[t]);
        advs.push(epAdv[t]);
        rets.push(epRetVec[t]);
      }
    }

    roundReturns.push(sumRet / episodesPerRound);

    const meanAdv = advs.reduce((a, b) => a + b, 0) / Math.max(1, advs.length);
    const varAdv =
      advs.reduce((a, b) => a + (b - meanAdv) * (b - meanAdv), 0) /
      Math.max(1, advs.length);
    const stdAdv = Math.sqrt(varAdv) + 1e-8;
    const normAdvs = advs.map((a) => (a - meanAdv) / stdAdv);

    for (let i = 0; i < states.length; i++) {
      V[states[i]] += vLr * (rets[i] - V[states[i]]);
    }

    let maxR = 1;
    for (let epoch = 0; epoch < epochs; epoch++) {
      for (let i = 0; i < states.length; i++) {
        const s = states[i];
        const a = actions[i];
        const A = normAdvs[i];
        const probs = softmax4(theta[s]);
        const logp = Math.log(Math.max(probs[a], 1e-12));
        const ratio = Math.exp(Math.min(30, logp - oldLogP[i]));
        if (ratio > maxR) maxR = ratio;

        let coeff = ratio * A;
        if (useClip && ((A > 0 && ratio > 1 + clipEps) || (A < 0 && ratio < 1 - clipEps))) {
          coeff = 0;
        }
        for (let k = 0; k < 4; k++) {
          theta[s][k] += lr * coeff * ((k === a ? 1 : 0) - probs[k]);
        }
      }
    }

    if (maxR > maxRatioOverall) maxRatioOverall = maxR;
    maxRatioByRound.push(maxR);
    depotEntropyByRound.push(entropy4(softmax4(theta[depotIdx])));
  }

  const policy = theta.map((row) => argmaxAction(row));
  const rollout = rolloutDeterministicPolicy(policy, 40);

  return {
    seed,
    useClip,
    theta,
    V,
    policy,
    roundReturns,
    depotEntropyByRound,
    maxRatioByRound,
    round1Entropy: depotEntropyByRound[0] ?? Math.log(4),
    maxRatioOverall,
    fallsDuringTrain,
    path: rollout.path,
    reachedCounter: rollout.reachedCounter,
    steps: rollout.path.length - 1,
  };
}

export interface PpoClipComparison {
  seeds: number[];
  clipped: PpoRunResult[];
  unclipped: PpoRunResult[];
  medianMaxRatioClipped: number;
  medianMaxRatioUnclipped: number;
  meanRound1EntropyClipped: number;
  meanRound1EntropyUnclipped: number;
}

function medianOf(arr: readonly number[]): number {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function benchmarkPpoClip(
  seeds: readonly number[] = [0, 1, 2, 3, 4, 5, 6, 7],
): PpoClipComparison {
  const clipped = seeds.map((s) => runTabularPpo({ seed: s, useClip: true }));
  const unclipped = seeds.map((s) => runTabularPpo({ seed: s, useClip: false }));
  return {
    seeds: [...seeds],
    clipped,
    unclipped,
    medianMaxRatioClipped: medianOf(clipped.map((r) => r.maxRatioOverall)),
    medianMaxRatioUnclipped: medianOf(unclipped.map((r) => r.maxRatioOverall)),
    meanRound1EntropyClipped:
      clipped.reduce((a, b) => a + b.round1Entropy, 0) / Math.max(1, clipped.length),
    meanRound1EntropyUnclipped:
      unclipped.reduce((a, b) => a + b.round1Entropy, 0) / Math.max(1, unclipped.length),
  };
}

// =====================================================================
// u5: Thí nghiệm đa hạt giống & Paired Bootstrap CI
// =====================================================================

export interface BootstrapCI {
  mean: number;
  ciLow: number;
  ciHigh: number;
  containsZero: boolean;
}

export function pairedBootstrapCI(
  diffs: readonly number[],
  nBoot = 2000,
  seed = 42,
): BootstrapCI {
  const n = diffs.length;
  const r = rng(seed);
  const bootMeans: number[] = new Array(nBoot);
  for (let b = 0; b < nBoot; b++) {
    let s = 0;
    for (let i = 0; i < n; i++) {
      s += diffs[Math.floor(r() * n)];
    }
    bootMeans[b] = s / n;
  }
  bootMeans.sort((a, b) => a - b);
  const lowIdx = Math.floor(0.025 * nBoot);
  const highIdx = Math.min(nBoot - 1, Math.floor(0.975 * nBoot));
  const ciLow = bootMeans[lowIdx];
  const ciHigh = bootMeans[highIdx];
  const mean = diffs.reduce((a, b) => a + b, 0) / Math.max(1, n);
  return {
    mean,
    ciLow,
    ciHigh,
    containsZero: ciLow <= 0 && ciHigh >= 0,
  };
}

export interface TdSeedRow {
  seed: number;
  qFalls: number;
  sarsaFalls: number;
  qMeanReturn: number;
  sarsaMeanReturn: number;
  qReached: boolean;
  sarsaReached: boolean;
  qSteps: number;
  sarsaSteps: number;
}

export interface TdMultiSeedExperiment {
  rows: TdSeedRow[];
  qFallsMoreCount: number;
  avgQFalls: number;
  avgSarsaFalls: number;
  avgQReturn: number;
  avgSarsaReturn: number;
  fallDiffCI: BootstrapCI; // Q_falls - SARSA_falls
  returnDiffCI: BootstrapCI; // SARSA_ret - Q_ret
  seedFavorsQReturn: number;
  seedFavorsSarsaReturn: number;
  threeSeedsFavorQ: number[];
}

export function runTdMultiSeedExperiment(
  seeds: readonly number[] = Array.from({ length: 20 }, (_, i) => i),
  opts: { eps?: number; bootSeed?: number; nBoot?: number } = {},
): TdMultiSeedExperiment {
  const eps = opts.eps ?? 0.1;
  const bootSeed = opts.bootSeed ?? 42;
  const nBoot = opts.nBoot ?? 2000;

  const rows: TdSeedRow[] = seeds.map((s) => {
    const qr = runTdLearning('q_learning', { seed: s, eps });
    const sr = runTdLearning('sarsa', { seed: s, eps });
    return {
      seed: s,
      qFalls: qr.falls,
      sarsaFalls: sr.falls,
      qMeanReturn: qr.meanReturn,
      sarsaMeanReturn: sr.meanReturn,
      qReached: qr.reachedCounter,
      sarsaReached: sr.reachedCounter,
      qSteps: qr.steps,
      sarsaSteps: sr.steps,
    };
  });

  const qFallsMoreCount = rows.filter((r) => r.qFalls > r.sarsaFalls).length;
  const avgQFalls = rows.reduce((a, b) => a + b.qFalls, 0) / rows.length;
  const avgSarsaFalls = rows.reduce((a, b) => a + b.sarsaFalls, 0) / rows.length;
  const avgQReturn = rows.reduce((a, b) => a + b.qMeanReturn, 0) / rows.length;
  const avgSarsaReturn = rows.reduce((a, b) => a + b.sarsaMeanReturn, 0) / rows.length;

  const fallDiffs = rows.map((r) => r.qFalls - r.sarsaFalls);
  const retDiffs = rows.map((r) => r.sarsaMeanReturn - r.qMeanReturn);

  const fallDiffCI = pairedBootstrapCI(fallDiffs, nBoot, bootSeed);
  const returnDiffCI = pairedBootstrapCI(retDiffs, nBoot, bootSeed);

  const sortedByQAdv = [...rows].sort(
    (a, b) => (b.qMeanReturn - b.sarsaMeanReturn) - (a.qMeanReturn - a.sarsaMeanReturn),
  );
  const seedFavorsQReturn = sortedByQAdv[0].seed;
  const seedFavorsSarsaReturn = sortedByQAdv[sortedByQAdv.length - 1].seed;
  const threeSeedsFavorQ = sortedByQAdv.slice(0, 3).map((r) => r.seed);

  return {
    rows,
    qFallsMoreCount,
    avgQFalls,
    avgSarsaFalls,
    avgQReturn,
    avgSarsaReturn,
    fallDiffCI,
    returnDiffCI,
    seedFavorsQReturn,
    seedFavorsSarsaReturn,
    threeSeedsFavorQ,
  };
}
