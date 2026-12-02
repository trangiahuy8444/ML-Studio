import { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  DEFAULT_APPLICANT,
  DEFAULT_M5_SEED,
  LOAN_FEATURES,
  generateLoanDataset,
  loanToVector,
  type LoanRecord,
} from './loanData';
import {
  evaluateKnn,
  evaluateTreeAccuracy,
  evaluateTreeDepthCurve,
  fitAdaBoost,
  fitDecisionTree,
  fitRandomForest,
  fitXgboost,
  knnAccuracyByK,
  predictAdaBoostOne,
  predictForestOne,
  predictKnnQuery,
  predictXgboostOne,
  pruneTreeCostComplexity,
  runSingleTreeBootstrapStability,
  traceTreePath,
  type KnnMetric,
  type TreeCriterion,
  type TreeNode,
} from './loanEngine';

type M5ModelId = 'knn' | 'tree' | 'forest' | 'xgb';

const K_CURVE_VALUES = [1, 3, 5, 9, 15, 25, 35];
const DEPTH_CURVE_VALUES: (number | null)[] = [1, 2, 3, 4, 5, 6, 8, 10, null];

const APPLICANTS_PRESETS: {
  label: string;
  data: Omit<LoanRecord, 'id' | 'defaulted'>;
}[] = [
  {
    label: 'Rủi ro tương tác (DTI cao + trễ hạn)',
    data: { income: 18e6, dti: 55, yrs: 2, late: 3, loan: 240e6, age: 29 },
  },
  {
    label: 'Hồ sơ an toàn (thu nhập ổn)',
    data: { income: 32e6, dti: 18, yrs: 10, late: 0, loan: 160e6, age: 38 },
  },
  {
    label: 'Hồ sơ ranh giới',
    data: { income: 18e6, dti: 48, yrs: 3, late: 2, loan: 220e6, age: 31 },
  },
];

function fmtVal(featureIdx: number, rawVal: number): string {
  const meta = LOAN_FEATURES[featureIdx];
  if (!meta) return rawVal.toFixed(2);
  return (rawVal * meta.displayScale).toFixed(meta.decimals);
}

