import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BANDIT_DAYS,
  FORKLIFT_PENALTY,
  GOAL_REWARD,
  WAREHOUSE_COLS,
  WAREHOUSE_ROWS,
  isForklift,
  isWall,
  rng,
  stateIndex,
  stepWarehouse,
} from '../src/curriculum/products/m10/warehouseEnv.ts';
import {
  benchmarkPpoClip,
  computeGae,
  evaluateBanditBenchmark,
  ppoClippedObjective,
  runBanditSingle,
  runTdLearning,
  runTdMultiSeedExperiment,
  runValueIteration,
} from '../src/curriculum/products/m10/robotEngine.ts';

test('1. Warehouse env: walls hold position, forklift gives -100 + done, counter gives +20 + done, slip=0 is deterministic', () => {
  // Depot (4,0) moving down or left stays at (4,0)
  const stayDown = stepWarehouse(4, 0, 2, 0);
  assert.equal(stayDown.row, 4);
  assert.equal(stayDown.col, 0);
  assert.equal(stayDown.reward, -1);
  assert.equal(stayDown.done, false);

  // Moving into wall (1,2) from (2,2) going up stays at (2,2)
  const hitWall = stepWarehouse(2, 2, 0, 0);
  assert.equal(hitWall.row, 2);
  assert.equal(hitWall.col, 2);
  assert.equal(hitWall.reward, -1);

  // Moving right from (4,0) hits forklift (4,1)
  const fall = stepWarehouse(4, 0, 1, 0);
  assert(isForklift(fall.row, fall.col));
  assert.equal(fall.reward, FORKLIFT_PENALTY);
  assert.equal(fall.done, true);

  // Moving down from (3,7) reaches counter (4,7)
  const goal = stepWarehouse(3, 7, 2, 0);
  assert.equal(goal.row, 4);
  assert.equal(goal.col, 7);
  assert.equal(goal.reward, GOAL_REWARD);
  assert.equal(goal.done, true);

  // Deterministic when slip=0
  const r1 = rng(123);
  const r2 = rng(123);
  assert.deepEqual(stepWarehouse(3, 3, 1, 0, r1), stepWarehouse(3, 3, 1, 0, r2));
  assert.equal(WAREHOUSE_ROWS, 5);
  assert.equal(WAREHOUSE_COLS, 8);
  assert(isWall(1, 2) && isWall(1, 3) && isWall(1, 5) && isWall(0, 5));
});

test('2. Bandit: greedy mean regret > 3x Thompson across >= 100 seeds; UCB1 tries every route at least once', () => {
  const bench = evaluateBanditBenchmark(200, BANDIT_DAYS);
  assert(
    bench.greedy.meanFinalRegret > 3 * bench.thompson.meanFinalRegret,
    `Expected greedy regret (${bench.greedy.meanFinalRegret}) > 3x Thompson (${bench.thompson.meanFinalRegret})`,
  );

  const ucb = runBanditSingle('ucb1', 1000, BANDIT_DAYS);
  for (let k = 0; k < 4; k++) {
    assert(ucb.counts[k] >= 1, `UCB1 must pull route ${k} at least once`);
  }
});

test('3. Value Iteration: Bellman residual < 1e-6; gamma=0.95 -> 9 steps; gamma=0 & 3-iter fail; slip=0.2 -> 11 steps avoiding row 3 cols 1-6', () => {
  const vi95 = runValueIteration({ gamma: 0.95, slip: 0 });
  assert(vi95.bellmanResidual < 1e-6, `Expected Bellman residual < 1e-6, got ${vi95.bellmanResidual}`);
  assert.equal(vi95.reachedCounter, true);
  assert.equal(vi95.steps, 9);

  const vi0 = runValueIteration({ gamma: 0, slip: 0 });
  assert.equal(vi0.reachedCounter, false);

  const vi3 = runValueIteration({ gamma: 0.95, slip: 0, maxIter: 3 });
  assert.equal(vi3.reachedCounter, false);

  const viSlip = runValueIteration({ gamma: 0.95, slip: 0.2 });
  assert(viSlip.bellmanResidual < 1e-6);
  assert.equal(viSlip.reachedCounter, true);
  assert.equal(viSlip.steps, 11);
  const touchesRow3Danger = viSlip.path.some(([r, c]) => r === 3 && c >= 1 && c <= 6);
  assert.equal(touchesRow3Danger, false, 'Slip=0.2 optimal path must avoid row 3 cols 1..6');
});

