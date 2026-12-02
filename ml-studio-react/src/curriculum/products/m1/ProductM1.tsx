import { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Chart } from '../../../components/Chart';
import { housing } from '../../../data';
import type { PlotTrace } from '../../../types';
import {
  DEFAULT_M1_SEED,
  bootstrapBiasVariance,
  estimateNoiseAndCoverage,
  evaluatePipelineSplit,
  findNearestHouses,
  fitPolynomialSweep,
  fitScaler,
  parseHousingRows,
  splitHousing,
  trainLinearGD,
  transformVector,
  type FeatureTriple,
} from './pricingEngine';

const fmt = (v: number, digits = 2) =>
  Number.isFinite(v) ? v.toFixed(digits) : 'NaN / ∞';

export function ProductM1({ focus }: { focus?: string }) {
  const [ageYears, setAgeYears] = useState(15);
  const [mrtDistanceM, setMrtDistanceM] = useState(450);
  const [stores, setStores] = useState(5);

  // m1-u1 controls
  const [standardized, setStandardized] = useState(true);
  const [learningRate, setLearningRate] = useState(0.05);

  // m1-u2 controls
  const [sigmaSamples, setSigmaSamples] = useState(248);
  const [nChecked, setNChecked] = useState(8);

  // m1-u3 controls
  const [polyDegree, setPolyDegree] = useState(4);

  // m1-u4 controls
  const [seed, setSeed] = useState(DEFAULT_M1_SEED);
  const [leakage, setLeakage] = useState(false);
  const [evaluateOnTrain, setEvaluateOnTrain] = useState(false);

  const records = useMemo(() => parseHousingRows(housing.rows), []);
  const split = useMemo(() => splitHousing(records, seed), [records, seed]);
  const trainOnlyScaler = useMemo(() => fitScaler(split.train), [split.train]);

  const query: FeatureTriple = useMemo(
    () => [ageYears, mrtDistanceM, stores],
    [ageYears, mrtDistanceM, stores],
  );

  // Baseline well-trained linear model (standardized train-only)
  const baseLinear = useMemo(
    () =>
      trainLinearGD(split.train, trainOnlyScaler, {
        lr: 0.05,
        steps: 150,
        standardized: true,
      }),
    [split.train, trainOnlyScaler],
  );

  // Focus m1-u1 GD model (can turn off standardization & change lr)
  const u1Gd = useMemo(
    () =>
      trainLinearGD(split.train, trainOnlyScaler, {
        lr: learningRate,
        steps: 120,
        standardized,
      }),
    [split.train, trainOnlyScaler, learningRate, standardized],
  );

  const u1Neighbors = useMemo(
    () =>
      findNearestHouses(query, split.train, trainOnlyScaler, {
        k: 3,
        standardized,
      }),
    [query, split.train, trainOnlyScaler, standardized],
  );

  const baseNeighbors = useMemo(
    () =>
      findNearestHouses(query, split.train, trainOnlyScaler, {
        k: 3,
        standardized: true,
      }),
    [query, split.train, trainOnlyScaler],
  );

  const noiseFull = useMemo(
    () =>
      estimateNoiseAndCoverage(split.train, split.test, baseLinear.predict, {
        sampleCount: split.train.length,
        nChecked,
      }),
    [split.train, split.test, baseLinear, nChecked],
  );

  const noiseCustom = useMemo(
    () =>
      estimateNoiseAndCoverage(split.train, split.test, baseLinear.predict, {
        sampleCount: sigmaSamples,
        nChecked,
      }),
    [split.train, split.test, baseLinear, sigmaSamples, nChecked],
  );

  const polySweep = useMemo(
    () => fitPolynomialSweep(split.train, split.test, { maxDegree: 15, maxTrainSamples: 120 }),
    [split.train, split.test],
  );

  const bvPoints = useMemo(
    () =>
      bootstrapBiasVariance(records, split.train, mrtDistanceM, {
        degrees: [1, 2, 3, 4, 5, 6, 8, 10],
        numBootstraps: 40,
        maxTrainSamples: 120,
        seed,
      }),
    [records, split.train, mrtDistanceM, seed],
  );

  const pipeline = useMemo(
    () =>
      evaluatePipelineSplit(records, {
        seed,
        leakage,
        evaluateOnTrain,
        lr: 0.05,
        steps: 150,
      }),
    [records, seed, leakage, evaluateOnTrain],
  );

  const predPrice = baseLinear.predict(query);
  const low95 = predPrice - noiseFull.halfWidth;
  const high95 = predPrice + noiseFull.halfWidth;
  const nearestDist = baseNeighbors[0]?.distance ?? 0;
  const reliabilityBadge =
    nearestDist < 0.7 && noiseFull.halfWidth < 21
      ? { cls: 'narrow', label: 'Độ tin cậy cao · gần vùng đã học' }
      : nearestDist < 1.8
        ? { cls: 'medium', label: 'Độ tin cậy vừa · khoảng dao động chuẩn' }
        : { cls: 'wide', label: 'Ít nhà tương tự · khoảng tin cậy rộng' };

  function resetControls() {
    setAgeYears(15);
    setMrtDistanceM(450);
    setStores(5);
    setStandardized(true);
    setLearningRate(0.05);
    setSigmaSamples(split.train.length);
    setNChecked(8);
    setPolyDegree(4);
    setSeed(DEFAULT_M1_SEED);
    setLeakage(false);
    setEvaluateOnTrain(false);
  }

  const inputSliders = (
    <div className="product-controls">
      <label className="product-control">
        <span>
          <span>Tuổi căn nhà (năm)</span>
          <strong>{ageYears} năm</strong>
        </span>
        <input
          type="range"
          min={0}
          max={44}
          step={1}
          value={ageYears}
          onChange={(e) => setAgeYears(Number(e.target.value))}
        />
      </label>
      <label className="product-control">
        <span>
          <span>Khoảng cách tới ga MRT (m)</span>
          <strong>{mrtDistanceM} m</strong>
        </span>
        <input
          type="range"
          min={25}
          max={6400}
          step={25}
          value={mrtDistanceM}
          onChange={(e) => setMrtDistanceM(Number(e.target.value))}
        />
      </label>
      <label className="product-control">
        <span>
          <span>Số cửa hàng tiện lợi gần nhà</span>
          <strong>{stores} cửa hàng</strong>
        </span>
        <input
          type="range"
          min={0}
          max={10}
          step={1}
          value={stores}
          onChange={(e) => setStores(Number(e.target.value))}
        />
      </label>
    </div>
  );

  // Charts per focus
  const u1LossTraces: PlotTrace[] = [
    {
      type: 'scatter',
      mode: 'lines',
      x: u1Gd.lossHistory.map((_, idx) => idx),
      y: u1Gd.lossHistory.map((v) => (Number.isFinite(v) ? Math.min(v, 1e6) : null)),
      name: standardized ? 'Loss MSE (đã chuẩn hóa)' : 'Loss MSE (chưa chuẩn hóa)',
      line: { color: u1Gd.diverged ? '#fb7185' : '#42d3e5', width: 2.5 },
    },
  ];

  const u2HistTraces: PlotTrace[] = [
    {
      type: 'bar',
      x: noiseCustom.bins.map((b) => b.center),
      y: noiseCustom.bins.map((b) => b.density),
      name: 'Phân phối phần dư thật',
      marker: { color: 'rgba(66, 211, 229, 0.55)' },
    },
    {
      type: 'scatter',
      mode: 'lines',
      x: noiseCustom.bins.map((b) => b.center),
      y: noiseCustom.bins.map((b) => b.gaussianPdf),
      name: `Gaussian MLE (σ = ${fmt(noiseCustom.sigma)})`,
      line: { color: '#ffd173', width: 2.5 },
    },
  ];

  const currentPoly = polySweep.entries.find((e) => e.degree === polyDegree) ?? polySweep.entries[3];
  const polyGridMrt = useMemo(() => {
    const xs: number[] = [];
    for (let m = 50; m <= 6000; m += 120) xs.push(m);
    return xs;
  }, []);

  const u3CurveTraces: PlotTrace[] = [
    {
      type: 'scatter',
      mode: 'markers',
      x: split.train.slice(0, 120).map((r) => r.mrtDistanceM),
      y: split.train.slice(0, 120).map((r) => r.price),
      name: '120 căn train',
      marker: { color: 'rgba(66, 211, 229, 0.55)', size: 7 },
    },
    {
      type: 'scatter',
      mode: 'lines',
      x: polyGridMrt,
      y: polyGridMrt.map((m) => {
        const y = currentPoly.predict(m);
        return Math.max(-100, Math.min(250, y));
      }),
      name: `Đa thức bậc ${polyDegree}`,
      line: { color: polyDegree >= 9 ? '#fb7185' : '#ffd173', width: 2.5 },
    },
    {
      type: 'scatter',
      mode: 'markers',
      x: [mrtDistanceM],
      y: [Math.max(-100, Math.min(250, currentPoly.predict(mrtDistanceM)))],
      name: 'Điểm em hỏi',
      marker: { color: '#f28db9', size: 12, symbol: 'star' },
    },
  ];

  const u3UcurveTraces: PlotTrace[] = [
    {
      type: 'scatter',
      mode: 'lines+markers',
      x: polySweep.entries.map((e) => e.degree),
      y: polySweep.entries.map((e) => e.trainMse),
      name: 'Lỗi Train (MSE)',
      line: { color: '#42d3e5', width: 2.5 },
    },
    {
      type: 'scatter',
      mode: 'lines+markers',
      x: polySweep.entries.map((e) => e.degree),
      y: polySweep.entries.map((e) => e.testMse),
      name: 'Lỗi Test (MSE)',
      line: { color: '#fb7185', width: 2.5 },
    },
  ];

  const u3BvTraces: PlotTrace[] = [
    {
      type: 'bar',
      x: bvPoints.map((p) => `Bậc ${p.degree}`),
      y: bvPoints.map((p) => p.biasSq),
      name: 'Bias²',
      marker: { color: '#42d3e5' },
    },
    {
      type: 'bar',
      x: bvPoints.map((p) => `Bậc ${p.degree}`),
      y: bvPoints.map((p) => p.variance),
      name: 'Variance',
      marker: { color: '#f28db9' },
    },
  ];

  const u4BarTraces: PlotTrace[] = [
    {
      type: 'bar',
      x: ['Train (248 căn)', 'Validation (82 căn)', 'Test (84 căn)', 'Số báo cáo'],
      y: [pipeline.trainMse, pipeline.valMse, pipeline.testMse, pipeline.reportedMse],
      marker: {
        color: ['#42d3e5', '#84e0a8', '#ffd173', evaluateOnTrain || leakage ? '#fb7185' : '#84e0a8'],
      },
      name: 'MSE theo tập dữ liệu',
    },
  ];

  const qStd = transformVector(query, trainOnlyScaler, true);
  const activeVec = transformVector(query, trainOnlyScaler, standardized);
  const polyPredAtQuery = currentPoly.predict(mrtDistanceM);

  return (
    <div className="product-shell" data-testid="product-m1">
      <div className="product-card">
        <div className="product-card-head">
          <div>
            <span className="eyebrow">
              Dữ liệu thật UCI Real Estate (414 giao dịch tại Tân Bắc, Đài Loan)
            </span>
            <h3>Định giá căn nhà cần tra cứu</h3>
          </div>
          <button
            type="button"
            className="btn-outline product-btn-sm"
            onClick={resetControls}
          >
            <RotateCcw size={13} /> Đặt lại mặc định
          </button>
        </div>

        {inputSliders}

        {!focus && (
          <>
            <div className="product-grid">
              <div className="product-hero-box">
                <span className="product-stat-label">
                  Đơn giá dự đoán (đơn vị: 10.000 Đài tệ / ping · 1 ping ≈ 3,3 m²)
                </span>
                <div className="product-hero-price">
                  {fmt(predPrice)} × 10.000 Đài tệ / ping
                </div>
                <div className="product-stat-sub">
                  Khoảng tin cậy 95% (ŷ ± 1,96σ):{' '}
                  <strong>
                    [{fmt(low95)} ; {fmt(high95)}]
                  </strong>{' '}
                  (±{fmt(noiseFull.halfWidth)})
                </div>
                <div>
                  <span className={`product-badge ${reliabilityBadge.cls}`}>
                    {reliabilityBadge.label}
                  </span>
                </div>
              </div>

              <div className="product-stats-grid">
                <div className="product-stat">
                  <span className="product-stat-label">Độ nhiễu giá σ (MLE)</span>
                  <strong className="product-stat-value">{fmt(noiseFull.sigma)}</strong>
                  <span className="product-stat-sub">Đo trên 248 căn train</span>
                </div>
                <div className="product-stat">
                  <span className="product-stat-label">Tỷ lệ phủ 95% trên Test</span>
                  <strong className="product-stat-value">
                    {(noiseFull.testCoverage * 100).toFixed(1)}%
                  </strong>
                  <span className="product-stat-sub">
                    {noiseFull.testCoveredCount}/{noiseFull.testTotal} căn lọt khoảng
                  </span>
                </div>
              </div>
            </div>

            <div className="product-subbox">
              <strong>3 căn nhà giống nhất trong tập huấn luyện thật</strong>
              <div className="product-table-wrap">
                <table className="grad-table">
                  <thead>
                    <tr>
                      <th>Mã căn</th>
                      <th>Tuổi (năm)</th>
                      <th>Cách MRT (m)</th>
                      <th>Cửa hàng</th>
                      <th>Giá thật (10k NTD/ping)</th>
                      <th>Khoảng cách Z-score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {baseNeighbors.map((n) => (
                      <tr key={n.record.id}>
                        <td>#{n.record.id}</td>
                        <td>{n.record.ageYears}</td>
                        <td>{Math.round(n.record.mrtDistanceM)}</td>
                        <td>{n.record.stores}</td>
                        <td>
                          <strong>{n.record.price}</strong>
                        </td>
                        <td>{fmt(n.distance, 3)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>

      {focus === 'm1-u1' && (
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Mở nắp Lớp 1 · Vector đặc trưng &amp; Gradient Descent</span>
              <h3>Biến căn nhà thành vector &amp; so sánh khoảng cách</h3>
            </div>
            <div className="product-toggle-row">
              <label className="product-toggle">
                <input
                  type="checkbox"
                  checked={standardized}
                  onChange={(e) => setStandardized(e.target.checked)}
                />
                <span>Chuẩn hóa Z-score (tắt để thử làm hỏng)</span>
              </label>
            </div>
          </div>

          <div className="product-controls">
            <label className="product-control">
              <span>
                <span>Tốc độ học Gradient Descent (α)</span>
                <strong>{learningRate.toFixed(3)}</strong>
              </span>
              <input
                type="range"
                min={0.001}
                max={0.08}
                step={0.001}
                value={learningRate}
                onChange={(e) => setLearningRate(Number(e.target.value))}
              />
            </label>
            <div className="product-control">
              <span>
                <span>Thử nhanh hiện tượng phân kỳ</span>
              </span>
              <button
                type="button"
                className="btn-outline product-btn-sm"
                onClick={() => {
                  setStandardized(false);
                  setLearningRate(0.001);
                }}
              >
                Tắt chuẩn hóa + đặt α = 0.001
              </button>
            </div>
          </div>

          {!standardized && (
            <p className="product-alert fail">
              Đã tắt chuẩn hóa Z-score: cột khoảng cách MRT (hàng trăm–nghìn mét) lấn át hoàn toàn tuổi nhà và số cửa hàng.
              {u1Gd.diverged
                ? ' Gradient Descent bị bùng nổ thành NaN / Infinity ngay những bước đầu!'
                : ''}
            </p>
          )}

          <div className="product-m1-vector-row">
            <div className="product-stat">
              <span className="product-stat-label">Vector thô x</span>
              <strong className="product-stat-value">
                [{ageYears}, {mrtDistanceM}, {stores}]
              </strong>
              <span className="product-stat-sub">Khác hẳn đơn vị đo</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Vector đang dùng</span>
              <strong className="product-stat-value">
                [{activeVec.map((v) => fmt(v, 2)).join(', ')}]
              </strong>
              <span className="product-stat-sub">
                Z-score chuẩn: [{qStd.map((v) => fmt(v, 2)).join(', ')}]
              </span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Loss MSE cuối (120 bước)</span>
              <strong className="product-stat-value">
                {u1Gd.diverged ? 'Phân kỳ (∞ / NaN)' : fmt(u1Gd.finalLoss)}
              </strong>
              <span className="product-stat-sub">
                Dự đoán: {u1Gd.diverged ? 'Không hợp lệ' : `${fmt(u1Gd.predict(query))} (10k NTD/ping)`}
              </span>
            </div>
          </div>

          <div className="product-grid">
            <div className="product-subbox">
              <strong>3 căn giống nhất &amp; tỷ lệ đóng góp vào khoảng cách²</strong>
              <div className="product-table-wrap">
                <table className="grad-table">
                  <thead>
                    <tr>
                      <th>Mã</th>
                      <th>Tuổi / MRT / CH</th>
                      <th>Giá</th>
                      <th>Đóng góp Tuổi</th>
                      <th>Đóng góp MRT</th>
                      <th>Đóng góp CH</th>
                    </tr>
                  </thead>
                  <tbody>
                    {u1Neighbors.map((n) => (
                      <tr key={n.record.id}>
                        <td>#{n.record.id}</td>
                        <td>
                          {n.record.ageYears} / {Math.round(n.record.mrtDistanceM)}m / {n.record.stores}
                        </td>
                        <td>{n.record.price}</td>
                        <td>{(n.ageShare * 100).toFixed(1)}%</td>
                        <td>
                          <strong>{(n.mrtShare * 100).toFixed(1)}%</strong>
                        </td>
                        <td>{(n.storesShare * 100).toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="product-chart-wrap">
              <Chart
                traces={u1LossTraces}
                xTitle="Bước lặp Gradient Descent"
                yTitle="MSE trên tập train"
                height={270}
              />
            </div>
          </div>
        </div>
      )}

      {focus === 'm1-u2' && (
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Mở nắp Lớp 2 · Gaussian MLE &amp; Beta–Binomial</span>
              <h3>Ước lượng độ nhiễu giá σ và kiểm chứng tỷ lệ phủ 95%</h3>
            </div>
          </div>

          <div className="product-controls">
            <label className="product-control">
              <span>
                <span>Số căn train dùng để ước lượng σ (kéo xuống để làm nhiễu)</span>
                <strong>
                  {sigmaSamples} / {split.train.length} căn
                </strong>
              </span>
              <input
                type="range"
                min={5}
                max={split.train.length}
                step={1}
                value={sigmaSamples}
                onChange={(e) => setSigmaSamples(Number(e.target.value))}
              />
            </label>
            <label className="product-control">
              <span>
                <span>Số căn test đã kiểm cho Beta–Binomial</span>
                <strong>
                  {nChecked} / {split.test.length} căn
                </strong>
              </span>
              <input
                type="range"
                min={3}
                max={split.test.length}
                step={1}
                value={nChecked}
                onChange={(e) => setNChecked(Number(e.target.value))}
              />
            </label>
          </div>

          {sigmaSamples < 25 && (
            <p className="product-alert warn">
              Chỉ dùng {sigmaSamples} căn để ước lượng σ: giá trị σ = {fmt(noiseCustom.sigma)} (so với bản đủ 248 căn:{' '}
              {fmt(noiseFull.sigma)}) làm bề rộng khoảng tin cậy dao động mạnh và tỷ lệ phủ test thành{' '}
              {(noiseCustom.testCoverage * 100).toFixed(1)}%.
            </p>
          )}

          <div className="product-stats-grid">
            <div className="product-stat">
              <span className="product-stat-label">Độ nhiễu σ (MLE)</span>
              <strong className="product-stat-value">{fmt(noiseCustom.sigma)}</strong>
              <span className="product-stat-sub">Bản đủ 248 căn: {fmt(noiseFull.sigma)}</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Bề rộng khoảng 95% (±1,96σ)</span>
              <strong className="product-stat-value">±{fmt(noiseCustom.halfWidth)}</strong>
              <span className="product-stat-sub">
                [{fmt(predPrice - noiseCustom.halfWidth)} ; {fmt(predPrice + noiseCustom.halfWidth)}]
              </span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Tỷ lệ phủ trên toàn bộ Test</span>
              <strong className="product-stat-value">
                {(noiseCustom.testCoverage * 100).toFixed(1)}%
              </strong>
              <span className="product-stat-sub">
                {noiseCustom.testCoveredCount}/{noiseCustom.testTotal} căn (kỳ vọng ~95%)
              </span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Beta–Binomial ({nChecked} căn đầu)</span>
              <strong className="product-stat-value">
                MLE {(noiseCustom.betaBinomial.mle * 100).toFixed(1)}% · MAP{' '}
                {(noiseCustom.betaBinomial.map * 100).toFixed(1)}%
              </strong>
              <span className="product-stat-sub">
                {noiseCustom.betaBinomial.hits}/{nChecked} trúng · Prior Beta(10, 2)
              </span>
            </div>
          </div>

          <div className="product-chart-wrap">
            <Chart
              traces={u2HistTraces}
              xTitle="Phần dư y − ŷ (10.000 Đài tệ / ping)"
              yTitle="Mật độ xác suất"
              height={280}
            />
          </div>
        </div>
      )}

      {focus === 'm1-u3' && (
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Mở nắp Lớp 3 · Đường cong chữ U &amp; Bias–Variance</span>
              <h3>Độ phức tạp đa thức theo khoảng cách MRT</h3>
            </div>
          </div>

          <div className="product-controls">
            <label className="product-control">
              <span>
                <span>Bậc đa thức của mô hình</span>
                <strong>Bậc {polyDegree}</strong>
              </span>
              <input
                type="range"
                min={1}
                max={15}
                step={1}
                value={polyDegree}
                onChange={(e) => setPolyDegree(Number(e.target.value))}
              />
            </label>
          </div>

          {polyDegree >= 9 && (
            <p className="product-alert fail">
              Đa thức bậc {polyDegree} đang học vẹt nhiễu trên 120 căn train: lỗi train giảm xuống{' '}
              {fmt(currentPoly.trainMse)}, nhưng lỗi test vọt lên {fmt(currentPoly.testMse)} và dự đoán tại{' '}
              {mrtDistanceM}m trở nên bất ổn ({fmt(polyPredAtQuery)}).
            </p>
          )}

          <div className="product-stats-grid">
            <div className="product-stat">
              <span className="product-stat-label">Dự đoán đa thức bậc {polyDegree}</span>
              <strong className="product-stat-value">{fmt(polyPredAtQuery)}</strong>
              <span className="product-stat-sub">10.000 Đài tệ / ping tại {mrtDistanceM}m</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">MSE Train (120 căn)</span>
              <strong className="product-stat-value">{fmt(currentPoly.trainMse)}</strong>
              <span className="product-stat-sub">Giảm đều khi bậc tăng</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">MSE Test (84 căn)</span>
              <strong className="product-stat-value">{fmt(currentPoly.testMse)}</strong>
              <span className="product-stat-sub">
                Thấp nhất tại bậc {polySweep.bestDegree} ({fmt(polySweep.minTestMse)})
              </span>
            </div>
          </div>

          <div className="product-grid">
            <div className="product-chart-wrap">
              <Chart
                traces={u3CurveTraces}
                xTitle="Khoảng cách tới MRT (m)"
                yTitle="Đơn giá (10k NTD/ping)"
                height={270}
              />
            </div>
            <div className="product-chart-wrap">
              <Chart
                traces={u3UcurveTraces}
                xTitle="Bậc đa thức"
                yTitle="MSE (thang log)"
                height={270}
                layout={{ yaxis: { type: 'log' } }}
              />
            </div>
          </div>

          <div className="product-chart-wrap">
            <Chart
              traces={u3BvTraces}
              xTitle={`Phân rã Bias² & Variance bằng 40 bootstrap tại MRT = ${mrtDistanceM}m`}
              yTitle="Giá trị kỳ vọng"
              height={240}
              layout={{ barmode: 'group', yaxis: { type: 'log' } }}
            />
          </div>
        </div>
      )}

      {focus === 'm1-u4' && (
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Mở nắp Lớp 4 · Chia tập theo Seed &amp; Chống rò rỉ dữ liệu</span>
              <h3>Kiểm tra tổng quát hóa: 60% Train · 20% Validation · 20% Test</h3>
            </div>
          </div>

          <div className="product-controls">
            <label className="product-control">
              <span>
                <span>Seed chia dữ liệu ngẫu nhiên tái lập</span>
                <strong>Seed {seed}</strong>
              </span>
              <select value={seed} onChange={(e) => setSeed(Number(e.target.value))}>
                <option value={27}>Seed 27 (mặc định)</option>
                <option value={42}>Seed 42</option>
                <option value={7}>Seed 7</option>
                <option value={1}>Seed 1</option>
                <option value={2024}>Seed 2024</option>
              </select>
            </label>
            <div className="product-control">
              <span>
                <span>Thí nghiệm phá quy trình đánh giá</span>
              </span>
              <div className="product-toggle-row">
                <label className="product-toggle">
                  <input
                    type="checkbox"
                    checked={leakage}
                    onChange={(e) => setLeakage(e.target.checked)}
                  />
                  <span>Rò rỉ dữ liệu (chuẩn hóa cả 414 căn)</span>
                </label>
                <label className="product-toggle">
                  <input
                    type="checkbox"
                    checked={evaluateOnTrain}
                    onChange={(e) => setEvaluateOnTrain(e.target.checked)}
                  />
                  <span>Chấm điểm trên tập train</span>
                </label>
              </div>
            </div>
          </div>

          {(leakage || evaluateOnTrain) && (
            <p className="product-alert warn">
              {evaluateOnTrain
                ? `Đang chấm trên tập train: MSE báo cáo tụt xuống ${fmt(pipeline.reportedMse)} (thấp hơn hẳn MSE trên tập test ${fmt(pipeline.testMse)}) — kết quả đẹp giả tạo vì mô hình tự thi bài đã học!`
                : 'Đang bật rò rỉ dữ liệu: trung bình và độ lệch chuẩn của scaler đã nhìn lén thông tin của Validation và Test trước khi chia tập.'}
            </p>
          )}

          <div className="product-stats-grid">
            <div className="product-stat">
              <span className="product-stat-label">Kích thước chia (60/20/20)</span>
              <strong className="product-stat-value">
                {pipeline.trainCount} / {pipeline.valCount} / {pipeline.testCount}
              </strong>
              <span className="product-stat-sub">Tổng 414 căn rời nhau</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">MSE báo cáo hiện tại</span>
              <strong className="product-stat-value">{fmt(pipeline.reportedMse)}</strong>
              <span className="product-stat-sub">MAE: {fmt(pipeline.reportedMae)}</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">MSE Test thật (giữ kín)</span>
              <strong className="product-stat-value">{fmt(pipeline.testMse)}</strong>
              <span className="product-stat-sub">Val MSE: {fmt(pipeline.valMse)}</span>
            </div>
          </div>

          <div className="product-grid">
            <div className="product-subbox">
              <strong>Tham số chuẩn hóa: chỉ trên Train vs đang áp dụng</strong>
              <div className="product-table-wrap">
                <table className="grad-table">
                  <thead>
                    <tr>
                      <th>Đặc trưng</th>
                      <th>μ / σ (chỉ Train)</th>
                      <th>μ / σ (đang dùng)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {['Tuổi nhà', 'Khoảng cách MRT', 'Số cửa hàng'].map((label, idx) => (
                      <tr key={label}>
                        <td>{label}</td>
                        <td>
                          {fmt(pipeline.trainOnlyScaler.mu[idx], 2)} /{' '}
                          {fmt(pipeline.trainOnlyScaler.sd[idx], 2)}
                        </td>
                        <td>
                          <strong>
                            {fmt(pipeline.activeScaler.mu[idx], 2)} /{' '}
                            {fmt(pipeline.activeScaler.sd[idx], 2)}
                          </strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="product-chart-wrap">
              <Chart
                traces={u4BarTraces}
                xTitle="Tập dữ liệu"
                yTitle="MSE"
                height={250}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
