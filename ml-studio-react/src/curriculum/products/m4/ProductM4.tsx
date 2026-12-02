import { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import breast from '../../../track-py/data/breast2d.json';
import {
  DEFAULT_M4_SEED,
  M4_KRR_GAMMAS,
  M4_KRR_LAMBDA,
  evaluateScreeningMetrics,
  fitKernelRidgeRbf,
  fitLda,
  fitLinearClsBaseline,
  fitLinearSvmPrimal,
  fitLogistic2D,
  fitNaiveBayesBinned,
  generateAnnulusData,
  getLdaDecisionBoundary,
  getLdaEllipsePoints,
  parseBreastPoints,
  predictLdaProb,
  predictLogistic2D,
  predictNaiveBayesBinned,
  solveLinearSvmDual,
  splitScreeningData,
  type LdaModel,
  type Logistic2DModel,
  type SvmPrimalResult,
  type TumorPoint,
} from './screeningEngine';

type M4ModelKind = 'lda' | 'nb' | 'svm' | 'rbf';

const C_VALUES = [0.01, 0.05, 0.1, 0.5, 1, 5, 10, 50, 100] as const;

function linearBoundarySegment(
  w: [number, number],
  b: number,
  xRange: [number, number],
  yRange: [number, number],
): [number, number, number, number] | null {
  const [w0, w1] = w;
  if (Math.abs(w0) < 1e-12 && Math.abs(w1) < 1e-12) return null;
  if (Math.abs(w1) >= Math.abs(w0)) {
    const x1 = xRange[0];
    const y1 = -(w0 * x1 + b) / w1;
    const x2 = xRange[1];
    const y2 = -(w0 * x2 + b) / w1;
    return [x1, y1, x2, y2];
  }
  const y1 = yRange[0];
  const x1 = -(w1 * y1 + b) / w0;
  const y2 = yRange[1];
  const x2 = -(w1 * y2 + b) / w0;
  return [x1, y1, x2, y2];
}

function ScreeningMapSVG({
  points,
  probFn,
  xRange,
  yRange,
  xLabel,
  yLabel,
  queryPoint,
  ldaOverlay,
  logisticOverlay,
  svmOverlay,
  linearOverlay,
  highlightIndices,
  threshold = 0.5,
}: {
  points: TumorPoint[];
  probFn: (x: number, y: number) => number;
  xRange: [number, number];
  yRange: [number, number];
  xLabel: string;
  yLabel: string;
  queryPoint?: [number, number];
  ldaOverlay?: { model: LdaModel; prior: number };
  logisticOverlay?: Logistic2DModel;
  svmOverlay?: SvmPrimalResult;
  linearOverlay?: { w: [number, number]; b: number };
  highlightIndices?: Set<number>;
  threshold?: number;
}) {
  const W = 440;
  const H = 310;
  const pad = { l: 46, r: 16, t: 18, b: 36 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;

  const toX = (x: number) =>
    pad.l + ((x - xRange[0]) / (xRange[1] - xRange[0] || 1)) * plotW;
  const toY = (y: number) =>
    pad.t + (1 - (y - yRange[0]) / (yRange[1] - yRange[0] || 1)) * plotH;

  const nx = 34;
  const ny = 28;
  const dx = (xRange[1] - xRange[0]) / nx;
  const dy = (yRange[1] - yRange[0]) / ny;
  const cellW = plotW / nx;
  const cellH = plotH / ny;

  const cells = useMemo(() => {
    const out: { x: number; y: number; fill: string; opacity: number }[] = [];
    for (let i = 0; i < nx; i++) {
      const cx = xRange[0] + (i + 0.5) * dx;
      for (let j = 0; j < ny; j++) {
        const cy = yRange[0] + (j + 0.5) * dy;
        const p = probFn(cx, cy);
        const isPos = p >= threshold;
        const dist = Math.abs(p - threshold);
        out.push({
          x: pad.l + i * cellW,
          y: pad.t + plotH - (j + 1) * cellH,
          fill: isPos ? '#f28db9' : '#42d3e5',
          opacity: 0.08 + Math.min(1, dist * 2) * 0.22,
        });
      }
    }
    return out;
  }, [probFn, threshold, xRange, yRange, dx, dy, cellW, cellH, pad.l, pad.t, plotH]);

  const ldaBound = ldaOverlay
    ? getLdaDecisionBoundary(ldaOverlay.model, ldaOverlay.prior)
    : null;
  const ldaLine = ldaBound
    ? linearBoundarySegment(ldaBound.w, ldaBound.b, xRange, yRange)
    : null;
  const logLine = logisticOverlay
    ? linearBoundarySegment(logisticOverlay.w, logisticOverlay.b, xRange, yRange)
    : null;

  const ellipse0 = ldaOverlay
    ? getLdaEllipsePoints(ldaOverlay.model.mu0, ldaOverlay.model.sigma, 1.8)
    : null;
  const ellipse1 = ldaOverlay
    ? getLdaEllipsePoints(ldaOverlay.model.mu1, ldaOverlay.model.sigma, 1.8)
    : null;

  const svmCenter = svmOverlay
    ? linearBoundarySegment(svmOverlay.w, svmOverlay.b, xRange, yRange)
    : null;
  const svmPos = svmOverlay
    ? linearBoundarySegment(svmOverlay.w, svmOverlay.b - 1, xRange, yRange)
    : null;
  const svmNeg = svmOverlay
    ? linearBoundarySegment(svmOverlay.w, svmOverlay.b + 1, xRange, yRange)
    : null;
  const linLine = linearOverlay
    ? linearBoundarySegment(linearOverlay.w, linearOverlay.b, xRange, yRange)
    : null;

  const clipId = 'm4-map-clip';

  return (
    <div className="product-chart-wrap">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        role="img"
        aria-label="Bản đồ vùng quyết định sàng lọc khối u"
      >
        <defs>
          <clipPath id={clipId}>
            <rect x={pad.l} y={pad.t} width={plotW} height={plotH} />
          </clipPath>
        </defs>
        <rect x={pad.l} y={pad.t} width={plotW} height={plotH} fill="#081222" />

        <g clipPath={`url(#${clipId})`}>
          {cells.map((c, idx) => (
            <rect
              key={idx}
              x={c.x}
              y={c.y}
              width={cellW + 0.6}
              height={cellH + 0.6}
              fill={c.fill}
              fillOpacity={c.opacity}
            />
          ))}

          {ellipse0 && (
            <polygon
              fill="rgba(66, 211, 229, 0.08)"
              stroke="#42d3e5"
              strokeWidth={1.5}
              strokeDasharray="4 3"
              points={ellipse0.map(([x, y]) => `${toX(x).toFixed(1)},${toY(y).toFixed(1)}`).join(' ')}
            />
          )}
          {ellipse1 && (
            <polygon
              fill="rgba(242, 141, 185, 0.08)"
              stroke="#f28db9"
              strokeWidth={1.5}
              strokeDasharray="4 3"
              points={ellipse1.map(([x, y]) => `${toX(x).toFixed(1)},${toY(y).toFixed(1)}`).join(' ')}
            />
          )}

          {points.map((pt, idx) => {
            const highlighted = highlightIndices?.has(idx) ?? false;
            return (
              <circle
                key={pt.id}
                cx={toX(pt.x)}
                cy={toY(pt.y)}
                r={highlighted ? 4.3 : 2.8}
                fill={pt.label === 1 ? '#f28db9' : '#42d3e5'}
                fillOpacity={highlighted ? 0.95 : 0.72}
                stroke={highlighted ? '#ffd173' : 'none'}
                strokeWidth={highlighted ? 1.5 : 0}
              />
            );
          })}

          {ldaLine && (
            <line
              x1={toX(ldaLine[0])}
              y1={toY(ldaLine[1])}
              x2={toX(ldaLine[2])}
              y2={toY(ldaLine[3])}
              stroke="#ffd173"
              strokeWidth={2.2}
            />
          )}
          {logLine && (
            <line
              x1={toX(logLine[0])}
              y1={toY(logLine[1])}
              x2={toX(logLine[2])}
              y2={toY(logLine[3])}
              stroke="#84e0a8"
              strokeWidth={2}
              strokeDasharray="6 4"
            />
          )}

          {svmPos && (
            <line
              x1={toX(svmPos[0])}
              y1={toY(svmPos[1])}
              x2={toX(svmPos[2])}
              y2={toY(svmPos[3])}
              stroke="#ffd173"
              strokeWidth={1.3}
              strokeDasharray="5 4"
              strokeOpacity={0.8}
            />
          )}
          {svmNeg && (
            <line
              x1={toX(svmNeg[0])}
              y1={toY(svmNeg[1])}
              x2={toX(svmNeg[2])}
              y2={toY(svmNeg[3])}
              stroke="#ffd173"
              strokeWidth={1.3}
              strokeDasharray="5 4"
              strokeOpacity={0.8}
            />
          )}
          {svmCenter && (
            <line
              x1={toX(svmCenter[0])}
              y1={toY(svmCenter[1])}
              x2={toX(svmCenter[2])}
              y2={toY(svmCenter[3])}
              stroke="#ffd173"
              strokeWidth={2.4}
            />
          )}
          {linLine && (
            <line
              x1={toX(linLine[0])}
              y1={toY(linLine[1])}
              x2={toX(linLine[2])}
              y2={toY(linLine[3])}
              stroke="#ffd173"
              strokeWidth={2.2}
            />
          )}

          {queryPoint && (
            <g transform={`translate(${toX(queryPoint[0])}, ${toY(queryPoint[1])})`}>
              <circle r={6.5} fill="none" stroke="#ffffff" strokeWidth={2} />
              <line x1={-9} y1={0} x2={9} y2={0} stroke="#ffffff" strokeWidth={1.5} />
              <line x1={0} y1={-9} x2={0} y2={9} stroke="#ffffff" strokeWidth={1.5} />
            </g>
          )}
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
          y={H - 8}
          textAnchor="middle"
          fill="#9cb4cc"
          fontSize={11}
        >
          {xLabel}
        </text>
        <text
          x={13}
          y={pad.t + plotH / 2}
          textAnchor="middle"
          transform={`rotate(-90 13 ${pad.t + plotH / 2})`}
          fill="#9cb4cc"
          fontSize={11}
        >
          {yLabel}
        </text>
        <text x={pad.l + 6} y={13} fill="#9cb4cc" fontSize={10.5}>
          ● Lành tính (xanh) · ● Ác tính (hồng)
          {queryPoint ? ' · ⊕ Ca đang khám' : ''}
        </text>
      </svg>
    </div>
  );
}

function GammaSweepSVG({
  entries,
  selectedGamma,
}: {
  entries: { gamma: number; trainAcc: number; testAcc: number }[];
  selectedGamma: number;
}) {
  const W = 440;
  const H = 220;
  const pad = { l: 48, r: 16, t: 24, b: 36 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;

  const toX = (idx: number) =>
    pad.l + (entries.length <= 1 ? 0 : (idx / (entries.length - 1)) * plotW);
  const toY = (acc: number) => {
    const clamped = Math.max(0.45, Math.min(1.02, acc));
    return pad.t + (1 - (clamped - 0.45) / (1.02 - 0.45)) * plotH;
  };

  const trainPts = entries
    .map((e, i) => `${toX(i).toFixed(1)},${toY(e.trainAcc).toFixed(1)}`)
    .join(' ');
  const testPts = entries
    .map((e, i) => `${toX(i).toFixed(1)},${toY(e.testAcc).toFixed(1)}`)
    .join(' ');
  const selIdx = entries.findIndex((e) => e.gamma === selectedGamma);

  return (
    <div className="product-chart-wrap">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        role="img"
        aria-label="Độ chính xác Train và Test của RBF theo gamma"
      >
        <rect x={pad.l} y={pad.t} width={plotW} height={plotH} fill="#081222" />
        {[0.5, 0.7, 0.85, 0.9, 1.0].map((tick) => (
          <g key={tick}>
            <line
              x1={pad.l}
              y1={toY(tick)}
              x2={pad.l + plotW}
              y2={toY(tick)}
              stroke="#1f324a"
              strokeDasharray="3 3"
            />
            <text
              x={pad.l - 6}
              y={toY(tick) + 3.5}
              textAnchor="end"
              fill="#8ea6c1"
              fontSize={9.5}
            >
              {Math.round(tick * 100)}%
            </text>
          </g>
        ))}

        {selIdx >= 0 && (
          <line
            x1={toX(selIdx)}
            y1={pad.t}
            x2={toX(selIdx)}
            y2={pad.t + plotH}
            stroke="#ffd173"
            strokeDasharray="4 3"
          />
        )}

        <polyline fill="none" stroke="#42d3e5" strokeWidth={2.2} points={trainPts} />
        <polyline fill="none" stroke="#f28db9" strokeWidth={2.2} points={testPts} />

        {entries.map((e, i) => (
          <g key={e.gamma}>
            <circle cx={toX(i)} cy={toY(e.trainAcc)} r={3} fill="#42d3e5" />
            <circle cx={toX(i)} cy={toY(e.testAcc)} r={3} fill="#f28db9" />
            <text
              x={toX(i)}
              y={pad.t + plotH + 14}
              textAnchor="middle"
              fill={e.gamma === selectedGamma ? '#ffd173' : '#8ea6c1'}
              fontSize={9.5}
            >
              {e.gamma}
            </text>
          </g>
        ))}

        <rect
          x={pad.l}
          y={pad.t}
          width={plotW}
          height={plotH}
          fill="none"
          stroke="#39536f"
        />
        <text x={pad.l} y={13} fill="#42d3e5" fontSize={10.5}>
          ─ Train accuracy
        </text>
        <text x={pad.l + 115} y={13} fill="#f28db9" fontSize={10.5}>
          ─ Test accuracy
        </text>
        <text
          x={pad.l + plotW / 2}
          y={H - 4}
          textAnchor="middle"
          fill="#9cb4cc"
          fontSize={10.5}
        >
          Tham số γ của RBF Kernel
        </text>
      </svg>
    </div>
  );
}

export function ProductM4({ focus }: { focus?: string }) {
  // Full-mode controls
  const [radiusZ, setRadiusZ] = useState(0.3);
  const [textureZ, setTextureZ] = useState(0.4);
  const [modelKind, setModelKind] = useState<M4ModelKind>('lda');
  const [threshold, setThreshold] = useState(0.5);

  // m4-u1 controls
  const [ldaPrior, setLdaPrior] = useState(0.37);
  const [nbAlpha, setNbAlpha] = useState(1.0);

  // m4-u2 controls
  const [svmCIdx, setSvmCIdx] = useState(4); // C = 1

  // m4-u3 controls
  const [gammaIdx, setGammaIdx] = useState(1); // gamma = 0.1
  const [useAnnulus, setUseAnnulus] = useState(false);
  const [u3LinearMode, setU3LinearMode] = useState(false);

  const allPoints = useMemo(
    () => parseBreastPoints(breast.points as number[][]),
    [],
  );
  const split = useMemo(
    () => splitScreeningData(allPoints, DEFAULT_M4_SEED, 400),
    [allPoints],
  );
  const annulus = useMemo(() => generateAnnulusData(300, DEFAULT_M4_SEED), []);

  const ldaModel = useMemo(() => fitLda(split.train), [split.train]);
  const logisticModel = useMemo(() => fitLogistic2D(split.train), [split.train]);
  const nbModelFull = useMemo(() => fitNaiveBayesBinned(split.train, 1.0), [split.train]);
  const nbModelCustom = useMemo(
    () => fitNaiveBayesBinned(split.train, nbAlpha),
    [split.train, nbAlpha],
  );
  const svmFull = useMemo(() => fitLinearSvmPrimal(split.train, 1.0), [split.train]);
  const rbfFull = useMemo(
    () => fitKernelRidgeRbf(split.train, 1.0, M4_KRR_LAMBDA),
    [split.train],
  );

  // m4-u2 models
  const svmC = C_VALUES[svmCIdx];
  const svmU2Primal = useMemo(
    () => fitLinearSvmPrimal(split.train, svmC),
    [split.train, svmC],
  );
  const svmU2Dual = useMemo(
    () => solveLinearSvmDual(split.train, svmC),
    [split.train, svmC],
  );

  // m4-u3 models
  const activeGamma = M4_KRR_GAMMAS[gammaIdx];
  const u3Data = useAnnulus ? annulus : split;
  const u3RbfModel = useMemo(
    () => fitKernelRidgeRbf(u3Data.train, activeGamma, M4_KRR_LAMBDA),
    [u3Data.train, activeGamma],
  );
  const u3LinearModel = useMemo(
    () => fitLinearClsBaseline(u3Data.train, M4_KRR_LAMBDA),
    [u3Data.train],
  );

  const u3GammaSweep = useMemo(
    () =>
      M4_KRR_GAMMAS.map((g) => {
        const m = fitKernelRidgeRbf(u3Data.train, g, M4_KRR_LAMBDA);
        const trAcc = evaluateScreeningMetrics(
          u3Data.train,
          u3Data.train.map((p) => m.prob(p.x, p.y)),
          0.5,
        ).accuracy;
        const teAcc = evaluateScreeningMetrics(
          u3Data.test,
          u3Data.test.map((p) => m.prob(p.x, p.y)),
          0.5,
        ).accuracy;
        return { gamma: g, trainAcc: trAcc, testAcc: teAcc };
      }),
    [u3Data],
  );

  function resetAll() {
    setRadiusZ(0.3);
    setTextureZ(0.4);
    setModelKind('lda');
    setThreshold(0.5);
    setLdaPrior(Number(ldaModel.empiricalPrior.toFixed(2)));
    setNbAlpha(1.0);
    setSvmCIdx(4);
    setGammaIdx(1);
    setUseAnnulus(false);
    setU3LinearMode(false);
  }

  const standardizationNote = (
    <p className="product-part-role" style={{ fontSize: '12.5px' }}>
      Ghi chú dữ liệu: 569 ca Breast Cancer Wisconsin (212 ca ác tính); hai chỉ số đã chuẩn hóa Z-score:{' '}
      <strong>0 là mức trung bình, 1 là cao hơn trung bình một độ lệch chuẩn</strong>. Chia tập train/test
      400/169 theo hạt giống {DEFAULT_M4_SEED}.
    </p>
  );

  if (focus === 'm4-u1') {
    const ldaProbsTest = split.test.map((p) =>
      predictLdaProb(ldaModel, p.x, p.y, ldaPrior),
    );
    const ldaMetrics = evaluateScreeningMetrics(split.test, ldaProbsTest, 0.5);
    const logMetrics = evaluateScreeningMetrics(
      split.test,
      split.test.map((p) => predictLogistic2D(logisticModel, p.x, p.y)),
      0.5,
    );
    const ldaDefaultMetrics = evaluateScreeningMetrics(
      split.test,
      split.test.map((p) =>
        predictLdaProb(ldaModel, p.x, p.y, ldaModel.empiricalPrior),
      ),
      0.5,
    );

    const nbPreds = split.test.map((p) =>
      predictNaiveBayesBinned(nbModelCustom, p.x, p.y),
    );
    const nbZeroCount = nbPreds.filter((r) => r.zeroVetoClass !== null).length;
    const nbMetrics = evaluateScreeningMetrics(
      split.test,
      nbPreds.map((r) => r.prob1),
      0.5,
    );

    return (
      <div className="product-shell">
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="product-status-tag">Lớp 1 · Mô hình sinh (LDA &amp; Naive Bayes) vs Logistic</span>
              <h3>Đám mây Gaussian, tỷ lệ bệnh π và làm mượt Laplace</h3>
            </div>
            <div className="product-toggle-row">
              <button
                type="button"
                className="product-pill-btn"
                onClick={() => setLdaPrior(0.01)}
              >
                Hạ π xuống 1% (sàng lọc cộng đồng)
              </button>
              <button
                type="button"
                className="product-pill-btn"
                onClick={() => setNbAlpha(0)}
              >
                Thử làm hỏng: Đặt α = 0 (Naive Bayes)
              </button>
              <button type="button" className="product-pill-btn" onClick={resetAll}>
                <RotateCcw size={13} /> Đặt lại
              </button>
            </div>
          </div>

          {standardizationNote}

          <div className="product-controls">
            <label className="product-control">
              <span>
                <span>Tỷ lệ bệnh tiên nghiệm π (LDA, không huấn luyện lại)</span>
                <strong>{(ldaPrior * 100).toFixed(0)}%</strong>
              </span>
              <input
                type="range"
                min={0.01}
                max={0.6}
                step={0.01}
                value={ldaPrior}
                onChange={(e) => setLdaPrior(Number(e.target.value))}
              />
            </label>

            <label className="product-control">
              <span>
                <span>Làm mượt Laplace α (Naive Bayes 8 ngăn)</span>
                <strong>{nbAlpha.toFixed(1)}</strong>
              </span>
              <input
                type="range"
                min={0}
                max={3}
                step={0.1}
                value={nbAlpha}
                onChange={(e) => setNbAlpha(Number(e.target.value))}
              />
            </label>
          </div>

          {ldaPrior <= 0.05 && (
            <p className="product-alert warn">
              Đã đổi tỷ lệ bệnh tiên nghiệm π xuống <strong>{(ldaPrior * 100).toFixed(0)}%</strong> mà{' '}
              <strong>không hề tính lại μ₀, μ₁ hay hiệp phương sai Σ</strong>: ranh giới vàng LDA dịch sang phải,
              số ca test bị báo nghi ác tính giảm từ <strong>{ldaDefaultMetrics.predictedMalignant}</strong> xuống{' '}
              <strong>{ldaMetrics.predictedMalignant}</strong> ca (bỏ sót {ldaMetrics.missedMalignant} ca ác tính).
            </p>
          )}

          {nbAlpha === 0 ? (
            <p className="product-alert fail">
              Đặt α = 0 cho Naive Bayes: có tới <strong>{nbZeroCount} / {split.test.length}</strong> ca test rơi
              vào ngăn có số đếm bằng 0 ở một lớp, làm xác suất ngăn đó bằng 0 và{' '}
              <code>log = −∞</code> — một chỉ số duy nhất phủ quyết mọi bằng chứng từ chỉ số còn lại!
            </p>
          ) : (
            <p className="product-alert ok">
              Với α = {nbAlpha.toFixed(1)}, mọi ngăn đều có xác suất dương hữu hạn (0 ca bị phủ quyết −∞).
              Độ chính xác test: LDA <strong>{(ldaMetrics.accuracy * 100).toFixed(1)}%</strong> · Logistic{' '}
              <strong>{(logMetrics.accuracy * 100).toFixed(1)}%</strong> · Naive Bayes{' '}
              <strong>{(nbMetrics.accuracy * 100).toFixed(1)}%</strong>.
            </p>
          )}

          <div className="product-grid">
            <ScreeningMapSVG
              points={split.test}
              probFn={(x, y) => predictLdaProb(ldaModel, x, y, ldaPrior)}
              xRange={[-2.3, 4.1]}
              yRange={[-2.5, 4.7]}
              xLabel="Bán kính trung bình (Z-score)"
              yLabel="Độ sần bề mặt (Z-score)"
              ldaOverlay={{ model: ldaModel, prior: ldaPrior }}
              logisticOverlay={logisticModel}
            />

            <div className="product-subbox">
              <div className="product-stat-label">
                Bảng xác suất Naive Bayes theo 8 ngăn (trục bán kính, đoạn [-3, 4])
              </div>
              <div className="product-table-wrap">
                <table className="grad-table">
                  <thead>
                    <tr>
                      <th>Ngăn bán kính</th>
                      <th>P(ngăn | lành)</th>
                      <th>P(ngăn | ác tính)</th>
                      <th>log P(ác)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: nbModelCustom.nBins }, (_, b) => {
                      const p0 = nbModelCustom.probs[0][0][b];
                      const p1 = nbModelCustom.probs[1][0][b];
                      const lp1 = nbModelCustom.logProbs[1][0][b];
                      const lo = nbModelCustom.binEdges[b].toFixed(2);
                      const hi = nbModelCustom.binEdges[b + 1].toFixed(2);
                      return (
                        <tr key={b}>
                          <td>[{lo}, {hi})</td>
                          <td>{p0.toFixed(3)} ({nbModelCustom.counts[0][0][b]})</td>
                          <td>{p1.toFixed(3)} ({nbModelCustom.counts[1][0][b]})</td>
                          <td>{Number.isFinite(lp1) ? lp1.toFixed(2) : '−∞'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (focus === 'm4-u2') {
    const testAcc = evaluateScreeningMetrics(
      split.test,
      split.test.map((p) => svmU2Primal.prob(p.x, p.y)),
      0.5,
    ).accuracy;
    const inMarginSet = new Set(svmU2Primal.inMarginIdx);
    const diffW = Math.hypot(
      svmU2Primal.w[0] - svmU2Dual.w[0],
      svmU2Primal.w[1] - svmU2Dual.w[1],
    );

    return (
      <div className="product-shell">
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="product-status-tag">Lớp 2 · Soft-Margin SVM &amp; Đối ngẫu KKT</span>
              <h3>Đường ranh giới, hành lang lề 2/‖w‖ và đối chiếu Primal–Dual</h3>
            </div>
            <div className="product-toggle-row">
              <button
                type="button"
                className="product-pill-btn"
                onClick={() => setSvmCIdx(C_VALUES.indexOf(100))}
              >
                Thử làm hỏng: Kéo C = 100 (lề hẹp)
              </button>
              <button
                type="button"
                className="product-pill-btn"
                onClick={() => setSvmCIdx(C_VALUES.indexOf(0.01))}
              >
                Thử làm hỏng: Kéo C = 0.01 (lề quá rộng)
              </button>
              <button type="button" className="product-pill-btn" onClick={resetAll}>
                <RotateCcw size={13} /> Đặt lại
              </button>
            </div>
          </div>

          {standardizationNote}

          <div className="product-controls">
            <label className="product-control">
              <span>
                <span>Hệ số phạt phạm lề C</span>
                <strong>C = {svmC}</strong>
              </span>
              <input
                type="range"
                min={0}
                max={C_VALUES.length - 1}
                step={1}
                value={svmCIdx}
                onChange={(e) => setSvmCIdx(Number(e.target.value))}
              />
            </label>
          </div>

          {svmC >= 50 ? (
            <p className="product-alert warn">
              C = {svmC} rất lớn (phạt cực nặng mọi điểm phạm lề): hành lang lề co hẹp lại còn{' '}
              <strong>{svmU2Primal.marginWidth.toFixed(3)}</strong> (chỉ còn{' '}
              <strong>{svmU2Primal.inMarginIdx.length}</strong> điểm trong/sát lề), đường ranh giới bị các ca khó
              kéo lệch.
            </p>
          ) : svmC <= 0.05 ? (
            <p className="product-alert fail">
              C = {svmC} rất nhỏ (buông lỏng phạt): lề phình rộng tới{' '}
              <strong>{svmU2Primal.marginWidth.toFixed(3)}</strong> khiến tới{' '}
              <strong>{svmU2Primal.inMarginIdx.length}</strong> / 400 điểm lọt vào trong lề (
              {svmU2Primal.violatingIdx.length} điểm phạm lề), độ chính xác test tụt xuống{' '}
              <strong>{(testAcc * 100).toFixed(1)}%</strong>.
            </p>
          ) : (
            <p className="product-alert ok">
              C = {svmC} cân bằng giữa độ rộng lề (<strong>{svmU2Primal.marginWidth.toFixed(3)}</strong>) và số ca
              nằm trong lề ({svmU2Primal.inMarginIdx.length} điểm viền vàng), độ chính xác test đạt{' '}
              <strong>{(testAcc * 100).toFixed(1)}%</strong>.
            </p>
          )}

          <div className="product-stats-grid">
            <div className="product-stat">
              <span className="product-stat-label">Bề rộng lề 2/‖w‖</span>
              <span className="product-stat-value">{svmU2Primal.marginWidth.toFixed(3)}</span>
              <span className="product-stat-sub">Dual KKT: {svmU2Dual.marginWidth.toFixed(3)}</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Điểm trong/sát lề</span>
              <span className="product-stat-value">{svmU2Primal.inMarginIdx.length} / 400</span>
              <span className="product-stat-sub">Phạm lề (&lt;1): {svmU2Primal.violatingIdx.length}</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Độ chính xác test</span>
              <span className="product-stat-value">{(testAcc * 100).toFixed(1)}%</span>
              <span className="product-stat-sub">169 ca kiểm tra</span>
            </div>
          </div>

          <div className="product-grid">
            <ScreeningMapSVG
              points={split.train}
              probFn={svmU2Primal.prob}
              xRange={[-2.3, 4.1]}
              yRange={[-2.5, 4.7]}
              xLabel="Bán kính trung bình (Z-score)"
              yLabel="Độ sần bề mặt (Z-score)"
              svmOverlay={svmU2Primal}
              highlightIndices={inMarginSet}
            />

            <div className="product-subbox">
              <div className="product-stat-label">
                Đối chiếu nghiệm Primal subgradient vs Khôi phục từ Đối ngẫu w = Σ αᵢ yᵢ xᵢ
              </div>
              <div className="product-table-wrap">
                <table className="grad-table">
                  <thead>
                    <tr>
                      <th>Tham số</th>
                      <th>Primal (Subgradient)</th>
                      <th>Dual (KKT từ α)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>w₀ (bán kính)</td>
                      <td>{svmU2Primal.w[0].toFixed(4)}</td>
                      <td>{svmU2Dual.w[0].toFixed(4)}</td>
                    </tr>
                    <tr>
                      <td>w₁ (độ sần)</td>
                      <td>{svmU2Primal.w[1].toFixed(4)}</td>
                      <td>{svmU2Dual.w[1].toFixed(4)}</td>
                    </tr>
                    <tr>
                      <td>Hệ số chặn b</td>
                      <td>{svmU2Primal.b.toFixed(4)}</td>
                      <td>{svmU2Dual.b.toFixed(4)}</td>
                    </tr>
                    <tr>
                      <td>Chênh lệch ‖w_P − w_D‖</td>
                      <td colSpan={2}>{diffW.toFixed(4)} ({svmU2Dual.supportCount} α &gt; 0)</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (focus === 'm4-u3') {
    const activeProbFn = u3LinearMode ? u3LinearModel.prob : u3RbfModel.prob;
    const trainAcc = evaluateScreeningMetrics(
      u3Data.train,
      u3Data.train.map((p) => activeProbFn(p.x, p.y)),
      0.5,
    ).accuracy;
    const testAcc = evaluateScreeningMetrics(
      u3Data.test,
      u3Data.test.map((p) => activeProbFn(p.x, p.y)),
      0.5,
    ).accuracy;
    const bestTestAcc = Math.max(...u3GammaSweep.map((e) => e.testAcc));

    return (
      <div className="product-shell">
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="product-status-tag">Lớp 3 · Kernel RBF &amp; ranh giới phi tuyến</span>
              <h3>Vùng quyết định cong theo γ và bài toán dữ liệu vành khuyên</h3>
            </div>
            <div className="product-toggle-row">
              <button
                type="button"
                className="product-pill-btn"
                onClick={() => {
                  setUseAnnulus(false);
                  setU3LinearMode(false);
                  setGammaIdx(M4_KRR_GAMMAS.length - 1);
                }}
              >
                Thử làm hỏng: Kéo γ = 100 (học vẹt)
              </button>
              <button
                type="button"
                className="product-pill-btn"
                onClick={() => {
                  setUseAnnulus(true);
                  setU3LinearMode(true);
                }}
              >
                Thử làm hỏng: Vành khuyên + đường thẳng
              </button>
              <button
                type="button"
                className="product-pill-btn"
                onClick={() => {
                  setUseAnnulus(true);
                  setU3LinearMode(false);
                  setGammaIdx(M4_KRR_GAMMAS.indexOf(1));
                }}
              >
                Vành khuyên + Kernel RBF (γ = 1)
              </button>
              <button type="button" className="product-pill-btn" onClick={resetAll}>
                <RotateCcw size={13} /> Đặt lại
              </button>
            </div>
          </div>

          <div className="product-controls">
            <label className="product-control">
              <span>
                <span>Tham số γ của Kernel RBF (λ = {M4_KRR_LAMBDA})</span>
                <strong>γ = {activeGamma}</strong>
              </span>
              <input
                type="range"
                min={0}
                max={M4_KRR_GAMMAS.length - 1}
                step={1}
                value={gammaIdx}
                disabled={u3LinearMode}
                onChange={(e) => setGammaIdx(Number(e.target.value))}
              />
            </label>
          </div>

          <div className="product-toggle-row">
            <label className="product-toggle">
              <input
                type="checkbox"
                checked={useAnnulus}
                onChange={(e) => setUseAnnulus(e.target.checked)}
              />
              <span>Dùng dữ liệu giả lập “vành khuyên” (300 điểm)</span>
            </label>
            <label className="product-toggle">
              <input
                type="checkbox"
                checked={u3LinearMode}
                onChange={(e) => setU3LinearMode(e.target.checked)}
              />
              <span>Dùng mô hình tuyến tính thay cho RBF</span>
            </label>
          </div>

          {useAnnulus && u3LinearMode ? (
            <p className="product-alert fail">
              Mô hình tuyến tính trên dữ liệu vành khuyên chỉ đạt <strong>{(trainAcc * 100).toFixed(1)}%</strong>{' '}
              trên train (test <strong>{(testAcc * 100).toFixed(1)}%</strong>): một đường thẳng không bao giờ khoanh
              tròn được cụm ở giữa khỏi vành bao quanh! Chuyển sang RBF sẽ tách được ngay ~100%.
            </p>
          ) : !useAnnulus && !u3LinearMode && activeGamma >= 30 ? (
            <p className="product-alert fail">
              γ = {activeGamma} quá lớn: độ chính xác train vọt lên{' '}
              <strong>{(trainAcc * 100).toFixed(1)}%</strong> nhưng tập test tụt xuống{' '}
              <strong>{(testAcc * 100).toFixed(1)}%</strong> (kém mức tốt nhất{' '}
              {(bestTestAcc * 100).toFixed(1)}%): hàm nhân co thành các “hòn đảo” chật hẹp quanh từng ca train.
            </p>
          ) : (
            <p className="product-alert ok">
              {useAnnulus ? 'Dữ liệu vành khuyên' : 'Dữ liệu khối u thật'} với{' '}
              {u3LinearMode ? 'mô hình tuyến tính' : `Kernel RBF (γ = ${activeGamma})`}: Train{' '}
              <strong>{(trainAcc * 100).toFixed(1)}%</strong> · Test{' '}
              <strong>{(testAcc * 100).toFixed(1)}%</strong>.
            </p>
          )}

          <div className="product-grid">
            <ScreeningMapSVG
              points={u3Data.test}
              probFn={activeProbFn}
              xRange={useAnnulus ? [-2.6, 2.6] : [-2.3, 4.1]}
              yRange={useAnnulus ? [-2.6, 2.6] : [-2.5, 4.7]}
              xLabel={useAnnulus ? 'Tọa độ x₁ (vành khuyên)' : 'Bán kính trung bình (Z-score)'}
              yLabel={useAnnulus ? 'Tọa độ x₂ (vành khuyên)' : 'Độ sần bề mặt (Z-score)'}
              linearOverlay={u3LinearMode ? { w: u3LinearModel.w, b: u3LinearModel.b } : undefined}
            />
            {!u3LinearMode && (
              <GammaSweepSVG entries={u3GammaSweep} selectedGamma={activeGamma} />
            )}
          </div>
        </div>
      </div>
    );
  }

  // Full mode (no focus): Complete Tumor Screening System on #module-4
  const getCaseProb = (x: number, y: number): number => {
    if (modelKind === 'lda') return predictLdaProb(ldaModel, x, y);
    if (modelKind === 'nb') return predictNaiveBayesBinned(nbModelFull, x, y).prob1;
    if (modelKind === 'svm') return svmFull.prob(x, y);
    return rbfFull.prob(x, y);
  };

  const caseProb = getCaseProb(radiusZ, textureZ);
  const caseMalignant = caseProb >= threshold;
  const testMetrics = evaluateScreeningMetrics(
    split.test,
    split.test.map((p) => getCaseProb(p.x, p.y)),
    threshold,
  );

  return (
    <div className="product-shell">
      <div className="product-card">
        <div className="product-card-head">
          <div>
            <span className="product-status-tag">
              569 ca Breast Cancer Wisconsin · Ưu tiên: Không bỏ sót ca ác tính
            </span>
            <h3>Màn hình hỗ trợ sàng lọc khối u</h3>
          </div>
          <button type="button" className="product-pill-btn" onClick={resetAll}>
            <RotateCcw size={13} /> Đặt lại mặc định
          </button>
        </div>

        {standardizationNote}

        <div className="product-controls">
          <label className="product-control">
            <span>
              <span>Bán kính trung bình (Z-score)</span>
              <strong>{radiusZ.toFixed(2)} σ</strong>
            </span>
            <input
              type="range"
              min={-2.1}
              max={4.0}
              step={0.05}
              value={radiusZ}
              onChange={(e) => setRadiusZ(Number(e.target.value))}
            />
          </label>

          <label className="product-control">
            <span>
              <span>Độ sần bề mặt (Z-score)</span>
              <strong>{textureZ.toFixed(2)} σ</strong>
            </span>
            <input
              type="range"
              min={-2.3}
              max={4.6}
              step={0.05}
              value={textureZ}
              onChange={(e) => setTextureZ(Number(e.target.value))}
            />
          </label>

          <label className="product-control">
            <span>
              <span>Mô hình sàng lọc</span>
            </span>
            <select
              value={modelKind}
              onChange={(e) => setModelKind(e.target.value as M4ModelKind)}
            >
              <option value="lda">LDA (mô hình sinh Gaussian)</option>
              <option value="nb">Naive Bayes (8 ngăn, α = 1)</option>
              <option value="svm">SVM tuyến tính (C = 1)</option>
              <option value="rbf">Kernel RBF (γ = 1)</option>
            </select>
          </label>

          <label className="product-control">
            <span>
              <span>Ngưỡng nghi ngờ P ≥ ngưỡng</span>
              <strong>{(threshold * 100).toFixed(0)}%</strong>
            </span>
            <input
              type="range"
              min={0.05}
              max={0.95}
              step={0.05}
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
            />
          </label>
        </div>

        <div className="product-hero-box">
          <div className="product-card-head">
            <span className="product-stat-label">Kết luận cho ca bệnh đang nhập (⊕ trên bản đồ)</span>
            <span className={`product-badge ${caseMalignant ? 'wide' : 'narrow'}`}>
              {caseMalignant ? 'Nghi ác tính — cần sinh thiết kiểm tra' : 'Lành tính — theo dõi định kỳ'}
            </span>
          </div>
          <div className="product-hero-price">
            Xác suất nghi ác tính: {(caseProb * 100).toFixed(1)}%
          </div>
          <div className="product-stat-sub">
            Tọa độ chuẩn hóa: bán kính = {radiusZ.toFixed(2)} σ, độ sần = {textureZ.toFixed(2)} σ · ngưỡng cảnh
            báo {(threshold * 100).toFixed(0)}%
          </div>
        </div>

        <div className="product-stats-grid">
          <div className="product-stat">
            <span className="product-stat-label">Độ nhạy ác tính (Recall)</span>
            <span className="product-stat-value">{(testMetrics.recall * 100).toFixed(1)}%</span>
            <span className="product-stat-sub">Phát hiện {testMetrics.tp} / {testMetrics.tp + testMetrics.fn} ca ác tính</span>
          </div>
          <div className="product-stat">
            <span className="product-stat-label">Ca ác tính bị bỏ sót (FN)</span>
            <span className="product-stat-value">{testMetrics.missedMalignant} ca</span>
            <span className="product-stat-sub">Ưu tiên giảm về 0</span>
          </div>
          <div className="product-stat">
            <span className="product-stat-label">Ca lành bị báo nhầm (FP)</span>
            <span className="product-stat-value">{testMetrics.falseAlarms} ca</span>
            <span className="product-stat-sub">Trên {testMetrics.tn + testMetrics.fp} ca lành test</span>
          </div>
          <div className="product-stat">
            <span className="product-stat-label">Độ chính xác tập test</span>
            <span className="product-stat-value">{(testMetrics.accuracy * 100).toFixed(1)}%</span>
            <span className="product-stat-sub">169 ca kiểm tra</span>
          </div>
        </div>

        {testMetrics.missedMalignant >= 10 ? (
          <p className="product-alert fail">
            Ngưỡng {(threshold * 100).toFixed(0)}% đang bỏ sót{' '}
            <strong>{testMetrics.missedMalignant}</strong> ca ác tính trên tập test (độ nhạy chỉ{' '}
            {(testMetrics.recall * 100).toFixed(1)}%). Trong sàng lọc y khoa, hãy thử hạ ngưỡng xuống 25%–35% để
            giảm bỏ sót dù báo nhầm tăng lên.
          </p>
        ) : (
          <p className="product-alert ok">
            Tại ngưỡng {(threshold * 100).toFixed(0)}%, mô hình đạt độ nhạy{' '}
            <strong>{(testMetrics.recall * 100).toFixed(1)}%</strong> (bỏ sót {testMetrics.missedMalignant} ca ác
            tính, báo nhầm {testMetrics.falseAlarms} ca lành).
          </p>
        )}

        <ScreeningMapSVG
          points={allPoints}
          probFn={getCaseProb}
          xRange={[-2.3, 4.1]}
          yRange={[-2.5, 4.7]}
          xLabel="Bán kính trung bình (0 = TB, 1 = +1 SD)"
          yLabel="Độ sần bề mặt (0 = TB, 1 = +1 SD)"
          queryPoint={[radiusZ, textureZ]}
          threshold={threshold}
        />
      </div>
    </div>
  );
}
