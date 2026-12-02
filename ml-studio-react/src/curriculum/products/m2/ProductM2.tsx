import { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Chart } from '../../../components/Chart';
import type { PlotTrace } from '../../../types';
import { CATEGORY_NAMES, DEFAULT_M2_SEED, generateSalesDataset } from './salesData';
import {
  analyzeRevenueOls,
  bceNaive,
  bceStable,
  crossEntropyStable,
  fitLogisticModel,
  fitOrderCountComparison,
  fitSoftmaxModel,
  softmaxNaive,
  softmaxStable,
  sweepRegularization,
  type DayFeatureInput,
} from './salesEngine';

const fmt = (v: number, digits = 2) =>
  Number.isFinite(v) ? v.toFixed(digits) : 'NaN / ∞';

export function ProductM2({ focus }: { focus?: string }) {
  const [adSpend, setAdSpend] = useState(6.0);
  const [discount, setDiscount] = useState(10);
  const [isWeekend, setIsWeekend] = useState(false);
  const [isRainy, setIsRainy] = useState(false);

  // m2-u1 controls
  const [addDuplicateCol, setAddDuplicateCol] = useState(false);
  const [includeHoliday, setIncludeHoliday] = useState(true);

  // m2-u2 controls
  const [addNoiseFeatures, setAddNoiseFeatures] = useState(true);
  const [lambdaVal, setLambdaVal] = useState(2.0);

  // m2-u3 controls
  const [logitBoost, setLogitBoost] = useState(0);

  const dataset = useMemo(() => generateSalesDataset(DEFAULT_M2_SEED), []);
  const dayInput: DayFeatureInput = useMemo(
    () => ({
      adSpend,
      discount,
      isWeekend: isWeekend ? 1 : 0,
      isRainy: isRainy ? 1 : 0,
    }),
    [adSpend, discount, isWeekend, isRainy],
  );

  const olsAnalysis = useMemo(
    () =>
      analyzeRevenueOls(dataset.days, {
        includeHoliday,
        addDuplicateCol,
      }),
    [dataset.days, includeHoliday, addDuplicateCol],
  );

  const regSweep = useMemo(
    () =>
      sweepRegularization(dataset.days, {
        addNoiseFeatures,
        noiseCount: 30,
        selectedLambda: lambdaVal,
        seed: DEFAULT_M2_SEED,
      }),
    [dataset.days, addNoiseFeatures, lambdaVal],
  );

  const logisticModel = useMemo(
    () => fitLogisticModel(dataset.visitorEvents),
    [dataset.visitorEvents],
  );
  const softmaxModel = useMemo(
    () => fitSoftmaxModel(dataset.visitorEvents),
    [dataset.visitorEvents],
  );
  const orderComparison = useMemo(
    () => fitOrderCountComparison(dataset.days),
    [dataset.days],
  );

  const revPredRow = addDuplicateCol
    ? [1, adSpend, discount, dayInput.isWeekend, dayInput.isRainy, adSpend * 1000]
    : [1, adSpend, discount, dayInput.isWeekend, dayInput.isRainy];

  const predictedRevenue = olsAnalysis.svd.predict(revPredRow);
  const predictedBuyProb = logisticModel.predictProb(dayInput);
  const catProbs = softmaxModel.predictProbs(dayInput);
  const topCat = softmaxModel.topCategory(dayInput);
  const predictedOrders = orderComparison.predictPoisson(dayInput);
  const predictedOrdersOls = orderComparison.predictOls(dayInput);

  function resetAll() {
    setAdSpend(6.0);
    setDiscount(10);
    setIsWeekend(false);
    setIsRainy(false);
    setAddDuplicateCol(false);
    setIncludeHoliday(true);
    setAddNoiseFeatures(true);
    setLambdaVal(2.0);
    setLogitBoost(0);
  }

  const dayControls = (
    <div className="product-controls">
      <label className="product-control">
        <span>
          <span>Chi quảng cáo ngày tới (triệu đ)</span>
          <strong>{adSpend.toFixed(1)} triệu</strong>
        </span>
        <input
          type="range"
          min={0.5}
          max={14}
          step={0.5}
          value={adSpend}
          onChange={(e) => setAdSpend(Number(e.target.value))}
        />
      </label>
      <label className="product-control">
        <span>
          <span>Mức giảm giá (%)</span>
          <strong>{discount}%</strong>
        </span>
        <input
          type="range"
          min={0}
          max={25}
          step={5}
          value={discount}
          onChange={(e) => setDiscount(Number(e.target.value))}
        />
      </label>
      <div className="product-control">
        <span>
          <span>Ngữ cảnh ngày tới</span>
        </span>
        <div className="product-toggle-row">
          <label className="product-toggle">
            <input
              type="checkbox"
              checked={isWeekend}
              onChange={(e) => setIsWeekend(e.target.checked)}
            />
            <span>Cuối tuần</span>
          </label>
          <label className="product-toggle">
            <input
              type="checkbox"
              checked={isRainy}
              onChange={(e) => setIsRainy(e.target.checked)}
            />
            <span>Trời mưa</span>
          </label>
        </div>
      </div>
    </div>
  );

  // Overview 180-day chart
  const overviewTraces: PlotTrace[] = [
    {
      type: 'scatter',
      mode: 'lines',
      x: dataset.days.map((d) => d.dayIndex),
      y: dataset.days.map((d) => d.revenue),
      name: 'Doanh thu (triệu đ)',
      line: { color: '#42d3e5', width: 2 },
    },
    {
      type: 'scatter',
      mode: 'lines',
      x: dataset.days.map((d) => d.dayIndex),
      y: dataset.days.map((d) => d.orders),
      name: 'Số đơn thực tế',
      yaxis: 'y2',
      line: { color: '#84e0a8', width: 1.8 },
    },
  ];

  // m2-u1 charts
  const activeDays = includeHoliday
    ? dataset.days
    : dataset.days.filter((d) => !d.isSpecialHoliday);
  const adLineX = includeHoliday ? [0.5, 46] : [0.5, 13];
  const adLineY = adLineX.map((x) => {
    const base =
      olsAnalysis.svd.weights[0] +
      olsAnalysis.svd.weights[1] * x +
      olsAnalysis.svd.weights[2] * discount +
      olsAnalysis.svd.weights[3] * dayInput.isWeekend +
      olsAnalysis.svd.weights[4] * dayInput.isRainy +
      (addDuplicateCol ? olsAnalysis.svd.weights[5] * x * 1000 : 0);
    return base;
  });

  const u1ScatterTraces: PlotTrace[] = [
    {
      type: 'scatter',
      mode: 'markers',
      x: activeDays.map((d) => d.adSpend),
      y: activeDays.map((d) => d.revenue),
      name: 'Các ngày đã qua',
      marker: {
        color: activeDays.map((d) => (d.isSpecialHoliday ? '#fb7185' : '#42d3e5')),
        size: activeDays.map((d) => (d.isSpecialHoliday ? 13 : 7)),
      },
    },
    {
      type: 'scatter',
      mode: 'lines',
      x: adLineX,
      y: adLineY,
      name: 'Đường dự báo OLS (SVD)',
      line: { color: '#ffd173', width: 2.5 },
    },
  ];

  const u1LeverageTraces: PlotTrace[] = [
    {
      type: 'bar',
      x: activeDays.map((d) => d.dayIndex),
      y: olsAnalysis.svd.leverage,
      name: 'Leverage h_ii',
      marker: {
        color: activeDays.map((d) => (d.isSpecialHoliday ? '#fb7185' : '#42d3e5')),
      },
    },
    {
      type: 'scatter',
      mode: 'lines',
      x: [1, 180],
      y: [olsAnalysis.svd.leverageThreshold, olsAnalysis.svd.leverageThreshold],
      name: `Ngưỡng 2p/n = ${olsAnalysis.svd.leverageThreshold.toFixed(3)}`,
      line: { color: '#ffd173', dash: 'dash', width: 2 },
    },
  ];

  // m2-u2 chart
  const u2Traces: PlotTrace[] = [
    {
      type: 'scatter',
      mode: 'lines+markers',
      x: regSweep.points.map((pt) => pt.lambda),
      y: regSweep.points.map((pt) => pt.ridgeTrainMse),
      name: 'Ridge Train MSE',
      line: { color: '#42d3e5', dash: 'dot' },
    },
    {
      type: 'scatter',
      mode: 'lines+markers',
      x: regSweep.points.map((pt) => pt.lambda),
      y: regSweep.points.map((pt) => pt.ridgeTestMse),
      name: 'Ridge Test MSE',
      line: { color: '#84e0a8', width: 2.5 },
    },
    {
      type: 'scatter',
      mode: 'lines+markers',
      x: regSweep.points.map((pt) => pt.lambda),
      y: regSweep.points.map((pt) => pt.lassoTestMse),
      name: 'Lasso Test MSE',
      line: { color: '#ffd173', width: 2.5 },
    },
  ];

  // m2-u3 calculations
  const baseBuyLogit = logisticModel.predictLogit(dayInput);
  const boostedBuyLogit = baseBuyLogit + logitBoost;
  const naiveBceVal = bceNaive([boostedBuyLogit], [1]);
  const stableBceVal = bceStable([boostedBuyLogit], [1]);

  const baseCatLogits = softmaxModel.predictLogits(dayInput);
  const boostedCatLogits: [number, number, number] = [
    baseCatLogits[0] + logitBoost,
    baseCatLogits[1],
    baseCatLogits[2],
  ];
  const naiveSoftmaxVals = softmaxNaive(boostedCatLogits);
  const stableSoftmaxVals = softmaxStable(boostedCatLogits);
  const stableCeVal = crossEntropyStable(boostedCatLogits, 0);

  const u3CatTraces: PlotTrace[] = [
    {
      type: 'bar',
      x: [...CATEGORY_NAMES],
      y: catProbs.map((p) => +(p * 100).toFixed(1)),
      name: 'Xác suất chọn (%)',
      marker: { color: ['#42d3e5', '#84e0a8', '#ffd173'] },
    },
  ];

  // m2-u4 chart
  const u4Traces: PlotTrace[] = [
    {
      type: 'scatter',
      mode: 'markers',
      x: dataset.days.map((d) => d.adSpend),
      y: dataset.days.map((d) => d.orders),
      name: 'Số đơn thực tế',
      marker: { color: 'rgba(159, 178, 202, 0.55)', size: 6 },
    },
    {
      type: 'scatter',
      mode: 'markers',
      x: dataset.days.map((d) => d.adSpend),
      y: orderComparison.olsPreds,
      name: 'OLS (tuyến tính)',
      marker: { color: '#fb7185', size: 6 },
    },
    {
      type: 'scatter',
      mode: 'markers',
      x: dataset.days.map((d) => d.adSpend),
      y: orderComparison.poissonPreds,
      name: 'Poisson GLM (log link)',
      marker: { color: '#84e0a8', size: 6 },
    },
  ];

  const quietDayRow = orderComparison.negativeOlsDays[0];

  return (
    <div className="product-shell" data-testid="product-m2">
      <div className="product-card">
        <div className="product-card-head">
          <div>
            <span className="eyebrow">
              Dữ liệu bán hàng 180 ngày (giả lập tất định, seed = {DEFAULT_M2_SEED})
            </span>
            <h3>Bảng dự báo bán hàng ngày tới</h3>
          </div>
          <button
            type="button"
            className="btn-outline product-btn-sm"
            onClick={resetAll}
          >
            <RotateCcw size={13} /> Đặt lại mặc định
          </button>
        </div>

        {dayControls}

        {!focus && (
          <>
            <div className="product-m2-kpi-grid">
              <div className="product-stat">
                <span className="product-stat-label">Doanh thu dự báo</span>
                <strong className="product-stat-value">{fmt(predictedRevenue, 1)} triệu đ</strong>
                <span className="product-stat-sub">OLS (SVD trên ngày thường)</span>
              </div>
              <div className="product-stat">
                <span className="product-stat-label">Xác suất khách ghé mua</span>
                <strong className="product-stat-value">{(predictedBuyProb * 100).toFixed(1)}%</strong>
                <span className="product-stat-sub">Logistic Regression</span>
              </div>
              <div className="product-stat">
                <span className="product-stat-label">Nhóm hàng chọn nhiều nhất</span>
                <strong className="product-stat-value">{topCat.name}</strong>
                <span className="product-stat-sub">
                  {(topCat.prob * 100).toFixed(1)}% · Softmax 3 nhóm
                </span>
              </div>
              <div className="product-stat">
                <span className="product-stat-label">Số đơn dự kiến</span>
                <strong className="product-stat-value">{fmt(predictedOrders, 1)} đơn</strong>
                <span className="product-stat-sub">
                  Poisson GLM (OLS: {fmt(predictedOrdersOls, 1)})
                </span>
              </div>
            </div>

            <div className="product-chart-wrap">
              <Chart
                traces={overviewTraces}
                xTitle="Ngày (1–180)"
                yTitle="Doanh thu (triệu đ)"
                height={270}
                layout={{
                  yaxis2: {
                    title: { text: 'Số đơn' },
                    overlaying: 'y',
                    side: 'right',
                    gridcolor: 'transparent',
                  },
                }}
              />
            </div>
          </>
        )}
      </div>

      {focus === 'm2-u1' && (
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Mở nắp Lớp 1 · OLS, SVD &amp; Leverage</span>
              <h3>Đường dự báo doanh thu, đa cộng tuyến &amp; ngày lễ đặc biệt</h3>
            </div>
            <div className="product-toggle-row">
              <label className="product-toggle">
                <input
                  type="checkbox"
                  checked={addDuplicateCol}
                  onChange={(e) => setAddDuplicateCol(e.target.checked)}
                />
                <span>Thêm cột trùng lặp (chi QC nghìn đồng)</span>
              </label>
              <label className="product-toggle">
                <input
                  type="checkbox"
                  checked={includeHoliday}
                  onChange={(e) => setIncludeHoliday(e.target.checked)}
                />
                <span>Giữ ngày lễ đặc biệt (#90)</span>
              </label>
            </div>
          </div>

          {addDuplicateCol && (
            <p className="product-alert fail">
              Đã thêm cột chi quảng cáo đổi sang nghìn đồng (gấp đúng 1.000 lần cột cũ): số điều kiện của XᵀX vọt lên{' '}
              {Number.isFinite(olsAnalysis.normal.conditionNumber)
                ? olsAnalysis.normal.conditionNumber.toExponential(2)
                : '∞'}
              , phương trình chuẩn sụp đổ (|w|_max = {fmt(olsAnalysis.normal.maxAbsWeight, 1)}), trong khi SVD tự cắt giá trị kỳ dị gần 0 nên dự báo vẫn ổn định!
            </p>
          )}

          {!includeHoliday && (
            <p className="product-alert warn">
              Đã bỏ ngày lễ #90 (leverage cao nhất): hệ số chi quảng cáo đổi từ{' '}
              {fmt(olsAnalysis.adSlopeWithHoliday, 3)} sang {fmt(olsAnalysis.adSlopeWithoutHoliday, 3)} (chênh{' '}
              {(olsAnalysis.adSlopeRelativeChange * 100).toFixed(1)}%).
            </p>
          )}

          <div className="product-stats-grid">
            <div className="product-stat">
              <span className="product-stat-label">Hệ số chi QC (SVD)</span>
              <strong className="product-stat-value">{fmt(olsAnalysis.svd.weights[1], 3)}</strong>
              <span className="product-stat-sub">
                Chênh khi bỏ ngày #90: {(olsAnalysis.adSlopeRelativeChange * 100).toFixed(1)}%
              </span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Hạng ma trận (SVD)</span>
              <strong className="product-stat-value">
                {olsAnalysis.svd.rank} / {olsAnalysis.p}
              </strong>
              <span className="product-stat-sub">
                Leverage max: {fmt(olsAnalysis.svd.maxLeverageValue, 3)} (ngày #{olsAnalysis.holidayDayIndex})
              </span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Phương trình chuẩn</span>
              <strong className="product-stat-value">
                {olsAnalysis.normal.finite ? fmt(olsAnalysis.normal.maxAbsWeight, 2) : 'Lỗi suy biến (NaN)'}
              </strong>
              <span className="product-stat-sub">
                Dự báo SVD: {fmt(predictedRevenue, 2)} triệu đ
              </span>
            </div>
          </div>

          <div className="product-grid">
            <div className="product-chart-wrap">
              <Chart
                traces={u1ScatterTraces}
                xTitle="Chi quảng cáo (triệu đ)"
                yTitle="Doanh thu (triệu đ)"
                height={270}
              />
            </div>
            <div className="product-chart-wrap">
              <Chart
                traces={u1LeverageTraces}
                xTitle="Ngày (1–180)"
                yTitle="Leverage h_ii"
                height={270}
              />
            </div>
          </div>
        </div>
      )}

      {focus === 'm2-u2' && (
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Mở nắp Lớp 2 · Ridge (L2) &amp; Lasso (L1)</span>
              <h3>Chống học vẹt khi thêm nhiều đặc trưng nhiễu</h3>
            </div>
            <label className="product-toggle">
              <input
                type="checkbox"
                checked={addNoiseFeatures}
                onChange={(e) => setAddNoiseFeatures(e.target.checked)}
              />
              <span>Thêm 30 đặc trưng nhiễu</span>
            </label>
          </div>

          <div className="product-controls">
            <label className="product-control">
              <span>
                <span>Hệ số phạt điều chuẩn (λ) cho Lasso</span>
                <strong>λ = {lambdaVal.toFixed(2)}</strong>
              </span>
              <input
                type="range"
                min={0}
                max={6}
                step={0.25}
                value={lambdaVal}
                onChange={(e) => setLambdaVal(Number(e.target.value))}
              />
            </label>
          </div>

          {addNoiseFeatures && lambdaVal === 0 && (
            <p className="product-alert fail">
              Với 30 đặc trưng nhiễu và λ = 0 (không phạt): mô hình học thuộc nhiễu tập train, lỗi test Ridge tăng vọt lên{' '}
              {fmt(regSweep.zeroLambdaTestMse, 2)} (so với mức tối ưu {fmt(regSweep.bestRidgeTestMse, 2)} tại λ ={' '}
              {regSweep.bestRidgeLambda}).
            </p>
          )}

          <div className="product-stats-grid">
            <div className="product-stat">
              <span className="product-stat-label">Test MSE khi λ = 0</span>
              <strong className="product-stat-value">{fmt(regSweep.zeroLambdaTestMse, 2)}</strong>
              <span className="product-stat-sub">{regSweep.trainCount} train / {regSweep.testCount} test</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Test MSE Ridge tốt nhất</span>
              <strong className="product-stat-value">{fmt(regSweep.bestRidgeTestMse, 2)}</strong>
              <span className="product-stat-sub">Tại λ = {regSweep.bestRidgeLambda}</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Đặc trưng nhiễu Lasso đưa về 0</span>
              <strong className="product-stat-value">
                {regSweep.lassoAtSelected.zeroNoiseCount} / {regSweep.noiseCount}
              </strong>
              <span className="product-stat-sub">Tại λ = {lambdaVal.toFixed(2)}</span>
            </div>
          </div>

          <div className="product-chart-wrap">
            <Chart
              traces={u2Traces}
              xTitle="Hệ số phạt λ"
              yTitle="MSE"
              height={270}
            />
          </div>

          <div className="product-subbox">
            <strong>Đặc trưng Lasso giữ lại (trọng số ≠ 0)</strong>
            <div className="product-chip-list">
              {regSweep.lassoAtSelected.keptFeatures
                .filter((f) => Math.abs(f.weight) > 1e-6)
                .map((f) => (
                  <span className="product-chip kept" key={f.name}>
                    {f.name}: {fmt(f.weight, 2)}
                  </span>
                ))}
              {regSweep.lassoAtSelected.keptFeatures.every((f) => Math.abs(f.weight) <= 1e-6) && (
                <span className="product-chip zeroed">
                  λ quá lớn — mọi hệ số đã bị co về 0 (chỉ còn hệ số chặn).
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {focus === 'm2-u3' && (
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Mở nắp Lớp 3 · Logistic, Softmax &amp; Log-Sum-Exp</span>
              <h3>Xác suất khách mua, phân bố 3 nhóm hàng &amp; ổn định số</h3>
            </div>
          </div>

          <div className="product-controls">
            <label className="product-control">
              <span>
                <span>Đẩy điểm số logit lên cực lớn (+logit boost)</span>
                <strong>+{logitBoost}</strong>
              </span>
              <input
                type="range"
                min={0}
                max={800}
                step={50}
                value={logitBoost}
                onChange={(e) => setLogitBoost(Number(e.target.value))}
              />
            </label>
            <div className="product-control">
              <span>
                <span>Thử nhanh tràn số mũ e⁸⁰⁰</span>
              </span>
              <button
                type="button"
                className="btn-outline product-btn-sm"
                onClick={() => setLogitBoost(800)}
              >
                Đặt logit boost = +800
              </button>
            </div>
          </div>

          {(!Number.isFinite(naiveBceVal) || naiveSoftmaxVals.some((v) => !Number.isFinite(v))) && (
            <p className="product-alert fail">
              Tại logit +800: công thức ngây thơ e^z bị tràn số thực dấu phẩy động thành Infinity/NaN, trong khi Log-Sum-Exp trừ max(z) nên BCE = {fmt(stableBceVal, 4)} và tổng xác suất Softmax vẫn đúng 1.0000!
            </p>
          )}

          <div className="product-grid">
            <div className="product-subbox">
              <strong>So sánh cách tính Ngây thơ vs Ổn định số</strong>
              <div className="product-table-wrap">
                <table className="grad-table">
                  <thead>
                    <tr>
                      <th>Phép tính (với +{logitBoost})</th>
                      <th>Ngây thơ</th>
                      <th>Ổn định (Log-Sum-Exp)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>BCE (logit = {fmt(boostedBuyLogit, 1)})</td>
                      <td>{fmt(naiveBceVal, 4)}</td>
                      <td>
                        <strong>{fmt(stableBceVal, 4)}</strong>
                      </td>
                    </tr>
                    <tr>
                      <td>Softmax nhóm 1</td>
                      <td>{fmt(naiveSoftmaxVals[0], 4)}</td>
                      <td>
                        <strong>{fmt(stableSoftmaxVals[0], 4)}</strong>
                      </td>
                    </tr>
                    <tr>
                      <td>Tổng xác suất Softmax</td>
                      <td>{fmt(naiveSoftmaxVals.reduce((a, b) => a + b, 0), 4)}</td>
                      <td>
                        <strong>{fmt(stableSoftmaxVals.reduce((a, b) => a + b, 0), 4)}</strong>
                      </td>
                    </tr>
                    <tr>
                      <td>Cross-Entropy ổn định</td>
                      <td>—</td>
                      <td>{fmt(stableCeVal, 4)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="product-chart-wrap">
              <Chart
                traces={u3CatTraces}
                xTitle="Nhóm hàng"
                yTitle="Xác suất chọn (%)"
                height={250}
              />
            </div>
          </div>
        </div>
      )}

      {focus === 'm2-u4' && (
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Mở nắp Lớp 4 · Poisson GLM (Exponential Family)</span>
              <h3>Đếm số đơn mỗi ngày: Poisson GLM (link log) vs OLS</h3>
            </div>
            <button
              type="button"
              className="btn-outline product-btn-sm"
              onClick={() => {
                setAdSpend(0.5);
                setDiscount(0);
                setIsWeekend(false);
                setIsRainy(true);
              }}
            >
              Chọn ngày vắng trời mưa
            </button>
          </div>

          {predictedOrdersOls < 0 && (
            <p className="product-alert fail">
              Trong ngày vắng trời mưa này, OLS tuyến tính dự báo số đơn = {fmt(predictedOrdersOls, 2)} (âm — vô nghĩa với dữ liệu đếm!), còn Poisson GLM dùng hàm liên kết log luôn giữ dự báo dương = {fmt(predictedOrders, 2)} đơn.
            </p>
          )}

          <div className="product-stats-grid">
            <div className="product-stat">
              <span className="product-stat-label">Dự báo Poisson ngày đang chọn</span>
              <strong className="product-stat-value">{fmt(predictedOrders, 2)} đơn</strong>
              <span className="product-stat-sub">Luôn &gt; 0 nhờ exp(X w)</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Dự báo OLS ngày đang chọn</span>
              <strong className="product-stat-value">{fmt(predictedOrdersOls, 2)} đơn</strong>
              <span className="product-stat-sub">
                Nhỏ nhất trong 180 ngày: {fmt(orderComparison.minOlsPred, 2)}
              </span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Số ngày OLS dự báo âm</span>
              <strong className="product-stat-value">
                {orderComparison.negativeOlsDays.length} / 180 ngày
              </strong>
              <span className="product-stat-sub">
                Poisson nhỏ nhất: {fmt(orderComparison.minPoissonPred, 2)} đơn
              </span>
            </div>
          </div>

          <div className="product-grid">
            <div className="product-chart-wrap">
              <Chart
                traces={u4Traces}
                xTitle="Chi quảng cáo (triệu đ)"
                yTitle="Số đơn"
                height={270}
              />
            </div>

            <div className="product-subbox">
              <strong>Một số ngày vắng trời mưa nơi OLS dự báo âm</strong>
              <div className="product-table-wrap">
                <table className="grad-table">
                  <thead>
                    <tr>
                      <th>Ngày</th>
                      <th>Chi QC</th>
                      <th>Thật</th>
                      <th>OLS</th>
                      <th>Poisson</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(orderComparison.negativeOlsDays.length > 0
                      ? orderComparison.negativeOlsDays.slice(0, 6)
                      : quietDayRow
                        ? [quietDayRow]
                        : []
                    ).map((r) => (
                      <tr key={r.dayIndex}>
                        <td>#{r.dayIndex}</td>
                        <td>{r.adSpend}</td>
                        <td>{r.actual}</td>
                        <td style={{ color: '#fb7185' }}>
                          <strong>{fmt(r.olsPred, 2)}</strong>
                        </td>
                        <td style={{ color: '#84e0a8' }}>
                          <strong>{fmt(r.poissonPred, 2)}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
