import { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { housing } from '../../../data';
import {
  DEFAULT_M3_SEED,
  M3_LOGISTIC_L2,
  buildM3Dataset,
  computeLossSurface2D,
  getTaskOptimum,
  runOptimizer,
  type M3OptimizerKind,
  type M3TaskKind,
  type OptimizerRunResult,
} from './trainerEngine';

const OPTIMIZER_META: Record<
  M3OptimizerKind,
  { label: string; short: string; color: string }
> = {
  gd: { label: 'Gradient Descent (bước cố định)', short: 'GD', color: '#42d3e5' },
  armijo: { label: 'GD + Armijo Backtracking', short: 'Armijo', color: '#84e0a8' },
  sgd: { label: 'SGD Mini-batch', short: 'SGD', color: '#ffd173' },
  momentum: { label: 'Momentum (Heavy-ball)', short: 'Momentum', color: '#a8a7ff' },
  adam: { label: 'Adam (có hiệu chỉnh thiên lệch)', short: 'Adam', color: '#f28db9' },
  newton: { label: 'Newton / IRLS (bậc hai)', short: 'Newton', color: '#ff9b80' },
};

const ALL_OPTIMIZERS: M3OptimizerKind[] = [
  'gd',
  'armijo',
  'sgd',
  'momentum',
  'adam',
  'newton',
];

function fmtNum(v: number, digits = 3): string {
  if (!Number.isFinite(v)) return '∞ / NaN';
  const abs = Math.abs(v);
  if (abs === 0) return '0';
  if (abs >= 1e5 || (abs > 0 && abs < 1e-3)) return v.toExponential(2);
  return v.toFixed(digits);
}

function statusMeta(status: OptimizerRunResult['status']) {
  if (status === 'converged') return { label: 'Hội tụ', cls: 'narrow' };
  if (status === 'diverged') return { label: 'Phân kỳ', cls: 'wide' };
  return { label: 'Bò chậm', cls: 'medium' };
}

function LossContourSVG({
  dataset,
  task,
  runs,
}: {
  dataset: ReturnType<typeof buildM3Dataset>;
  task: M3TaskKind;
  runs: { kind: M3OptimizerKind; result: OptimizerRunResult }[];
}) {
  const { wOpt } = getTaskOptimum(dataset, task);
  const surface = useMemo(
    () =>
      computeLossSurface2D(
        dataset,
        task,
        runs.map((r) => r.result.trajectory),
        38,
      ),
    [dataset, task, runs],
  );

  const W = 440;
  const H = 300;
  const pad = { l: 48, r: 16, t: 18, b: 36 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;

  const toSvgX = (x: number) =>
    pad.l + ((x - surface.xMin) / (surface.xMax - surface.xMin || 1)) * plotW;
  const toSvgY = (y: number) =>
    pad.t + (1 - (y - surface.yMin) / (surface.yMax - surface.yMin || 1)) * plotH;

  const gs = surface.gridSize;
  const cellW = plotW / (gs - 1);
  const cellH = plotH / (gs - 1);
  const logRange = Math.log10(Math.max(surface.maxLoss - surface.minLoss + 1, 1.001));

  const hasClipped = runs.some((r) =>
    r.result.trajectory.some(
      ([x, y]) =>
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        x < surface.xMin ||
        x > surface.xMax ||
        y < surface.yMin ||
        y > surface.yMax,
    ),
  );

  const clipId = `m3-contour-clip-${task}`;

  return (
    <div className="product-chart-wrap">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        role="img"
        aria-label="Bản đồ đường đồng mức mặt lỗi theo trọng số tuổi nhà và khoảng cách MRT"
      >
        <defs>
          <clipPath id={clipId}>
            <rect x={pad.l} y={pad.t} width={plotW} height={plotH} />
          </clipPath>
        </defs>
        <rect x={pad.l} y={pad.t} width={plotW} height={plotH} fill="#081222" />

        <g clipPath={`url(#${clipId})`}>
          {surface.grid.map((row, r) =>
            row.map((val, c) => {
              if (r === gs - 1 || c === gs - 1) return null;
              const t =
                Math.log10(Math.max(val - surface.minLoss + 1, 1)) /
                (logRange || 1);
              const clamped = Math.max(0, Math.min(1, t));
              const opacity = 0.06 + clamped * 0.34;
              const x = pad.l + c * cellW;
              const y = pad.t + plotH - (r + 1) * cellH;
              return (
                <rect
                  key={`${r}-${c}`}
                  x={x}
                  y={y}
                  width={cellW + 0.6}
                  height={cellH + 0.6}
                  fill="#42d3e5"
                  fillOpacity={opacity}
                />
              );
            }),
          )}

          {surface.segments.map((seg, idx) => (
            <line
              key={idx}
              x1={toSvgX(seg.x1)}
              y1={toSvgY(seg.y1)}
              x2={toSvgX(seg.x2)}
              y2={toSvgY(seg.y2)}
              stroke="#7dd3fc"
              strokeOpacity={0.35 + 0.04 * (10 - seg.levelIdx)}
              strokeWidth={1}
            />
          ))}

          {runs.map((r) => {
            const pts = r.result.trajectory
              .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y))
              .map(([x, y]) => {
                const cx = Math.max(surface.xMin - 2 * (surface.xMax - surface.xMin), Math.min(surface.xMax + 2 * (surface.xMax - surface.xMin), x));
                const cy = Math.max(surface.yMin - 2 * (surface.yMax - surface.yMin), Math.min(surface.yMax + 2 * (surface.yMax - surface.yMin), y));
                return `${toSvgX(cx).toFixed(1)},${toSvgY(cy).toFixed(1)}`;
              });
            if (pts.length === 0) return null;
            const color = OPTIMIZER_META[r.kind].color;
            const last = r.result.trajectory[r.result.trajectory.length - 1];
            const showEnd = Number.isFinite(last[0]) && Number.isFinite(last[1]);
            return (
              <g key={r.kind}>
                <polyline
                  fill="none"
                  stroke={color}
                  strokeWidth={2}
                  strokeLinejoin="round"
                  points={pts.join(' ')}
                />
                {showEnd && (
                  <circle
                    cx={toSvgX(last[0])}
                    cy={toSvgY(last[1])}
                    r={4}
                    fill={color}
                    stroke="#07101f"
                    strokeWidth={1.2}
                  />
                )}
              </g>
            );
          })}

          {/* Điểm xuất phát [0, 0] */}
          <circle
            cx={toSvgX(0)}
            cy={toSvgY(0)}
            r={4}
            fill="#e2e8f0"
            stroke="#07101f"
            strokeWidth={1.2}
          />

          {/* Điểm tối ưu w* */}
          <g transform={`translate(${toSvgX(wOpt[0])}, ${toSvgY(wOpt[1])})`}>
            <line x1={-6} y1={0} x2={6} y2={0} stroke="#ffd173" strokeWidth={2} />
            <line x1={0} y1={-6} x2={0} y2={6} stroke="#ffd173" strokeWidth={2} />
            <circle r={5} fill="none" stroke="#ffd173" strokeWidth={1.5} />
          </g>
        </g>

        <rect
          x={pad.l}
          y={pad.t}
          width={plotW}
          height={plotH}
          fill="none"
          stroke="#39536f"
        />
        <text
          x={pad.l + plotW / 2}
          y={H - 6}
          textAnchor="middle"
          fill="#9cb4cc"
          fontSize={11}
        >
          w₀ (tuổi nhà) [{fmtNum(surface.xMin, 2)} .. {fmtNum(surface.xMax, 2)}]
        </text>
        <text
          x={14}
          y={pad.t + plotH / 2}
          textAnchor="middle"
          transform={`rotate(-90 14 ${pad.t + plotH / 2})`}
          fill="#9cb4cc"
          fontSize={11}
        >
          w₁ (cách MRT)
        </text>
        <text x={pad.l + 6} y={pad.t + 14} fill="#ffd173" fontSize={10.5}>
          ⊕ đích w* ({fmtNum(wOpt[0], 2)}, {fmtNum(wOpt[1], 3)})
        </text>
        {hasClipped && (
          <text
            x={pad.l + plotW - 6}
            y={pad.t + 14}
            textAnchor="end"
            fill="#fb7185"
            fontSize={10.5}
          >
            Quỹ đạo phân kỳ văng khỏi khung
          </text>
        )}
      </svg>
    </div>
  );
}

