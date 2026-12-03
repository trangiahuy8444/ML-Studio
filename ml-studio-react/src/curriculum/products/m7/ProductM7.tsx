import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { Eraser, RotateCcw } from 'lucide-react';
import digitsJson from '../../../track-py/data/digits.json';
import {
  DEFAULT_M7_SEED,
  DIGIT_CLASSES,
  M7_KERNELS,
  applyBoxBlur8x8,
  applyGrayPaper,
  checkMlpGradients,
  computeHistogram,
  computeReceptiveField,
  conv2dValid,
  downsample32to8,
  evaluateCnn,
  evaluateDropoutInstability,
  evaluateMlp,
  measureHiddenColumnSpread,
  parseDigitsDataset,
  predictCnn,
  predictMlp,
  preprocessDigit,
  shiftImage8x8,
  splitDigitsDataset,
  trainCnn,
  trainMlp,
  upsample8to32,
  type DigitSample,
  type M7FilterKey,
  type MlpInitMode,
  type PreprocessMode,
} from './digitEngine';

function fmtPct(v: number, digits = 1): string {
  return `${(v * 100).toFixed(digits)}%`;
}

function PixelGridSVG({
  values,
  rows,
  cols,
  size = 112,
  diverging = false,
  maxAbs,
  label,
}: {
  values: readonly number[];
  rows: number;
  cols: number;
  size?: number;
  diverging?: boolean;
  maxAbs?: number;
  label?: string;
}) {
  const cell = size / Math.max(rows, cols);
  const w = cols * cell;
  const h = rows * cell;
  const peak =
    maxAbs ??
    Math.max(1e-6, ...values.map((v) => (diverging ? Math.abs(v) : Math.max(0, v))));

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      width={w}
      height={h}
      className="product-m7-grid-svg"
      role="img"
      aria-label={label ?? `Lưới ${rows}×${cols}`}
    >
      <rect x={0} y={0} width={w} height={h} fill="#070e1a" rx={4} />
      {values.map((v, i) => {
        const r = Math.floor(i / cols);
        const c = i % cols;
        const t = diverging
          ? Math.max(-1, Math.min(1, v / peak))
          : Math.max(0, Math.min(1, v / peak));
        const fill = diverging
          ? t >= 0
            ? `rgba(66, 211, 229, ${Math.min(1, t)})`
            : `rgba(242, 141, 185, ${Math.min(1, -t)})`
          : `rgba(226, 238, 252, ${t})`;
        return (
          <rect
            key={i}
            x={c * cell + 0.4}
            y={r * cell + 0.4}
            width={Math.max(0.5, cell - 0.8)}
            height={Math.max(0.5, cell - 0.8)}
            rx={1}
            fill={fill}
            stroke="rgba(148,163,184,0.12)"
            strokeWidth={0.4}
          />
        );
      })}
    </svg>
  );
}

