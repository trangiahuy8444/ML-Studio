import { useEffect, useMemo, useState } from 'react';
import {
  ACTION_ARROWS,
  ACTION_NAMES,
  BANDIT_DAYS,
  BEST_ROUTE_IDX,
  COUNTER,
  DEPOT,
  ROUTE_TRUE_PROBS,
  STREET_ROUTES,
  WAREHOUSE_COLS,
  WAREHOUSE_ROWS,
  isCounter,
  isDepot,
  isForklift,
  isWall,
  stateIndex,
} from './warehouseEnv';
import {
  DEFAULT_M10_SEED,
  benchmarkPpoClip,
  evaluateBanditBenchmark,
  runBanditSingle,
  runTabularPpo,
  runTdLearning,
  runTdMultiSeedExperiment,
  runValueIteration,
  type BanditStrategy,
} from './robotEngine';

type OverviewAlgo = 'q_learning' | 'sarsa' | 'ppo' | 'vi';

function cellColor(r: number, c: number, v: number, minV: number, maxV: number): string {
  if (isWall(r, c)) return '#1e293b';
  if (isForklift(r, c)) return 'rgba(251, 113, 133, 0.28)';
  if (isCounter(r, c)) return 'rgba(132, 224, 168, 0.35)';
  if (isDepot(r, c)) return 'rgba(66, 211, 229, 0.24)';
  const span = maxV - minV || 1;
  const t = Math.max(0, Math.min(1, (v - minV) / span));
  return `rgba(66, 211, 229, ${0.06 + t * 0.24})`;
}

