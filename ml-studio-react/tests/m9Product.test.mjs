import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPaperGraph,
  shuffled,
} from '../src/curriculum/products/m9/paperGraph.ts';
import {
  DEFAULT_M9_SEED,
  buildNormalizedLaplacian,
  checkPermutationEquivariance,
  computeMaskedAttention,
  dirichletEnergy,
  evaluateLinkPrediction,
  jacobiEigenSymmetric,
  oneHotLabels,
  propagateFeatures,
  spectralClustering3,
  trainGcn2Layer,
} from '../src/curriculum/products/m9/graphEngine.ts';

test('1. Paper graph generator matches 60 nodes, 116 edges, 13 cross edges, deterministic, and 80 disjoint cross-topic noise edges', () => {
  const g1 = buildPaperGraph();
  const g2 = buildPaperGraph();
  assert.equal(g1.nodes.length, 60);
  assert.equal(g1.edgeCount, 116);
  assert.equal(g1.crossEdgeCount, 13);
  assert.equal(g1.maxDegree, 8);
  assert(g1.isolatedNodes.length >= 1, 'Expected at least 1 degree-0 isolated node');
  assert.deepEqual(g1.edges, g2.edges);
  assert.deepEqual(g1.X, g2.X);

  assert.equal(g1.noiseEdges.length, 80);
  const edgeSet = new Set(g1.edges.map(([u, v]) => `${u},${v}`));
  const noiseSet = new Set();
  for (const [u, v] of g1.noiseEdges) {
    assert(u < v);
    assert.notEqual(g1.topics[u], g1.topics[v], 'Noise edge must cross topics');
    const key = `${u},${v}`;
    assert(!edgeSet.has(key), `Noise edge ${key} must not duplicate real edge`);
    assert(!noiseSet.has(key), `Noise edge ${key} must be unique`);
    noiseSet.add(key);
  }
});

test('2. Normalized Laplacian is symmetric with eigenvalues in [0, 2], min ≈ 0, true Dirichlet < shuffled, spectral clustering >= 85%', () => {
  const g = buildPaperGraph();
  const L = buildNormalizedLaplacian(60, g.edges);
  for (let i = 0; i < 60; i++) {
    for (let j = i + 1; j < 60; j++) {
      assert(Math.abs(L[i][j] - L[j][i]) < 1e-12, `Laplacian not symmetric at (${i},${j})`);
    }
  }

  const eig = jacobiEigenSymmetric(L);
  assert(Math.abs(eig.values[0]) < 1e-9, `Smallest eigenvalue expected ≈ 0, got ${eig.values[0]}`);
  for (const ev of eig.values) {
    assert(ev >= -1e-9 && ev <= 2 + 1e-9, `Eigenvalue ${ev} out of [0, 2]`);
  }

  const eTrue = dirichletEnergy(g.edges, oneHotLabels(g.topics));
  const eShuf = dirichletEnergy(g.edges, oneHotLabels(shuffled(g.topics, 42)));
  assert.equal(eTrue, 13);
  assert(eTrue < eShuf, `Expected Dirichlet true (${eTrue}) < shuffled (${eShuf})`);

  const cluster = spectralClustering3(eig, g.topics);
  assert(cluster.accuracy >= 0.85, `Expected spectral clustering >= 85%, got ${(cluster.accuracy * 100).toFixed(1)}%`);
});

test('3. Unnormalized A+I explodes > 100x at layer 4 while normalized stays < 2x; 30-layer renorm drops accuracy vs 2-layer', () => {
  const g = buildPaperGraph();
  const unnorm = propagateFeatures(g.X, g.edges, 8, 'unnormalized', g.labeledMask, g.topics);
  const renorm = propagateFeatures(g.X, g.edges, 30, 'gcn_renorm', g.labeledMask, g.topics);

  assert(
    unnorm.normRatios[4] > 100,
    `Expected unnormalized 4-layer norm ratio > 100, got ${unnorm.normRatios[4]}`,
  );
  assert(
    renorm.normRatios[4] < 2,
    `Expected normalized 4-layer norm ratio < 2, got ${renorm.normRatios[4]}`,
  );
  assert(
    renorm.accByLayer[30] < renorm.accByLayer[2],
    `Expected 30-layer acc (${renorm.accByLayer[30]}) < 2-layer acc (${renorm.accByLayer[2]})`,
  );
});