function LogCurveSVG({
  series,
  referenceY,
  referenceLabel,
  yAxisLabel,
}: {
  series: { label: string; color: string; values: number[] }[];
  referenceY?: number;
  referenceLabel?: string;
  yAxisLabel: string;
}) {
  const W = 440;
  const H = 260;
  const pad = { l: 54, r: 16, t: 24, b: 34 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;

  const logs: number[][] = series.map((s) =>
    s.values.map((v) =>
      Number.isFinite(v) && v > 0 ? Math.log10(Math.max(v, 1e-16)) : NaN,
    ),
  );

  let minLog = referenceY && referenceY > 0 ? Math.log10(referenceY) : Infinity;
  let maxLog = referenceY && referenceY > 0 ? Math.log10(referenceY) : -Infinity;
  let maxLen = 1;

  for (const arr of logs) {
    if (arr.length > maxLen) maxLen = arr.length;
    for (const v of arr) {
      if (!Number.isFinite(v)) continue;
      const clamped = Math.min(v, 12);
      if (clamped < minLog) minLog = clamped;
      if (clamped > maxLog) maxLog = clamped;
    }
  }
  if (!Number.isFinite(minLog) || !Number.isFinite(maxLog)) {
    minLog = -2;
    maxLog = 4;
  }
  if (maxLog - minLog < 0.4) {
    minLog -= 0.2;
    maxLog += 0.2;
  } else {
    const padLog = (maxLog - minLog) * 0.08;
    minLog -= padLog;
    maxLog += padLog;
  }

  const toX = (idx: number, total: number) =>
    pad.l + (total <= 1 ? 0 : (idx / (total - 1)) * plotW);
  const toY = (logVal: number) => {
    const clamped = Math.max(minLog, Math.min(maxLog, logVal));
    return pad.t + (1 - (clamped - minLog) / (maxLog - minLog || 1)) * plotH;
  };

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((frac) => {
    const lv = minLog + frac * (maxLog - minLog);
    return { lv, y: toY(lv), text: `1e${lv.toFixed(1)}` };
  });

  return (
    <div className="product-chart-wrap">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        role="img"
        aria-label={`Đồ thị ${yAxisLabel} theo bước trên thang log`}
      >
        <rect x={pad.l} y={pad.t} width={plotW} height={plotH} fill="#081222" />
        {ticks.map((tk, idx) => (
          <g key={idx}>
            <line
              x1={pad.l}
              y1={tk.y}
              x2={pad.l + plotW}
              y2={tk.y}
              stroke="#1f324a"
              strokeDasharray="3 3"
            />
            <text
              x={pad.l - 6}
              y={tk.y + 3.5}
              textAnchor="end"
              fill="#8ea6c1"
              fontSize={9.5}
            >
              {tk.text}
            </text>
          </g>
        ))}

        {referenceY !== undefined && referenceY > 0 && (
          <g>
            <line
              x1={pad.l}
              y1={toY(Math.log10(referenceY))}
              x2={pad.l + plotW}
              y2={toY(Math.log10(referenceY))}
              stroke="#ffd173"
              strokeWidth={1.2}
              strokeDasharray="5 4"
            />
            {referenceLabel && (
              <text
                x={pad.l + plotW - 4}
                y={toY(Math.log10(referenceY)) - 4}
                textAnchor="end"
                fill="#ffd173"
                fontSize={10}
              >
                {referenceLabel}
              </text>
            )}
          </g>
        )}

        {series.map((s, sIdx) => {
          const arr = logs[sIdx];
          const chunks: string[][] = [[]];
          for (let i = 0; i < arr.length; i++) {
            const lv = arr[i];
            if (!Number.isFinite(lv) || lv > 12) {
              if (chunks[chunks.length - 1].length > 0) chunks.push([]);
              continue;
            }
            chunks[chunks.length - 1].push(
              `${toX(i, maxLen).toFixed(1)},${toY(lv).toFixed(1)}`,
            );
          }
          return (
            <g key={s.label}>
              {chunks.map(
                (pts, cIdx) =>
                  pts.length >= 2 && (
                    <polyline
                      key={cIdx}
                      fill="none"
                      stroke={s.color}
                      strokeWidth={2}
                      points={pts.join(' ')}
                    />
                  ),
              )}
            </g>
          );
        })}

        <rect
          x={pad.l}
          y={pad.t}
          width={plotW}
          height={plotH}
          fill="none"
          stroke="#39536f"
        />
        <text
          x={pad.l + plotW / 2}
          y={H - 8}
          textAnchor="middle"
          fill="#9cb4cc"
          fontSize={11}
        >
          Số bước huấn luyện (0 .. {maxLen - 1})
        </text>
        <text
          x={13}
          y={pad.t + plotH / 2}
          textAnchor="middle"
          transform={`rotate(-90 13 ${pad.t + plotH / 2})`}
          fill="#9cb4cc"
          fontSize={10.5}
        >
          {yAxisLabel} (thang log₁₀)
        </text>

        {/* Legend at top */}
        <g transform={`translate(${pad.l}, 13)`}>
          {series.map((s, idx) => (
            <g key={s.label} transform={`translate(${idx * 120}, 0)`}>
              <line x1={0} y1={-3} x2={14} y2={-3} stroke={s.color} strokeWidth={2.5} />
              <text x={18} y={0} fill="#d7e6f5" fontSize={10.5}>
                {s.label}
              </text>
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}

export function ProductM3({ focus }: { focus?: string }) {
  // Full-mode / shared state
  const [task, setTask] = useState<M3TaskKind>('regression');
  const [standardized, setStandardized] = useState(true);
  const [selectedOpts, setSelectedOpts] = useState<M3OptimizerKind[]>([
    'gd',
    'momentum',
    'adam',
  ]);
  // Log10 learning rate exponent (-6 to 0.5)
  const [lrLogExp, setLrLogExp] = useState(-0.7);
  const [steps, setSteps] = useState(120);
  const [batchSize, setBatchSize] = useState(32);
  const [seed, setSeed] = useState(DEFAULT_M3_SEED);
  const [trainCounter, setTrainCounter] = useState(0);

  // m3-u2 specific controls
  const [u2Lr, setU2Lr] = useState(0.5);
  const [u2Armijo, setU2Armijo] = useState(true);

  // m3-u3 specific controls
  const [u3Standardized, setU3Standardized] = useState(true);
  const [u3BatchSize, setU3BatchSize] = useState(32);
  const [u3Lr, setU3Lr] = useState(0.1);
  const [u3Steps, setU3Steps] = useState(150);

  // m3-u4 specific controls
  const [u4Task, setU4Task] = useState<M3TaskKind>('classification');

  const datasetStd = useMemo(() => buildM3Dataset(housing.rows, true), []);
  const datasetRaw = useMemo(() => buildM3Dataset(housing.rows, false), []);

  const activeDataset = standardized ? datasetStd : datasetRaw;
  const activeLr = Math.pow(10, lrLogExp);

  // Full mode runs (when no focus)
  const fullRuns = useMemo(() => {
    void trainCounter;
    const opts = selectedOpts.length > 0 ? selectedOpts : (['gd'] as M3OptimizerKind[]);
    return opts.map((kind) => ({
      kind,
      result: runOptimizer(activeDataset, task, kind, {
        lr: activeLr,
        steps,
        batchSize,
        seed,
      }),
    }));
  }, [activeDataset, task, selectedOpts, activeLr, steps, batchSize, seed, trainCounter]);

  function toggleOpt(kind: M3OptimizerKind) {
    setSelectedOpts((prev) => {
      if (prev.includes(kind)) {
        return prev.length > 1 ? prev.filter((k) => k !== kind) : prev;
      }
      if (prev.length >= 3) return [...prev.slice(1), kind];
      return [...prev, kind];
    });
  }

  function resetAll() {
    setTask('regression');
    setStandardized(true);
    setSelectedOpts(['gd', 'momentum', 'adam']);
    setLrLogExp(-0.7);
    setSteps(120);
    setBatchSize(32);
    setSeed(DEFAULT_M3_SEED);
    setU2Lr(0.5);
    setU2Armijo(true);
    setU3Standardized(true);
    setU3BatchSize(32);
    setU3Lr(0.1);
    setU3Steps(150);
    setU4Task('classification');
    setTrainCounter((c) => c + 1);
  }

  // Focus m3-u1: Hessian spectrum, kappa, contour shape
  const u1Run = useMemo(
    () => [
      {
        kind: 'gd' as M3OptimizerKind,
        result: runOptimizer(activeDataset, 'regression', 'gd', {
          lr: activeDataset.safeLr * 0.85,
          steps: 40,
          seed,
        }),
      },
    ],
    [activeDataset, seed],
  );

  // Focus m3-u2: GD fixed vs GD + Armijo
  const u2Runs = useMemo(() => {
    const fixed = runOptimizer(datasetStd, 'regression', 'gd', {
      lr: u2Lr,
      steps: 100,
    });
    const list: { kind: M3OptimizerKind; result: OptimizerRunResult }[] = [
      { kind: 'gd', result: fixed },
    ];
    if (u2Armijo) {
      list.push({
        kind: 'armijo',
        result: runOptimizer(datasetStd, 'regression', 'armijo', {
          lr: Math.max(u2Lr, 5 * datasetStd.safeLr),
          steps: 100,
        }),
      });
    }
    return list;
  }, [datasetStd, u2Lr, u2Armijo]);

  // Focus m3-u3: SGD, Momentum, Adam (+ GD reference)
  const u3Dataset = u3Standardized ? datasetStd : datasetRaw;
  const u3Runs = useMemo(() => {
    const gdLr = u3Standardized ? u3Lr : Math.min(u3Lr, u3Dataset.safeLr * 0.9);
    return [
      {
        kind: 'gd' as M3OptimizerKind,
        result: runOptimizer(u3Dataset, 'regression', 'gd', {
          lr: gdLr,
          steps: u3Steps,
          seed,
        }),
      },
      {
        kind: 'sgd' as M3OptimizerKind,
        result: runOptimizer(u3Dataset, 'regression', 'sgd', {
          lr: gdLr,
          steps: u3Steps,
          batchSize: u3BatchSize,
          seed,
        }),
      },
      {
        kind: 'momentum' as M3OptimizerKind,
        result: runOptimizer(u3Dataset, 'regression', 'momentum', {
          lr: gdLr,
          steps: u3Steps,
          seed,
        }),
      },
      {
        kind: 'adam' as M3OptimizerKind,
        result: runOptimizer(u3Dataset, 'regression', 'adam', {
          lr: u3Standardized ? Math.max(u3Lr, 0.25) : 1.0,
          steps: u3Steps,
          seed,
        }),
      },
    ];
  }, [u3Dataset, u3Standardized, u3Lr, u3Steps, u3BatchSize, seed]);

  // Focus m3-u4: Newton/IRLS vs GD
  const u4Runs = useMemo(() => {
    const newtonSteps = u4Task === 'regression' ? 5 : 8;
    const gdSteps = 200;
    const gdLr = u4Task === 'regression' ? 0.5 : 0.5;
    return {
      newton: runOptimizer(datasetStd, u4Task, 'newton', { steps: newtonSteps }),
      gd: runOptimizer(datasetStd, u4Task, 'gd', { lr: gdLr, steps: gdSteps }),
    };
  }, [datasetStd, u4Task]);

  if (focus === 'm3-u1') {
    const ellipseRatio = Math.sqrt(activeDataset.kappaMse);
    return (
      <div className="product-shell">
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="product-status-tag">Lớp 1 · Hình dạng mặt lỗi &amp; Phổ Hessian</span>
              <h3>Đường đồng mức MSE (2AᵀA/n) và số điều kiện κ</h3>
            </div>
            <div className="product-toggle-row">
              <button
                type="button"
                className="product-pill-btn"
                onClick={() => setStandardized(false)}
              >
                Thử làm hỏng: Tắt chuẩn hóa
              </button>
              <button
                type="button"
                className="product-pill-btn"
                onClick={() => setStandardized(true)}
              >
                <RotateCcw size={13} /> Bật chuẩn hóa
              </button>
            </div>
          </div>

          <div className="product-toggle-row">
            <label className="product-toggle">
              <input
                type="checkbox"
                checked={standardized}
                onChange={(e) => setStandardized(e.target.checked)}
              />
              <span>Chuẩn hóa Z-score 3 đặc trưng (tuổi nhà, khoảng cách MRT, cửa hàng)</span>
            </label>
          </div>

          {!standardized ? (
            <p className="product-alert fail">
              Đã tắt chuẩn hóa: khoảng cách MRT lên tới hàng nghìn mét nên trị riêng lớn nhất vọt lên{' '}
              <strong>{fmtNum(activeDataset.lSmooth)}</strong>, số điều kiện κ nhảy lên{' '}
              <strong>{fmtNum(activeDataset.kappaMse)}</strong> (gấp{' '}
              {fmtNum(activeDataset.kappaMse / datasetStd.kappaMse, 0)} lần bản chuẩn hóa). Thung lũng elip dẹt
              như sợi chỉ (tỉ lệ trục √κ ≈ {fmtNum(ellipseRatio, 0)}:1), GD phải đi bước cực nhỏ và bò rất chậm.
            </p>
          ) : (
            <p className="product-alert ok">
              Đã chuẩn hóa Z-score: các trục cân bằng hơn rõ rệt, κ ={' '}
              <strong>{fmtNum(activeDataset.kappaMse, 2)}</strong> (tỉ lệ trục elip √κ ≈{' '}
              <strong>{fmtNum(ellipseRatio, 2)}:1</strong>), bước học an toàn 1/L ={' '}
              <strong>{fmtNum(activeDataset.safeLr, 3)}</strong>.
            </p>
          )}

          <div className="product-stats-grid">
            <div className="product-stat">
              <span className="product-stat-label">Số điều kiện κ = λ_max / λ_min</span>
              <span className="product-stat-value">{fmtNum(activeDataset.kappaMse, 2)}</span>
              <span className="product-stat-sub">Tỉ lệ trục elip √κ ≈ {fmtNum(ellipseRatio, 2)}</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Độ cong cực đại L_smooth</span>
              <span className="product-stat-value">{fmtNum(activeDataset.lSmooth, 3)}</span>
              <span className="product-stat-sub">L = λ_max(AᵀA/n) = {fmtNum(activeDataset.L, 3)}</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Độ cong cực tiểu μ</span>
              <span className="product-stat-value">{fmtNum(activeDataset.muStrong, 3)}</span>
              <span className="product-stat-sub">Ngưỡng an toàn 1/L = {fmtNum(activeDataset.safeLr, 4)}</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">4 trị riêng Hessian H</span>
              <span className="product-stat-value" style={{ fontSize: '0.88rem' }}>
                {activeDataset.eigenvaluesMse.map((e) => fmtNum(e, 2)).join(' · ')}
              </span>
              <span className="product-stat-sub">Ma trận 4×4 đối xứng</span>
            </div>
          </div>

          <LossContourSVG dataset={activeDataset} task="regression" runs={u1Run} />
        </div>
      </div>
    );
  }

  if (focus === 'm3-u2') {
    const fixedRun = u2Runs[0].result;
    const armijoRun = u2Runs[1]?.result;
    const overThreshold = u2Lr > datasetStd.safeLr;
    return (
      <div className="product-shell">
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="product-status-tag">Lớp 2 · Ngưỡng bước học 1/L &amp; Armijo</span>
              <h3>GD bước cố định vs GD + Armijo Backtracking (100 bước)</h3>
            </div>
            <div className="product-toggle-row">
              <button
                type="button"
                className="product-pill-btn"
                onClick={() => {
                  setU2Lr(0.7);
                  setU2Armijo(false);
                }}
              >
                Thử làm hỏng: Kéo η vượt 1/L (η = 0.70)
              </button>
              <button
                type="button"
                className="product-pill-btn"
                onClick={() => {
                  setU2Lr(0.7);
                  setU2Armijo(true);
                }}
              >
                Bật Armijo tự cứu
              </button>
              <button type="button" className="product-pill-btn" onClick={resetAll}>
                <RotateCcw size={13} /> Đặt lại
              </button>
            </div>
          </div>

          <div className="product-controls">
            <label className="product-control">
              <span>
                <span>Tốc độ học η (ngưỡng 1/L ≈ {fmtNum(datasetStd.safeLr, 3)})</span>
                <strong>{u2Lr.toFixed(3)}</strong>
              </span>
              <input
                type="range"
                min={0.05}
                max={1.0}
                step={0.01}
                value={u2Lr}
                onChange={(e) => setU2Lr(Number(e.target.value))}
              />
            </label>
          </div>

          <div className="product-toggle-row">
            <label className="product-toggle">
              <input
                type="checkbox"
                checked={u2Armijo}
                onChange={(e) => setU2Armijo(e.target.checked)}
              />
              <span>Chạy kèm GD + Armijo Backtracking (tự thu nhỏ bước khi vượt đáy)</span>
            </label>
          </div>

          {overThreshold && !u2Armijo ? (
            <p className="product-alert fail">
              Bước học η = <strong>{u2Lr.toFixed(3)}</strong> vượt ngưỡng 1/L ={' '}
              <strong>{fmtNum(datasetStd.safeLr, 3)}</strong> (L = {fmtNum(datasetStd.L, 3)}): GD bước cố định
              nhảy vượt sang bờ bên kia parabol, MSE bùng nổ lên{' '}
              <strong>{fmtNum(fixedRun.finalLoss)}</strong> (đích tối ưu {fmtNum(datasetStd.lossOptReg, 2)}).
            </p>
          ) : overThreshold && armijoRun ? (
            <p className="product-alert ok">
              Dù khởi đầu vượt ngưỡng (η = {u2Lr.toFixed(3)} &gt; 1/L = {fmtNum(datasetStd.safeLr, 3)}),
              GD bước cố định bùng nổ tới <strong>{fmtNum(fixedRun.finalLoss)}</strong>, nhưng Armijo tự thu bước
              ({armijoRun.totalLineSearchTries} lần thử bước) để đưa MSE xuống{' '}
              <strong>{fmtNum(armijoRun.finalLoss, 2)}</strong>.
            </p>
          ) : (
            <p className="product-alert ok">
              Bước học η = {u2Lr.toFixed(3)} ≤ 1/L ({fmtNum(datasetStd.safeLr, 3)}): GD giảm đơn điệu về MSE ={' '}
              <strong>{fmtNum(fixedRun.finalLoss, 2)}</strong> (tối ưu {fmtNum(datasetStd.lossOptReg, 2)}).
            </p>
          )}

          <div className="product-stats-grid">
            <div className="product-stat">
              <span className="product-stat-label">Ngưỡng an toàn 1/L</span>
              <span className="product-stat-value">{fmtNum(datasetStd.safeLr, 4)}</span>
              <span className="product-stat-sub">L = λ_max(AᵀA/n) = {fmtNum(datasetStd.L, 3)}</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">GD bước cố định (100 bước)</span>
              <span className="product-stat-value">{fmtNum(fixedRun.finalLoss, 2)}</span>
              <span className="product-stat-sub">Trạng thái: {statusMeta(fixedRun.status).label}</span>
            </div>
            {armijoRun && (
              <div className="product-stat">
                <span className="product-stat-label">GD + Armijo</span>
                <span className="product-stat-value">{fmtNum(armijoRun.finalLoss, 2)}</span>
                <span className="product-stat-sub">{armijoRun.totalLineSearchTries} lần thử bước</span>
              </div>
            )}
          </div>

          <div className="product-grid">
            <LogCurveSVG
              series={u2Runs.map((r) => ({
                label: OPTIMIZER_META[r.kind].short,
                color: OPTIMIZER_META[r.kind].color,
                values: r.result.lossHistory,
              }))}
              referenceY={datasetStd.lossOptReg}
              referenceLabel={`MSE tối ưu ${datasetStd.lossOptReg.toFixed(2)}`}
              yAxisLabel="MSE"
            />
            <LossContourSVG dataset={datasetStd} task="regression" runs={u2Runs} />
          </div>
        </div>
      </div>
    );
  }

  if (focus === 'm3-u3') {
    const gdRun = u3Runs.find((r) => r.kind === 'gd')!.result;
    const sgdRun = u3Runs.find((r) => r.kind === 'sgd')!.result;
    const adamRun = u3Runs.find((r) => r.kind === 'adam')!.result;
    return (
      <div className="product-shell">
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="product-status-tag">Lớp 3 · SGD, Momentum &amp; Adam</span>
              <h3>So sánh động lực học bậc nhất trên mặt lỗi giá nhà</h3>
            </div>
            <div className="product-toggle-row">
              <button
                type="button"
                className="product-pill-btn"
                onClick={() => {
                  setU3Standardized(false);
                  setU3Steps(1000);
                  setU3BatchSize(32);
                }}
              >
                Thử làm hỏng: Tắt chuẩn hóa (1000 bước)
              </button>
              <button
                type="button"
                className="product-pill-btn"
                onClick={() => {
                  setU3Standardized(true);
                  setU3BatchSize(1);
                  setU3Lr(0.25);
                  setU3Steps(150);
                }}
              >
                Thử làm hỏng: Batch = 1 + η lớn
              </button>
              <button type="button" className="product-pill-btn" onClick={resetAll}>
                <RotateCcw size={13} /> Đặt lại
              </button>
            </div>
          </div>

          <div className="product-controls">
            <label className="product-control">
              <span>
                <span>Cỡ mini-batch (SGD)</span>
                <strong>{u3BatchSize} mẫu</strong>
              </span>
              <input
                type="range"
                min={1}
                max={128}
                step={1}
                value={u3BatchSize}
                onChange={(e) => setU3BatchSize(Number(e.target.value))}
              />
            </label>
            <label className="product-control">
              <span>
                <span>Tốc độ học η</span>
                <strong>{u3Lr.toFixed(2)}</strong>
              </span>
              <input
                type="range"
                min={0.02}
                max={0.4}
                step={0.01}
                value={u3Lr}
                onChange={(e) => setU3Lr(Number(e.target.value))}
              />
            </label>
            <label className="product-control">
              <span>
                <span>Số bước huấn luyện</span>
                <strong>{u3Steps}</strong>
              </span>
              <input
                type="range"
                min={50}
                max={1000}
                step={50}
                value={u3Steps}
                onChange={(e) => setU3Steps(Number(e.target.value))}
              />
            </label>
          </div>

          <div className="product-toggle-row">
            <label className="product-toggle">
              <input
                type="checkbox"
                checked={u3Standardized}
                onChange={(e) => setU3Standardized(e.target.checked)}
              />
              <span>Chuẩn hóa dữ liệu Z-score</span>
            </label>
          </div>

          {!u3Standardized ? (
            <p className="product-alert warn">
              Dữ liệu chưa chuẩn hóa (κ = {fmtNum(u3Dataset.kappaMse)}): ngay cả ở bước học an toàn 0.9/L, GD sau{' '}
              {u3Steps} bước vẫn bò chậm ở MSE = <strong>{fmtNum(gdRun.finalLoss, 2)}</strong> (đích{' '}
              {fmtNum(u3Dataset.lossOptReg, 2)}), còn Adam tự chia căn phương sai từng chiều nên kéo xuống{' '}
              <strong>{fmtNum(adamRun.finalLoss, 2)}</strong>.
            </p>
          ) : u3BatchSize <= 2 && u3Lr >= 0.2 ? (
            <p className="product-alert fail">
              Cỡ batch = {u3BatchSize} kèm η = {u3Lr.toFixed(2)} tạo phương sai ước lượng gradient tỉ lệ 1/{u3BatchSize}:
              SGD nhảy loạn trên đường đồng mức và kết thúc ở MSE = <strong>{fmtNum(sgdRun.finalLoss, 2)}</strong>{' '}
              (đích {fmtNum(u3Dataset.lossOptReg, 2)}).
            </p>
          ) : (
            <p className="product-alert ok">
              Dữ liệu đã chuẩn hóa: Momentum và Adam bám trục thung lũng mượt mà, đạt MSE{' '}
              <strong>{fmtNum(adamRun.finalLoss, 2)}</strong> (đích {fmtNum(u3Dataset.lossOptReg, 2)}).
            </p>
          )}

          <div className="product-grid">
            <LogCurveSVG
              series={u3Runs.map((r) => ({
                label: OPTIMIZER_META[r.kind].short,
                color: OPTIMIZER_META[r.kind].color,
                values: r.result.lossHistory,
              }))}
              referenceY={u3Dataset.lossOptReg}
              referenceLabel={`MSE tối ưu ${u3Dataset.lossOptReg.toFixed(2)}`}
              yAxisLabel="MSE"
            />
            <LossContourSVG dataset={u3Dataset} task="regression" runs={u3Runs} />
          </div>
        </div>
      </div>
    );
  }

  if (focus === 'm3-u4') {
    const { newton, gd } = u4Runs;
    const { lossOpt } = getTaskOptimum(datasetStd, u4Task);
    return (
      <div className="product-shell">
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="product-status-tag">Lớp 4 · Newton–Raphson / IRLS bậc hai</span>
              <h3>
                {u4Task === 'classification'
                  ? 'Nhà đắt hay rẻ (Logistic L2): Newton 8 bước vs GD 200 bước'
                  : 'Giá nhà (MSE): Newton đạt nghiệm tối ưu sau đúng 1 bước'}
              </h3>
            </div>
            <div className="product-toggle-row">
              <button
                type="button"
                className={`product-pill-btn ${u4Task === 'classification' ? 'active' : ''}`}
                onClick={() => setU4Task('classification')}
              >
                Bài toán Nhà đắt hay rẻ (Logistic L2)
              </button>
              <button
                type="button"
                className={`product-pill-btn ${u4Task === 'regression' ? 'active' : ''}`}
                onClick={() => setU4Task('regression')}
              >
                Bài toán Giá nhà (MSE — 1 bước)
              </button>
            </div>
          </div>

          {u4Task === 'classification' ? (
            <p className="product-alert ok">
              Hội tụ bậc hai (Newton/IRLS): chỉ sau <strong>5 bước</strong>, loss đạt{' '}
              <strong>{newton.lossHistory[5].toFixed(5)}</strong> và độ lớn gradient ‖∇J‖ sụp xuống{' '}
              <strong>{fmtNum(newton.gradNormHistory[5])}</strong>; trong khi GD bước η = 0.5 sau 200 bước vẫn còn{' '}
              loss <strong>{gd.finalLoss.toFixed(5)}</strong> (‖∇J‖ = {fmtNum(gd.finalGradNorm)}).
            </p>
          ) : (
            <p className="product-alert ok">
              Hàm MSE là hàm toàn phương bậc hai chính xác: xấp xỉ Taylor bậc hai của Newton trùng khớp hoàn toàn
              với mặt lỗi, nên chỉ sau <strong>đúng 1 bước</strong> Newton đã tới MSE ={' '}
              <strong>{newton.lossHistory[1].toFixed(4)}</strong> (bằng nghiệm phương trình chuẩn {lossOpt.toFixed(4)}).
            </p>
          )}

          <div className="product-grid">
            <LogCurveSVG
              series={[
                {
                  label: 'Newton ‖∇J‖',
                  color: OPTIMIZER_META.newton.color,
                  values: newton.gradNormHistory,
                },
                {
                  label: 'GD ‖∇J‖ (200 bước)',
                  color: OPTIMIZER_META.gd.color,
                  values: gd.gradNormHistory,
                },
              ]}
              yAxisLabel="Độ lớn gradient ‖∇J‖"
            />
            <div className="product-table-wrap">
              <table className="grad-table">
                <thead>
                  <tr>
                    <th>Bước Newton</th>
                    <th>Loss</th>
                    <th>‖∇J(w)‖</th>
                    <th>Cách đích w*</th>
                  </tr>
                </thead>
                <tbody>
                  {newton.statesSample.map((row) => (
                    <tr key={row.step}>
                      <td>{row.step}</td>
                      <td>{row.loss.toFixed(6)}</td>
                      <td>{fmtNum(row.gradNorm)}</td>
                      <td>{fmtNum(row.distToOpt)}</td>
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

  // Full mode (no focus): Complete Model Training Machine on #module-3
  const { lossOpt } = getTaskOptimum(activeDataset, task);
  const divergedRuns = fullRuns.filter((r) => r.result.status === 'diverged');
  const slowRuns = fullRuns.filter((r) => r.result.status === 'slow');

  return (
    <div className="product-shell">
      <div className="product-card">
        <div className="product-card-head">
          <div>
            <span className="product-status-tag">
              414 căn hộ UCI · {task === 'regression' ? 'Hồi quy tuyến tính (MSE)' : `Logistic L2 (λ = ${M3_LOGISTIC_L2})`}
            </span>
            <h3>Bảng điều khiển máy huấn luyện</h3>
          </div>
          <button type="button" className="product-pill-btn" onClick={resetAll}>
            <RotateCcw size={13} /> Đặt lại mặc định
          </button>
        </div>

        <div className="product-controls">
          <label className="product-control">
            <span>
              <span>Bài toán huấn luyện</span>
            </span>
            <select value={task} onChange={(e) => setTask(e.target.value as M3TaskKind)}>
              <option value="regression">Giá nhà — Hồi quy tuyến tính (MSE)</option>
              <option value="classification">
                Nhà đắt hay rẻ (trên trung vị {activeDataset.medianPrice.toFixed(2)}) — Logistic L2
              </option>
            </select>
          </label>

          <label className="product-control">
            <span>
              <span>Tốc độ học (thang log)</span>
              <strong>{fmtNum(activeLr, 4)}</strong>
            </span>
            <input
              type="range"
              min={-6}
              max={0.2}
              step={0.05}
              value={lrLogExp}
              onChange={(e) => setLrLogExp(Number(e.target.value))}
            />
          </label>

          <label className="product-control">
            <span>
              <span>Số bước chạy</span>
              <strong>{steps} bước</strong>
            </span>
            <input
              type="range"
              min={10}
              max={400}
              step={10}
              value={steps}
              onChange={(e) => setSteps(Number(e.target.value))}
            />
          </label>

          {selectedOpts.includes('sgd') && (
            <label className="product-control">
              <span>
                <span>Cỡ mini-batch (SGD)</span>
                <strong>{batchSize} mẫu</strong>
              </span>
              <input
                type="range"
                min={1}
                max={128}
                step={1}
                value={batchSize}
                onChange={(e) => setBatchSize(Number(e.target.value))}
              />
            </label>
          )}
        </div>

        <div className="product-toggle-row">
          <label className="product-toggle">
            <input
              type="checkbox"
              checked={standardized}
              onChange={(e) => setStandardized(e.target.checked)}
            />
            <span>Chuẩn hóa Z-score (κ = {fmtNum(activeDataset.kappaMse, 2)})</span>
          </label>

          <button
            type="button"
            className="primary-btn product-btn-sm"
            onClick={() => setTrainCounter((c) => c + 1)}
          >
            Huấn luyện ({selectedOpts.length} bộ tối ưu)
          </button>
        </div>

        <div>
          <div className="product-stat-label" style={{ marginBottom: 6 }}>
            Chọn 1–3 bộ tối ưu để so sánh trên cùng biểu đồ:
          </div>
          <div className="product-chip-list">
            {ALL_OPTIMIZERS.map((k) => {
              const active = selectedOpts.includes(k);
              return (
                <button
                  key={k}
                  type="button"
                  className={`product-pill-btn ${active ? 'active' : ''}`}
                  style={
                    active
                      ? {
                          borderColor: OPTIMIZER_META[k].color,
                          color: OPTIMIZER_META[k].color,
                        }
                      : undefined
                  }
                  onClick={() => toggleOpt(k)}
                >
                  {OPTIMIZER_META[k].label}
                </button>
              );
            })}
          </div>
        </div>

        {divergedRuns.length > 0 ? (
          <p className="product-alert fail">
            Phân kỳ ở {divergedRuns.map((r) => OPTIMIZER_META[r.kind].short).join(', ')}: tốc độ học{' '}
            <strong>{fmtNum(activeLr, 4)}</strong> quá lớn so với ngưỡng an toàn 1/L ={' '}
            <strong>{fmtNum(activeDataset.safeLr)}</strong> khi κ = {fmtNum(activeDataset.kappaMse)}. Hãy giảm tốc độ
            học hoặc bật chuẩn hóa / Armijo.
          </p>
        ) : slowRuns.length > 0 ? (
          <p className="product-alert warn">
            {slowRuns.map((r) => OPTIMIZER_META[r.kind].short).join(', ')} đang bò chậm (chưa vào vùng sai số &lt; 1%
            mức tối ưu {lossOpt.toFixed(3)} sau {steps} bước). Thử tăng bước, bật chuẩn hóa hoặc dùng Adam / Newton.
          </p>
        ) : (
          <p className="product-alert ok">
            Tất cả bộ tối ưu đang chọn đã hội tụ vào vùng sai số dưới 1% quanh đích tối ưu (loss* ={' '}
            <strong>{lossOpt.toFixed(4)}</strong>).
          </p>
        )}

        <div className="product-grid">
          <LogCurveSVG
            series={fullRuns.map((r) => ({
              label: OPTIMIZER_META[r.kind].short,
              color: OPTIMIZER_META[r.kind].color,
              values: r.result.lossHistory,
            }))}
            referenceY={lossOpt}
            referenceLabel={`Loss tối ưu ${lossOpt.toFixed(3)}`}
            yAxisLabel={task === 'regression' ? 'Loss MSE' : 'Loss Logistic'}
          />
          <LossContourSVG dataset={activeDataset} task={task} runs={fullRuns} />
        </div>

        <div className="product-table-wrap">
          <table className="grad-table">
            <thead>
              <tr>
                <th>Bộ tối ưu</th>
                <th>Loss cuối</th>
                <th>Bước đạt &lt; 1%</th>
                <th>Số lần tính gradient</th>
                <th>Kết luận</th>
              </tr>
            </thead>
            <tbody>
              {fullRuns.map(({ kind, result }) => {
                const badge = statusMeta(result.status);
                return (
                  <tr key={kind}>
                    <td>{OPTIMIZER_META[kind].label}</td>
                    <td>{fmtNum(result.finalLoss, 4)}</td>
                    <td>
                      {result.stepsTo1Pct !== null ? `${result.stepsTo1Pct} bước` : `> ${steps} bước`}
                    </td>
                    <td>
                      {result.gradEvalsTo1Pct !== null
                        ? `${result.gradEvalsTo1Pct} (tới <1%)`
                        : `${result.totalGradEvals} (tổng)`}
                    </td>
                    <td>
                      <span className={`product-badge ${badge.cls}`}>{badge.label}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