function LinePlotSVG({
  title,
  xLabels,
  series,
  yDomain = [0.5, 1.0],
}: {
  title: string;
  xLabels: string[];
  series: { name: string; color: string; values: number[]; dashed?: boolean }[];
  yDomain?: [number, number];
}) {
  const W = 440;
  const H = 220;
  const pad = { l: 42, r: 16, t: 20, b: 32 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;
  const n = Math.max(2, xLabels.length);
  const [yMin, yMax] = yDomain;

  const toX = (i: number) => pad.l + (i / Math.max(1, n - 1)) * plotW;
  const toY = (v: number) =>
    pad.t + (1 - Math.max(0, Math.min(1, (v - yMin) / (yMax - yMin || 1)))) * plotH;

  const yTicks = [yMin, (yMin + yMax) / 2, yMax];

  return (
    <div className="product-chart-wrap">
      <div className="product-card-head" style={{ padding: '4px 6px' }}>
        <span className="product-stat-label">{title}</span>
        <div className="product-chip-list">
          {series.map((s) => (
            <span key={s.name} className="product-chip" style={{ borderColor: s.color, color: s.color }}>
              {s.name}
            </span>
          ))}
        </div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="product-m5-svg" role="img" aria-label={title}>
        {yTicks.map((t) => (
          <g key={t}>
            <line
              x1={pad.l}
              y1={toY(t)}
              x2={W - pad.r}
              y2={toY(t)}
              stroke="rgba(255,255,255,0.08)"
            />
            <text x={pad.l - 6} y={toY(t) + 4} textAnchor="end" fontSize="10" fill="#94a3b8">
              {(t * 100).toFixed(0)}%
            </text>
          </g>
        ))}

        {series.map((s) => {
          const pts = s.values
            .map((v, i) => `${toX(i).toFixed(1)},${toY(v).toFixed(1)}`)
            .join(' ');
          return (
            <g key={s.name}>
              <polyline
                fill="none"
                stroke={s.color}
                strokeWidth="2.2"
                strokeDasharray={s.dashed ? '5,4' : undefined}
                points={pts}
              />
              {s.values.length <= 16 &&
                s.values.map((v, i) => (
                  <circle key={i} cx={toX(i)} cy={toY(v)} r="3.2" fill={s.color} />
                ))}
            </g>
          );
        })}

        {xLabels.map((lbl, i) => {
          const step = xLabels.length > 10 ? Math.ceil(xLabels.length / 6) : 1;
          if (i % step !== 0 && i !== xLabels.length - 1) return null;
          return (
            <text
              key={`${lbl}-${i}`}
              x={toX(i)}
              y={H - 10}
              textAnchor="middle"
              fontSize="10"
              fill="#94a3b8"
            >
              {lbl}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

function TreeDiagramSVG({
  root,
  visitedIds,
}: {
  root: TreeNode;
  visitedIds: Set<number>;
}) {
  const maxShowDepth = 3; // Hiển thị tối đa 4 tầng (0..3) để nhãn luôn đọc rõ ở bề rộng 800px
  const W = 520;
  const H = 260;
  const levelH = 62;
  const topY = 28;

  interface PlacedNode {
    node: TreeNode;
    x: number;
    y: number;
    parentX?: number;
    parentY?: number;
    edgeLabel?: string;
    active: boolean;
  }

  const placed: PlacedNode[] = [];
  const walk = (
    node: TreeNode,
    xMin: number,
    xMax: number,
    parentX?: number,
    parentY?: number,
    edgeLabel?: string,
  ) => {
    const x = (xMin + xMax) / 2;
    const y = topY + node.depth * levelH;
    const active = visitedIds.has(node.id);
    placed.push({ node, x, y, parentX, parentY, edgeLabel, active });

    if (node.depth >= maxShowDepth || node.isLeaf || !node.left || !node.right) return;
    walk(node.left, xMin, x, x, y, '≤');
    walk(node.right, x, xMax, x, y, '>');
  };
  walk(root, 14, W - 14);

  return (
    <div className="product-chart-wrap">
      <div className="product-card-head" style={{ padding: '4px 6px' }}>
        <span className="product-stat-label">
          Sơ đồ cây CART (tô sáng đường đi của hồ sơ đang nhập, tối đa tầng 0–3)
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="product-m5-svg" role="img" aria-label="Sơ đồ cây quyết định CART">
        {placed.map((p) =>
          p.parentX !== undefined && p.parentY !== undefined ? (
            <g key={`edge-${p.node.id}`}>
              <line
                x1={p.parentX}
                y1={p.parentY + 14}
                x2={p.x}
                y2={p.y - 14}
                stroke={p.active ? '#42d3e5' : 'rgba(148,163,184,0.35)'}
                strokeWidth={p.active ? 2.6 : 1.2}
              />
            </g>
          ) : null,
        )}

        {placed.map((p) => {
          const { node } = p;
          const truncLeaf = !node.isLeaf && node.depth >= maxShowDepth;
          const isLeafDraw = node.isLeaf || truncLeaf;
          const label = isLeafDraw
            ? truncLeaf
              ? `…(${(node.prob * 100).toFixed(0)}%)`
              : `${node.pred === 1 ? 'Vỡ nợ' : 'Trả'} ${(node.prob * 100).toFixed(0)}%`
            : `${LOAN_FEATURES[node.featureIdx ?? 0]?.key ?? 'x'}≤${fmtVal(node.featureIdx ?? 0, node.threshold ?? 0)}`;
          const sub = `G=${node.gini.toFixed(2)} · n=${node.nSamples}`;
          const boxW = node.depth <= 1 ? 104 : node.depth === 2 ? 78 : 58;
          const fill = p.active
            ? node.pred === 1
              ? 'rgba(242,141,185,0.22)'
              : 'rgba(66,211,229,0.22)'
            : 'rgba(15,23,42,0.85)';
          const stroke = p.active ? '#42d3e5' : 'rgba(148,163,184,0.35)';

          return (
            <g key={`node-${node.id}`}>
              <rect
                x={p.x - boxW / 2}
                y={p.y - 15}
                width={boxW}
                height={30}
                rx={6}
                fill={fill}
                stroke={stroke}
                strokeWidth={p.active ? 2 : 1}
              />
              <text
                x={p.x}
                y={p.y - 2}
                textAnchor="middle"
                fontSize={node.depth <= 1 ? '9.5' : '8'}
                fontWeight="600"
                fill="#e2e8f0"
              >
                {label}
              </text>
              <text
                x={p.x}
                y={p.y + 10}
                textAnchor="middle"
                fontSize="7.5"
                fill="#94a3b8"
              >
                {sub}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function ProductM5({ focus }: { focus?: string }) {
  const dataset = useMemo(() => generateLoanDataset(600, DEFAULT_M5_SEED, 400), []);
  const trainX = useMemo(() => dataset.train.map((r) => loanToVector(r)), [dataset]);
  const trainY = useMemo(() => dataset.train.map((r) => r.defaulted), [dataset]);
  const testX = useMemo(() => dataset.test.map((r) => loanToVector(r)), [dataset]);
  const testY = useMemo(() => dataset.test.map((r) => r.defaulted), [dataset]);

  const [applicant, setApplicant] = useState<Omit<LoanRecord, 'id' | 'defaulted'>>(DEFAULT_APPLICANT);
  const [threshold, setThreshold] = useState(0.5);
  const [selectedModel, setSelectedModel] = useState<M5ModelId>('tree');

  // u1 state (KNN)
  const [knnK, setKnnK] = useState(15);
  const [knnMetric, setKnnMetric] = useState<KnnMetric>('zscore');
  const [noiseDims, setNoiseDims] = useState(0);

  // u2 state (CART)
  const [treeDepth, setTreeDepth] = useState<number | null>(5);
  const [treeCriterion, setTreeCriterion] = useState<TreeCriterion>('gini');
  const [pruneAlpha, setPruneAlpha] = useState(0);
  const [minLeaf, setMinLeaf] = useState(1);

  // u3 state (Random Forest)
  const [rfMode, setRfMode] = useState<'forest' | 'single'>('forest');
  const [nTrees, setNTrees] = useState(60);
  const [rfSeed, setRfSeed] = useState(DEFAULT_M5_SEED);

  // u4 state (Boosting)
  const [boostMode, setBoostMode] = useState<'adaboost' | 'xgboost'>('adaboost');
  const [adaRounds, setAdaRounds] = useState(40);
  const [labelNoise, setLabelNoise] = useState(0);
  const [xgbRounds, setXgbRounds] = useState(60);
  const [xgbLr, setXgbLr] = useState(0.12);
  const [xgbLambda, setXgbLambda] = useState(1);
  const [xgbMinLeaf, setXgbMinLeaf] = useState(1);

  const applicantVec = useMemo(() => loanToVector(applicant), [applicant]);

  // Tổng quan sản phẩm (dùng chung cho không có focus)
  const overviewFits = useMemo(() => {
    const knnEval = evaluateKnn(dataset.train, dataset.test, { k: 15, metric: 'zscore' });
    const treeFit = fitDecisionTree(trainX, trainY, { maxDepth: 5, minSamplesLeaf: 2 });
    const treeTestAcc = evaluateTreeAccuracy(treeFit.root, testX, testY).accuracy;
    const rfFit = fitRandomForest(trainX, trainY, testX, testY, { nTrees: 60, seed: DEFAULT_M5_SEED });
    const xgbFit = fitXgboost(trainX, trainY, testX, testY, {
      nRounds: 60,
      learningRate: 0.12,
      lambda: 1,
    });
    return { knnEval, treeFit, treeTestAcc, rfFit, xgbFit };
  }, [dataset, trainX, trainY, testX, testY]);

  const overviewQuery = useMemo(() => {
    const knn = predictKnnQuery(dataset.train, applicant, { k: 15, metric: 'zscore' });
    const tree = traceTreePath(overviewFits.treeFit.root, applicantVec);
    const forest = predictForestOne(overviewFits.rfFit.trees, applicantVec);
    const xgb = predictXgboostOne(overviewFits.xgbFit, applicantVec);
    return { knn, tree, forest, xgb };
  }, [dataset.train, applicant, applicantVec, overviewFits]);

  const applicantControls = (
    <div className="product-subbox">
      <div className="product-card-head">
        <strong>Hồ sơ người vay đang xét</strong>
        <div className="product-chip-list">
          {APPLICANTS_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              className="btn-quiet product-pill-btn"
              onClick={() => setApplicant(p.data)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
      <div className="product-controls">
        {LOAN_FEATURES.map((f) => {
          const displayVal = applicant[f.key] * f.displayScale;
          return (
            <label key={f.key} className="product-control">
              <span>
                <span>{f.label}</span>
                <strong>
                  {displayVal.toFixed(f.decimals)} {f.unit}
                </strong>
              </span>
              <input
                type="range"
                min={f.min}
                max={f.max}
                step={f.step}
                value={displayVal}
                onChange={(e) => {
                  const v = Number(e.target.value) / f.displayScale;
                  setApplicant((prev) => ({ ...prev, [f.key]: v }));
                }}
              />
            </label>
          );
        })}
      </div>
    </div>
  );

  /* ==================== FOCUS: m5-u1 (KNN) ==================== */
  const u1Data = useMemo(() => {
    if (focus !== 'm5-u1') return null;
    const rawCurve = knnAccuracyByK(dataset.train, dataset.test, K_CURVE_VALUES, 'raw', noiseDims);
    const zCurve = knnAccuracyByK(dataset.train, dataset.test, K_CURVE_VALUES, 'zscore', noiseDims);
    const mahCurve = knnAccuracyByK(dataset.train, dataset.test, K_CURVE_VALUES, 'mahalanobis', noiseDims);
    const zClean15 = evaluateKnn(dataset.train, dataset.test, { k: 15, metric: 'zscore', noiseDims: 0 }).accuracy;
    const currentEval = evaluateKnn(dataset.train, dataset.test, {
      k: knnK,
      metric: knnMetric,
      noiseDims,
    });
    const query = predictKnnQuery(dataset.train, applicant, {
      k: knnK,
      metric: knnMetric,
      noiseDims,
    });
    return { rawCurve, zCurve, mahCurve, zClean15, currentEval, query };
  }, [focus, dataset, knnK, knnMetric, noiseDims, applicant]);

  if (focus === 'm5-u1' && u1Data) {
    const raw15 = u1Data.rawCurve.find((r) => r.k === 15)?.accuracy ?? 0;
    const z15 = u1Data.zCurve.find((r) => r.k === 15)?.accuracy ?? 0;
    const mah15 = u1Data.mahCurve.find((r) => r.k === 15)?.accuracy ?? 0;

    return (
      <div className="product-shell">
        {applicantControls}
        <div className="product-subbox">
          <div className="product-card-head">
            <strong>Bộ phận 1: Khoảng cách & Hàng xóm gần nhất (KNN)</strong>
            <div className="product-chip-list">
              <button
                type="button"
                className={`btn-quiet product-pill-btn ${knnMetric === 'raw' ? 'active' : ''}`}
                onClick={() => {
                  setKnnMetric('raw');
                  setNoiseDims(0);
                  setKnnK(15);
                }}
              >
                Thử làm hỏng: Tắt chuẩn hóa
              </button>
              <button
                type="button"
                className={`btn-quiet product-pill-btn ${noiseDims >= 50 ? 'active' : ''}`}
                onClick={() => {
                  setKnnMetric('zscore');
                  setNoiseDims(50);
                  setKnnK(15);
                }}
              >
                Thử làm hỏng: Thêm 50 cột nhiễu
              </button>
              <button
                type="button"
                className="btn-quiet product-pill-btn"
                onClick={() => {
                  setKnnMetric('zscore');
                  setNoiseDims(0);
                  setKnnK(15);
                }}
              >
                <RotateCcw size={13} /> Khôi phục chuẩn
              </button>
            </div>
          </div>

          <div className="product-controls">
            <label className="product-control">
              <span>
                <span>Số hàng xóm k</span>
                <strong>{knnK}</strong>
              </span>
              <input
                type="range"
                min={1}
                max={35}
                step={2}
                value={knnK}
                onChange={(e) => setKnnK(Number(e.target.value))}
              />
            </label>
            <label className="product-control">
              <span>
                <span>Kiểu khoảng cách</span>
              </span>
              <select value={knnMetric} onChange={(e) => setKnnMetric(e.target.value as KnnMetric)}>
                <option value="zscore">Euclid trên z-score (chuẩn hóa)</option>
                <option value="raw">Euclid trên dữ liệu thô (đồng)</option>
                <option value="mahalanobis">Mahalanobis (hiệp phương sai train)</option>
              </select>
            </label>
            <label className="product-control">
              <span>
                <span>Số cột nhiễu Gaussian thêm vào</span>
                <strong>{noiseDims} cột</strong>
              </span>
              <input
                type="range"
                min={0}
                max={50}
                step={5}
                value={noiseDims}
                onChange={(e) => setNoiseDims(Number(e.target.value))}
              />
            </label>
          </div>

          {knnMetric === 'raw' ? (
            <p className="product-alert fail">
              Cảnh báo thang đo: Khi tắt chuẩn hóa, thu nhập &amp; số tiền vay tính bằng đồng (hàng chục–trăm triệu)
              chiếm <strong>{(u1Data.query.dominantFeatureShare.incomeAndLoanShare * 100).toFixed(1)}%</strong> khoảng
              cách tới hàng xóm gần nhất và lấn át hoàn toàn DTI/trễ hạn; độ chính xác test tụt còn{' '}
              <strong>{(u1Data.currentEval.accuracy * 100).toFixed(1)}%</strong> (so với{' '}
              {(u1Data.zClean15 * 100).toFixed(1)}% khi chuẩn hóa ở k = 15).
            </p>
          ) : noiseDims > 0 ? (
            <p className="product-alert warn">
              Cảnh báo lời nguyền số chiều: Thêm <strong>{noiseDims}</strong> cột nhiễu khiến khoảng cách bị loãng
              trong không gian {6 + noiseDims} chiều; độ chính xác test giảm từ{' '}
              {(u1Data.zClean15 * 100).toFixed(1)}% xuống{' '}
              <strong>{(u1Data.currentEval.accuracy * 100).toFixed(1)}%</strong>.
            </p>
          ) : (
            <p className="product-alert ok">
              Đang dùng khoảng cách {knnMetric === 'mahalanobis' ? 'Mahalanobis' : 'Euclid z-score'} sạch: độ chính
              xác test đạt <strong>{(u1Data.currentEval.accuracy * 100).toFixed(1)}%</strong>, dự đoán xác suất vỡ nợ
              cho hồ sơ này là <strong>{(u1Data.query.prob * 100).toFixed(1)}%</strong>.
            </p>
          )}

          <div className="product-stats-grid">
            <div className="product-stat">
              <span className="product-stat-label">Thô k=15</span>
              <span className="product-stat-value">{(raw15 * 100).toFixed(1)}%</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Z-score k=15</span>
              <span className="product-stat-value">{(z15 * 100).toFixed(1)}%</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Mahalanobis k=15</span>
              <span className="product-stat-value">{(mah15 * 100).toFixed(1)}%</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Xác suất vỡ nợ (hồ sơ này)</span>
              <span className="product-stat-value">{(u1Data.query.prob * 100).toFixed(1)}%</span>
            </div>
          </div>

          <div className="product-grid">
            <LinePlotSVG
              title={`Độ chính xác test theo k (nhiễu = ${noiseDims} cột)`}
              xLabels={K_CURVE_VALUES.map((k) => `k=${k}`)}
              yDomain={[0.55, 0.88]}
              series={[
                { name: 'Z-score', color: '#42d3e5', values: u1Data.zCurve.map((c) => c.accuracy) },
                { name: 'Mahalanobis', color: '#84e0a8', values: u1Data.mahCurve.map((c) => c.accuracy) },
                { name: 'Thô (đồng)', color: '#fb7185', values: u1Data.rawCurve.map((c) => c.accuracy), dashed: true },
              ]}
            />
            <div className="product-table-wrap">
              <table className="grad-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Thu nhập</th>
                    <th>DTI</th>
                    <th>Trễ</th>
                    <th>Vay</th>
                    <th>K/cách</th>
                    <th>Thực tế</th>
                  </tr>
                </thead>
                <tbody>
                  {u1Data.query.neighbors.slice(0, 8).map((nb) => (
                    <tr key={nb.id}>
                      <td>#{nb.id}</td>
                      <td>{(nb.row.income / 1e6).toFixed(1)}tr</td>
                      <td>{nb.row.dti.toFixed(0)}%</td>
                      <td>{nb.row.late}</td>
                      <td>{(nb.row.loan / 1e6).toFixed(0)}tr</td>
                      <td>{nb.distance > 1e4 ? nb.distance.toExponential(1) : nb.distance.toFixed(2)}</td>
                      <td>{nb.defaulted === 1 ? 'Vỡ nợ' : 'Trả đủ'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ==================== FOCUS: m5-u2 (CART) ==================== */
  const u2Data = useMemo(() => {
    if (focus !== 'm5-u2') return null;
    const rawTree = fitDecisionTree(trainX, trainY, {
      maxDepth: treeDepth,
      minSamplesLeaf: minLeaf,
      criterion: treeCriterion,
    });
    const activeTree =
      pruneAlpha > 0
        ? pruneTreeCostComplexity(rawTree.root, pruneAlpha, trainX.length, trainX, trainY)
        : rawTree;
    const testEval = evaluateTreeAccuracy(activeTree.root, testX, testY);
    const trace = traceTreePath(activeTree.root, applicantVec);
    const depthCurve = evaluateTreeDepthCurve(trainX, trainY, testX, testY, DEPTH_CURVE_VALUES, treeCriterion);
    return { rawTree, activeTree, testAcc: testEval.accuracy, trace, depthCurve };
  }, [focus, trainX, trainY, testX, testY, treeDepth, minLeaf, treeCriterion, pruneAlpha, applicantVec]);

  if (focus === 'm5-u2' && u2Data) {
    const unlimitedRow = u2Data.depthCurve[u2Data.depthCurve.length - 1];
    const bestBoundedTest = Math.max(...u2Data.depthCurve.slice(0, -1).map((d) => d.testAcc));

    return (
      <div className="product-shell">
        {applicantControls}
        <div className="product-subbox">
          <div className="product-card-head">
            <strong>Bộ phận 2: Cây quyết định CART &amp; Cắt tỉa</strong>
            <div className="product-chip-list">
              <button
                type="button"
                className={`btn-quiet product-pill-btn ${treeDepth === null && pruneAlpha === 0 ? 'active' : ''}`}
                onClick={() => {
                  setTreeDepth(null);
                  setPruneAlpha(0);
                  setMinLeaf(1);
                }}
              >
                Thử làm hỏng: Bỏ giới hạn độ sâu
              </button>
              <button
                type="button"
                className={`btn-quiet product-pill-btn ${pruneAlpha > 0 ? 'active' : ''}`}
                onClick={() => {
                  setTreeDepth(null);
                  setPruneAlpha(0.01);
                  setMinLeaf(1);
                }}
              >
                Bật cắt tỉa α = 0,01
              </button>
              <button
                type="button"
                className="btn-quiet product-pill-btn"
                onClick={() => {
                  setTreeDepth(5);
                  setPruneAlpha(0);
                  setMinLeaf(1);
                }}
              >
                <RotateCcw size={13} /> Độ sâu = 5
              </button>
            </div>
          </div>

          <div className="product-controls">
            <label className="product-control">
              <span>
                <span>Độ sâu tối đa</span>
                <strong>{treeDepth === null ? 'Không giới hạn' : treeDepth}</strong>
              </span>
              <select
                value={treeDepth === null ? 'unlimited' : String(treeDepth)}
                onChange={(e) =>
                  setTreeDepth(e.target.value === 'unlimited' ? null : Number(e.target.value))
                }
              >
                {[1, 2, 3, 4, 5, 6, 8, 10].map((d) => (
                  <option key={d} value={d}>
                    Độ sâu {d}
                  </option>
                ))}
                <option value="unlimited">Không giới hạn (mọc tới lá thuần)</option>
              </select>
            </label>

            <label className="product-control">
              <span>
                <span>Tiêu chí tách nút</span>
              </span>
              <select
                value={treeCriterion}
                onChange={(e) => setTreeCriterion(e.target.value as TreeCriterion)}
              >
                <option value="gini">Gini Impurity</option>
                <option value="entropy">Entropy</option>
              </select>
            </label>

            <label className="product-control">
              <span>
                <span>Cắt tỉa cost-complexity α</span>
                <strong>{pruneAlpha.toFixed(3)}</strong>
              </span>
              <input
                type="range"
                min={0}
                max={0.03}
                step={0.005}
                value={pruneAlpha}
                onChange={(e) => setPruneAlpha(Number(e.target.value))}
              />
            </label>
          </div>

          {treeDepth === null && pruneAlpha === 0 ? (
            <p className="product-alert fail">
              Cảnh báo học vẹt: Khi bỏ giới hạn độ sâu, cây mọc tới{' '}
              <strong>{u2Data.activeTree.leafCount} lá</strong> (sâu {u2Data.activeTree.actualMaxDepth} tầng) để học
              thuộc <strong>{(u2Data.activeTree.trainAcc * 100).toFixed(1)}%</strong> tập train, nhưng độ chính xác
              test tụt xuống <strong>{(u2Data.testAcc * 100).toFixed(1)}%</strong> (thấp hơn mức{' '}
              {(bestBoundedTest * 100).toFixed(1)}% ở độ sâu tốt nhất).
            </p>
          ) : pruneAlpha > 0 ? (
            <p className="product-alert ok">
              Cắt tỉa α = {pruneAlpha.toFixed(3)} đã gộp <strong>{u2Data.activeTree.prunedNodesCount}</strong> nút
              nhánh thừa, thu cây từ {u2Data.rawTree.leafCount} lá xuống còn{' '}
              <strong>{u2Data.activeTree.leafCount} lá</strong>; độ chính xác test hồi phục lên{' '}
              <strong>{(u2Data.testAcc * 100).toFixed(1)}%</strong> (so với {(unlimitedRow.testAcc * 100).toFixed(1)}%
              khi chưa tỉa).
            </p>
          ) : (
            <p className="product-alert ok">
              Cây độ sâu tối đa {treeDepth} có <strong>{u2Data.activeTree.leafCount} lá</strong>: đạt train{' '}
              {(u2Data.activeTree.trainAcc * 100).toFixed(1)}%, test{' '}
              <strong>{(u2Data.testAcc * 100).toFixed(1)}%</strong>.
            </p>
          )}

          <div className="product-stats-grid">
            <div className="product-stat">
              <span className="product-stat-label">Độ chính xác Train</span>
              <span className="product-stat-value">{(u2Data.activeTree.trainAcc * 100).toFixed(1)}%</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Độ chính xác Test</span>
              <span className="product-stat-value">{(u2Data.testAcc * 100).toFixed(1)}%</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Số lá hiện tại</span>
              <span className="product-stat-value">{u2Data.activeTree.leafCount}</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Dự đoán hồ sơ này</span>
              <span className="product-stat-value">{(u2Data.trace.prob * 100).toFixed(1)}%</span>
            </div>
          </div>

          <div className="product-grid">
            <TreeDiagramSVG root={u2Data.activeTree.root} visitedIds={u2Data.trace.visitedIds} />
            <LinePlotSVG
              title="Độ chính xác Train vs Test theo độ sâu tối đa"
              xLabels={u2Data.depthCurve.map((d) => (d.maxDepth === null ? '∞' : String(d.maxDepth)))}
              yDomain={[0.6, 1.02]}
              series={[
                { name: 'Train', color: '#ffd173', values: u2Data.depthCurve.map((d) => d.trainAcc) },
                { name: 'Test', color: '#42d3e5', values: u2Data.depthCurve.map((d) => d.testAcc) },
              ]}
            />
          </div>

          <div className="product-table-wrap">
            <table className="grad-table">
              <thead>
                <tr>
                  <th>Tầng</th>
                  <th>Điều kiện xét</th>
                  <th>Giá trị hồ sơ</th>
                  <th>Gini</th>
                  <th>Số mẫu</th>
                  <th>Tỷ lệ vỡ nợ</th>
                </tr>
              </thead>
              <tbody>
                {u2Data.trace.steps.map((s) => (
                  <tr key={s.nodeId}>
                    <td>{s.depth}</td>
                    <td>
                      {s.direction === 'leaf'
                        ? 'Lá kết luận'
                        : `${s.featureLabel} ${s.direction === 'left' ? '≤' : '>'} ${fmtVal(s.featureIdx!, s.threshold!)}`}
                    </td>
                    <td>{s.featureIdx !== null && s.value !== null ? fmtVal(s.featureIdx, s.value) : '—'}</td>
                    <td>{s.gini.toFixed(3)}</td>
                    <td>{s.nSamples}</td>
                    <td>{(s.prob * 100).toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  /* ==================== FOCUS: m5-u3 (Random Forest & OOB) ==================== */
  const u3Data = useMemo(() => {
    if (focus !== 'm5-u3') return null;
    const rf = fitRandomForest(trainX, trainY, testX, testY, { nTrees, seed: rfSeed });
    const rfQuery = predictForestOne(rf.trees, applicantVec);
    const singleRun = runSingleTreeBootstrapStability(trainX, trainY, testX, testY, applicantVec, 20, rfSeed);
    const forestSeeds = [2025, 7, 42, 101, 2024].map((s) =>
      predictForestOne(fitRandomForest(trainX, trainY, testX, testY, { nTrees: 60, seed: s }).trees, applicantVec).prob,
    );
    const fMean = forestSeeds.reduce((a, b) => a + b, 0) / forestSeeds.length;
    const fStd = Math.sqrt(forestSeeds.reduce((a, b) => a + (b - fMean) ** 2, 0) / forestSeeds.length);
    return { rf, rfQuery, singleRun, fStd };
  }, [focus, trainX, trainY, testX, testY, nTrees, rfSeed, applicantVec]);

  if (focus === 'm5-u3' && u3Data) {
    return (
      <div className="product-shell">
        {applicantControls}
        <div className="product-subbox">
          <div className="product-card-head">
            <strong>Bộ phận 3: Bagging, OOB &amp; Rừng ngẫu nhiên</strong>
            <div className="product-chip-list">
              <button
                type="button"
                className={`btn-quiet product-pill-btn ${rfMode === 'single' ? 'active' : ''}`}
                onClick={() => setRfMode('single')}
              >
                Thử làm hỏng: Chỉ dùng 1 cây
              </button>
              <button
                type="button"
                className={`btn-quiet product-pill-btn ${rfMode === 'forest' ? 'active' : ''}`}
                onClick={() => setRfMode('forest')}
              >
                Dùng Rừng ngẫu nhiên ({nTrees} cây)
              </button>
            </div>
          </div>

          <div className="product-controls">
            <label className="product-control">
              <span>
                <span>Số cây trong rừng</span>
                <strong>{nTrees} cây</strong>
              </span>
              <input
                type="range"
                min={5}
                max={100}
                step={5}
                value={nTrees}
                onChange={(e) => setNTrees(Number(e.target.value))}
              />
            </label>
            <label className="product-control">
              <span>
                <span>Hạt giống bootstrap (seed)</span>
              </span>
              <select value={rfSeed} onChange={(e) => setRfSeed(Number(e.target.value))}>
                {[2025, 7, 42, 101, 2024].map((s) => (
                  <option key={s} value={s}>
                    Seed {s}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {rfMode === 'single' ? (
            <p className="product-alert fail">
              Cảnh báo bất ổn 1 cây: 20 cây đơn độc lập trên các mẫu bootstrap đạt test trung bình chỉ{' '}
              <strong>{(u3Data.singleRun.meanTestAcc * 100).toFixed(1)}%</strong>, và dự đoán cho cùng hồ sơ này nhảy
              lung tung với độ lệch chuẩn <strong>{u3Data.singleRun.queryProbStd.toFixed(3)}</strong> (trong khi rừng
              60 cây chỉ lệch <strong>{u3Data.fStd.toFixed(3)}</strong> qua các seed).
            </p>
          ) : (
            <p className="product-alert ok">
              Rừng ngẫu nhiên {nTrees} cây (tỷ lệ OOB mỗi cây{' '}
              <strong>{(u3Data.rf.meanOobRatio * 100).toFixed(1)}%</strong> ≈ 1/e): OOB đạt{' '}
              <strong>{(u3Data.rf.finalOobAcc * 100).toFixed(1)}%</strong>, Test đạt{' '}
              <strong>{(u3Data.rf.finalTestAcc * 100).toFixed(1)}%</strong> (cao hơn trung bình cây đơn{' '}
              {(u3Data.singleRun.meanTestAcc * 100).toFixed(1)}%).
            </p>
          )}

          <div className="product-stats-grid">
            <div className="product-stat">
              <span className="product-stat-label">Độ chính xác OOB</span>
              <span className="product-stat-value">{(u3Data.rf.finalOobAcc * 100).toFixed(1)}%</span>
              <span className="product-stat-sub">OOB TB {(u3Data.rf.meanOobRatio * 100).toFixed(1)}%/cây</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Test Rừng ({nTrees} cây)</span>
              <span className="product-stat-value">{(u3Data.rf.finalTestAcc * 100).toFixed(1)}%</span>
              <span className="product-stat-sub">Std giữa các seed: {u3Data.fStd.toFixed(3)}</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Test TB 20 cây đơn</span>
              <span className="product-stat-value">{(u3Data.singleRun.meanTestAcc * 100).toFixed(1)}%</span>
              <span className="product-stat-sub">Std cùng hồ sơ: {u3Data.singleRun.queryProbStd.toFixed(3)}</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Phiếu bầu rừng (hồ sơ này)</span>
              <span className="product-stat-value">
                {u3Data.rfQuery.positiveVotes}/{nTrees} vỡ nợ
              </span>
              <span className="product-stat-sub">Xác suất {(u3Data.rfQuery.prob * 100).toFixed(1)}%</span>
            </div>
          </div>

          <div className="product-grid">
            <LinePlotSVG
              title="Độ chính xác OOB vs Test theo số cây"
              xLabels={u3Data.rf.testAccCurve.map((_, i) => String(i + 1))}
              yDomain={[0.65, 0.9]}
              series={[
                { name: 'OOB', color: '#ffd173', values: u3Data.rf.oobAccCurve },
                { name: 'Test', color: '#42d3e5', values: u3Data.rf.testAccCurve },
              ]}
            />
            <div className="product-subbox">
              <span className="product-stat-label">
                {rfMode === 'single'
                  ? 'Dự đoán của 20 cây đơn khi đổi seed bootstrap (cùng 1 hồ sơ)'
                  : `Phiếu bầu của ${Math.min(40, nTrees)} cây đầu tiên trong rừng`}
              </span>
              <div className="product-run-grid">
                {(rfMode === 'single' ? u3Data.singleRun.queryProbs : u3Data.rfQuery.treeProbs.slice(0, 40)).map(
                  (p, i) => {
                    const voteDefault = p >= 0.5;
                    return (
                      <span
                        key={i}
                        className={`product-run-chip ${voteDefault ? 'fail' : 'ok'}`}
                        title={`Xác suất ${(p * 100).toFixed(1)}%`}
                      >
                        #{i + 1}: {(p * 100).toFixed(0)}%
                      </span>
                    );
                  },
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ==================== FOCUS: m5-u4 (AdaBoost & XGBoost) ==================== */
  const u4Ada = useMemo(() => {
    if (focus !== 'm5-u4' || boostMode !== 'adaboost') return null;
    const model = fitAdaBoost(trainX, trainY, testX, testY, {
      nRounds: adaRounds,
      labelNoiseRate: labelNoise,
      noiseSeed: DEFAULT_M5_SEED,
    });
    const pred = predictAdaBoostOne(model, applicantVec);
    return { model, pred };
  }, [focus, boostMode, trainX, trainY, testX, testY, adaRounds, labelNoise, applicantVec]);

  const u4Xgb = useMemo(() => {
    if (focus !== 'm5-u4' || boostMode !== 'xgboost') return null;
    const model = fitXgboost(trainX, trainY, testX, testY, {
      nRounds: xgbRounds,
      learningRate: xgbLr,
      lambda: xgbLambda,
      minSamplesLeaf: xgbMinLeaf,
    });
    const baseLam1 = fitXgboost(trainX, trainY, testX, testY, {
      nRounds: xgbRounds,
      learningRate: xgbLr,
      lambda: 1,
      minSamplesLeaf: xgbMinLeaf,
    });
    const pred = predictXgboostOne(model, applicantVec);
    return { model, baseLam1, pred };
  }, [focus, boostMode, trainX, trainY, testX, testY, xgbRounds, xgbLr, xgbLambda, xgbMinLeaf, applicantVec]);

  if (focus === 'm5-u4') {
    return (
      <div className="product-shell">
        {applicantControls}
        <div className="product-subbox">
          <div className="product-card-head">
            <strong>Bộ phận 4: AdaBoost &amp; XGBoost bậc hai</strong>
            <div className="product-chip-list">
              <button
                type="button"
                className={`btn-quiet product-pill-btn ${boostMode === 'adaboost' ? 'active' : ''}`}
                onClick={() => setBoostMode('adaboost')}
              >
                AdaBoost (stump)
              </button>
              <button
                type="button"
                className={`btn-quiet product-pill-btn ${boostMode === 'xgboost' ? 'active' : ''}`}
                onClick={() => setBoostMode('xgboost')}
              >
                XGBoost (bậc hai)
              </button>
            </div>
          </div>

          {boostMode === 'adaboost' && u4Ada && (
            <>
              <div className="product-chip-list">
                <button
                  type="button"
                  className={`btn-quiet product-pill-btn ${labelNoise === 0.05 ? 'active' : ''}`}
                  onClick={() => {
                    setLabelNoise(0.05);
                    setAdaRounds(40);
                  }}
                >
                  Thử làm hỏng: Dán nhãn sai 5% hồ sơ
                </button>
                <button
                  type="button"
                  className="btn-quiet product-pill-btn"
                  onClick={() => {
                    setLabelNoise(0);
                    setAdaRounds(40);
                  }}
                >
                  <RotateCcw size={13} /> Dữ liệu sạch (0% nhiễu)
                </button>
              </div>

              <div className="product-controls">
                <label className="product-control">
                  <span>
                    <span>Số vòng AdaBoost</span>
                    <strong>
                      {adaRounds} (chạy thực tế {u4Ada.model.actualRounds})
                    </strong>
                  </span>
                  <input
                    type="range"
                    min={10}
                    max={80}
                    step={10}
                    value={adaRounds}
                    onChange={(e) => setAdaRounds(Number(e.target.value))}
                  />
                </label>
                <label className="product-control">
                  <span>
                    <span>Tỷ lệ dán nhãn sai tập train</span>
                    <strong>{(labelNoise * 100).toFixed(0)}%</strong>
                  </span>
                  <select value={labelNoise} onChange={(e) => setLabelNoise(Number(e.target.value))}>
                    <option value={0}>0% (sạch)</option>
                    <option value={0.05}>5% (20 / 400 hồ sơ)</option>
                    <option value={0.1}>10% (40 / 400 hồ sơ)</option>
                  </select>
                </label>
              </div>

              {labelNoise > 0 ? (
                <p className="product-alert fail">
                  Cảnh báo nhạy nhiễu của AdaBoost: Chỉ có{' '}
                  <strong>
                    {u4Ada.model.flippedIndices.size} / {dataset.train.length} ({(labelNoise * 100).toFixed(0)}%)
                  </strong>{' '}
                  hồ sơ bị dán nhãn sai, nhưng sau {u4Ada.model.actualRounds} vòng chúng chiếm tới{' '}
                  <strong>{(u4Ada.model.noisyWeightShare * 100).toFixed(1)}%</strong> tổng trọng số (gấp{' '}
                  {(u4Ada.model.noisyWeightShare / labelNoise).toFixed(1)}× phần công bằng của chúng).
                </p>
              ) : (
                <p className="product-alert ok">
                  AdaBoost stump {u4Ada.model.actualRounds} vòng đạt Test{' '}
                  <strong>{(u4Ada.model.testAcc * 100).toFixed(1)}%</strong>; tổng trọng số mỗi vòng luôn chuẩn hóa
                  bằng 1,000.
                </p>
              )}

              <div className="product-chip-list">
                {[0, 1, 2, 4, 9, 19, u4Ada.model.stumps.length - 1]
                  .filter((idx, pos, arr) => idx >= 0 && idx < u4Ada.model.stumps.length && arr.indexOf(idx) === pos)
                  .map((idx) => {
                    const s = u4Ada.model.stumps[idx];
                    return (
                      <span key={idx} className="product-chip">
                        V{idx + 1}: α={s.alpha.toFixed(2)} (ε={(s.weightedError * 100).toFixed(1)}%)
                      </span>
                    );
                  })}
              </div>

              <div className="product-grid">
                <LinePlotSVG
                  title="Tỷ trọng trọng số dồn vào hồ sơ sai nhãn & Test acc"
                  xLabels={u4Ada.model.stumps.map((_, i) => String(i + 1))}
                  yDomain={[0, 1]}
                  series={[
                    { name: 'Test acc', color: '#42d3e5', values: u4Ada.model.stumps.map((s) => s.testAcc) },
                    {
                      name: 'Trọng số vào nhãn sai',
                      color: '#fb7185',
                      values: u4Ada.model.stumps.map((s) => s.noisyWeightShare),
                    },
                  ]}
                />
                <div className="product-table-wrap">
                  <table className="grad-table">
                    <thead>
                      <tr>
                        <th>Hồ sơ #</th>
                        <th>Trọng số</th>
                        <th>Nhãn gốc</th>
                        <th>Nhãn train</th>
                        <th>Ghi chú</th>
                      </tr>
                    </thead>
                    <tbody>
                      {u4Ada.model.topWeighted.slice(0, 8).map((row) => (
                        <tr key={row.index}>
                          <td>#{dataset.train[row.index].id}</td>
                          <td>{(row.weight * 100).toFixed(2)}%</td>
                          <td>{row.trueLabel}</td>
                          <td>{row.noisyLabel}</td>
                          <td>{row.isNoisy ? '⚠ Bị dán nhãn sai' : 'Khó phân loại'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {boostMode === 'xgboost' && u4Xgb && (
            <>
              <div className="product-chip-list">
                <button
                  type="button"
                  className={`btn-quiet product-pill-btn ${xgbLambda === 0 && xgbMinLeaf === 1 ? 'active' : ''}`}
                  onClick={() => {
                    setXgbLambda(0);
                    setXgbMinLeaf(1);
                  }}
                >
                  Thử làm hỏng: Đặt λ = 0 &amp; lá 1 mẫu
                </button>
                <button
                  type="button"
                  className="btn-quiet product-pill-btn"
                  onClick={() => {
                    setXgbLambda(1);
                    setXgbMinLeaf(1);
                  }}
                >
                  <RotateCcw size={13} /> Khôi phục λ = 1
                </button>
              </div>

              <div className="product-controls">
                <label className="product-control">
                  <span>
                    <span>Phạt trọng số lá λ</span>
                    <strong>{xgbLambda}</strong>
                  </span>
                  <select value={xgbLambda} onChange={(e) => setXgbLambda(Number(e.target.value))}>
                    <option value={0}>λ = 0 (không phạt)</option>
                    <option value={0.1}>λ = 0,1</option>
                    <option value={1}>λ = 1 (mặc định)</option>
                    <option value={5}>λ = 5</option>
                    <option value={10}>λ = 10</option>
                  </select>
                </label>
                <label className="product-control">
                  <span>
                    <span>Số vòng XGBoost</span>
                    <strong>
                      {xgbRounds} (thực tế {u4Xgb.model.actualRounds})
                    </strong>
                  </span>
                  <input
                    type="range"
                    min={10}
                    max={120}
                    step={10}
                    value={xgbRounds}
                    onChange={(e) => setXgbRounds(Number(e.target.value))}
                  />
                </label>
                <label className="product-control">
                  <span>
                    <span>Tốc độ học η</span>
                    <strong>{xgbLr.toFixed(2)}</strong>
                  </span>
                  <input
                    type="range"
                    min={0.04}
                    max={0.3}
                    step={0.02}
                    value={xgbLr}
                    onChange={(e) => setXgbLr(Number(e.target.value))}
                  />
                </label>
              </div>

              {xgbLambda === 0 ? (
                <p className="product-alert fail">
                  Cảnh báo thiếu điều chuẩn (λ = 0): Với lá ít mẫu có Hessian H nhỏ, trọng số w* = −G/(H+λ) nhảy vọt
                  lên cực đại <strong>{u4Xgb.model.maxAbsLeafWeight.toFixed(2)}</strong> (gấp{' '}
                  {(u4Xgb.model.maxAbsLeafWeight / Math.max(1e-6, u4Xgb.baseLam1.maxAbsLeafWeight)).toFixed(1)}× so
                  với λ = 1 đạt {u4Xgb.baseLam1.maxAbsLeafWeight.toFixed(2)}).
                </p>
              ) : (
                <p className="product-alert ok">
                  XGBoost ({u4Xgb.model.actualRounds} vòng, λ = {xgbLambda}) giữ trọng số lá tối đa ở mức{' '}
                  <strong>{u4Xgb.model.maxAbsLeafWeight.toFixed(2)}</strong>, đạt Test{' '}
                  <strong>{(u4Xgb.model.finalTestAcc * 100).toFixed(1)}%</strong>.
                </p>
              )}

              <div className="product-stats-grid">
                <div className="product-stat">
                  <span className="product-stat-label">Trọng số lá max |w*|</span>
                  <span className="product-stat-value">{u4Xgb.model.maxAbsLeafWeight.toFixed(2)}</span>
                </div>
                <div className="product-stat">
                  <span className="product-stat-label">Test accuracy</span>
                  <span className="product-stat-value">{(u4Xgb.model.finalTestAcc * 100).toFixed(1)}%</span>
                </div>
                <div className="product-stat">
                  <span className="product-stat-label">Logit cơ sở → cuối</span>
                  <span className="product-stat-value">
                    {u4Xgb.pred.baseMargin.toFixed(2)} → {u4Xgb.pred.logit.toFixed(2)}
                  </span>
                </div>
                <div className="product-stat">
                  <span className="product-stat-label">Xác suất vỡ nợ (hồ sơ này)</span>
                  <span className="product-stat-value">{(u4Xgb.pred.prob * 100).toFixed(1)}%</span>
                </div>
              </div>

              <div className="product-grid">
                <LinePlotSVG
                  title="Độ chính xác Train vs Test qua các vòng XGBoost"
                  xLabels={u4Xgb.model.rounds.map((r) => String(r.round))}
                  yDomain={[0.6, 1.02]}
                  series={[
                    { name: 'Train', color: '#ffd173', values: u4Xgb.model.rounds.map((r) => r.trainAcc) },
                    { name: 'Test', color: '#42d3e5', values: u4Xgb.model.rounds.map((r) => r.testAcc) },
                  ]}
                />
                <div className="product-table-wrap">
                  <table className="grad-table">
                    <thead>
                      <tr>
                        <th>Vòng</th>
                        <th>Trọng số lá w*</th>
                        <th>Đóng góp η·w*</th>
                        <th>Xác suất tích lũy</th>
                        <th>Mẫu lá</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(() => {
                        let cumLogit = u4Xgb.pred.baseMargin;
                        const rows = u4Xgb.pred.contributions.map((c) => {
                          cumLogit += c.deltaLogit;
                          const cumProb = 1 / (1 + Math.exp(-cumLogit));
                          return { ...c, cumProb };
                        });
                        const shown =
                          rows.length > 9 ? [...rows.slice(0, 8), rows[rows.length - 1]] : rows;
                        return shown.map((c) => (
                          <tr key={c.round}>
                            <td>V{c.round}</td>
                            <td>{c.leafWeight.toFixed(3)}</td>
                            <td>
                              {c.deltaLogit >= 0 ? '+' : ''}
                              {c.deltaLogit.toFixed(3)}
                            </td>
                            <td>{(c.cumProb * 100).toFixed(1)}%</td>
                            <td>{c.leafSamples}</td>
                          </tr>
                        ));
                      })()}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  /* ==================== NO FOCUS: Màn hình duyệt khoản vay hoàn chỉnh ==================== */
  const modelCards: {
    id: M5ModelId;
    title: string;
    prob: number;
    testAcc: number;
  }[] = [
    {
      id: 'knn',
      title: 'KNN (z-score, k=15)',
      prob: overviewQuery.knn.prob,
      testAcc: overviewFits.knnEval.accuracy,
    },
    {
      id: 'tree',
      title: 'Cây CART (sâu 5)',
      prob: overviewQuery.tree.prob,
      testAcc: overviewFits.treeTestAcc,
    },
    {
      id: 'forest',
      title: 'Rừng ngẫu nhiên (60 cây)',
      prob: overviewQuery.forest.prob,
      testAcc: overviewFits.rfFit.finalTestAcc,
    },
    {
      id: 'xgb',
      title: 'XGBoost (60 vòng)',
      prob: overviewQuery.xgb.prob,
      testAcc: overviewFits.xgbFit.finalTestAcc,
    },
  ];

  return (
    <div className="product-shell">
      {applicantControls}

      <div className="product-subbox">
        <div className="product-controls">
          <label className="product-control">
            <span>
              <span>Ngưỡng xác suất vỡ nợ để TỪ CHỐI</span>
              <strong>{(threshold * 100).toFixed(0)}%</strong>
            </span>
            <input
              type="range"
              min={0.15}
              max={0.85}
              step={0.05}
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
            />
          </label>
        </div>

        <div className="product-stats-grid">
          {modelCards.map((m) => {
            const reject = m.prob >= threshold;
            const active = selectedModel === m.id;
            return (
              <button
                key={m.id}
                type="button"
                className="product-stat"
                onClick={() => setSelectedModel(m.id)}
                style={{
                  textAlign: 'left',
                  cursor: 'pointer',
                  borderColor: active ? 'var(--accent)' : undefined,
                  background: active ? 'rgba(66,211,229,0.09)' : undefined,
                }}
              >
                <span className="product-stat-label">{m.title}</span>
                <span className="product-stat-value">{(m.prob * 100).toFixed(1)}% vỡ nợ</span>
                <span className="product-stat-sub">
                  <span className={`product-badge ${reject ? 'wide' : 'narrow'}`}>
                    {reject ? 'Từ chối' : 'Duyệt'}
                  </span>{' '}
                  · Test {(m.testAcc * 100).toFixed(1)}%
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="product-subbox">
        <strong>
          Lý do của bộ não đang chọn:{' '}
          {modelCards.find((c) => c.id === selectedModel)?.title}
        </strong>

        {selectedModel === 'knn' && (
          <div className="product-table-wrap">
            <table className="grad-table">
              <thead>
                <tr>
                  <th>Hồ sơ cũ</th>
                  <th>Thu nhập</th>
                  <th>DTI</th>
                  <th>Năm làm</th>
                  <th>Trễ hạn</th>
                  <th>Tiền vay</th>
                  <th>K/cách z</th>
                  <th>Kết quả cũ</th>
                </tr>
              </thead>
              <tbody>
                {overviewQuery.knn.neighbors.slice(0, 8).map((nb) => (
                  <tr key={nb.id}>
                    <td>#{nb.id}</td>
                    <td>{(nb.row.income / 1e6).toFixed(1)} tr</td>
                    <td>{nb.row.dti.toFixed(0)}%</td>
                    <td>{nb.row.yrs}</td>
                    <td>{nb.row.late}</td>
                    <td>{(nb.row.loan / 1e6).toFixed(0)} tr</td>
                    <td>{nb.distance.toFixed(2)}</td>
                    <td>{nb.defaulted === 1 ? 'Vỡ nợ' : 'Trả đủ'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {selectedModel === 'tree' && (
          <div className="product-table-wrap">
            <table className="grad-table">
              <thead>
                <tr>
                  <th>Tầng</th>
                  <th>Nhánh đi qua</th>
                  <th>Gini nút</th>
                  <th>Số hồ sơ</th>
                  <th>Tỷ lệ vỡ nợ</th>
                </tr>
              </thead>
              <tbody>
                {overviewQuery.tree.steps.map((s) => (
                  <tr key={s.nodeId}>
                    <td>{s.depth}</td>
                    <td>
                      {s.direction === 'leaf'
                        ? 'Lá kết luận'
                        : `${s.featureLabel} ${s.direction === 'left' ? '≤' : '>'} ${fmtVal(s.featureIdx!, s.threshold!)}`}
                    </td>
                    <td>{s.gini.toFixed(3)}</td>
                    <td>{s.nSamples}</td>
                    <td>{(s.prob * 100).toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {selectedModel === 'forest' && (
          <div className="product-subbox">
            <span className="product-stat-label">
              {overviewQuery.forest.positiveVotes} / 60 cây bỏ phiếu "Vỡ nợ" · Độ lệch chuẩn giữa các cây:{' '}
              {overviewQuery.forest.probStd.toFixed(3)}
            </span>
            <div className="product-run-grid">
              {overviewQuery.forest.treeProbs.slice(0, 30).map((p, i) => (
                <span key={i} className={`product-run-chip ${p >= 0.5 ? 'fail' : 'ok'}`}>
                  Cây {i + 1}: {(p * 100).toFixed(0)}%
                </span>
              ))}
            </div>
          </div>
        )}

        {selectedModel === 'xgb' && (
          <div className="product-table-wrap">
            <table className="grad-table">
              <thead>
                <tr>
                  <th>Vòng</th>
                  <th>Trọng số lá w*</th>
                  <th>Đóng góp logit (η·w*)</th>
                  <th>Số mẫu ở lá</th>
                </tr>
              </thead>
              <tbody>
                {overviewQuery.xgb.contributions.slice(0, 8).map((c) => (
                  <tr key={c.round}>
                    <td>Vòng {c.round}</td>
                    <td>{c.leafWeight.toFixed(3)}</td>
                    <td>
                      {c.deltaLogit >= 0 ? '+' : ''}
                      {c.deltaLogit.toFixed(3)}
                    </td>
                    <td>{c.leafSamples}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
