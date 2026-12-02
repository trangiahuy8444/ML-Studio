import { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  CUSTOMER_FEATURES,
  DEFAULT_M6_SEED,
  DEFAULT_MOONS_SEED,
  generateTwoMoons,
  getCustomerDataset,
} from './customerData';
import {
  DEFAULT_SPECTRAL_GAMMA,
  adjustedRandIndex,
  applyCustomerScaler,
  buildCustomerClusterProfiles,
  describeAnomalyAlert,
  evaluateGmmAnomalies,
  evaluateKdeAnomalies,
  fitCustomerScaler,
  fitPca,
  runEmCollapseDemo,
  runKmeansMulti,
  runKmeansSingle,
  spectralClusteringRbf,
} from './segmentEngine';

const CLUSTER_COLORS = ['#42d3e5', '#f28db9', '#ffd173', '#84e0a8', '#a8a7ff', '#ff9b6a'];

function PcaScatterSVG({
  title,
  normalPts,
  labels,
  anomalyPts,
  anomalyFlagged,
  anomalyCodes,
  xLabel = 'PC1',
  yLabel = 'PC2',
}: {
  title: string;
  normalPts: [number, number][];
  labels: number[];
  anomalyPts?: [number, number][];
  anomalyFlagged?: boolean[];
  anomalyCodes?: string[];
  xLabel?: string;
  yLabel?: string;
}) {
  const W = 440;
  const H = 290;
  const pad = { l: 42, r: 16, t: 18, b: 34 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;

  const all = anomalyPts ? [...normalPts, ...anomalyPts] : normalPts;
  let xMin = Infinity;
  let xMax = -Infinity;
  let yMin = Infinity;
  let yMax = -Infinity;
  for (const [x, y] of all) {
    if (x < xMin) xMin = x;
    if (x > xMax) xMax = x;
    if (y < yMin) yMin = y;
    if (y > yMax) yMax = y;
  }
  const dx = (xMax - xMin || 1) * 0.08;
  const dy = (yMax - yMin || 1) * 0.08;
  xMin -= dx;
  xMax += dx;
  yMin -= dy;
  yMax += dy;

  const toX = (x: number) => pad.l + ((x - xMin) / (xMax - xMin || 1)) * plotW;
  const toY = (y: number) => pad.t + (1 - (y - yMin) / (yMax - yMin || 1)) * plotH;

  return (
    <div className="product-chart-wrap">
      <div className="product-card-head" style={{ padding: '4px 6px' }}>
        <span className="product-stat-label">{title}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="product-m6-svg" role="img" aria-label={title}>
        <rect
          x={pad.l}
          y={pad.t}
          width={plotW}
          height={plotH}
          fill="rgba(15,23,42,0.45)"
          stroke="rgba(255,255,255,0.08)"
        />
        {normalPts.map(([x, y], i) => (
          <circle
            key={i}
            cx={toX(x)}
            cy={toY(y)}
            r="4.2"
            fill={CLUSTER_COLORS[(labels[i] ?? 0) % CLUSTER_COLORS.length]}
            fillOpacity="0.86"
          />
        ))}
        {anomalyPts?.map(([x, y], i) => {
          const flagged = anomalyFlagged?.[i] ?? true;
          const code = anomalyCodes?.[i] ?? `A${i + 1}`;
          const cx = toX(x);
          const cy = toY(y);
          return (
            <g key={code}>
              <polygon
                points={`${cx},${cy - 8} ${cx + 8},${cy} ${cx},${cy + 8} ${cx - 8},${cy}`}
                fill={flagged ? '#fb7185' : '#84e0a8'}
                stroke="#ffffff"
                strokeWidth="1.5"
              />
              <text x={cx + 10} y={cy + 3} fontSize="10" fontWeight="700" fill="#ffffff">
                {code}
              </text>
            </g>
          );
        })}
        <text x={pad.l + plotW / 2} y={H - 8} textAnchor="middle" fontSize="10.5" fill="#94a3b8">
          {xLabel}
        </text>
        <text
          x={14}
          y={pad.t + plotH / 2}
          textAnchor="middle"
          fontSize="10.5"
          fill="#94a3b8"
          transform={`rotate(-90 14 ${pad.t + plotH / 2})`}
        >
          {yLabel}
        </text>
      </svg>
    </div>
  );
}

function SimpleLineSVG({
  title,
  values,
  xLabels,
  color = '#42d3e5',
}: {
  title: string;
  values: number[];
  xLabels?: string[];
  color?: string;
}) {
  const W = 420;
  const H = 200;
  const pad = { l: 48, r: 16, t: 18, b: 28 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;

  const finiteVals = values.filter(Number.isFinite);
  const vMin = finiteVals.length ? Math.min(...finiteVals) : 0;
  const vMax = finiteVals.length ? Math.max(...finiteVals) : 1;
  const span = vMax - vMin || 1;

  const toX = (i: number) =>
    pad.l + (i / Math.max(1, values.length - 1)) * plotW;
  const toY = (v: number) =>
    pad.t + (1 - (v - vMin) / span) * plotH;

  const pts = values
    .map((v, i) => (Number.isFinite(v) ? `${toX(i).toFixed(1)},${toY(v).toFixed(1)}` : null))
    .filter((x): x is string => x !== null)
    .join(' ');

  return (
    <div className="product-chart-wrap">
      <div className="product-card-head" style={{ padding: '4px 6px' }}>
        <span className="product-stat-label">{title}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="product-m6-svg" role="img" aria-label={title}>
        <text x={pad.l - 6} y={pad.t + 6} textAnchor="end" fontSize="9.5" fill="#94a3b8">
          {vMax.toFixed(1)}
        </text>
        <text x={pad.l - 6} y={pad.t + plotH} textAnchor="end" fontSize="9.5" fill="#94a3b8">
          {vMin.toFixed(1)}
        </text>
        {pts && <polyline fill="none" stroke={color} strokeWidth="2.2" points={pts} />}
        {values.map((v, i) =>
          Number.isFinite(v) && values.length <= 24 ? (
            <circle key={i} cx={toX(i)} cy={toY(v)} r="3" fill={color} />
          ) : null,
        )}
        {xLabels &&
          xLabels.map((lbl, i) => {
            const step = xLabels.length > 10 ? Math.ceil(xLabels.length / 6) : 1;
            if (i % step !== 0 && i !== xLabels.length - 1) return null;
            return (
              <text key={i} x={toX(i)} y={H - 8} textAnchor="middle" fontSize="9.5" fill="#94a3b8">
                {lbl}
              </text>
            );
          })}
      </svg>
    </div>
  );
}

export function ProductM6({ focus }: { focus?: string }) {
  const dataset = useMemo(() => getCustomerDataset(), []);
  const rawX = useMemo(() => dataset.customers.map((c) => c.features), [dataset]);
  const trueLabels = useMemo(() => dataset.customers.map((c) => c.trueSegment), [dataset]);
  const scaler = useMemo(() => fitCustomerScaler(rawX), [rawX]);
  const zX = useMemo(() => applyCustomerScaler(rawX, scaler, true), [rawX, scaler]);
  const anomalyRawX = useMemo(() => dataset.anomalies.map((a) => a.features), [dataset]);
  const anomalyZX = useMemo(() => applyCustomerScaler(anomalyRawX, scaler, true), [anomalyRawX, scaler]);
  const moons = useMemo(() => generateTwoMoons(200, 0.06, DEFAULT_MOONS_SEED), []);

  // Overview state
  const [overviewK, setOverviewK] = useState(4);
  const [overviewMethod, setOverviewMethod] = useState<'kmeans' | 'gmm'>('kmeans');

  // u1 state
  const [u1Standardized, setU1Standardized] = useState(true);
  const [u1K, setU1K] = useState(4);
  const [u1InitMode, setU1InitMode] = useState<'best' | 'bad'>('best');
  const [u1FrameIdx, setU1FrameIdx] = useState<number | null>(null);
  const [moonsGamma, setMoonsGamma] = useState(DEFAULT_SPECTRAL_GAMMA);

  // u2 state
  const [u2Detector, setU2Detector] = useState<'gmm' | 'kde'>('gmm');
  const [u2GmmK, setU2GmmK] = useState(4);
  const [u2KdeH, setU2KdeH] = useState(0.3);

  // u3 state
  const [emVarFloor, setEmVarFloor] = useState(1e-3);
  const [emPinOutlier, setEmPinOutlier] = useState(true);

  // u4 state
  const [pcaStandardized, setPcaStandardized] = useState(true);
  const [pcaRank, setPcaRank] = useState(2);

  /* ==================== FOCUS: m6-u1 (K-means & Spectral) ==================== */
  const u1Data = useMemo(() => {
    if (focus !== 'm6-u1') return null;
    const pts = u1Standardized ? zX : rawX;
    const multi = runKmeansMulti(pts, u1K, 20, 100);
    const activeRun = u1InitMode === 'best' ? multi.best : multi.worst;
    const pcaView = fitPca(zX);
    const ariByK = [2, 3, 4, 5, 6].map((k) => ({
      k,
      ari: adjustedRandIndex(trueLabels, runKmeansMulti(pts, k, 10, 100).best.labels),
    }));
    const ariCurrent = adjustedRandIndex(trueLabels, activeRun.labels);

    const moonPts = moons.map((p) => [p.x, p.y]);
    const moonTrue = moons.map((p) => p.label);
    const moonKm = runKmeansMulti(moonPts, 2, 10, DEFAULT_MOONS_SEED).best;
    const moonSpec = spectralClusteringRbf(moonPts, 2, moonsGamma, DEFAULT_MOONS_SEED);

    return {
      multi,
      activeRun,
      pcaView,
      ariByK,
      ariCurrent,
      moonPts,
      moonKmAri: adjustedRandIndex(moonTrue, moonKm.labels),
      moonKmLabels: moonKm.labels,
      moonSpecAri: adjustedRandIndex(moonTrue, moonSpec.labels),
      moonSpecLabels: moonSpec.labels,
      moonSpecIters: moonSpec.iterations,
    };
  }, [focus, u1Standardized, zX, rawX, u1K, u1InitMode, trueLabels, moons, moonsGamma]);

  if (focus === 'm6-u1' && u1Data) {
    const frameCount = u1Data.activeRun.frames.length;
    const effectiveIdx =
      u1FrameIdx === null ? frameCount - 1 : Math.min(u1FrameIdx, frameCount - 1);
    const frame = u1Data.activeRun.frames[effectiveIdx];

    return (
      <div className="product-shell">
        <div className="product-subbox">
          <div className="product-card-head">
            <strong>Bộ phận 1A: K-means Lloyd trên 90 khách hàng</strong>
            <div className="product-chip-list">
              <button
                type="button"
                className={`btn-quiet product-pill-btn ${!u1Standardized ? 'active' : ''}`}
                onClick={() => {
                  setU1Standardized(false);
                  setU1K(4);
                  setU1InitMode('best');
                  setU1FrameIdx(null);
                }}
              >
                Thử làm hỏng: Tắt chuẩn hóa
              </button>
              <button
                type="button"
                className={`btn-quiet product-pill-btn ${u1InitMode === 'bad' ? 'active' : ''}`}
                onClick={() => {
                  setU1Standardized(true);
                  setU1K(4);
                  setU1InitMode('bad');
                  setU1FrameIdx(null);
                }}
              >
                Thử làm hỏng: 1 lần khởi tạo xấu
              </button>
              <button
                type="button"
                className="btn-quiet product-pill-btn"
                onClick={() => {
                  setU1Standardized(true);
                  setU1K(4);
                  setU1InitMode('best');
                  setU1FrameIdx(null);
                }}
              >
                <RotateCcw size={13} /> Khôi phục chuẩn
              </button>
            </div>
          </div>

          <div className="product-controls">
            <label className="product-control">
              <span>
                <span>Số nhóm K</span>
                <strong>{u1K}</strong>
              </span>
              <input
                type="range"
                min={2}
                max={6}
                step={1}
                value={u1K}
                onChange={(e) => {
                  setU1K(Number(e.target.value));
                  setU1FrameIdx(null);
                }}
              />
            </label>
            <label className="product-control">
              <span>
                <span>Bước thuật toán (gán → dời tâm)</span>
                <strong>
                  {effectiveIdx + 1} / {frameCount} ({u1Data.activeRun.iterations} vòng)
                </strong>
              </span>
              <input
                type="range"
                min={0}
                max={Math.max(0, frameCount - 1)}
                step={1}
                value={effectiveIdx}
                onChange={(e) => setU1FrameIdx(Number(e.target.value))}
              />
            </label>
          </div>

          {!u1Standardized ? (
            <p className="product-alert fail">
              Cảnh báo thang đo: Khi tắt chuẩn hóa, cột chi tiêu (hàng trăm nghìn đ) lấn át 3 cột còn lại khiến ARI ở
              K = {u1K} tụt xuống <strong>{u1Data.ariCurrent.toFixed(3)}</strong> (so với{' '}
              {adjustedRandIndex(trueLabels, runKmeansMulti(zX, u1K, 10, 100).best.labels).toFixed(3)} khi chuẩn hóa).
            </p>
          ) : u1InitMode === 'bad' ? (
            <p className="product-alert warn">
              Cảnh báo cực tiểu địa phương: Lần khởi tạo xấu nhất (seed {u1Data.multi.worst.seed}) kẹt ở inertia{' '}
              <strong>{u1Data.multi.worst.inertia.toFixed(1)}</strong> (gấp{' '}
              {(u1Data.multi.worst.inertia / Math.max(1e-6, u1Data.multi.best.inertia)).toFixed(1)}× nghiệm tốt nhất{' '}
              {u1Data.multi.best.inertia.toFixed(1)}), ARI chỉ còn <strong>{u1Data.ariCurrent.toFixed(3)}</strong>.
            </p>
          ) : (
            <p className="product-alert ok">
              K-means đã chuẩn hóa hội tụ sau <strong>{u1Data.activeRun.iterations} vòng</strong>: inertia{' '}
              <strong>{u1Data.activeRun.inertia.toFixed(1)}</strong>, ARI ={' '}
              <strong>{u1Data.ariCurrent.toFixed(3)}</strong>.
            </p>
          )}

          <div className="product-chip-list">
            {u1Data.ariByK.map((item) => (
              <span
                key={item.k}
                className={`product-chip ${item.k === u1K ? 'kept' : ''}`}
              >
                K = {item.k}: ARI = {item.ari.toFixed(3)}
              </span>
            ))}
          </div>

          <div className="product-grid">
            <PcaScatterSVG
              title={`Bản đồ PCA 90 khách (${frame?.phase === 'assign' ? 'Gán khách' : 'Dời tâm'} · Inertia ${frame?.inertia.toFixed(1)})`}
              normalPts={u1Data.pcaView.projections2d}
              labels={frame?.labels ?? u1Data.activeRun.labels}
            />
            <SimpleLineSVG
              title="Inertia giảm đơn điệu qua các vòng Lloyd"
              values={u1Data.activeRun.inertiaHistory}
              xLabels={u1Data.activeRun.inertiaHistory.map((_, i) => `V${i + 1}`)}
              color="#ffd173"
            />
          </div>
        </div>

        <div className="product-subbox">
          <div className="product-card-head">
            <strong>Bộ phận 1B: Dữ liệu "Hai vầng trăng" — K-means vs Phân cụm Phổ (Spectral)</strong>
          </div>
          <div className="product-controls">
            <label className="product-control">
              <span>
                <span>Hệ số hạt nhân RBF γ</span>
                <strong>{moonsGamma}</strong>
              </span>
              <input
                type="range"
                min={5}
                max={50}
                step={5}
                value={moonsGamma}
                onChange={(e) => setMoonsGamma(Number(e.target.value))}
              />
            </label>
          </div>
          <p className={`product-alert ${u1Data.moonSpecAri >= 0.9 ? 'ok' : 'warn'}`}>
            Trên 200 điểm hai vầng trăng: K-means chỉ đạt ARI = <strong>{u1Data.moonKmAri.toFixed(3)}</strong> vì cắt
            bằng đường thẳng; phân cụm phổ với γ = {moonsGamma} (hội tụ {u1Data.moonSpecIters} vòng) đạt ARI ={' '}
            <strong>{u1Data.moonSpecAri.toFixed(3)}</strong>.
          </p>
          <div className="product-grid">
            <PcaScatterSVG
              title={`K-means (ARI = ${u1Data.moonKmAri.toFixed(3)})`}
              normalPts={u1Data.moonPts as [number, number][]}
              labels={u1Data.moonKmLabels}
              xLabel="x₁"
              yLabel="x₂"
            />
            <PcaScatterSVG
              title={`Phân cụm Phổ RBF γ=${moonsGamma} (ARI = ${u1Data.moonSpecAri.toFixed(3)})`}
              normalPts={u1Data.moonPts as [number, number][]}
              labels={u1Data.moonSpecLabels}
              xLabel="x₁"
              yLabel="x₂"
            />
          </div>
        </div>
      </div>
    );
  }

  /* ==================== FOCUS: m6-u2 (KDE & GMM Anomaly) ==================== */
  const u2Data = useMemo(() => {
    if (focus !== 'm6-u2') return null;
    const res =
      u2Detector === 'gmm'
        ? evaluateGmmAnomalies(zX, anomalyZX, u2GmmK, DEFAULT_M6_SEED, 1e-3)
        : evaluateKdeAnomalies(zX, anomalyZX, u2KdeH);
    const pcaView = fitPca(zX);
    const anomProj = anomalyZX.map((z) => {
      const xc = z.map((v, j) => v - pcaView.mean[j]);
      return [
        xc.reduce((s, v, j) => s + v * pcaView.components[0][j], 0),
        xc.reduce((s, v, j) => s + v * pcaView.components[1][j], 0),
      ] as [number, number];
    });
    const alerts = describeAnomalyAlert(dataset.anomalies, res);
    return { res, pcaView, anomProj, alerts };
  }, [focus, u2Detector, zX, anomalyZX, u2GmmK, u2KdeH, dataset.anomalies]);

  if (focus === 'm6-u2' && u2Data) {
    const a3Alert = u2Data.alerts[2];
    const minNormal = Math.min(...u2Data.res.normalLogDensities);
    const maxNormal = Math.max(...u2Data.res.normalLogDensities);

    return (
      <div className="product-shell">
        <div className="product-subbox">
          <div className="product-card-head">
            <strong>Bộ phận 2: Mật độ KDE / GMM &amp; Bẫy "Khách trung bình"</strong>
            <div className="product-chip-list">
              <button
                type="button"
                className={`btn-quiet product-pill-btn ${u2Detector === 'gmm' && u2GmmK === 1 ? 'active' : ''}`}
                onClick={() => {
                  setU2Detector('gmm');
                  setU2GmmK(1);
                }}
              >
                Thử làm hỏng: GMM 1 thành phần
              </button>
              <button
                type="button"
                className={`btn-quiet product-pill-btn ${u2Detector === 'kde' && u2KdeH >= 0.8 ? 'active' : ''}`}
                onClick={() => {
                  setU2Detector('kde');
                  setU2KdeH(0.8);
                }}
              >
                Thử làm hỏng: KDE h = 0,8
              </button>
              <button
                type="button"
                className="btn-quiet product-pill-btn"
                onClick={() => {
                  setU2Detector('gmm');
                  setU2GmmK(4);
                  setU2KdeH(0.3);
                }}
              >
                <RotateCcw size={13} /> GMM 4 thành phần
              </button>
            </div>
          </div>

          <div className="product-controls">
            <label className="product-control">
              <span>
                <span>Bộ ước lượng mật độ</span>
              </span>
              <select
                value={u2Detector}
                onChange={(e) => setU2Detector(e.target.value as 'gmm' | 'kde')}
              >
                <option value="gmm">GMM (hiệp phương sai chéo)</option>
                <option value="kde">KDE Gaussian (leave-one-out)</option>
              </select>
            </label>
            {u2Detector === 'gmm' ? (
              <label className="product-control">
                <span>
                  <span>Số thành phần GMM (K)</span>
                  <strong>{u2GmmK}</strong>
                </span>
                <input
                  type="range"
                  min={1}
                  max={6}
                  step={1}
                  value={u2GmmK}
                  onChange={(e) => setU2GmmK(Number(e.target.value))}
                />
              </label>
            ) : (
              <label className="product-control">
                <span>
                  <span>Bề rộng KDE (h)</span>
                  <strong>{u2KdeH.toFixed(1)}</strong>
                </span>
                <input
                  type="range"
                  min={0.1}
                  max={1.2}
                  step={0.1}
                  value={u2KdeH}
                  onChange={(e) => setU2KdeH(Number(e.target.value))}
                />
              </label>
            )}
          </div>

          {!a3Alert.flagged ? (
            <p className="product-alert fail">
              Cảnh báo bỏ sót "khách trung bình": Với{' '}
              {u2Detector === 'gmm' ? `GMM ${u2GmmK} thành phần` : `KDE h = ${u2KdeH.toFixed(1)}`}, khách A3 có
              log-mật độ <strong>{a3Alert.logDensity.toFixed(2)}</strong> cao hơn ngưỡng phân vị 5% (
              {u2Data.res.threshold.toFixed(2)}) và cao hơn tới <strong>{a3Alert.rankAmongNormal}/90</strong> khách
              bình thường nên thoát cảnh báo!
            </p>
          ) : (
            <p className="product-alert ok">
              Phát hiện đủ cả 3 khách bất thường: Ngưỡng phân vị 5% = {u2Data.res.threshold.toFixed(2)}; khách trung
              bình A3 rơi xuống hố trống giữa 4 cụm (log-mật độ <strong>{a3Alert.logDensity.toFixed(2)}</strong>, thấp
              hơn ngưỡng) và bị bắt cùng A1, A2.
            </p>
          )}

          <div className="product-grid">
            <PcaScatterSVG
              title="Vị trí 3 khách bất thường (A1, A2, A3) trên bản đồ PCA"
              normalPts={u2Data.pcaView.projections2d}
              labels={trueLabels}
              anomalyPts={u2Data.anomProj}
              anomalyFlagged={u2Data.res.anomalyFlagged}
              anomalyCodes={['A1', 'A2', 'A3']}
            />
            <div className="product-table-wrap">
              <table className="grad-table">
                <thead>
                  <tr>
                    <th>Khách</th>
                    <th>Log-mật độ</th>
                    <th>Ngưỡng 5%</th>
                    <th>Thấp hơn x/90 khách</th>
                    <th>Kết luận</th>
                  </tr>
                </thead>
                <tbody>
                  {u2Data.alerts.map((a) => (
                    <tr key={a.anomaly.code}>
                      <td>{a.anomaly.label}</td>
                      <td>{a.logDensity.toFixed(2)}</td>
                      <td>{u2Data.res.threshold.toFixed(2)}</td>
                      <td>{a.rankAmongNormal}/90</td>
                      <td>
                        <span className={`product-badge ${a.flagged ? 'wide' : 'narrow'}`}>
                          {a.flagged ? 'Cảnh báo bất thường' : 'Bị coi bình thường'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="small-note" style={{ marginTop: 8 }}>
                Dải log-mật độ 90 khách bình thường: [{minNormal.toFixed(2)}, {maxNormal.toFixed(2)}].
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ==================== FOCUS: m6-u3 (EM Collapse & Variance Floor) ==================== */
  const u3Data = useMemo(() => {
    if (focus !== 'm6-u3') return null;
    const demo = runEmCollapseDemo(zX, anomalyZX, emVarFloor, emPinOutlier);
    return demo;
  }, [focus, zX, anomalyZX, emVarFloor, emPinOutlier]);

  if (focus === 'm6-u3' && u3Data) {
    const m = u3Data.model;
    const sampleRows = [
      { label: 'Khách bình thường #1', idx: 0 },
      { label: 'Khách bình thường #2', idx: 1 },
      { label: 'Khách bình thường #3', idx: 2 },
      { label: 'Bất thường A1', idx: 90 },
      { label: 'Bất thường A2 (đơn độc)', idx: 91 },
    ];

    return (
      <div className="product-shell">
        <div className="product-subbox">
          <div className="product-card-head">
            <strong>Bộ phận 3: Thuật toán EM &amp; Hiện tượng sụp phương sai</strong>
            <div className="product-chip-list">
              <button
                type="button"
                className={`btn-quiet product-pill-btn ${emVarFloor === 0 && emPinOutlier ? 'active' : ''}`}
                onClick={() => {
                  setEmVarFloor(0);
                  setEmPinOutlier(true);
                }}
              >
                Thử làm hỏng: Sàn = 0 + đặt lên A2
              </button>
              <button
                type="button"
                className={`btn-quiet product-pill-btn ${emVarFloor > 0 ? 'active' : ''}`}
                onClick={() => {
                  setEmVarFloor(1e-3);
                  setEmPinOutlier(true);
                }}
              >
                <RotateCcw size={13} /> Bật sàn phương sai 1e-3
              </button>
            </div>
          </div>

          <div className="product-controls">
            <label className="product-control">
              <span>
                <span>Sàn phương sai (varFloor)</span>
                <strong>{emVarFloor === 0 ? '0 (tắt sàn)' : emVarFloor.toExponential(0)}</strong>
              </span>
              <select value={emVarFloor} onChange={(e) => setEmVarFloor(Number(e.target.value))}>
                <option value={0}>0 (không giới hạn dưới)</option>
                <option value={1e-3}>1e-3 (ổn định)</option>
                <option value={1e-2}>1e-2 (an toàn rộng)</option>
              </select>
            </label>
            <label className="product-toggle">
              <input
                type="checkbox"
                checked={emPinOutlier}
                onChange={(e) => setEmPinOutlier(e.target.checked)}
              />
              <span>Đặt tâm thành phần thứ 5 đúng vào khách đơn độc A2</span>
            </label>
          </div>

          {m.collapsed ? (
            <p className="product-alert fail">
              Cảnh báo sụp mô hình EM: Với sàn phương sai = 0 và thành phần thứ 5 bám riêng khách A2, phương sai co
              về <strong>{m.minVariance.toExponential(1)}</strong> nên log-likelihood thành <strong>NaN / ∞</strong> ở
              vòng {m.collapseIter}!
            </p>
          ) : (
            <p className="product-alert ok">
              EM ổn định qua <strong>{m.iterations} vòng</strong>: log-likelihood tăng đơn điệu từ{' '}
              {m.llHistory[0]?.toFixed(2)} lên <strong>{m.finalLl.toFixed(2)}</strong> (phương sai nhỏ nhất bị chặn ở{' '}
              {m.minVariance.toExponential(1)}).
            </p>
          )}

          <div className="product-grid">
            <SimpleLineSVG
              title={`Log-likelihood EM theo vòng (${m.iterations} vòng)`}
              values={m.llHistory}
              xLabels={m.llHistory.map((_, i) => `V${i + 1}`)}
              color={m.collapsed ? '#fb7185' : '#84e0a8'}
            />
            <div className="product-table-wrap">
              <table className="grad-table">
                <thead>
                  <tr>
                    <th>Khách</th>
                    <th>r₁</th>
                    <th>r₂</th>
                    <th>r₃</th>
                    <th>r₄</th>
                    <th>r₅ (lạ)</th>
                  </tr>
                </thead>
                <tbody>
                  {sampleRows.map((row) => {
                    const resp = m.responsibilities[row.idx] ?? [];
                    return (
                      <tr key={row.idx}>
                        <td>{row.label}</td>
                        {[0, 1, 2, 3, 4].map((c) => (
                          <td key={c}>{Number.isFinite(resp[c]) ? resp[c].toFixed(2) : 'NaN'}</td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ==================== FOCUS: m6-u4 (PCA & Eckart-Young) ==================== */
  const u4Data = useMemo(() => {
    if (focus !== 'm6-u4') return null;
    const pts = pcaStandardized ? zX : rawX;
    const pcaRes = fitPca(pts);
    const kmRef = runKmeansMulti(zX, 4, 10, 100).best;
    return { pcaRes, kmRef };
  }, [focus, pcaStandardized, zX, rawX]);

  if (focus === 'm6-u4' && u4Data) {
    const r0 = u4Data.pcaRes.explainedVarianceRatio[0] ?? 0;
    const r1 = u4Data.pcaRes.explainedVarianceRatio[1] ?? 0;
    const selectedRecon = u4Data.pcaRes.reconstructionTable[pcaRank - 1];

    return (
      <div className="product-shell">
        <div className="product-subbox">
          <div className="product-card-head">
            <strong>Bộ phận 4: PCA qua SVD &amp; Định lý Eckart–Young</strong>
            <div className="product-chip-list">
              <button
                type="button"
                className={`btn-quiet product-pill-btn ${!pcaStandardized ? 'active' : ''}`}
                onClick={() => setPcaStandardized(false)}
              >
                Thử làm hỏng: Tắt chuẩn hóa
              </button>
              <button
                type="button"
                className={`btn-quiet product-pill-btn ${pcaStandardized ? 'active' : ''}`}
                onClick={() => setPcaStandardized(true)}
              >
                <RotateCcw size={13} /> Bật chuẩn hóa z-score
              </button>
            </div>
          </div>

          <div className="product-controls">
            <label className="product-control">
              <span>
                <span>Số thành phần giữ lại r (Eckart–Young)</span>
                <strong>{pcaRank} / 4</strong>
              </span>
              <input
                type="range"
                min={1}
                max={4}
                step={1}
                value={pcaRank}
                onChange={(e) => setPcaRank(Number(e.target.value))}
              />
            </label>
          </div>

          {!pcaStandardized ? (
            <p className="product-alert fail">
              Cảnh báo mất thang đo trong PCA: Khi tắt chuẩn hóa, thành phần chính thứ nhất (PC1) nuốt tới{' '}
              <strong>{(r0 * 100).toFixed(1)}%</strong> phương sai và gần như chỉ trùng với cột chi tiêu (nghìn đ);
              bản đồ 2D bẹp thành một vệt dài làm các nhóm chồng lên nhau.
            </p>
          ) : (
            <p className="product-alert ok">
              Đã chuẩn hóa: PC1 giữ <strong>{(r0 * 100).toFixed(1)}%</strong> và PC2 giữ{' '}
              <strong>{(r1 * 100).toFixed(1)}%</strong> (tổng 2D = {((r0 + r1) * 100).toFixed(1)}%), 4 nhóm tách rõ.
              Giữ r = {pcaRank} thành phần có sai số tái tạo khớp tổng trị riêng bị bỏ (lệch{' '}
              {selectedRecon.relDiff.toExponential(1)}).
            </p>
          )}

          <div className="product-grid">
            <PcaScatterSVG
              title={`Bản đồ PCA 2D (${pcaStandardized ? 'đã chuẩn hóa' : 'thô — bẹp theo chi tiêu'})`}
              normalPts={u4Data.pcaRes.projections2d}
              labels={u4Data.kmRef.labels}
            />
            <div className="product-subbox">
              <strong>Tỷ lệ phương sai &amp; Sai số tái tạo Eckart–Young</strong>
              <div className="product-table-wrap">
                <table className="grad-table">
                  <thead>
                    <tr>
                      <th>Giữ r</th>
                      <th>Phương sai giữ</th>
                      <th>‖Xc − X̂r‖²</th>
                      <th>Σ σ² bị bỏ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {u4Data.pcaRes.reconstructionTable.map((row) => (
                      <tr key={row.r}>
                        <td>r = {row.r}</td>
                        <td>{(row.varianceKept * 100).toFixed(1)}%</td>
                        <td>{row.reconErrorSq.toFixed(2)}</td>
                        <td>{row.eckartYoungSum.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="product-table-wrap">
                <table className="grad-table">
                  <thead>
                    <tr>
                      <th>Đặc trưng</th>
                      <th>Trọng số PC1</th>
                      <th>Trọng số PC2</th>
                    </tr>
                  </thead>
                  <tbody>
                    {CUSTOMER_FEATURES.map((f, j) => (
                      <tr key={f}>
                        <td>{f}</td>
                        <td>{u4Data.pcaRes.components[0][j].toFixed(3)}</td>
                        <td>{u4Data.pcaRes.components[1][j].toFixed(3)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ==================== NO FOCUS: Bảng điều khiển Marketing hoàn chỉnh ==================== */
  const overviewData = useMemo(() => {
    const km = runKmeansMulti(zX, overviewK, 10, 100).best;
    const gmmRes = evaluateGmmAnomalies(zX, anomalyZX, overviewK, DEFAULT_M6_SEED, 1e-3);
    const activeLabels = overviewMethod === 'kmeans' ? km.labels : gmmRes.model.labels;
    const profiles = buildCustomerClusterProfiles(
      dataset.customers,
      activeLabels,
      overviewK,
      dataset.featureMeans,
    );
    const alerts = describeAnomalyAlert(dataset.anomalies, gmmRes);
    const pcaView = fitPca(zX);
    const anomProj = anomalyZX.map((z) => {
      const xc = z.map((v, j) => v - pcaView.mean[j]);
      return [
        xc.reduce((s, v, j) => s + v * pcaView.components[0][j], 0),
        xc.reduce((s, v, j) => s + v * pcaView.components[1][j], 0),
      ] as [number, number];
    });
    return { activeLabels, profiles, alerts, gmmRes, pcaView, anomProj, km };
  }, [zX, anomalyZX, overviewK, overviewMethod, dataset]);

  return (
    <div className="product-shell">
      <div className="product-subbox">
        <div className="product-controls">
          <label className="product-control">
            <span>
              <span>Số nhóm phân khúc (K)</span>
              <strong>{overviewK} nhóm</strong>
            </span>
            <input
              type="range"
              min={2}
              max={6}
              step={1}
              value={overviewK}
              onChange={(e) => setOverviewK(Number(e.target.value))}
            />
          </label>
          <label className="product-control">
            <span>
              <span>Phương pháp phân khúc</span>
            </span>
            <select
              value={overviewMethod}
              onChange={(e) => setOverviewMethod(e.target.value as 'kmeans' | 'gmm')}
            >
              <option value="kmeans">K-means (phân cụm cứng)</option>
              <option value="gmm">GMM (mô hình hỗn hợp Gaussian)</option>
            </select>
          </label>
        </div>

        <div className="product-grid">
          <PcaScatterSVG
            title={`Bản đồ PCA 2D: 90 khách (${overviewK} nhóm) & 3 điểm lạ A1, A2, A3`}
            normalPts={overviewData.pcaView.projections2d}
            labels={overviewData.activeLabels}
            anomalyPts={overviewData.anomProj}
            anomalyFlagged={overviewData.gmmRes.anomalyFlagged}
            anomalyCodes={['A1', 'A2', 'A3']}
          />

          <div className="product-subbox">
            <strong>Cảnh báo khách bất thường (dưới phân vị 5% mật độ GMM)</strong>
            <div className="product-step-list">
              {overviewData.alerts.map((a) => (
                <div
                  key={a.anomaly.code}
                  className={`product-step-item ${a.flagged ? 'warn' : ''}`}
                >
                  <div className="product-step-meta">
                    <strong>{a.anomaly.label}</strong>
                    <span className={`product-badge ${a.flagged ? 'wide' : 'narrow'}`}>
                      {a.flagged ? 'Cảnh báo bất thường' : 'Không bị gắn cờ'}
                    </span>
                  </div>
                  <span>{a.anomaly.description}</span>
                  <span className="product-stat-sub">
                    Log-mật độ: {a.logDensity.toFixed(2)} (ngưỡng {overviewData.gmmRes.threshold.toFixed(2)})
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="product-stats-grid">
        {overviewData.profiles.map((p) => (
          <div key={p.cluster} className="product-stat">
            <span className="product-stat-label" style={{ color: CLUSTER_COLORS[p.cluster % CLUSTER_COLORS.length] }}>
              Nhóm {p.cluster + 1} · {p.count} khách
            </span>
            <span className="product-stat-value" style={{ fontSize: '0.95rem' }}>
              {p.suggestedName}
            </span>
            <span className="product-stat-sub">
              {p.avgRaw[0].toFixed(1)} lượt · {p.avgRaw[1].toFixed(0)}k đ · {p.avgRaw[2].toFixed(0)} tuổi ·{' '}
              {p.avgRaw[3].toFixed(0)}p web
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