test('4. Permutation equivariance: mean MPNN gives 0 changed predictions while order-dependent aggregator changes >= 5', () => {
  const g = buildPaperGraph();
  const eq = checkPermutationEquivariance(g.X, g.edges, g.labeledMask, g.topics, 2, 17);
  assert.equal(eq.meanChangedCount, 0, `Expected 0 changes for mean MPNN, got ${eq.meanChangedCount}`);
  assert(
    eq.orderChangedCount >= 5,
    `Expected >= 5 changes for order-dependent aggregator, got ${eq.orderChangedCount}`,
  );
});

test('5. GCN beats graphless MLP by >= 15 pp; masked attention rows sum to 1, zero outside neighbors, avgCross < avgSame', () => {
  const g = buildPaperGraph();
  const gcn = trainGcn2Layer(g.X, g.edges, g.labeledMask, g.topics, { seed: DEFAULT_M9_SEED, useGraph: true });
  const mlp = trainGcn2Layer(g.X, g.edges, g.labeledMask, g.topics, { seed: DEFAULT_M9_SEED, useGraph: false });
  assert(
    gcn.unlabeledAcc - mlp.unlabeledAcc >= 0.15,
    `Expected GCN (${gcn.unlabeledAcc}) - MLP (${mlp.unlabeledAcc}) >= 0.15`,
  );

  const attn = computeMaskedAttention(g.X, g.edges, g.topics, { tau: 0.2, masked: true });
  const nb = Array.from({ length: 60 }, (_, i) => new Set([i]));
  for (const [u, v] of g.edges) {
    nb[u].add(v);
    nb[v].add(u);
  }
  for (let i = 0; i < 60; i++) {
    const rowSum = attn.weights[i].reduce((a, b) => a + b, 0);
    assert(Math.abs(rowSum - 1) < 1e-9, `Row ${i} sum=${rowSum}`);
    for (let j = 0; j < 60; j++) {
      if (!nb[i].has(j)) {
        assert.equal(attn.weights[i][j], 0, `Expected masked weight (${i},${j}) === 0`);
      }
    }
  }
  assert(
    attn.avgCrossWeight < attn.avgSameWeight,
    `Expected avgCross (${attn.avgCrossWeight}) < avgSame (${attn.avgSameWeight})`,
  );
  assert.equal(attn.outOfNeighborShare, 0);

  const unmasked = computeMaskedAttention(g.X, g.edges, g.topics, { tau: 0.2, masked: false });
  assert(unmasked.outOfNeighborShare > 0.4, `Expected large leakage outside neighbors, got ${unmasked.outOfNeighborShare}`);
});

test('6. Link prediction: 17 test edges disjoint from train graph, honest AUC > 0.7, leaky > honest, raw < honest', () => {
  const g = buildPaperGraph();
  const lp = evaluateLinkPrediction(g.X, g.edges, { splitSeed: 4, testRatio: 0.15 });
  assert.equal(lp.testPosEdges.length, 17);
  assert.equal(lp.testNegEdges.length, 17);
  assert.equal(lp.trainEdges.length, g.edgeCount - 17);

  const trainSet = new Set(lp.trainEdges.map(([u, v]) => `${Math.min(u, v)},${Math.max(u, v)}`));
  for (const [u, v] of lp.testPosEdges) {
    assert(!trainSet.has(`${Math.min(u, v)},${Math.max(u, v)}`), 'Test edge must be removed from train graph');
  }

  assert(lp.aucHonest > 0.7, `Expected honest AUC > 0.7, got ${lp.aucHonest}`);
  assert(lp.aucLeaky > lp.aucHonest, `Expected leaky AUC (${lp.aucLeaky}) > honest (${lp.aucHonest})`);
  assert(lp.aucRaw < lp.aucHonest, `Expected raw AUC (${lp.aucRaw}) < honest (${lp.aucHonest})`);
});