function ProbBars({
  title,
  probs,
  pred,
  accent,
}: {
  title: string;
  probs: readonly number[];
  pred: number;
  accent: string;
}) {
  return (
    <div className="product-subbox">
      <div className="product-card-head">
        <span className="product-stat-label">{title}</span>
        <span className="product-status-tag">
          Đoán: <b>{pred}</b> ({fmtPct(probs[pred] ?? 0)})
        </span>
      </div>
      <div className="product-m7-prob-list">
        {DIGIT_CLASSES.map((d) => {
          const p = probs[d] ?? 0;
          const isBest = d === pred;
          return (
            <div key={d} className={`product-m7-prob-row ${isBest ? 'best' : ''}`}>
              <span className="product-m7-prob-digit">{d}</span>
              <div className="product-m7-prob-track">
                <div
                  className="product-m7-prob-fill"
                  style={{
                    width: `${Math.max(1, p * 100)}%`,
                    background: isBest ? accent : 'rgba(148,163,184,0.35)',
                  }}
                />
              </div>
              <span className="product-m7-prob-val">{fmtPct(p, 0)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function LossCurveSVG({
  values,
  title,
}: {
  values: readonly number[];
  title: string;
}) {
  const W = 420;
  const H = 185;
  const pad = { l: 44, r: 16, t: 18, b: 26 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;

  const vMin = Math.min(...values, 0);
  const vMax = Math.max(...values, 1e-3);
  const span = vMax - vMin || 1;
  const toX = (i: number) => pad.l + (i / Math.max(1, values.length - 1)) * plotW;
  const toY = (v: number) => pad.t + (1 - (v - vMin) / span) * plotH;
  const pts = values.map((v, i) => `${toX(i).toFixed(1)},${toY(v).toFixed(1)}`).join(' ');

  return (
    <div className="product-chart-wrap">
      <div className="product-card-head" style={{ padding: '4px 6px' }}>
        <span className="product-stat-label">{title}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="product-m7-svg" role="img" aria-label={title}>
        <rect
          x={pad.l}
          y={pad.t}
          width={plotW}
          height={plotH}
          fill="rgba(15,23,42,0.45)"
          stroke="rgba(255,255,255,0.08)"
        />
        <text x={pad.l - 6} y={pad.t + 8} textAnchor="end" fontSize="9.5" fill="#94a3b8">
          {vMax.toFixed(2)}
        </text>
        <text x={pad.l - 6} y={pad.t + plotH} textAnchor="end" fontSize="9.5" fill="#94a3b8">
          {vMin.toFixed(2)}
        </text>
        <polyline fill="none" stroke="#42d3e5" strokeWidth="2.3" points={pts} />
        <text x={pad.l + plotW / 2} y={H - 7} textAnchor="middle" fontSize="10" fill="#94a3b8">
          Tiến trình huấn luyện (mỗi mốc 10 bước)
        </text>
      </svg>
    </div>
  );
}

function HistogramCompareSVG({
  rawHist,
  procHist,
}: {
  rawHist: readonly number[];
  procHist: readonly number[];
}) {
  const W = 420;
  const H = 170;
  const pad = { l: 34, r: 14, t: 18, b: 26 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;
  const n = rawHist.length;
  const maxVal = Math.max(1, ...rawHist, ...procHist);
  const bw = plotW / n;

  return (
    <div className="product-chart-wrap">
      <div className="product-card-head" style={{ padding: '4px 6px' }}>
        <span className="product-stat-label">
          Histogram 16 mức sáng: trước (xám) vs sau tiền xử lý (xanh)
        </span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="product-m7-svg"
        role="img"
        aria-label="Histogram mức sáng trước và sau cân bằng"
      >
        <rect
          x={pad.l}
          y={pad.t}
          width={plotW}
          height={plotH}
          fill="rgba(15,23,42,0.45)"
          stroke="rgba(255,255,255,0.08)"
        />
        {rawHist.map((v, i) => {
          const h1 = (v / maxVal) * plotH;
          const h2 = ((procHist[i] ?? 0) / maxVal) * plotH;
          const x = pad.l + i * bw;
          return (
            <g key={i}>
              <rect
                x={x + 1}
                y={pad.t + plotH - h1}
                width={Math.max(2, bw * 0.44)}
                height={h1}
                fill="rgba(148,163,184,0.65)"
              />
              <rect
                x={x + bw * 0.48}
                y={pad.t + plotH - h2}
                width={Math.max(2, bw * 0.44)}
                height={h2}
                fill="rgba(66,211,229,0.85)"
              />
            </g>
          );
        })}
        <text x={pad.l - 4} y={pad.t + 8} textAnchor="end" fontSize="9.5" fill="#94a3b8">
          {maxVal}
        </text>
        <text x={pad.l} y={H - 7} fontSize="9.5" fill="#94a3b8">
          0 (tối)
        </text>
        <text x={pad.l + plotW} y={H - 7} textAnchor="end" fontSize="9.5" fill="#94a3b8">
          1 (sáng)
        </text>
      </svg>
    </div>
  );
}

function DigitCanvas({
  grid32,
  onChange,
  samples,
}: {
  grid32: number[];
  onChange: (next: number[]) => void;
  samples: DigitSample[];
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const eraseRef = useRef(false);
  const lastCellRef = useRef<{ x: number; y: number } | null>(null);
  const gridRef = useRef(grid32);
  gridRef.current = grid32;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const size = canvas.width;
    const cell = size / 32;

    ctx.fillStyle = '#070e1a';
    ctx.fillRect(0, 0, size, size);

    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const v = grid32[y * 32 + x] ?? 0;
        if (v > 0.01) {
          const alpha = Math.min(1, Math.max(0, v));
          ctx.fillStyle = `rgba(226, 238, 252, ${alpha})`;
          ctx.fillRect(x * cell, y * cell, cell + 0.4, cell + 0.4);
        }
      }
    }

    // Subtle 8x8 macro grid so learners see how 32x32 averages into 8x8
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 8; i++) {
      const p = i * 4 * cell;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
  }, [grid32]);

  const paintBrush = (cx: number, cy: number, erase: boolean, prev: { x: number; y: number } | null) => {
    const next = gridRef.current.slice();
    const steps = prev
      ? Math.max(1, Math.ceil(Math.hypot(cx - prev.x, cy - prev.y) * 2))
      : 1;
    const radius = erase ? 2.4 : 1.85;

    for (let s = 0; s <= steps; s++) {
      const px = prev ? prev.x + ((cx - prev.x) * s) / steps : cx;
      const py = prev ? prev.y + ((cy - prev.y) * s) / steps : cy;
      const minX = Math.max(0, Math.floor(px - radius));
      const maxX = Math.min(31, Math.ceil(px + radius));
      const minY = Math.max(0, Math.floor(py - radius));
      const maxY = Math.min(31, Math.ceil(py + radius));
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const dist = Math.hypot(x - px, y - py);
          if (dist <= radius) {
            const idx = y * 32 + x;
            if (erase) {
              next[idx] = 0;
            } else {
              const weight = Math.max(0.25, 1 - (dist / radius) * 0.65);
              next[idx] = Math.min(1, Math.max(next[idx], weight));
            }
          }
        }
      }
    }
    gridRef.current = next;
    onChange(next);
  };

  const pointerToCell = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(31.99, ((e.clientX - rect.left) / rect.width) * 32));
    const y = Math.max(0, Math.min(31.99, ((e.clientY - rect.top) / rect.height) * 32));
    return { x, y };
  };

  return (
    <div className="product-m7-draw-box">
      <canvas
        ref={canvasRef}
        width={192}
        height={192}
        className="product-m7-canvas"
        style={{ touchAction: 'none' }}
        aria-label="Khung vẽ chữ số viết tay 32×32"
        onPointerDown={(e) => {
          drawingRef.current = true;
          eraseRef.current = e.button === 2 || e.shiftKey;
          e.currentTarget.setPointerCapture(e.pointerId);
          const pt = pointerToCell(e);
          paintBrush(pt.x, pt.y, eraseRef.current, null);
          lastCellRef.current = pt;
        }}
        onPointerMove={(e) => {
          if (!drawingRef.current) return;
          const pt = pointerToCell(e);
          paintBrush(pt.x, pt.y, eraseRef.current, lastCellRef.current);
          lastCellRef.current = pt;
        }}
        onPointerUp={() => {
          drawingRef.current = false;
          lastCellRef.current = null;
        }}
        onPointerCancel={() => {
          drawingRef.current = false;
          lastCellRef.current = null;
        }}
        onContextMenu={(e) => e.preventDefault()}
      />
      <div className="product-toggle-row">
        <button
          type="button"
          className="btn-outline product-btn-sm"
          onClick={() => onChange(new Array<number>(1024).fill(0))}
        >
          <Eraser size={13} /> Xóa
        </button>
        {samples.map((s) => (
          <button
            key={s.index}
            type="button"
            className="product-pill-btn"
            onClick={() => onChange(upsample8to32(s.pixels))}
          >
            Mẫu {s.label}
          </button>
        ))}
      </div>
      <p className="product-stat-sub" style={{ margin: 0 }}>
        Kéo chuột hoặc ngón tay để vẽ nét; giữ Shift (hoặc chuột phải) để tẩy, hoặc bấm chữ số mẫu từ tập test.
      </p>
    </div>
  );
}

export function ProductM7({ focus }: { focus?: string }) {
  const dataset = useMemo(
    () => parseDigitsDataset(digitsJson.samples as { pixels: number[][]; label: number[] }),
    [],
  );
  const split = useMemo(() => splitDigitsDataset(dataset, DEFAULT_M7_SEED, 300), [dataset]);

  const sampleButtons = useMemo(() => {
    const wanted = [0, 1, 2, 3, 7, 8];
    const picked: DigitSample[] = [];
    for (const d of wanted) {
      const found = split.test.find((s) => s.label === d);
      if (found) picked.push(found);
    }
    return picked;
  }, [split]);

  const defaultSample = sampleButtons[3] ?? split.test[0]; // default digit 3
  const [grid32, setGrid32] = useState<number[]>(() => upsample8to32(defaultSample.pixels));

  // Shared core models (MLP He & CNN)
  const coreModels = useMemo(() => {
    const mlp = trainMlp(split.train, split.test, {
      initMode: 'he',
      steps: 260,
      lr: 0.5,
      seed: DEFAULT_M7_SEED,
    });
    const cnn = trainCnn(split.train, split.test, {
      epochs: 32,
      lr: 0.18,
      seed: DEFAULT_M7_SEED,
    });
    return { mlp, cnn };
  }, [split]);

  // u1 state
  const [u1Bg, setU1Bg] = useState(0);
  const [u1Preprocess, setU1Preprocess] = useState<PreprocessMode>('none');
  const [u1Filter, setU1Filter] = useState<M7FilterKey>('sobelX');

  // u2 state
  const [u2BuggyRelu, setU2BuggyRelu] = useState(false);

  // u3 state
  const [u3InitMode, setU3InitMode] = useState<MlpInitMode>('he');
  const [u3DropAtPredict, setU3DropAtPredict] = useState(false);
  const [u3DropSeed, setU3DropSeed] = useState(101);
  const [u3BnSingleBug, setU3BnSingleBug] = useState(false);

  // u4 state
  const [u4Dx, setU4Dx] = useState(0);
  const [u4Dy, setU4Dy] = useState(0);

  const img8 = useMemo(() => downsample32to8(grid32), [grid32]);

  // Focus-specific precomputed metrics
  const u1Metrics = useMemo(() => {
    if (focus !== 'm7-u1') return null;
    const mlp = coreModels.mlp;
    const cleanAcc = mlp.testAcc;
    const graySamples = split.test.map((s) => ({
      ...s,
      pixels: applyGrayPaper(s.pixels, u1Bg),
    }));
    const grayRawAcc = evaluateMlp(mlp, graySamples);
    const grayStretchAcc = evaluateMlp(
      mlp,
      graySamples.map((s) => ({ ...s, pixels: preprocessDigit(s.pixels, 'stretch') })),
    );
    const grayEqAcc = evaluateMlp(
      mlp,
      graySamples.map((s) => ({ ...s, pixels: preprocessDigit(s.pixels, 'hist_eq') })),
    );
    const blurCleanAcc = evaluateMlp(
      mlp,
      split.test.map((s) => ({ ...s, pixels: applyBoxBlur8x8(s.pixels) })),
    );
    return { cleanAcc, grayRawAcc, grayStretchAcc, grayEqAcc, blurCleanAcc };
  }, [focus, coreModels.mlp, split.test, u1Bg]);

  const u2GradCheck = useMemo(() => {
    if (focus !== 'm7-u2') return null;
    return checkMlpGradients(split.train, coreModels.mlp.params, {
      buggyReluGrad: u2BuggyRelu,
    });
  }, [focus, split.train, coreModels.mlp.params, u2BuggyRelu]);

  const u3Models = useMemo(() => {
    if (focus !== 'm7-u3') return null;
    const mHe = coreModels.mlp;
    const mZero = trainMlp(split.train, split.test, {
      initMode: 'zero',
      steps: 260,
      lr: 0.5,
      seed: DEFAULT_M7_SEED,
    });
    const mLarge = trainMlp(split.train, split.test, {
      initMode: 'large',
      steps: 350,
      lr: 0.45,
      seed: DEFAULT_M7_SEED,
    });
    const mDrop = trainMlp(split.train, split.test, {
      initMode: 'he',
      steps: 260,
      lr: 0.5,
      dropoutRate: 0.3,
      seed: DEFAULT_M7_SEED,
    });
    const dropStats = evaluateDropoutInstability(mDrop, split.test, 20, 500);
    const mBn = trainMlp(split.train, split.test, {
      initMode: 'he',
      steps: 260,
      lr: 0.5,
      useBatchNorm: true,
      seed: DEFAULT_M7_SEED,
    });
    return { mHe, mZero, mLarge, mDrop, dropStats, mBn };
  }, [focus, coreModels.mlp, split]);

  const u4Bench = useMemo(() => {
    if (focus !== 'm7-u4') return null;
    const shifts = [
      { label: 'Gốc (0, 0)', dx: 0, dy: 0 },
      { label: 'Dịch ngang +1 px', dx: 1, dy: 0 },
      { label: 'Dịch dọc +1 px', dx: 0, dy: 1 },
      { label: 'Dịch ngang +2 px', dx: 2, dy: 0 },
      { label: 'Dịch dọc +2 px', dx: 0, dy: 2 },
    ];
    const rows = shifts.map((sh) => {
      const shiftedTest = split.test.map((s) => ({
        ...s,
        pixels: shiftImage8x8(s.pixels, sh.dx, sh.dy),
      }));
      return {
        ...sh,
        mlpAcc: evaluateMlp(coreModels.mlp, shiftedTest),
        cnnAcc: evaluateCnn(coreModels.cnn, shiftedTest),
      };
    });
    const rf = computeReceptiveField([
      { name: 'Conv 3×3 (s=1, d=1)', k: 3, s: 1, d: 1 },
      { name: 'MaxPool 2×2 (s=2, d=1)', k: 2, s: 2, d: 1 },
    ]);
    const vggRf = computeReceptiveField([
      { name: 'Conv1 3×3', k: 3, s: 1, d: 1 },
      { name: 'Conv2 3×3', k: 3, s: 1, d: 1 },
      { name: 'Conv3 3×3', k: 3, s: 1, d: 1 },
    ]);
    return { rows, rf, vggRf };
  }, [focus, split.test, coreModels]);

  /* ==================== FOCUS: m7-u1 ==================== */
  if (focus === 'm7-u1' && u1Metrics) {
    const imgGray = applyGrayPaper(img8, u1Bg);
    const imgProc = preprocessDigit(imgGray, u1Preprocess);
    const kernel = M7_KERNELS[u1Filter];
    const convOut = conv2dValid(imgProc, 8, 8, kernel.values, 3, 3);
    const predProc = predictMlp(coreModels.mlp, imgProc);
    const rawHist = computeHistogram(imgGray, 16);
    const procHist = computeHistogram(imgProc, 16);

    const activeAcc =
      u1Preprocess === 'none'
        ? u1Metrics.grayRawAcc
        : u1Preprocess === 'stretch'
          ? u1Metrics.grayStretchAcc
          : u1Metrics.grayEqAcc;

    return (
      <div className="product-shell">
        <div className="product-grid">
          <div className="product-card">
            <div className="product-card-head">
              <div>
                <span className="eyebrow">Khung vẽ &amp; Nhiễu nền giấy</span>
                <h3>Ảnh đầu vào và bộ lọc 2D</h3>
              </div>
              <button
                type="button"
                className="btn-outline product-btn-sm"
                onClick={() => {
                  setU1Bg(0);
                  setU1Preprocess('none');
                  setU1Filter('sobelX');
                }}
              >
                <RotateCcw size={13} /> Mặc định sạch
              </button>
            </div>
            <DigitCanvas grid32={grid32} onChange={setGrid32} samples={sampleButtons} />

            <div className="product-controls">
              <label className="product-control">
                <span>
                  <span>Độ sáng nền giấy xám (bg)</span>
                  <b>{u1Bg.toFixed(2)}</b>
                </span>
                <input
                  type="range"
                  min={0}
                  max={0.8}
                  step={0.05}
                  value={u1Bg}
                  onChange={(e) => setU1Bg(Number(e.target.value))}
                />
              </label>
              <label className="product-control">
                <span>
                  <span>Tiền xử lý tương phản</span>
                </span>
                <select
                  value={u1Preprocess}
                  onChange={(e) => setU1Preprocess(e.target.value as PreprocessMode)}
                >
                  <option value="none">Tắt tiền xử lý (giữ nguyên)</option>
                  <option value="stretch">Kéo giãn tương phản (Min-Max)</option>
                  <option value="hist_eq">Cân bằng Histogram (CDF)</option>
                </select>
              </label>
            </div>

            <div className="product-toggle-row">
              {(Object.keys(M7_KERNELS) as M7FilterKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  className={`product-pill-btn ${u1Filter === key ? 'active' : ''}`}
                  onClick={() => setU1Filter(key)}
                >
                  {M7_KERNELS[key].name}
                </button>
              ))}
            </div>

            <div className="product-toggle-row">
              <button
                type="button"
                className="btn-outline product-btn-sm"
                onClick={() => {
                  setU1Bg(0.6);
                  setU1Preprocess('none');
                }}
              >
                Thử làm hỏng: Giấy xám bg = 0,6 + tắt tiền xử lý
              </button>
              <button
                type="button"
                className="btn-outline product-btn-sm"
                onClick={() => {
                  setU1Bg(0.6);
                  setU1Preprocess('hist_eq');
                }}
              >
                Hồi phục: Bật cân bằng Histogram CDF
              </button>
              <button
                type="button"
                className="btn-outline product-btn-sm"
                onClick={() => {
                  setU1Bg(0);
                  setU1Preprocess('none');
                  setU1Filter('blur');
                }}
              >
                Thử làm hỏng: Lọc làm mờ ảnh sạch
              </button>
            </div>
          </div>

          <div className="product-card">
            <div className="product-card-head">
              <div>
                <span className="eyebrow">Mở nắp Lớp 1</span>
                <h3>Biến đổi ảnh 8×8 &amp; Bản đồ đặc trưng 6×6</h3>
              </div>
              <span className="product-status-tag">
                MLP đoán: <b>{predProc.pred}</b> ({fmtPct(predProc.probs[predProc.pred])})
              </span>
            </div>

            <div className="product-m7-stage-row">
              <figure className="product-m7-figure">
                <PixelGridSVG
                  values={imgGray}
                  rows={8}
                  cols={8}
                  size={104}
                  maxAbs={1}
                  label="Ảnh 8x8 sau giấy xám"
                />
                <figcaption>8×8 (bg = {u1Bg.toFixed(2)})</figcaption>
              </figure>
              <figure className="product-m7-figure">
                <PixelGridSVG
                  values={imgProc}
                  rows={8}
                  cols={8}
                  size={104}
                  maxAbs={1}
                  label="Ảnh 8x8 sau tiền xử lý"
                />
                <figcaption>Sau tiền xử lý</figcaption>
              </figure>
              <figure className="product-m7-figure">
                <PixelGridSVG
                  values={convOut}
                  rows={6}
                  cols={6}
                  size={104}
                  diverging={u1Filter !== 'blur'}
                  maxAbs={u1Filter === 'blur' ? 1 : undefined}
                  label="Bản đồ tích chập 6x6"
                />
                <figcaption>Tích chập 6×6 ({kernel.name})</figcaption>
              </figure>
            </div>

            <HistogramCompareSVG rawHist={rawHist} procHist={procHist} />

            <div className="product-stats-grid">
              <div className="product-stat">
                <span className="product-stat-label">Ảnh sạch (chuẩn)</span>
                <strong className="product-stat-value">{fmtPct(u1Metrics.cleanAcc)}</strong>
              </div>
              <div className="product-stat">
                <span className="product-stat-label">Giấy xám (bg={u1Bg.toFixed(1)}, thô)</span>
                <strong className="product-stat-value">{fmtPct(u1Metrics.grayRawAcc)}</strong>
              </div>
              <div className="product-stat">
                <span className="product-stat-label">Giấy xám + Cân bằng CDF</span>
                <strong className="product-stat-value">{fmtPct(u1Metrics.grayEqAcc)}</strong>
              </div>
              <div className="product-stat">
                <span className="product-stat-label">Ảnh sạch + Làm mờ 3×3</span>
                <strong className="product-stat-value">{fmtPct(u1Metrics.blurCleanAcc)}</strong>
              </div>
            </div>

            {u1Bg >= 0.4 && u1Preprocess === 'none' ? (
              <p className="product-alert fail">
                Cảnh báo nền sáng: giấy xám bg = {u1Bg.toFixed(2)} đẩy mọi pixel gần vùng sáng khiến
                độ chính xác trên 100 ảnh test tụt từ {fmtPct(u1Metrics.cleanAcc)} xuống còn{' '}
                {fmtPct(u1Metrics.grayRawAcc)}. Hãy bật cân bằng Histogram CDF để hồi phục lên{' '}
                {fmtPct(u1Metrics.grayEqAcc)}.
              </p>
            ) : u1Bg >= 0.4 ? (
              <p className="product-alert ok">
                Tiền xử lý đang cứu độ tương phản: trên nền giấy xám bg = {u1Bg.toFixed(2)}, mô hình
                đạt {fmtPct(activeAcc)} so với chỉ {fmtPct(u1Metrics.grayRawAcc)} khi tắt tiền xử lý.
              </p>
            ) : u1Filter === 'blur' ? (
              <p className="product-alert warn">
                Cảnh báo làm mờ quá tay: áp bộ lọc làm mờ 3×3 lên ảnh sạch làm nhòe và mất nét mảnh,
                khiến độ chính xác test của MLP giảm từ {fmtPct(u1Metrics.cleanAcc)} xuống còn{' '}
                {fmtPct(u1Metrics.blurCleanAcc)}.
              </p>
            ) : (
              <p className="product-alert ok">
                Ở cấu hình sạch (bg = {u1Bg.toFixed(2)}), MLP đạt {fmtPct(u1Metrics.cleanAcc)} trên
                100 ảnh test và bản đồ {kernel.name} 6×6 làm nổi rõ hướng nét của chữ số.
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  /* ==================== FOCUS: m7-u2 ==================== */
  if (focus === 'm7-u2' && u2GradCheck) {
    const mlp = coreModels.mlp;
    const pred = predictMlp(mlp, img8);
    const activeCount = pred.hiddenActivations.filter((v) => v > 0).length;

    return (
      <div className="product-shell">
        <div className="product-grid">
          <div className="product-card">
            <div className="product-card-head">
              <div>
                <span className="eyebrow">Khung vẽ &amp; Tầng ẩn 32 nơ-ron</span>
                <h3>Kích hoạt ReLU của ảnh đang vẽ</h3>
              </div>
              <span className="product-status-tag">
                {activeCount}/32 nơ-ron bật · Đoán {pred.pred} ({fmtPct(pred.probs[pred.pred])})
              </span>
            </div>

            <DigitCanvas grid32={grid32} onChange={setGrid32} samples={sampleButtons} />

            <div className="product-subbox">
              <span className="product-stat-label">
                32 nơ-ron ẩn ReLU = max(0, xW₁ + b₁) (ô sáng = đang kích hoạt mạnh)
              </span>
              <div className="product-m7-hidden-grid">
                {pred.hiddenActivations.map((val, idx) => {
                  const norm = Math.min(1, val / 3.5);
                  return (
                    <div
                      key={idx}
                      className="product-m7-neuron"
                      style={{
                        background:
                          val > 0
                            ? `rgba(66, 211, 229, ${0.18 + 0.78 * norm})`
                            : 'rgba(15, 23, 42, 0.75)',
                        borderColor:
                          val > 0 ? 'rgba(66, 211, 229, 0.55)' : 'rgba(148, 163, 184, 0.2)',
                      }}
                    >
                      <span>h{idx + 1}</span>
                      <b>{val.toFixed(2)}</b>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="product-card">
            <div className="product-card-head">
              <div>
                <span className="eyebrow">Mở nắp Lớp 2</span>
                <h3>Đường Loss &amp; Kiểm tra Gradient bằng sai phân hữu hạn</h3>
              </div>
              <button
                type="button"
                className="btn-outline product-btn-sm"
                onClick={() => setU2BuggyRelu((v) => !v)}
              >
                {u2BuggyRelu
                  ? 'Sửa lại: Nhân đúng đạo hàm ReLU'
                  : 'Thử làm hỏng: Quên nhân đạo hàm ReLU'}
              </button>
            </div>

            <LossCurveSVG
              values={mlp.lossHistory}
              title={`Loss huấn luyện MLP 64→32→10 (${mlp.stepsRun} bước, ${mlp.trainMs.toFixed(0)} ms)`}
            />

            <div className="product-stats-grid">
              <div className="product-stat">
                <span className="product-stat-label">Train / Test Acc</span>
                <strong className="product-stat-value">
                  {fmtPct(mlp.trainAcc)} / {fmtPct(mlp.testAcc)}
                </strong>
              </div>
              <div className="product-stat">
                <span className="product-stat-label">Sai số gradient cực đại</span>
                <strong className="product-stat-value">
                  {u2GradCheck.maxRelError.toExponential(2)}
                </strong>
              </div>
              <div className="product-stat">
                <span className="product-stat-label">Chế độ ReLU backward</span>
                <strong className="product-stat-value">
                  {u2BuggyRelu ? 'Bị bỏ quên (sai)' : 'Đúng (Z₁ > 0)'}
                </strong>
              </div>
            </div>

            <div className="product-table-wrap">
              <table className="grad-table">
                <thead>
                  <tr>
                    <th>Tham số</th>
                    <th>Giải tích</th>
                    <th>Sai phân hữu hạn</th>
                    <th>Sai số tương đối</th>
                  </tr>
                </thead>
                <tbody>
                  {u2GradCheck.rows.slice(0, 7).map((row) => (
                    <tr key={row.param}>
                      <td>{row.param}</td>
                      <td>{row.analytic.toExponential(3)}</td>
                      <td>{row.numeric.toExponential(3)}</td>
                      <td>{row.relError.toExponential(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {u2BuggyRelu ? (
              <p className="product-alert fail">
                Cảnh báo lan truyền ngược sai: khi quên nhân mặt nạ đạo hàm ReLU (Z₁ &gt; 0), sai
                số tương đối kiểm tra gradient vọt lên {u2GradCheck.maxRelError.toExponential(2)} (vượt
                xa ngưỡng 1e-5) — mạng sẽ cập nhật trọng số theo hướng sai dù các nơ-ron đang tắt.
              </p>
            ) : (
              <p className="product-alert ok">
                Kiểm tra gradient đạt chuẩn: sai số tương đối cực đại giữa lan truyền ngược giải tích
                và sai phân hữu hạn chỉ là {u2GradCheck.maxRelError.toExponential(2)} (&lt; 1e-5).
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  /* ==================== FOCUS: m7-u3 ==================== */
  if (focus === 'm7-u3' && u3Models) {
    const activeInitModel =
      u3InitMode === 'he' ? u3Models.mHe : u3InitMode === 'zero' ? u3Models.mZero : u3Models.mLarge;
    const colSpread = measureHiddenColumnSpread(activeInitModel.params);
    const dropPred = predictMlp(u3Models.mDrop, img8, {
      dropoutMode: u3DropAtPredict ? 'train' : 'eval',
      dropoutSeed: u3DropSeed,
    });
    const bnSamples = sampleButtons.slice(0, 3);
    const bnPreds = bnSamples.map((s) => ({
      trueLabel: s.label,
      res: predictMlp(u3Models.mBn, s.pixels, {
        bnMode: u3BnSingleBug ? 'single-batch-bug' : 'eval',
      }),
    }));

    return (
      <div className="product-shell">
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Mở nắp Lớp 3 · Phần 1</span>
              <h3>So sánh 3 cách khởi tạo trọng số (He vs Toàn 0 vs σ = 5)</h3>
            </div>
            <div className="product-toggle-row">
              <button
                type="button"
                className={`product-pill-btn ${u3InitMode === 'he' ? 'active' : ''}`}
                onClick={() => setU3InitMode('he')}
              >
                He (√(2/n_in))
              </button>
              <button
                type="button"
                className={`product-pill-btn ${u3InitMode === 'zero' ? 'active' : ''}`}
                onClick={() => setU3InitMode('zero')}
              >
                Thử làm hỏng: Toàn số 0
              </button>
              <button
                type="button"
                className={`product-pill-btn ${u3InitMode === 'large' ? 'active' : ''}`}
                onClick={() => setU3InitMode('large')}
              >
                Thử làm hỏng: Quá lớn (σ = 5)
              </button>
            </div>
          </div>

          <div className="product-stats-grid">
            <div className="product-stat">
              <span className="product-stat-label">Train Accuracy</span>
              <strong className="product-stat-value">{fmtPct(activeInitModel.trainAcc)}</strong>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Test Accuracy</span>
              <strong className="product-stat-value">{fmtPct(activeInitModel.testAcc)}</strong>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Độ lệch giữa 32 cột W₁</span>
              <strong className="product-stat-value">{colSpread.toExponential(2)}</strong>
            </div>
          </div>

          {u3InitMode === 'zero' ? (
            <p className="product-alert fail">
              Cảnh báo đối xứng chết: khởi tạo toàn 0 làm 32 nơ-ron ẩn giống hệt nhau (độ lệch cột W₁
              = {colSpread.toExponential(1)}), gradient vào W₁ triệt tiêu nên Train chỉ đạt{' '}
              {fmtPct(u3Models.mZero.trainAcc)} và Test chỉ {fmtPct(u3Models.mZero.testAcc)}.
            </p>
          ) : u3InitMode === 'large' ? (
            <p className="product-alert warn">
              Cảnh báo khởi tạo σ = 5: trọng số quá lớn khiến mạng học vẹt trên tập train (
              {fmtPct(u3Models.mLarge.trainAcc)}) nhưng tổng quát hóa kém — Test tụt xuống{' '}
              {fmtPct(u3Models.mLarge.testAcc)} (thấp hơn He {fmtPct(u3Models.mHe.testAcc)} tới{' '}
              {((u3Models.mHe.testAcc - u3Models.mLarge.testAcc) * 100).toFixed(1)} điểm %).
            </p>
          ) : (
            <p className="product-alert ok">
              Khởi tạo Kaiming He giữ phương sai tín hiệu qua ReLU ổn định: Train{' '}
              {fmtPct(u3Models.mHe.trainAcc)}, Test {fmtPct(u3Models.mHe.testAcc)}.
            </p>
          )}
        </div>

        <div className="product-grid">
          <div className="product-card">
            <div className="product-card-head">
              <div>
                <span className="eyebrow">Mở nắp Lớp 3 · Phần 2</span>
                <h3>Dropout (p = 0,3): Train vs Eval</h3>
              </div>
              <div className="product-toggle-row">
                <button
                  type="button"
                  className="btn-outline product-btn-sm"
                  onClick={() => setU3DropAtPredict((v) => !v)}
                >
                  {u3DropAtPredict
                    ? 'Sửa lại: Chuyển về Eval'
                    : 'Thử làm hỏng: Bật Dropout lúc dự đoán'}
                </button>
                {u3DropAtPredict && (
                  <button
                    type="button"
                    className="btn-outline product-btn-sm"
                    onClick={() => setU3DropSeed((s) => s + 17)}
                  >
                    Dự đoán lại cùng ảnh
                  </button>
                )}
              </div>
            </div>

            <div className="product-m7-mini-row">
              <PixelGridSVG values={img8} rows={8} cols={8} size={84} maxAbs={1} label="Ảnh đang thử" />
              <div className="product-stats-grid" style={{ flex: 1 }}>
                <div className="product-stat">
                  <span className="product-stat-label">Kết quả ảnh đang vẽ</span>
                  <strong className="product-stat-value">
                    Số {dropPred.pred} ({fmtPct(dropPred.probs[dropPred.pred])})
                  </strong>
                  <span className="product-stat-sub">
                    {u3DropAtPredict ? `Seed ngẫu nhiên #${u3DropSeed}` : 'Chế độ Eval tất định'}
                  </span>
                </div>
                <div className="product-stat">
                  <span className="product-stat-label">Eval (tắt Dropout)</span>
                  <strong className="product-stat-value">{fmtPct(u3Models.dropStats.evalAcc)}</strong>
                </div>
                <div className="product-stat">
                  <span className="product-stat-label">TB 20 lần bật Dropout</span>
                  <strong className="product-stat-value">{fmtPct(u3Models.dropStats.meanAcc)}</strong>
                </div>
                <div className="product-stat">
                  <span className="product-stat-label">Ảnh bị đổi nhãn</span>
                  <strong className="product-stat-value">
                    {fmtPct(u3Models.dropStats.changedFraction, 0)}
                  </strong>
                </div>
              </div>
            </div>

            {u3DropAtPredict ? (
              <p className="product-alert warn">
                Cảnh báo tắt nhầm Eval: để Dropout bật lúc dự đoán làm{' '}
                {fmtPct(u3Models.dropStats.changedFraction, 0)} ảnh test bị nhảy nhãn giữa các lần
                chạy và độ chính xác trung bình rơi từ {fmtPct(u3Models.dropStats.evalAcc)} xuống{' '}
                {fmtPct(u3Models.dropStats.meanAcc)}.
              </p>
            ) : (
              <p className="product-alert ok">
                Ở chế độ Eval, mọi nơ-ron đều giữ nguyên (đã chia (1−p) lúc train), nên cùng một ảnh
                luôn cho kết quả tất định {fmtPct(u3Models.dropStats.evalAcc)} trên tập test.
              </p>
            )}
          </div>

          <div className="product-card">
            <div className="product-card-head">
              <div>
                <span className="eyebrow">Mở nắp Lớp 3 · Phần 3</span>
                <h3>BatchNorm: Eval (EMA) vs Thống kê lô 1 ảnh</h3>
              </div>
              <button
                type="button"
                className="btn-outline product-btn-sm"
                onClick={() => setU3BnSingleBug((v) => !v)}
              >
                {u3BnSingleBug
                  ? 'Sửa lại: Dùng trung bình trượt EMA'
                  : 'Thử làm hỏng: Dùng thống kê lô 1 ảnh'}
              </button>
            </div>

            <div className="product-table-wrap">
              <table className="grad-table">
                <thead>
                  <tr>
                    <th>Ảnh test</th>
                    <th>Đoán ra</th>
                    <th>P(số 0)</th>
                    <th>P(số 1)</th>
                    <th>P(số 2)</th>
                  </tr>
                </thead>
                <tbody>
                  {bnPreds.map((item) => (
                    <tr key={item.trueLabel}>
                      <td>Chữ số thật {item.trueLabel}</td>
                      <td>
                        <b>{item.res.pred}</b> ({fmtPct(item.res.probs[item.res.pred])})
                      </td>
                      <td>{item.res.probs[0].toFixed(4)}</td>
                      <td>{item.res.probs[1].toFixed(4)}</td>
                      <td>{item.res.probs[2].toFixed(4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {u3BnSingleBug ? (
              <p className="product-alert fail">
                Cảnh báo BatchNorm lô 1 ảnh: phương sai của 1 mẫu bằng 0 và z − μ = 0 khiến đầu ra
                BatchNorm sụp về hằng số β. Mọi chữ số (0, 1, 2) đều ra cùng một xác suất{' '}
                {bnPreds[0]?.res.probs[bnPreds[0].res.pred].toFixed(4)} (đoán mãi số{' '}
                {bnPreds[0]?.res.pred}).
              </p>
            ) : (
              <p className="product-alert ok">
                Ở chế độ Eval, BatchNorm dùng thống kê trượt EMA đã tích lũy khi train (Test{' '}
                {fmtPct(u3Models.mBn.testAcc)}), phân biệt rõ ràng cả 3 chữ số 0, 1, 2 ngay cả khi
                đưa từng ảnh lẻ.
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  /* ==================== FOCUS: m7-u4 ==================== */
  if (focus === 'm7-u4' && u4Bench) {
    const shiftedImg = shiftImage8x8(img8, u4Dx, u4Dy);
    const mlpPred = predictMlp(coreModels.mlp, shiftedImg);
    const cnnPred = predictCnn(coreModels.cnn, shiftedImg);

    return (
      <div className="product-shell">
        <div className="product-grid">
          <div className="product-card">
            <div className="product-card-head">
              <div>
                <span className="eyebrow">Khung vẽ &amp; Thử dịch chuyển ảnh</span>
                <h3>MLP vs CNN khi dịch pixel</h3>
              </div>
              <button
                type="button"
                className="btn-outline product-btn-sm"
                onClick={() => {
                  setU4Dx(0);
                  setU4Dy(0);
                }}
              >
                <RotateCcw size={13} /> Về tâm (0, 0)
              </button>
            </div>

            <DigitCanvas grid32={grid32} onChange={setGrid32} samples={sampleButtons} />

            <div className="product-controls">
              <label className="product-control">
                <span>
                  <span>Dịch ngang (dx pixel)</span>
                  <b>{u4Dx}</b>
                </span>
                <input
                  type="range"
                  min={-2}
                  max={2}
                  step={1}
                  value={u4Dx}
                  onChange={(e) => setU4Dx(Number(e.target.value))}
                />
              </label>
              <label className="product-control">
                <span>
                  <span>Dịch dọc (dy pixel)</span>
                  <b>{u4Dy}</b>
                </span>
                <input
                  type="range"
                  min={-2}
                  max={2}
                  step={1}
                  value={u4Dy}
                  onChange={(e) => setU4Dy(Number(e.target.value))}
                />
              </label>
            </div>

            <div className="product-toggle-row">
              <button
                type="button"
                className="btn-outline product-btn-sm"
                onClick={() => {
                  setU4Dx(1);
                  setU4Dy(0);
                }}
              >
                Thử làm hỏng: Dịch ngang 1 pixel
              </button>
              <button
                type="button"
                className="btn-outline product-btn-sm"
                onClick={() => {
                  setU4Dx(2);
                  setU4Dy(0);
                }}
              >
                Thử dịch 2 pixel (cả hai đều tụt)
              </button>
            </div>

            <div className="product-m7-mini-row">
              <figure className="product-m7-figure">
                <PixelGridSVG
                  values={shiftedImg}
                  rows={8}
                  cols={8}
                  size={96}
                  maxAbs={1}
                  label="Ảnh 8x8 sau dịch"
                />
                <figcaption>
                  Sau dịch ({u4Dx}, {u4Dy})
                </figcaption>
              </figure>
              <div className="product-stats-grid" style={{ flex: 1 }}>
                <div className="product-stat">
                  <span className="product-stat-label">MLP đoán</span>
                  <strong className="product-stat-value">
                    {mlpPred.pred} ({fmtPct(mlpPred.probs[mlpPred.pred])})
                  </strong>
                </div>
                <div className="product-stat">
                  <span className="product-stat-label">CNN đoán</span>
                  <strong className="product-stat-value">
                    {cnnPred.pred} ({fmtPct(cnnPred.probs[cnnPred.pred])})
                  </strong>
                </div>
              </div>
            </div>
          </div>

          <div className="product-card">
            <div className="product-card-head">
              <div>
                <span className="eyebrow">Mở nắp Lớp 4</span>
                <h3>8 bộ lọc Conv 3×3, MaxPool 2×2 &amp; Receptive Field</h3>
              </div>
            </div>

            <div className="product-subbox">
              <span className="product-stat-label">
                8 bộ lọc 3×3 → ReLU (6×6) → MaxPool 2×2 (3×3) trên ảnh đang xem
              </span>
              <div className="product-m7-filter-grid">
                {Array.from({ length: 8 }, (_, f) => {
                  const ker = Array.from(coreModels.cnn.filters.slice(f * 9, f * 9 + 9));
                  return (
                    <div key={f} className="product-m7-filter-card">
                      <span className="product-stat-sub">Lọc #{f + 1}</span>
                      <div className="product-m7-filter-pair">
                        <PixelGridSVG values={ker} rows={3} cols={3} size={36} diverging />
                        <PixelGridSVG
                          values={cnnPred.reluMaps[f]}
                          rows={6}
                          cols={6}
                          size={48}
                        />
                        <PixelGridSVG
                          values={cnnPred.poolMaps[f]}
                          rows={3}
                          cols={3}
                          size={36}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="product-table-wrap">
              <table className="grad-table">
                <thead>
                  <tr>
                    <th>Tầng trong CNN</th>
                    <th>Kernel / Stride</th>
                    <th>Receptive Field</th>
                    <th>Jump</th>
                  </tr>
                </thead>
                <tbody>
                  {u4Bench.rf.trace.map((t) => (
                    <tr key={t.name}>
                      <td>{t.name}</td>
                      <td>
                        {t.k}×{t.k}, s={t.s}, d={t.d}
                      </td>
                      <td>
                        <b>{t.rf}×{t.rf}</b>
                      </td>
                      <td>{t.jump}</td>
                    </tr>
                  ))}
                  <tr>
                    <td>Tham khảo: 3 tầng Conv 3×3 (VGG)</td>
                    <td>3×3, s=1, d=1</td>
                    <td>
                      <b>{u4Bench.vggRf.rf}×{u4Bench.vggRf.rf}</b>
                    </td>
                    <td>{u4Bench.vggRf.jump}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="product-table-wrap">
              <table className="grad-table">
                <thead>
                  <tr>
                    <th>Phép dịch trên 100 ảnh test</th>
                    <th>MLP</th>
                    <th>CNN</th>
                    <th>Chênh lệch (CNN − MLP)</th>
                  </tr>
                </thead>
                <tbody>
                  {u4Bench.rows.map((r) => (
                    <tr key={r.label}>
                      <td>{r.label}</td>
                      <td>{fmtPct(r.mlpAcc)}</td>
                      <td>{fmtPct(r.cnnAcc)}</td>
                      <td>{((r.cnnAcc - r.mlpAcc) * 100).toFixed(1)} điểm %</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {Math.max(Math.abs(u4Dx), Math.abs(u4Dy)) >= 2 ? (
              <p className="product-alert fail">
                Cảnh báo dịch 2 pixel: trên ảnh nhỏ 8×8, dịch 2 pixel đẩy nét chữ ra sát biên (hoặc
                lệch khỏi bước nhảy pooling), nên cả hai đều tụt mạnh — dịch ngang +2 px khiến MLP còn{' '}
                {fmtPct(u4Bench.rows[3].mlpAcc)} và CNN còn {fmtPct(u4Bench.rows[3].cnnAcc)}.
              </p>
            ) : Math.max(Math.abs(u4Dx), Math.abs(u4Dy)) === 1 ? (
              <p className="product-alert warn">
                Cảnh báo dịch 1 pixel: vì MLP gán trọng số cố định theo từng ô pixel nên dịch ngang 1
                pixel làm MLP tụt xuống {fmtPct(u4Bench.rows[1].mlpAcc)}, trong khi CNN chia sẻ bộ lọc
                3×3 + MaxPool 2×2 giữ được {fmtPct(u4Bench.rows[1].cnnAcc)} (dịch dọc 1 px: CNN{' '}
                {fmtPct(u4Bench.rows[2].cnnAcc)} vs MLP {fmtPct(u4Bench.rows[2].mlpAcc)}).
              </p>
            ) : (
              <p className="product-alert ok">
                Trên ảnh đúng tâm (0, 0), MLP đạt {fmtPct(u4Bench.rows[0].mlpAcc)} và CNN đạt{' '}
                {fmtPct(u4Bench.rows[0].cnnAcc)}. Thử dịch 1 pixel để thấy ưu thế bất biến cục bộ của
                CNN; lưu ý dịch 2 pixel trên lưới 8×8 thì cả hai đều tụt.
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  /* ==================== OVERVIEW (NO FOCUS) ==================== */
  const mlpPred = predictMlp(coreModels.mlp, img8);
  const cnnPred = predictCnn(coreModels.cnn, img8);

  return (
    <div className="product-shell">
      <div className="product-grid">
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Đầu vào viết tay</span>
              <h3>Vẽ một chữ số (0–9)</h3>
            </div>
            <span className="product-status-tag">
              Thu nhỏ 32×32 → 8×8
            </span>
          </div>
          <DigitCanvas grid32={grid32} onChange={setGrid32} samples={sampleButtons} />
          <div className="product-m7-mini-row">
            <figure className="product-m7-figure">
              <PixelGridSVG
                values={img8}
                rows={8}
                cols={8}
                size={96}
                maxAbs={1}
                label="Ảnh 8x8 sau tiền xử lý"
              />
              <figcaption>Ảnh 8×8 đưa vào mạng</figcaption>
            </figure>
            <div className="product-stats-grid" style={{ flex: 1 }}>
              <div className="product-stat">
                <span className="product-stat-label">Độ chính xác test MLP</span>
                <strong className="product-stat-value">{fmtPct(coreModels.mlp.testAcc)}</strong>
                <span className="product-stat-sub">
                  Train {coreModels.mlp.trainMs.toFixed(0)} ms (300 ảnh)
                </span>
              </div>
              <div className="product-stat">
                <span className="product-stat-label">Độ chính xác test CNN</span>
                <strong className="product-stat-value">{fmtPct(coreModels.cnn.testAcc)}</strong>
                <span className="product-stat-sub">
                  Train {coreModels.cnn.trainMs.toFixed(0)} ms (300 ảnh)
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">So sánh dự đoán</span>
              <h3>Xác suất 10 chữ số: MLP vs CNN</h3>
            </div>
          </div>
          <div className="product-m7-compare-grid">
            <ProbBars
              title="MLP (64 → 32 → 10)"
              probs={mlpPred.probs}
              pred={mlpPred.pred}
              accent="#42d3e5"
            />
            <ProbBars
              title="CNN (8×3×3 → Pool → 10)"
              probs={cnnPred.probs}
              pred={cnnPred.pred}
              accent="#84e0a8"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