function WarehouseGridSvg({
  V,
  policy,
  path,
  robotPos,
  title,
  selectedCell,
  onSelectCell,
  showValues = true,
}: {
  V: readonly number[];
  policy: readonly number[];
  path: readonly [number, number][];
  robotPos?: [number, number];
  title: string;
  selectedCell?: number;
  onSelectCell?: (stateIdx: number) => void;
  showValues?: boolean;
}) {
  const cell = 60;
  const pad = 16;
  const W = WAREHOUSE_COLS * cell + pad * 2;
  const H = WAREHOUSE_ROWS * cell + pad * 2;

  const validVals: number[] = [];
  for (let r = 0; r < WAREHOUSE_ROWS; r++) {
    for (let c = 0; c < WAREHOUSE_COLS; c++) {
      if (!isWall(r, c) && !isForklift(r, c) && !isCounter(r, c)) {
        validVals.push(V[stateIndex(r, c)] ?? 0);
      }
    }
  }
  const minV = validVals.length ? Math.min(...validVals) : -10;
  const maxV = validVals.length ? Math.max(...validVals) : 20;

  const pathPoints = path
    .map(([r, c]) => `${pad + c * cell + cell / 2},${pad + r * cell + cell / 2}`)
    .join(' ');

  return (
    <div className="product-chart-wrap">
      <div className="product-card-head" style={{ padding: '4px 6px' }}>
        <span className="product-stat-label">{title}</span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="product-m10-svg"
        role="img"
        aria-label={title}
      >
        <rect
          x={0}
          y={0}
          width={W}
          height={H}
          rx={10}
          fill="rgba(7, 14, 26, 0.72)"
        />
        {Array.from({ length: WAREHOUSE_ROWS }, (_, r) =>
          Array.from({ length: WAREHOUSE_COLS }, (__, c) => {
            const s = stateIndex(r, c);
            const x = pad + c * cell;
            const y = pad + r * cell;
            const wall = isWall(r, c);
            const fork = isForklift(r, c);
            const goal = isCounter(r, c);
            const depot = isDepot(r, c);
            const val = V[s] ?? 0;
            const arrow = ACTION_ARROWS[policy[s] ?? 0];
            const isSel = selectedCell === s;
            return (
              <g
                key={`${r}-${c}`}
                onClick={() => !wall && !fork && !goal && onSelectCell?.(s)}
                style={{ cursor: onSelectCell && !wall && !fork && !goal ? 'pointer' : 'default' }}
              >
                <rect
                  x={x + 1.5}
                  y={y + 1.5}
                  width={cell - 3}
                  height={cell - 3}
                  rx={6}
                  fill={cellColor(r, c, val, minV, maxV)}
                  stroke={isSel ? '#ffd173' : 'rgba(148, 163, 184, 0.25)'}
                  strokeWidth={isSel ? 2.4 : 1}
                />
                {wall && (
                  <text
                    x={x + cell / 2}
                    y={y + cell / 2 + 4}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="600"
                    fill="#94a3b8"
                  >
                    Kệ
                  </text>
                )}
                {fork && (
                  <text
                    x={x + cell / 2}
                    y={y + cell / 2 + 4}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="700"
                    fill="#fb7185"
                  >
                    Xe nâng
                  </text>
                )}
                {goal && (
                  <text
                    x={x + cell / 2}
                    y={y + cell / 2 + 4}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="700"
                    fill="#84e0a8"
                  >
                    Quầy +20
                  </text>
                )}
                {!wall && !fork && !goal && (
                  <>
                    <text
                      x={x + cell / 2}
                      y={y + (showValues ? 22 : cell / 2 + 5)}
                      textAnchor="middle"
                      fontSize="15"
                      fontWeight="700"
                      fill={depot ? '#42d3e5' : '#e2e8f0'}
                    >
                      {depot ? `Kho ${arrow}` : arrow}
                    </text>
                    {showValues && (
                      <text
                        x={x + cell / 2}
                        y={y + 42}
                        textAnchor="middle"
                        fontSize="10"
                        fill="#94a3b8"
                      >
                        {val.toFixed(1)}
                      </text>
                    )}
                  </>
                )}
              </g>
            );
          }),
        )}
        {path.length > 1 && (
          <polyline
            fill="none"
            stroke="#ffd173"
            strokeWidth={3.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="6 4"
            points={pathPoints}
          />
        )}
        {robotPos && (
          <g>
            <circle
              cx={pad + robotPos[1] * cell + cell / 2}
              cy={pad + robotPos[0] * cell + cell / 2}
              r={13}
              fill="#ffd173"
              stroke="#04101c"
              strokeWidth={2.5}
            />
            <text
              x={pad + robotPos[1] * cell + cell / 2}
              y={pad + robotPos[0] * cell + cell / 2 + 4}
              textAnchor="middle"
              fontSize="11"
              fontWeight="800"
              fill="#04101c"
            >
              R
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

function MultiSeriesSvg({
  series,
  title,
  xLabel,
  yLabel,
  height = 190,
}: {
  series: readonly { name: string; values: readonly number[]; color: string; dashed?: boolean }[];
  title: string;
  xLabel: string;
  yLabel: string;
  height?: number;
}) {
  const W = 440;
  const H = height;
  const pad = { l: 44, r: 16, t: 14, b: 28 };
  const pw = W - pad.l - pad.r;
  const ph = H - pad.t - pad.b;

  const all = series.flatMap((s) => s.values);
  let minY = all.length ? Math.min(...all) : 0;
  let maxY = all.length ? Math.max(...all) : 1;
  if (Math.abs(maxY - minY) < 1e-6) {
    minY -= 1;
    maxY += 1;
  }
  const margin = (maxY - minY) * 0.08;
  minY -= margin;
  maxY += margin;

  const maxLen = Math.max(2, ...series.map((s) => s.values.length));
  const toX = (i: number, len: number) => pad.l + (i / Math.max(1, len - 1)) * pw;
  const toY = (v: number) => pad.t + (1 - (v - minY) / (maxY - minY || 1)) * ph;

  return (
    <div className="product-chart-wrap">
      <div className="product-card-head" style={{ padding: '4px 6px' }}>
        <span className="product-stat-label">{title}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="product-m10-svg" role="img" aria-label={title}>
        <rect x={pad.l} y={pad.t} width={pw} height={ph} fill="rgba(7,14,26,0.6)" stroke="rgba(255,255,255,0.08)" />
        {[minY, (minY + maxY) / 2, maxY].map((tick, idx) => (
          <g key={idx}>
            <line x1={pad.l} x2={W - pad.r} y1={toY(tick)} y2={toY(tick)} stroke="rgba(255,255,255,0.08)" />
            <text x={pad.l - 5} y={toY(tick) + 3} textAnchor="end" fontSize="9.5" fill="#94a3b8">
              {Math.abs(tick) >= 100 ? tick.toFixed(0) : tick.toFixed(1)}
            </text>
          </g>
        ))}
        {series.map((s) => {
          const pts = s.values
            .map((v, i) => `${toX(i, maxLen)},${toY(v)}`)
            .join(' ');
          return (
            <polyline
              key={s.name}
              fill="none"
              stroke={s.color}
              strokeWidth={2.1}
              strokeDasharray={s.dashed ? '5 4' : undefined}
              points={pts}
            />
          );
        })}
        <text x={pad.l + pw / 2} y={H - 6} textAnchor="middle" fontSize="10" fill="#94a3b8">
          {xLabel}
        </text>
        <text
          x={12}
          y={pad.t + ph / 2}
          textAnchor="middle"
          fontSize="10"
          fill="#94a3b8"
          transform={`rotate(-90 12 ${pad.t + ph / 2})`}
        >
          {yLabel}
        </text>
      </svg>
      <div className="product-toggle-row" style={{ padding: '4px 6px', fontSize: 11.5 }}>
        {series.map((s) => (
          <span key={s.name} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <i style={{ width: 12, height: 3, background: s.color, display: 'inline-block' }} />
            {s.name}
          </span>
        ))}
      </div>
    </div>
  );
}

export function ProductM10({ focus }: { focus?: string }) {
  // Overview state
  const [algo, setAlgo] = useState<OverviewAlgo>('q_learning');
  const [seed, setSeed] = useState<number>(DEFAULT_M10_SEED);
  const [animStep, setAnimStep] = useState<number>(0);
  const [playing, setPlaying] = useState<boolean>(false);

  // u1 state
  const [u1Strategy, setU1Strategy] = useState<BanditStrategy>('thompson');

  // u2 state
  const [u2Gamma, setU2Gamma] = useState<number>(0.95);
  const [u2Slip, setU2Slip] = useState<number>(0);
  const [u2MaxIter, setU2MaxIter] = useState<number>(500);
  const [u2SnapIdx, setU2SnapIdx] = useState<number>(999);

  // u3 state
  const [u3Eps, setU3Eps] = useState<number>(0.1);
  const [u3SelectedCell, setU3SelectedCell] = useState<number>(stateIndex(3, 1));

  // u4 state
  const [u4UseClip, setU4UseClip] = useState<boolean>(true);
  const [u4Seed, setU4Seed] = useState<number>(0);

  // u5 state
  const [u5ReportMode, setU5ReportMode] = useState<'all20' | 'cherry1' | 'cherry3'>('all20');
  const [u5CherryDir, setU5CherryDir] = useState<'q_better' | 'sarsa_better'>('q_better');

  // Overview computations (lazy)
  const overviewData = useMemo(() => {
    if (focus && focus !== 'm10-u1') return null;
    const morningStreet = runBanditSingle('thompson', 1000 + seed, BANDIT_DAYS);
    if (focus === 'm10-u1') return { morningStreet, algoRes: null };

    if (algo === 'q_learning') {
      const res = runTdLearning('q_learning', { seed });
      return {
        morningStreet,
        algoRes: {
          V: res.V,
          policy: res.policy,
          path: res.path,
          reached: res.reachedCounter,
          steps: res.steps,
          falls: res.falls,
          curve: res.episodeReturns,
          curveLabel: 'Điểm thưởng theo lượt (500 lượt)',
          note: 'Số lần rơi ghi nhận lúc học (robot vẫn thử ngẫu nhiên 10% mỗi bước).',
        },
      };
    }
    if (algo === 'sarsa') {
      const res = runTdLearning('sarsa', { seed });
      return {
        morningStreet,
        algoRes: {
          V: res.V,
          policy: res.policy,
          path: res.path,
          reached: res.reachedCounter,
          steps: res.steps,
          falls: res.falls,
          curve: res.episodeReturns,
          curveLabel: 'Điểm thưởng theo lượt (500 lượt)',
          note: 'Số lần rơi ghi nhận lúc học (SARSA tránh sát mép khi vẫn còn thử ngẫu nhiên 10%).',
        },
      };
    }
    if (algo === 'ppo') {
      const res = runTabularPpo({ seed, useClip: true });
      return {
        morningStreet,
        algoRes: {
          V: res.V,
          policy: res.policy,
          path: res.path,
          reached: res.reachedCounter,
          steps: res.steps,
          falls: res.fallsDuringTrain,
          curve: res.roundReturns,
          curveLabel: 'Điểm thưởng TB mỗi vòng PPO (50 vòng × 16 lượt)',
          note: 'Số lần rơi ghi nhận lúc thu thập quỹ đạo thử nghiệm trong 50 vòng PPO.',
        },
      };
    }
    const vi = runValueIteration({ gamma: 0.95, slip: 0 });
    return {
      morningStreet,
      algoRes: {
        V: vi.V,
        policy: vi.policy,
        path: vi.path,
        reached: vi.reachedCounter,
        steps: vi.steps,
        falls: 0,
        curve: vi.snapshots.slice(1).map((s) => s.V[stateIndex(DEPOT[0], DEPOT[1])]),
        curveLabel: 'Giá trị V(kho) qua từng vòng Bellman',
        note: 'Có bản đồ sẵn: giải quy hoạch động không cần thử sai (0 lần rơi).',
      },
    };
  }, [focus, algo, seed]);

  // Animation loop for robot on overview
  const activePath = useMemo(() => {
    if (!focus && overviewData?.algoRes) return overviewData.algoRes.path;
    return [DEPOT as [number, number]];
  }, [focus, overviewData]);

  useEffect(() => {
    setPlaying(false);
    setAnimStep(0);
  }, [algo, seed, focus]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setAnimStep((prev) => {
        if (prev >= activePath.length - 1) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 240);
    return () => window.clearInterval(id);
  }, [playing, activePath]);

  // u1 lazy
  const u1Data = useMemo(() => {
    if (focus !== 'm10-u1') return null;
    const bench = evaluateBanditBenchmark(200, BANDIT_DAYS);
    const sampleRun = runBanditSingle(u1Strategy, 1000 + seed, BANDIT_DAYS);
    return { bench, sampleRun };
  }, [focus, u1Strategy, seed]);

  // u2 lazy
  const u2Vi = useMemo(() => {
    if (focus !== 'm10-u2') return null;
    return runValueIteration({ gamma: u2Gamma, slip: u2Slip, maxIter: u2MaxIter });
  }, [focus, u2Gamma, u2Slip, u2MaxIter]);

  const u2Snap = useMemo(() => {
    if (!u2Vi) return null;
    const idx = Math.min(u2SnapIdx, u2Vi.snapshots.length - 1);
    return { idx, snap: u2Vi.snapshots[idx] };
  }, [u2Vi, u2SnapIdx]);

  // u3 lazy
  const u3Data = useMemo(() => {
    if (focus !== 'm10-u3') return null;
    const qRun = runTdLearning('q_learning', { seed, eps: u3Eps });
    const sRun = runTdLearning('sarsa', { seed, eps: u3Eps });
    const exp20 = runTdMultiSeedExperiment(
      Array.from({ length: 20 }, (_, i) => i),
      { eps: u3Eps },
    );
    return { qRun, sRun, exp20 };
  }, [focus, seed, u3Eps]);

  // u4 lazy
  const u4Data = useMemo(() => {
    if (focus !== 'm10-u4') return null;
    const ppoCur = runTabularPpo({ seed: u4Seed, useClip: u4UseClip });
    const cmp = benchmarkPpoClip([0, 1, 2, 3, 4, 5, 6, 7]);
    return { ppoCur, cmp };
  }, [focus, u4Seed, u4UseClip]);

  // u5 lazy
  const u5Data = useMemo(() => {
    if (focus !== 'm10-u5') return null;
    return runTdMultiSeedExperiment(
      Array.from({ length: 20 }, (_, i) => i),
      { eps: 0.1, bootSeed: 42, nBoot: 2000 },
    );
  }, [focus]);

  return (
    <div className="product-shell">
      {/* Giao diện sản phẩm hoàn chỉnh khi không có focus */}
      {!focus && overviewData?.algoRes && (
        <>
          <div className="product-stats-grid">
            <div className="product-stat">
              <span className="product-stat-label">Độ dài đường học được</span>
              <strong className="product-stat-value">
                {overviewData.algoRes.reached
                  ? `${overviewData.algoRes.steps} bước`
                  : 'Chưa học xong đường'}
              </strong>
              <span className="product-stat-sub">
                {overviewData.algoRes.reached
                  ? `Từ Kho (4,0) tới Quầy (4,${COUNTER[1]})`
                  : 'Đường tham lam đi vòng chưa tới quầy ở seed này'}
              </span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Số lần rơi lúc học</span>
              <strong className="product-stat-value">{overviewData.algoRes.falls} lần</strong>
              <span className="product-stat-sub">{overviewData.algoRes.note}</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Tuyến giao ngoài phố sáng nay</span>
              <strong className="product-stat-value">
                {STREET_ROUTES[overviewData.morningStreet.recommendedRoute]}
              </strong>
              <span className="product-stat-sub">
                Thompson Sampling ước lượng đúng giờ {(overviewData.morningStreet.estimates[overviewData.morningStreet.recommendedRoute] * 100).toFixed(0)}%
              </span>
            </div>
          </div>

          <div className="product-card">
            <div className="product-controls">
              <label className="product-control">
                <span>Cho robot học bằng</span>
                <select
                  value={algo}
                  onChange={(e) => setAlgo(e.target.value as OverviewAlgo)}
                >
                  <option value="q_learning">Q-learning (Off-policy)</option>
                  <option value="sarsa">SARSA (On-policy)</option>
                  <option value="ppo">PPO (Policy Gradient)</option>
                  <option value="vi">Có bản đồ (Value Iteration)</option>
                </select>
              </label>
              <label className="product-control">
                <span>Seed huấn luyện (0–19)</span>
                <select value={seed} onChange={(e) => setSeed(Number(e.target.value))}>
                  {Array.from({ length: 20 }, (_, i) => (
                    <option key={i} value={i}>
                      Seed {i}
                    </option>
                  ))}
                </select>
              </label>
              <div className="product-control">
                <span>Hoạt cảnh robot chạy theo đường đã học</span>
                <div className="product-toggle-row">
                  <button
                    type="button"
                    className="btn-primary product-btn-sm"
                    onClick={() => {
                      if (animStep >= activePath.length - 1) setAnimStep(0);
                      setPlaying((p) => !p);
                    }}
                  >
                    {playing ? 'Dừng' : 'Chạy robot'}
                  </button>
                  <button
                    type="button"
                    className="btn-outline product-btn-sm"
                    onClick={() => {
                      setPlaying(false);
                      setAnimStep(0);
                    }}
                  >
                    Đặt lại
                  </button>
                </div>
              </div>
            </div>

            {!overviewData.algoRes.reached && (
              <p className="product-alert warn">
                Ở seed {seed}, chính sách tham lam sau 500 lượt vẫn chưa nối xong đường tới quầy giao (đang đi vòng). Đây là hiện tượng thật khi α = 0,5 và ε = 0,1 chưa kịp lan giá trị đủ xa — hãy thử chuyển seed khác (ví dụ seed 0).
              </p>
            )}

            <div className="product-grid">
              <WarehouseGridSvg
                V={overviewData.algoRes.V}
                policy={overviewData.algoRes.policy}
                path={overviewData.algoRes.path}
                robotPos={activePath[Math.min(animStep, activePath.length - 1)]}
                title={`Bản đồ kho 5×8 · Đường học được (${overviewData.algoRes.reached ? `${overviewData.algoRes.steps} bước` : 'đi vòng'})`}
              />
              <MultiSeriesSvg
                series={[
                  {
                    name: overviewData.algoRes.curveLabel,
                    values: overviewData.algoRes.curve,
                    color: '#42d3e5',
                  },
                ]}
                title="Đường học của robot"
                xLabel={algo === 'ppo' ? 'Vòng' : algo === 'vi' ? 'Vòng Bellman' : 'Lượt'}
                yLabel="Điểm"
              />
            </div>
          </div>
        </>
      )}

      {/* u1: Multi-Armed Bandit */}
      {focus === 'm10-u1' && u1Data && (
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Mở nắp u1 · Bandit 4 tuyến giao (300 ngày)</span>
              <h3>So sánh 4 chiến lược chọn tuyến giao ngoài phố (TB 200 seed)</h3>
            </div>
          </div>

          <div className="product-controls">
            <div className="product-control">
              <span>Chọn chiến lược thử nghiệm</span>
              <div className="product-toggle-row">
                {(
                  [
                    ['thompson', 'Thompson Sampling'],
                    ['ucb1', 'UCB1'],
                    ['eps_greedy', 'ε-greedy (0,1)'],
                    ['greedy', 'Thử làm hỏng: Tham lam (ε = 0)'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={`product-pill-btn ${u1Strategy === key ? 'active' : ''}`}
                    onClick={() => setU1Strategy(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {u1Strategy === 'greedy' && (
            <p className="product-alert fail">
              Cảnh báo Tham lam thuần túy (ε = 0): kẹt ở tuyến chọn đầu tiên cho thưởng nên ở 200 seed tìm đúng Tuyến C chỉ {(u1Data.bench.greedy.foundBestRate * 100).toFixed(1)}% và hối tiếc tích lũy vọt lên {u1Data.bench.greedy.meanFinalRegret.toFixed(1)} (gấp {(u1Data.bench.greedy.meanFinalRegret / u1Data.bench.thompson.meanFinalRegret).toFixed(1)}× Thompson {u1Data.bench.thompson.meanFinalRegret.toFixed(1)}).
            </p>
          )}

          <div className="product-grid">
            <MultiSeriesSvg
              series={[
                { name: 'Tham lam (ε=0)', values: u1Data.bench.greedy.meanRegretCurve, color: '#fb7185' },
                { name: 'UCB1', values: u1Data.bench.ucb1.meanRegretCurve, color: '#ffd173' },
                { name: 'ε-greedy (0,1)', values: u1Data.bench.eps_greedy.meanRegretCurve, color: '#a8a7ff' },
                { name: 'Thompson', values: u1Data.bench.thompson.meanRegretCurve, color: '#84e0a8' },
              ]}
              title="Hối tiếc tích lũy trung bình qua 200 seed (300 ngày)"
              xLabel="Ngày"
              yLabel="Regret"
              height={220}
            />
            <div className="product-table-wrap">
              <table className="grad-table">
                <thead>
                  <tr>
                    <th>Tuyến (ẩn thật)</th>
                    <th>Số lần chọn (seed {seed})</th>
                    <th>Ước lượng</th>
                  </tr>
                </thead>
                <tbody>
                  {STREET_ROUTES.map((name, k) => (
                    <tr key={name} style={{ fontWeight: k === BEST_ROUTE_IDX ? 700 : 400 }}>
                      <td>{name} ({(ROUTE_TRUE_PROBS[k] * 100).toFixed(0)}%)</td>
                      <td>{u1Data.sampleRun.counts[k]} / {BANDIT_DAYS}</td>
                      <td>{(u1Data.sampleRun.estimates[k] * 100).toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <table className="grad-table" style={{ marginTop: 10 }}>
                <thead>
                  <tr>
                    <th>Chiến lược (200 seed)</th>
                    <th>Regret TB</th>
                    <th>Tìm đúng Tuyến C</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.values(u1Data.bench).map((b) => (
                    <tr key={b.strategy}>
                      <td>{b.label}</td>
                      <td>{b.meanFinalRegret.toFixed(1)}</td>
                      <td>{(b.foundBestRate * 100).toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* u2: Value Iteration */}
      {focus === 'm10-u2' && u2Vi && u2Snap && (
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Mở nắp u2 · Quy hoạch động Bellman</span>
              <h3>Lan truyền bảng giá trị V qua từng vòng lặp</h3>
            </div>
          </div>

          <div className="product-controls">
            <div className="product-control">
              <span>Kịch bản thử làm hỏng / sàn trơn</span>
              <div className="product-toggle-row">
                <button
                  type="button"
                  className={`product-pill-btn ${u2Gamma === 0.95 && u2Slip === 0 && u2MaxIter === 500 ? 'active' : ''}`}
                  onClick={() => { setU2Gamma(0.95); setU2Slip(0); setU2MaxIter(500); setU2SnapIdx(999); }}
                >
                  Chuẩn (γ=0,95)
                </button>
                <button
                  type="button"
                  className={`product-pill-btn ${u2Gamma === 0 ? 'active' : ''}`}
                  onClick={() => { setU2Gamma(0); setU2Slip(0); setU2MaxIter(500); setU2SnapIdx(999); }}
                >
                  γ = 0 (thiển cận)
                </button>
                <button
                  type="button"
                  className={`product-pill-btn ${u2MaxIter === 3 ? 'active' : ''}`}
                  onClick={() => { setU2Gamma(0.95); setU2Slip(0); setU2MaxIter(3); setU2SnapIdx(999); }}
                >
                  Dừng sau 3 vòng
                </button>
                <button
                  type="button"
                  className={`product-pill-btn ${u2Slip === 0.2 ? 'active' : ''}`}
                  onClick={() => { setU2Gamma(0.95); setU2Slip(0.2); setU2MaxIter(500); setU2SnapIdx(999); }}
                >
                  Sàn trơn slip = 0,2
                </button>
              </div>
            </div>
            <label className="product-control">
              <span>Xem bảng V tại vòng <output>{u2Snap.idx} / {u2Vi.snapshots.length - 1}</output></span>
              <input
                type="range"
                min={0}
                max={u2Vi.snapshots.length - 1}
                value={u2Snap.idx}
                onChange={(e) => setU2SnapIdx(Number(e.target.value))}
              />
            </label>
          </div>

          <div className="product-stats-grid">
            <div className="product-stat">
              <span className="product-stat-label">Hội tụ / V(kho)</span>
              <strong className="product-stat-value">
                {u2Vi.iterations} vòng · {u2Vi.V[stateIndex(DEPOT[0], DEPOT[1])].toFixed(2)}
              </strong>
              <span className="product-stat-sub">Sai số Bellman: {u2Vi.bellmanResidual.toExponential(1)}</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Đường đi từ kho</span>
              <strong className="product-stat-value">
                {u2Vi.reachedCounter ? `${u2Vi.steps} bước tới quầy` : 'Đi vòng không tới'}
              </strong>
              <span className="product-stat-sub">
                {u2Slip > 0 ? 'Tránh xa mép xe nâng lên hàng 2' : 'Đường ngắn nhất hoặc bế tắc'}
              </span>
            </div>
          </div>

          {!u2Vi.reachedCounter && (
            <p className="product-alert fail">
              Cảnh báo: {u2Gamma === 0 ? 'Với γ = 0, mọi ô cách xa quầy đều có giá trị -1 như nhau (không nhìn thấy phần thưởng +20 ở đích),' : 'Sau chỉ 3 vòng Bellman, giá trị từ quầy (4,7) chưa lan kịp về tới kho (4,0),'} nên robot đi vòng tại chỗ và không tới được quầy giao.
            </p>
          )}
          {u2Slip > 0 && u2Vi.reachedCounter && (
            <p className="product-alert ok">
              Hành vi đúng khi sàn trơn (slip = 0,2): nếu đi sát hàng 3 ngay trên lối xe nâng, 5% xác suất trượt xuống (−100) kéo kỳ vọng giá trị xuống âm. Chính sách tối ưu tự động vòng cao lên hàng 2 (dài {u2Vi.steps} bước thay vì 9 bước) để tránh rủi ro trượt ngã.
            </p>
          )}

          <WarehouseGridSvg
            V={u2Snap.snap.V}
            policy={u2Snap.snap.policy}
            path={u2Vi.path}
            title={`Giá trị V tại vòng ${u2Snap.idx} (đường vàng = chính sách cuối)`}
          />
        </div>
      )}

      {/* u3: Q-learning vs SARSA */}
      {focus === 'm10-u3' && u3Data && (
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Mở nắp u3 · On-policy SARSA vs Off-policy Q-learning</span>
              <h3>Q-learning đi sát mép vs SARSA đi đường an toàn</h3>
            </div>
          </div>

          <div className="product-controls">
            <div className="product-control">
              <span>Tỉ lệ khám phá ε lúc học</span>
              <div className="product-toggle-row">
                {[0.1, 0.3].map((ep) => (
                  <button
                    key={ep}
                    type="button"
                    className={`product-pill-btn ${u3Eps === ep ? 'active' : ''}`}
                    onClick={() => setU3Eps(ep)}
                  >
                    ε = {ep.toFixed(1).replace('.', ',')}
                  </button>
                ))}
              </div>
            </div>
            <label className="product-control">
              <span>Seed hiển thị (0–19)</span>
              <select value={seed} onChange={(e) => setSeed(Number(e.target.value))}>
                {Array.from({ length: 20 }, (_, i) => (
                  <option key={i} value={i}>Seed {i}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="product-stats-grid">
            <div className="product-stat">
              <span className="product-stat-label">Q-learning (seed {seed})</span>
              <strong className="product-stat-value">
                {u3Data.qRun.falls} lần rơi · {u3Data.qRun.reachedCounter ? `${u3Data.qRun.steps} bước` : 'Chưa xong'}
              </strong>
              <span className="product-stat-sub">TB 20 seed: {u3Data.exp20.avgQFalls.toFixed(1)} lần rơi</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">SARSA (seed {seed})</span>
              <strong className="product-stat-value">
                {u3Data.sRun.falls} lần rơi · {u3Data.sRun.reachedCounter ? `${u3Data.sRun.steps} bước` : 'Chưa học xong đường'}
              </strong>
              <span className="product-stat-sub">TB 20 seed: {u3Data.exp20.avgSarsaFalls.toFixed(1)} lần rơi</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Q-learning rơi nhiều hơn</span>
              <strong className="product-stat-value">{u3Data.exp20.qFallsMoreCount}/20 seed</strong>
              <span className="product-stat-sub">Tại ε = {u3Eps.toFixed(1).replace('.', ',')}</span>
            </div>
          </div>

          <p className="product-alert warn">
            Trên 20 seed (ε = {u3Eps.toFixed(1).replace('.', ',')}), Q-learning học đường ngắn sát mép xe nâng nên rơi trung bình {u3Data.exp20.avgQFalls.toFixed(1)} lần/500 lượt trong khi SARSA chỉ rơi {u3Data.exp20.avgSarsaFalls.toFixed(1)} lần (Q-learning rơi nhiều hơn ở {u3Data.exp20.qFallsMoreCount}/20 seed).
            {!u3Data.sRun.reachedCounter ? ` Lưu ý: ở seed ${seed}, SARSA vẫn chưa học xong đường tham lam tới quầy.` : ''}
          </p>

          <div className="product-grid">
            <WarehouseGridSvg
              V={u3Data.qRun.V}
              policy={u3Data.qRun.policy}
              path={u3Data.qRun.path}
              selectedCell={u3SelectedCell}
              onSelectCell={setU3SelectedCell}
              title={`Q-learning (rơi ${u3Data.qRun.falls} lần)`}
            />
            <WarehouseGridSvg
              V={u3Data.sRun.V}
              policy={u3Data.sRun.policy}
              path={u3Data.sRun.path}
              selectedCell={u3SelectedCell}
              onSelectCell={setU3SelectedCell}
              title={`SARSA (rơi ${u3Data.sRun.falls} lần)`}
            />
          </div>

          <div className="product-table-wrap">
            <table className="grad-table">
              <thead>
                <tr>
                  <th>Bảng Q tại ô ({Math.floor(u3SelectedCell / WAREHOUSE_COLS)}, {u3SelectedCell % WAREHOUSE_COLS}) — bấm ô khác trên lưới để xem</th>
                  <th>Q-learning</th>
                  <th>SARSA</th>
                </tr>
              </thead>
              <tbody>
                {ACTION_NAMES.map((name, a) => (
                  <tr key={name}>
                    <td>{name}</td>
                    <td>{u3Data.qRun.Q[u3SelectedCell][a].toFixed(2)}</td>
                    <td>{u3Data.sRun.Q[u3SelectedCell][a].toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* u4: PPO */}
      {focus === 'm10-u4' && u4Data && (
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Mở nắp u4 · GAE &amp; PPO-Clip</span>
              <h3>Kiểm soát bước nhảy chính sách bằng cắt xén tỉ số π_mới / π_cũ</h3>
            </div>
          </div>

          <div className="product-controls">
            <label className="product-toggle">
              <input
                type="checkbox"
                checked={!u4UseClip}
                onChange={(e) => setU4UseClip(!e.target.checked)}
              />
              <span>Thử làm hỏng: Tắt clip (cho tỉ số nhảy tự do)</span>
            </label>
            <label className="product-control">
              <span>Seed PPO (0–7)</span>
              <select value={u4Seed} onChange={(e) => setU4Seed(Number(e.target.value))}>
                {u4Data.cmp.seeds.map((s) => (
                  <option key={s} value={s}>Seed {s}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="product-stats-grid">
            <div className="product-stat">
              <span className="product-stat-label">Tỉ số lớn nhất (seed {u4Seed})</span>
              <strong className="product-stat-value">{u4Data.ppoCur.maxRatioOverall.toFixed(2)}</strong>
              <span className="product-stat-sub">
                Trung vị 8 seed: có clip {u4Data.cmp.medianMaxRatioClipped.toFixed(1)} vs tắt clip {u4Data.cmp.medianMaxRatioUnclipped.toFixed(1)}
              </span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Entropy ở kho sau vòng 1</span>
              <strong className="product-stat-value">{u4Data.ppoCur.round1Entropy.toFixed(3)}</strong>
              <span className="product-stat-sub">
                Ban đầu ln(4) = 1.386 · TB 8 seed tắt clip: {u4Data.cmp.meanRound1EntropyUnclipped.toFixed(3)}
              </span>
            </div>
          </div>

          {!u4UseClip && (
            <p className="product-alert fail">
              Cảnh báo tắt clip: tỉ số π_mới / π_cũ nhảy vọt lên {u4Data.ppoCur.maxRatioOverall.toFixed(1)} (trung vị 8 seed {u4Data.cmp.medianMaxRatioUnclipped.toFixed(1)} so với {u4Data.cmp.medianMaxRatioClipped.toFixed(1)} khi có clip), và entropy tại kho sụp ngay sau một lô 16 lượt đầu từ 1.386 xuống {u4Data.ppoCur.round1Entropy.toFixed(2)} (chính sách chốt hướng quá sớm). Lưu ý: trên bài toán bảng nhỏ này, điểm thưởng cuối không nhất thiết thấp hơn khi tắt clip.
            </p>
          )}

          <div className="product-grid">
            <MultiSeriesSvg
              series={[
                { name: 'Có clip (ε=0,2)', values: u4Data.cmp.clipped[u4Seed].depotEntropyByRound, color: '#84e0a8' },
                { name: 'Tắt clip', values: u4Data.cmp.unclipped[u4Seed].depotEntropyByRound, color: '#fb7185', dashed: true },
              ]}
              title={`Entropy chính sách ở ô kho (4,0) qua 50 vòng (seed ${u4Seed})`}
              xLabel="Vòng"
              yLabel="Entropy"
            />
            <MultiSeriesSvg
              series={[
                { name: 'Có clip (ε=0,2)', values: u4Data.cmp.clipped[u4Seed].roundReturns, color: '#42d3e5' },
                { name: 'Tắt clip', values: u4Data.cmp.unclipped[u4Seed].roundReturns, color: '#ffd173', dashed: true },
              ]}
              title={`Điểm thưởng trung bình mỗi vòng PPO (seed ${u4Seed})`}
              xLabel="Vòng"
              yLabel="Thưởng"
            />
          </div>
        </div>
      )}

      {/* u5: 20-seed Experiment & Paired Bootstrap */}
      {focus === 'm10-u5' && u5Data && (
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Mở nắp u5 · Thí nghiệm đa hạt giống &amp; Bootstrap ghép cặp</span>
              <h3>So sánh Q-learning vs SARSA trên 20 seed và bẫy chọn lọc seed</h3>
            </div>
          </div>

          <div className="product-controls">
            <div className="product-control">
              <span>Chế độ báo cáo kết quả</span>
              <div className="product-toggle-row">
                <button
                  type="button"
                  className={`product-pill-btn ${u5ReportMode === 'all20' ? 'active' : ''}`}
                  onClick={() => setU5ReportMode('all20')}
                >
                  Đủ 20 seed (Bootstrap ghép cặp)
                </button>
                <button
                  type="button"
                  className={`product-pill-btn ${u5ReportMode === 'cherry1' ? 'active' : ''}`}
                  onClick={() => setU5ReportMode('cherry1')}
                >
                  Thử làm hỏng: Chỉ báo 1 seed
                </button>
                <button
                  type="button"
                  className={`product-pill-btn ${u5ReportMode === 'cherry3' ? 'active' : ''}`}
                  onClick={() => setU5ReportMode('cherry3')}
                >
                  Thử làm hỏng: Chỉ báo 3 seed
                </button>
              </div>
            </div>
            {u5ReportMode === 'cherry1' && (
              <div className="product-control">
                <span>Chọn seed thiên lệch</span>
                <div className="product-toggle-row">
                  <button
                    type="button"
                    className={`product-pill-btn ${u5CherryDir === 'q_better' ? 'active' : ''}`}
                    onClick={() => setU5CherryDir('q_better')}
                  >
                    Seed {u5Data.seedFavorsQReturn} (Q thắng điểm thưởng)
                  </button>
                  <button
                    type="button"
                    className={`product-pill-btn ${u5CherryDir === 'sarsa_better' ? 'active' : ''}`}
                    onClick={() => setU5CherryDir('sarsa_better')}
                  >
                    Seed {u5Data.seedFavorsSarsaReturn} (SARSA thắng điểm thưởng)
                  </button>
                </div>
              </div>
            )}
          </div>

          {u5ReportMode === 'cherry1' && (() => {
            const chosenSeed = u5CherryDir === 'q_better' ? u5Data.seedFavorsQReturn : u5Data.seedFavorsSarsaReturn;
            const row = u5Data.rows[chosenSeed];
            return (
              <p className="product-alert fail">
                Bẫy chọn 1 seed (seed {chosenSeed}): điểm thưởng TB của Q-learning là {row.qMeanReturn.toFixed(2)} so với SARSA {row.sarsaMeanReturn.toFixed(2)} — chỉ nhìn 1 seed sẽ kết luận trái ngược hẳn tùy chọn seed {u5Data.seedFavorsQReturn} hay seed {u5Data.seedFavorsSarsaReturn}!
              </p>
            );
          })()}

          {u5ReportMode === 'cherry3' && (
            <p className="product-alert warn">
              Bẫy chọn 3 seed ({u5Data.threeSeedsFavorQ.join(', ')}): cả 3 seed này đều cho Q-learning điểm thưởng cao hơn SARSA, tạo cảm giác giả rằng Q-learning thắng ổn định về điểm thưởng khi chưa kiểm 20 seed.
            </p>
          )}

          <div className="product-stats-grid">
            <div className="product-stat">
              <span className="product-stat-label">CI 95% hiệu điểm thưởng (SARSA − Q)</span>
              <strong className="product-stat-value">
                [{u5Data.returnDiffCI.ciLow.toFixed(2)}; {u5Data.returnDiffCI.ciHigh.toFixed(2)}]
              </strong>
              <span className="product-stat-sub">
                {u5Data.returnDiffCI.containsZero ? 'Chứa 0 → không kết luận được khác biệt điểm thưởng' : 'Không chứa 0'}
              </span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">CI 95% hiệu số lần rơi (Q − SARSA)</span>
              <strong className="product-stat-value">
                [{u5Data.fallDiffCI.ciLow.toFixed(1)}; {u5Data.fallDiffCI.ciHigh.toFixed(1)}]
              </strong>
              <span className="product-stat-sub">
                Không chứa 0 → SARSA rơi ít hơn Q-learning rõ ràng
              </span>
            </div>
          </div>

          <div className="product-table-wrap">
            <table className="grad-table">
              <thead>
                <tr>
                  <th>Seed</th>
                  <th>Rơi Q</th>
                  <th>Rơi SARSA</th>
                  <th>Thưởng TB Q</th>
                  <th>Thưởng TB SARSA</th>
                  <th>Đường SARSA</th>
                </tr>
              </thead>
              <tbody>
                {u5Data.rows
                  .filter((r) =>
                    u5ReportMode === 'cherry1'
                      ? r.seed === (u5CherryDir === 'q_better' ? u5Data.seedFavorsQReturn : u5Data.seedFavorsSarsaReturn)
                      : u5ReportMode === 'cherry3'
                        ? u5Data.threeSeedsFavorQ.includes(r.seed)
                        : true,
                  )
                  .map((r) => (
                    <tr key={r.seed}>
                      <td>{r.seed}</td>
                      <td>{r.qFalls}</td>
                      <td>{r.sarsaFalls}</td>
                      <td>{r.qMeanReturn.toFixed(2)}</td>
                      <td>{r.sarsaMeanReturn.toFixed(2)}</td>
                      <td>{r.sarsaReached ? `${r.sarsaSteps} bước` : 'Đi vòng'}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