test('4. TD (20 seeds): Q-learning falls more than SARSA on average and in >= 18/20 seeds; Q greedy path is 9 or 11 steps', () => {
  const exp = runTdMultiSeedExperiment(Array.from({ length: 20 }, (_, i) => i), { eps: 0.1 });
  assert(exp.avgQFalls > exp.avgSarsaFalls, `Expected avg Q falls (${exp.avgQFalls}) > SARSA (${exp.avgSarsaFalls})`);
  assert(exp.qFallsMoreCount >= 18, `Expected Q falls more in >= 18/20 seeds, got ${exp.qFallsMoreCount}`);

  const q0 = runTdLearning('q_learning', { seed: 0, eps: 0.1 });
  assert.equal(q0.reachedCounter, true);
  assert(q0.steps === 9 || q0.steps === 11, `Expected Q-learning path 9 or 11 steps, got ${q0.steps}`);
  assert.equal(stateIndex(4, 0), 32);
});

test('5. PPO: unclipped median max ratio > 10x clipped; unclipped round-1 depot entropy lower; GAE & PPO-clip match hand calculation', () => {
  const cmp = benchmarkPpoClip([0, 1, 2, 3, 4, 5, 6, 7]);
  assert(
    cmp.medianMaxRatioUnclipped > 10 * cmp.medianMaxRatioClipped,
    `Expected unclipped median ratio (${cmp.medianMaxRatioUnclipped}) > 10x clipped (${cmp.medianMaxRatioClipped})`,
  );
  assert(
    cmp.meanRound1EntropyUnclipped < cmp.meanRound1EntropyClipped,
    `Expected unclipped round-1 entropy (${cmp.meanRound1EntropyUnclipped}) < clipped (${cmp.meanRound1EntropyClipped})`,
  );

  // Hand calculation verification (matches m10-u4 exercise math)
  const { advantages, returns } = computeGae([1.0, 2.0, 0.5, 4.0], [0.8, 1.5, 1.2, 2.0], 3.0, [0, 1, 0, 0], 0.9, 0.8);
  assert(Math.abs(advantages[1] - 0.5) < 1e-8);
  assert(Math.abs(advantages[0] - 1.91) < 1e-7);
  assert(Math.abs(returns[0] - (1.91 + 0.8)) < 1e-7);

  const lpOld = [-1.0, -1.0, -1.0, -1.0];
  const lpNew = [
    -1.0 + Math.log(1.5),
    -1.0 + Math.log(0.6),
    -1.0 + Math.log(0.5),
    -1.0 + Math.log(1.4),
  ];
  const obj = ppoClippedObjective(lpNew, lpOld, [2.0, 2.0, -1.0, -1.0], 0.2);
  assert(Math.abs(obj - 0.35) < 1e-7, `Expected PPO obj = 0.35, got ${obj}`);
});

test('6. Multi-seed experiment: fall diff CI excludes 0, and cherry-picking seeds flips return winner', () => {
  const exp = runTdMultiSeedExperiment(Array.from({ length: 20 }, (_, i) => i), { eps: 0.1, bootSeed: 42, nBoot: 2000 });
  assert.equal(exp.fallDiffCI.containsZero, false, `Fall diff CI should exclude 0: [${exp.fallDiffCI.ciLow}, ${exp.fallDiffCI.ciHigh}]`);

  const qRow = exp.rows[exp.seedFavorsQReturn];
  const sRow = exp.rows[exp.seedFavorsSarsaReturn];
  assert(qRow.qMeanReturn > qRow.sarsaMeanReturn, 'Expected seedFavorsQReturn to have Q > SARSA');
  assert(sRow.sarsaMeanReturn > sRow.qMeanReturn, 'Expected seedFavorsSarsaReturn to have SARSA > Q');
});
