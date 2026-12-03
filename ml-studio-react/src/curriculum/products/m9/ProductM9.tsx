import { useMemo, useState } from 'react';
import {
  KEYWORD_NAMES,
  TOPIC_COLORS,
  TOPIC_NAMES,
  buildPaperGraph,
  shuffled,
} from './paperGraph';
import {
  DEFAULT_M9_SEED,
  buildNormalizedLaplacian,
  checkPermutationEquivariance,
  computeGraphLayout,
  computeMaskedAttention,
  dirichletEnergy,
  evaluateLinkPrediction,
  evaluateNoiseSweep,
  jacobiEigenSymmetric,
  oneHotLabels,
  propagateFeatures,
  recommendCitationsForNode,
  spectralClustering3,
  trainGcn2Layer,
} from './graphEngine';

function fmtNum(v: number, digits = 3): string {
  if (!Number.isFinite(v)) return '∞';
  if (Math.abs(v) >= 10000) return v.toExponential(2);
  return v.toFixed(digits);
}

function fmtPct(v: number, digits = 1): string {
  return `${(v * 100).toFixed(digits)}%`;
}

function PaperGraphSVG({
  nodes,
  edges,
  extraEdges = [],
  layout,
  nodeColors,
  selectedId,
  onSelect,
  caption,
}: {
  nodes: ReturnType<typeof buildPaperGraph>['nodes'];
  edges: readonly [number, number][];
  extraEdges?: readonly [number, number][];
  layout: readonly { x: number; y: number }[];
  nodeColors: readonly string[];
  selectedId: number;
  onSelect: (id: number) => void;
  caption: string;
}) {
  const W = 640;
  const H = 380;
  return (
    <div className="product-chart-wrap">
      <div className="product-card-head" style={{ padding: '4px 6px' }}>
        <span className="product-stat-label">{caption}</span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="product-m9-svg"
        role="img"
        aria-label="Đồ thị trích dẫn 60 bài báo"
      >
        <rect
          x={6}
          y={6}
          width={W - 12}
          height={H - 12}
          rx={10}
          fill="rgba(7, 14, 26, 0.72)"
          stroke="rgba(255,255,255,0.08)"
        />
        {edges.map(([u, v], idx) => {
          const isAdj = u === selectedId || v === selectedId;
          return (
            <line
              key={`e-${idx}`}
              x1={layout[u].x}
              y1={layout[u].y}
              x2={layout[v].x}
              y2={layout[v].y}
              stroke={isAdj ? 'rgba(255, 255, 255, 0.75)' : 'rgba(148, 163, 184, 0.25)'}
              strokeWidth={isAdj ? 1.8 : 1}
            />
          );
        })}
        {extraEdges.map(([u, v], idx) => (
          <line
            key={`n-${idx}`}
            x1={layout[u].x}
            y1={layout[u].y}
            x2={layout[v].x}
            y2={layout[v].y}
            stroke="rgba(251, 113, 133, 0.55)"
            strokeWidth={1.1}
            strokeDasharray="4 3"
          />
        ))}
        {nodes.map((node, i) => {
          const pt = layout[i];
          const isSel = i === selectedId;
          const r = node.labeled ? 9.5 : 7;
          return (
            <g
              key={node.id}
              onClick={() => onSelect(i)}
              style={{ cursor: 'pointer' }}
            >
              {isSel && (
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={r + 5}
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth={2}
                />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={r}
                fill={nodeColors[i]}
                fillOpacity={0.92}
                stroke={node.labeled ? '#ffffff' : '#0b1322'}
                strokeWidth={node.labeled ? 2.4 : 1.2}
              />
              {(node.labeled || isSel || node.degree === 0) && (
                <text
                  x={pt.x}
                  y={pt.y - r - 4}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight={isSel || node.labeled ? '700' : '500'}
                  fill="#e2e8f0"
                >
                  {node.degree === 0 ? `#${i} (cô lập)` : `#${i}`}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <div className="product-toggle-row" style={{ padding: '4px 6px', fontSize: 12 }}>
        {TOPIC_NAMES.map((name, t) => (
          <span key={name} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <i
              style={{
                width: 10,
                height: 10,
                borderRadius: '50%',
                background: TOPIC_COLORS[t],
                display: 'inline-block',
              }}
            />
            {name}
          </span>
        ))}
        <span style={{ color: 'var(--text-3)' }}>· Viền trắng = 6 bài đã biết nhãn</span>
      </div>
    </div>
  );
}

function SpectrumSvg({ values }: { values: readonly number[] }) {
  const W = 440;
  const H = 180;
  const pad = { l: 38, r: 16, t: 14, b: 28 };
  const pw = W - pad.l - pad.r;
  const ph = H - pad.t - pad.b;
  const maxV = Math.max(2, ...values);
  return (
    <div className="product-chart-wrap">
      <div className="product-card-head" style={{ padding: '4px 6px' }}>
        <span className="product-stat-label">
          Phổ 60 trị riêng Laplacian chuẩn hóa λ₀ ≤ λ₁ ≤ … ≤ λ₅₉ (nằm trong [0, 2])
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="product-m9-svg" role="img" aria-label="Phổ trị riêng Laplacian">
        <rect x={pad.l} y={pad.t} width={pw} height={ph} fill="rgba(7,14,26,0.6)" stroke="rgba(255,255,255,0.08)" />
        {[0, 0.5, 1, 1.5, 2].map((tick) => {
          const y = pad.t + (1 - tick / maxV) * ph;
          return (
            <g key={tick}>
              <line x1={pad.l} x2={W - pad.r} y1={y} y2={y} stroke="rgba(255,255,255,0.08)" />
              <text x={pad.l - 5} y={y + 3} textAnchor="end" fontSize="9.5" fill="#94a3b8">
                {tick.toFixed(1)}
              </text>
            </g>
          );
        })}
        {values.map((v, idx) => {
          const x = pad.l + (idx / Math.max(1, values.length - 1)) * pw;
          const y = pad.t + (1 - v / maxV) * ph;
          const color = idx < 3 ? '#ffd173' : '#42d3e5';
          return <circle key={idx} cx={x} cy={y} r={idx < 3 ? 3.5 : 2.3} fill={color} />;
        })}
        <text x={pad.l + pw / 2} y={H - 6} textAnchor="middle" fontSize="10" fill="#94a3b8">
          Chỉ số trị riêng (vàng: 3 trị riêng nhỏ nhất = {values.slice(0, 3).map((v) => v.toFixed(3)).join(', ')})
        </text>
      </svg>
    </div>
  );
}

function RocCurveSvg({
  rocHonest,
  rocLeaky,
  aucHonest,
  aucLeaky,
  showLeaky,
}: {
  rocHonest: readonly { fpr: number; tpr: number }[];
  rocLeaky: readonly { fpr: number; tpr: number }[];
  aucHonest: number;
  aucLeaky: number;
  showLeaky: boolean;
}) {
  const W = 400;
  const H = 220;
  const pad = { l: 38, r: 16, t: 14, b: 30 };
  const pw = W - pad.l - pad.r;
  const ph = H - pad.t - pad.b;
  const toPts = (pts: readonly { fpr: number; tpr: number }[]) =>
    pts.map((p) => `${pad.l + p.fpr * pw},${pad.t + (1 - p.tpr) * ph}`).join(' ');

  return (
    <div className="product-chart-wrap">
      <div className="product-card-head" style={{ padding: '4px 6px' }}>
        <span className="product-stat-label">
          Đường ROC gợi ý trích dẫn (AUC trung thực {aucHonest.toFixed(3)}
          {showLeaky ? ` · Rò rỉ ${aucLeaky.toFixed(3)}` : ''})
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="product-m9-svg" role="img" aria-label="Đường ROC dự đoán liên kết">
        <rect x={pad.l} y={pad.t} width={pw} height={ph} fill="rgba(7,14,26,0.6)" stroke="rgba(255,255,255,0.08)" />
        <line
          x1={pad.l}
          y1={pad.t + ph}
          x2={pad.l + pw}
          y2={pad.t}
          stroke="rgba(148,163,184,0.4)"
          strokeDasharray="4 4"
        />
        <polyline fill="none" stroke="#42d3e5" strokeWidth={2.4} points={toPts(rocHonest)} />
        {showLeaky && (
          <polyline
            fill="none"
            stroke="#fb7185"
            strokeWidth={2.2}
            strokeDasharray="5 3"
            points={toPts(rocLeaky)}
          />
        )}
        <text x={pad.l + pw / 2} y={H - 7} textAnchor="middle" fontSize="10" fill="#94a3b8">
          FPR (Báo nhầm liên kết)
        </text>
        <text
          x={12}
          y={pad.t + ph / 2}
          textAnchor="middle"
          fontSize="10"
          fill="#94a3b8"
          transform={`rotate(-90 12 ${pad.t + ph / 2})`}
        >
          TPR
        </text>
      </svg>
    </div>
  );
}

export function ProductM9({ focus }: { focus?: string }) {
  const graph = useMemo(() => buildPaperGraph(), []);
  const [selectedId, setSelectedId] = useState<number>(15); // "Chú thích ảnh tự động" (bài gây hiểu nhầm)
  const [seed] = useState<number>(DEFAULT_M9_SEED);

  // u1 controls
  const [u1ColorMode, setU1ColorMode] = useState<'spectral' | 'fiedler'>('spectral');
  const [u1Unnormalized, setU1Unnormalized] = useState<boolean>(false);
  const [u1Layers, setU1Layers] = useState<number>(4);

  // u2 controls
  const [u2Layers, setU2Layers] = useState<number>(2);
  const [u2Method, setU2Method] = useState<'gcn_renorm' | 'mean'>('gcn_renorm');
  const [u2PermSeed, setU2PermSeed] = useState<number>(17);

  // u3 controls
  const [u3NoiseCount, setU3NoiseCount] = useState<number>(0);
  const [u3Masked, setU3Masked] = useState<boolean>(true);

  // u4 controls
  const [u4Leaky, setU4Leaky] = useState<boolean>(false);
  const [u4EvalOnLabeled, setU4EvalOnLabeled] = useState<boolean>(false);

  // Base spectral decomposition & layout (15 ms, luôn cần cho bản đồ đồ thị)
  const eig = useMemo(() => {
    const L = buildNormalizedLaplacian(graph.nodes.length, graph.edges);
    return jacobiEigenSymmetric(L);
  }, [graph]);

  const layout = useMemo(() => computeGraphLayout(eig, graph.edges), [eig, graph.edges]);

  // Overview / shared GCN & Link Prediction
  const baseGcn = useMemo(
    () => trainGcn2Layer(graph.X, graph.edges, graph.labeledMask, graph.topics, { seed, useGraph: true }),
    [graph, seed],
  );
  const baseMlp = useMemo(() => {
    if (focus && focus !== 'm9-u3') return null;
    return trainGcn2Layer(graph.X, graph.edges, graph.labeledMask, graph.topics, { seed, useGraph: false });
  }, [focus, graph, seed]);

  const linkEval = useMemo(() => {
    if (focus && focus !== 'm9-u4') return null;
    return evaluateLinkPrediction(graph.X, graph.edges, { splitSeed: 4, testRatio: 0.15 });
  }, [focus, graph]);

  const baseAttn = useMemo(() => {
    if (focus && focus !== 'm9-u3') return null;
    return computeMaskedAttention(graph.X, graph.edges, graph.topics, { tau: 0.2, masked: true });
  }, [focus, graph]);

  // u1 lazy
  const u1Data = useMemo(() => {
    if (focus !== 'm9-u1') return null;
    const clustering = spectralClustering3(eig, graph.topics);
    const eTrue = dirichletEnergy(graph.edges, oneHotLabels(graph.topics));
    const eShuf = dirichletEnergy(graph.edges, oneHotLabels(shuffled(graph.topics, 42)));
    const propNorm = propagateFeatures(graph.X, graph.edges, 8, 'gcn_renorm', graph.labeledMask, graph.topics);
    const propUnnorm = propagateFeatures(graph.X, graph.edges, 8, 'unnormalized', graph.labeledMask, graph.topics);
    return { clustering, eTrue, eShuf, propNorm, propUnnorm };
  }, [focus, eig, graph]);

  // u2 lazy
  const u2Data = useMemo(() => {
    if (focus !== 'm9-u2') return null;
    const propTrace = propagateFeatures(graph.X, graph.edges, 30, u2Method, graph.labeledMask, graph.topics);
    const eq = checkPermutationEquivariance(
      graph.X,
      graph.edges,
      graph.labeledMask,
      graph.topics,
      2,
      u2PermSeed,
    );
    return { propTrace, eq };
  }, [focus, graph, u2Method, u2PermSeed]);

  // u3 lazy
  const u3Data = useMemo(() => {
    if (focus !== 'm9-u3') return null;
    const combinedEdges: [number, number][] = [
      ...graph.edges,
      ...graph.noiseEdges.slice(0, u3NoiseCount),
    ];
    const gcnCur = trainGcn2Layer(graph.X, combinedEdges, graph.labeledMask, graph.topics, {
      seed,
      useGraph: true,
    });
    const attnCur = computeMaskedAttention(graph.X, combinedEdges, graph.topics, {
      tau: 0.2,
      masked: u3Masked,
    });
    const sweep = evaluateNoiseSweep(
      graph.X,
      graph.edges,
      graph.noiseEdges,
      graph.labeledMask,
      graph.topics,
      seed,
      [0, 20, 40, 60],
    );
    return { combinedEdges, gcnCur, attnCur, sweep };
  }, [focus, graph, u3NoiseCount, u3Masked, seed]);

  // Determine node colors & active edges for map
  let nodeColors: string[] = baseGcn.preds.map((p) => TOPIC_COLORS[p]);
  let mapEdges: [number, number][] = graph.edges;
  let extraNoise: [number, number][] = [];
  let mapCaption = 'Bản đồ 60 bài báo (màu = chủ đề GCN đoán · bấm nút để soi chi tiết)';

  if (focus === 'm9-u1' && u1Data) {
    if (u1ColorMode === 'spectral') {
      nodeColors = u1Data.clustering.mappedTopics.map((t) => TOPIC_COLORS[t]);
      mapCaption = `Phân cụm phổ không dùng nhãn: khớp ${fmtPct(u1Data.clustering.accuracy)} với 3 chủ đề thật`;
    } else {
      const v2 = eig.vectors[1];
      const maxAbs = Math.max(1e-6, ...v2.map((x) => Math.abs(x)));
      nodeColors = v2.map((x) => {
        const ratio = Math.min(1, Math.abs(x) / maxAbs);
        return x >= 0
          ? `rgba(66, 211, 229, ${0.35 + 0.65 * ratio})`
          : `rgba(242, 141, 185, ${0.35 + 0.65 * ratio})`;
      });
      mapCaption = 'Tô màu theo vector riêng thứ 2 (Fiedler v₂): hai cực âm/dương tách cụm đồ thị';
    }
  } else if (focus === 'm9-u2' && u2Data) {
    const preds = u2Data.propTrace.predictionsByLayer[u2Layers].preds;
    nodeColors = preds.map((p) => TOPIC_COLORS[p]);
    mapCaption = `Phân loại tâm lớp sau ${u2Layers} lớp truyền thông điệp (${u2Method === 'gcn_renorm' ? 'tái chuẩn hóa' : 'gộp trung bình'})`;
  } else if (focus === 'm9-u3' && u3Data) {
    nodeColors = u3Data.gcnCur.preds.map((p) => TOPIC_COLORS[p]);
    extraNoise = graph.noiseEdges.slice(0, u3NoiseCount);
    mapCaption = `GCN với +${u3NoiseCount} cạnh nhiễu chéo chủ đề (nét đứt hồng) · độ chính xác ${fmtPct(u3Data.gcnCur.unlabeledAcc)}`;
  } else if (focus === 'm9-u4' && linkEval) {
    mapEdges = u4Leaky ? graph.edges : linkEval.trainEdges;
    mapCaption = u4Leaky
      ? 'Chế độ RÒ RỈ: giữ cả 17 cạnh test trong đồ thị lan truyền'
      : 'Đánh giá trung thực: 99 cạnh train dùng để lan truyền (17 cạnh test đã ẩn)';
  }

  const selNode = graph.nodes[selectedId];
  const selNeighbors = useMemo(() => {
    const list: number[] = [];
    for (const [u, v] of graph.edges) {
      if (u === selectedId) list.push(v);
      else if (v === selectedId) list.push(u);
    }
    return list;
  }, [graph.edges, selectedId]);

  const selSuggestions = useMemo(() => {
    if (!linkEval) return [];
    const Z = u4Leaky ? linkEval.leakyZ : linkEval.honestZ;
    return recommendCitationsForNode(selectedId, Z, graph.edges, 3);
  }, [linkEval, u4Leaky, selectedId, graph.edges]);

  const selAttnWeights = useMemo(() => {
    if (focus === 'm9-u3' && u3Data) return u3Data.attnCur.weights[selectedId];
    return baseAttn ? baseAttn.weights[selectedId] : [];
  }, [focus, u3Data, baseAttn, selectedId]);

  const degT = graph.degrees[selectedId] + 1;

  return (
    <div className="product-shell">
      <div className="product-stats-grid">
        <div className="product-stat">
          <span className="product-stat-label">Đồ thị trích dẫn</span>
          <strong className="product-stat-value">{graph.edgeCount} cạnh · {graph.crossEdgeCount} chéo</strong>
          <span className="product-stat-sub">
            Homophily {graph.homophily.toFixed(3)} · Bậc TB {graph.meanDegree.toFixed(2)} · Cô lập: #{graph.isolatedNodes.join(', #')}
          </span>
        </div>
        <div className="product-stat">
          <span className="product-stat-label">GCN 2 tầng (54 bài chưa nhãn)</span>
          <strong className="product-stat-value">{fmtPct(baseGcn.unlabeledAcc)}</strong>
          <span className="product-stat-sub">Huấn luyện chỉ trên 6 bài có nhãn</span>
        </div>
        <div className="product-stat">
          <span className="product-stat-label">Mốc chỉ đọc nội dung (MLP)</span>
          <strong className="product-stat-value">
            {baseMlp ? fmtPct(baseMlp.unlabeledAcc) : '72.2%'}
          </strong>
          <span className="product-stat-sub">Không dùng cạnh (15 bài từ khóa gây nhiễu)</span>
        </div>
        <div className="product-stat">
          <span className="product-stat-label">AUC gợi ý trích dẫn</span>
          <strong className="product-stat-value">
            {linkEval ? linkEval.aucHonest.toFixed(3) : '0.827'}
          </strong>
          <span className="product-stat-sub">17 cạnh test ẩn khỏi lan truyền</span>
        </div>
      </div>

      <div className="product-grid">
        <div className="product-card">
          <PaperGraphSVG
            nodes={graph.nodes}
            edges={mapEdges}
            extraEdges={extraNoise}
            layout={layout}
            nodeColors={nodeColors}
            selectedId={selectedId}
            onSelect={setSelectedId}
            caption={mapCaption}
          />
          <div className="product-controls">
            <label className="product-control">
              <span>Chọn nhanh bài báo (0–59)</span>
              <select
                value={selectedId}
                onChange={(e) => setSelectedId(Number(e.target.value))}
              >
                {graph.nodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    #{n.id} · {n.title} ({TOPIC_NAMES[n.topic]}
                    {n.labeled ? ' · có nhãn' : n.misleading ? ' · gây nhiễu' : ''}
                    {n.degree === 0 ? ' · cô lập' : ''})
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Bài #{selNode.id} · Bậc {selNode.degree}</span>
              <h3>{selNode.title}</h3>
            </div>
            <span className="product-status-tag">
              Thật: {TOPIC_NAMES[selNode.topic]}
              {selNode.labeled ? ' (Đã gắn nhãn)' : selNode.misleading ? ' (Từ khóa gây nhiễu)' : ''}
            </span>
          </div>

          <div className="product-subbox">
            <span className="product-stat-label">
              GCN đoán: <strong>{TOPIC_NAMES[baseGcn.preds[selectedId]]}</strong>
            </span>
            <div className="product-m7-prob-list">
              {TOPIC_NAMES.map((tName, t) => {
                const prob = baseGcn.probs[selectedId][t];
                const best = baseGcn.preds[selectedId] === t;
                return (
                  <div
                    key={tName}
                    className={`product-m7-prob-row ${best ? 'best' : ''}`}
                    style={{ gridTemplateColumns: '96px minmax(0, 1fr) 40px' }}
                  >
                    <span style={{ whiteSpace: 'nowrap' }}>{tName}</span>
                    <div className="product-m7-prob-track">
                      <div
                        className="product-m7-prob-fill"
                        style={{ width: `${prob * 100}%`, background: TOPIC_COLORS[t] }}
                      />
                    </div>
                    <span className="product-m7-prob-val">{fmtPct(prob, 0)}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="product-subbox">
            <span className="product-stat-label">
              Hàng xóm trích dẫn ({selNeighbors.length} bài)
              {selNode.degree === 0 ? ' — Nút cô lập bậc 0 (chỉ giữ nhánh tự thân)' : ''}
            </span>
            {selNeighbors.length > 0 ? (
              <div className="product-table-wrap">
                <table className="grad-table">
                  <thead>
                    <tr>
                      <th>Bài hàng xóm</th>
                      <th>Chủ đề</th>
                      <th>GCN w</th>
                      {selAttnWeights.length > 0 && <th>Attn α</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {selNeighbors.map((nbId) => {
                      const nb = graph.nodes[nbId];
                      const gcnW = 1 / Math.sqrt(degT * (graph.degrees[nbId] + 1));
                      const same = nb.topic === selNode.topic;
                      return (
                        <tr key={nbId}>
                          <td>
                            <button
                              type="button"
                              className="product-pill-btn"
                              onClick={() => setSelectedId(nbId)}
                            >
                              #{nbId} {nb.title}
                            </button>
                          </td>
                          <td style={{ color: same ? '#84e0a8' : '#fb7185' }}>
                            {TOPIC_NAMES[nb.topic]} {same ? '' : '(chéo)'}
                          </td>
                          <td>{gcnW.toFixed(3)}</td>
                          {selAttnWeights.length > 0 && (
                            <td>{selAttnWeights[nbId].toFixed(3)}</td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="small-note" style={{ margin: 0 }}>
                Nút #{selNode.id} không có cạnh trích dẫn nào (`deg = 0`), nên phép chuẩn hóa tránh chia cho 0 và giữ biểu diễn tự thân.
              </p>
            )}
          </div>

          {linkEval && (
            <div className="product-subbox">
              <span className="product-stat-label">3 trích dẫn được gợi ý (chưa có cạnh, cosine cao nhất)</span>
              <div className="product-chip-list">
                {selSuggestions.map((sug) => (
                  <button
                    key={sug.targetId}
                    type="button"
                    className="product-pill-btn"
                    onClick={() => setSelectedId(sug.targetId)}
                  >
                    #{sug.targetId} {graph.nodes[sug.targetId].title} · {sug.score.toFixed(2)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Mở nắp theo từng bài */}
      {focus === 'm9-u1' && u1Data && (
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Mở nắp u1 · Phổ Laplacian &amp; Chuẩn hóa</span>
              <h3>Phổ trị riêng, Phân cụm phổ không nhãn &amp; Năng lượng Dirichlet</h3>
            </div>
          </div>

          <div className="product-controls">
            <div className="product-control">
              <span>Chế độ tô màu bản đồ đồ thị</span>
              <div className="product-toggle-row">
                <button
                  type="button"
                  className={`product-pill-btn ${u1ColorMode === 'spectral' ? 'active' : ''}`}
                  onClick={() => setU1ColorMode('spectral')}
                >
                  Phân cụm phổ ({fmtPct(u1Data.clustering.accuracy)})
                </button>
                <button
                  type="button"
                  className={`product-pill-btn ${u1ColorMode === 'fiedler' ? 'active' : ''}`}
                  onClick={() => setU1ColorMode('fiedler')}
                >
                  Vector riêng thứ 2 (Fiedler)
                </button>
              </div>
            </div>
            <label className="product-control">
              <span>Số lớp lan truyền (1–8) <output>{u1Layers}</output></span>
              <input
                type="range"
                min={1}
                max={8}
                step={1}
                value={u1Layers}
                onChange={(e) => setU1Layers(Number(e.target.value))}
              />
            </label>
            <div className="product-control">
              <span>Thử làm hỏng chuẩn hóa</span>
              <label className="product-toggle">
                <input
                  type="checkbox"
                  checked={u1Unnormalized}
                  onChange={(e) => setU1Unnormalized(e.target.checked)}
                />
                <span>Bỏ chuẩn hóa (dùng A + I thô)</span>
              </label>
            </div>
          </div>

          <div className="product-stats-grid">
            <div className="product-stat">
              <span className="product-stat-label">Dirichlet nhãn thật vs xáo</span>
              <strong className="product-stat-value">{u1Data.eTrue.toFixed(0)} vs {u1Data.eShuf.toFixed(0)}</strong>
              <span className="product-stat-sub">Nhãn thật trơn hơn rõ rệt trên cạnh</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Độ lớn đặc trưng sau {u1Layers} lớp</span>
              <strong className="product-stat-value">
                ×{fmtNum(u1Unnormalized ? u1Data.propUnnorm.normRatios[u1Layers] : u1Data.propNorm.normRatios[u1Layers], 2)}
              </strong>
              <span className="product-stat-sub">
                Có chuẩn hóa: ×{u1Data.propNorm.normRatios[u1Layers].toFixed(2)}
              </span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Độ chính xác sau {u1Layers} lớp</span>
              <strong className="product-stat-value">
                {fmtPct(u1Unnormalized ? u1Data.propUnnorm.accByLayer[u1Layers] : u1Data.propNorm.accByLayer[u1Layers])}
              </strong>
              <span className="product-stat-sub">
                Có chuẩn hóa: {fmtPct(u1Data.propNorm.accByLayer[u1Layers])}
              </span>
            </div>
          </div>

          {u1Unnormalized && (
            <p className="product-alert fail">
              Cảnh báo mất chuẩn hóa (dùng A + I thô): sau {u1Layers} lớp, độ lớn vector đặc trưng phình gấp ×{fmtNum(u1Data.propUnnorm.normRatios[u1Layers], 1)} lần ban đầu (sau 4 lớp: ×{fmtNum(u1Data.propUnnorm.normRatios[4], 0)}, sau 8 lớp: ×{fmtNum(u1Data.propUnnorm.normRatios[8], 1)}) và độ chính xác ở lớp 8 tụt xuống {fmtPct(u1Data.propUnnorm.accByLayer[8])} (so với {fmtPct(u1Data.propNorm.accByLayer[8])} và ×{u1Data.propNorm.normRatios[8].toFixed(2)} khi chuẩn hóa đối xứng).
            </p>
          )}

          <SpectrumSvg values={eig.values} />
        </div>
      )}

      {focus === 'm9-u2' && u2Data && (
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Mở nắp u2 · Truyền thông điệp &amp; Đẳng biến</span>
              <h3>Số lớp lan truyền, Over-smoothing &amp; Phép thử Hoán vị nút</h3>
            </div>
          </div>

          <div className="product-controls">
            <label className="product-control">
              <span>Số lớp truyền thông điệp <output>{u2Layers}</output></span>
              <input
                type="range"
                min={0}
                max={30}
                step={1}
                value={u2Layers}
                onChange={(e) => setU2Layers(Number(e.target.value))}
              />
            </label>
            <div className="product-control">
              <span>Phép lan truyền</span>
              <div className="product-toggle-row">
                <button
                  type="button"
                  className={`product-pill-btn ${u2Method === 'gcn_renorm' ? 'active' : ''}`}
                  onClick={() => setU2Method('gcn_renorm')}
                >
                  GCN tái chuẩn hóa
                </button>
                <button
                  type="button"
                  className={`product-pill-btn ${u2Method === 'mean' ? 'active' : ''}`}
                  onClick={() => setU2Method('mean')}
                >
                  Gộp trung bình D̃⁻¹(A+I)
                </button>
                <button
                  type="button"
                  className="product-pill-btn"
                  onClick={() => { setU2Method('gcn_renorm'); setU2Layers(30); }}
                >
                  Thử chồng 30 lớp
                </button>
              </div>
            </div>
            <label className="product-control">
              <span>Seed hoán vị thứ tự nút</span>
              <select value={u2PermSeed} onChange={(e) => setU2PermSeed(Number(e.target.value))}>
                <option value={17}>Seed 17</option>
                <option value={42}>Seed 42</option>
                <option value={99}>Seed 99</option>
              </select>
            </label>
          </div>

          <div className="product-stats-grid">
            <div className="product-stat">
              <span className="product-stat-label">Độ chính xác tại lớp {u2Layers}</span>
              <strong className="product-stat-value">
                {fmtPct(u2Data.propTrace.accByLayer[u2Layers])}
              </strong>
              <span className="product-stat-sub">Lớp 0: {fmtPct(u2Data.propTrace.accByLayer[0])} · Lớp 4: {fmtPct(u2Data.propTrace.accByLayer[4])}</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Hoán vị · Gộp trung bình</span>
              <strong className="product-stat-value">{u2Data.eq.meanChangedCount}/60 đổi</strong>
              <span className="product-stat-sub">Bảo toàn đẳng biến hoán vị</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Hoán vị · Phụ thuộc thứ tự</span>
              <strong className="product-stat-value">{u2Data.eq.orderChangedCount}/60 đổi</strong>
              <span className="product-stat-sub">½·mình + ½·hàng xóm ID nhỏ nhất</span>
            </div>
          </div>

          {u2Layers >= 15 && u2Method === 'gcn_renorm' && (
            <p className="product-alert warn">
              Hiện tượng Over-smoothing ở lớp {u2Layers}: truyền thông điệp tái chuẩn hóa quá sâu làm đặc trưng các nút hòa lẫn vào nhau, kéo độ chính xác từ {fmtPct(u2Data.propTrace.accByLayer[4])} (4 lớp) tụt xuống {fmtPct(u2Data.propTrace.accByLayer[u2Layers])}.
            </p>
          )}
          <p className="product-alert fail">
            Kiểm chứng hoán vị (seed {u2PermSeed}): đổi thứ tự đánh số 60 bài báo làm bộ gộp phụ thuộc thứ tự đổi {u2Data.eq.orderChangedCount}/60 dự đoán, trong khi bộ gộp trung bình đối xứng giữ nguyên toàn bộ (0/60 đổi).
          </p>

          <div className="product-table-wrap">
            <table className="grad-table">
              <thead>
                <tr>
                  <th>Từ khóa bài #{selectedId}</th>
                  <th>Gốc (lớp 0)</th>
                  <th>Sau {u2Layers} lớp</th>
                </tr>
              </thead>
              <tbody>
                {KEYWORD_NAMES.map((kw, d) => (
                  <tr key={kw}>
                    <td>{kw}</td>
                    <td>{graph.X[selectedId][d].toFixed(3)}</td>
                    <td>{u2Data.propTrace.states[u2Layers][selectedId][d].toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {focus === 'm9-u3' && u3Data && baseMlp && (
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Mở nắp u3 · GCN, Cạnh nhiễu &amp; Graph Attention</span>
              <h3>So GCN vs MLP, Trọng số Attention &amp; Mặt nạ đồ thị</h3>
            </div>
          </div>

          <div className="product-controls">
            <div className="product-control">
              <span>Thêm cạnh nhiễu chéo chủ đề</span>
              <div className="product-toggle-row">
                {[0, 20, 40, 60].map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    className={`product-pill-btn ${u3NoiseCount === cnt ? 'active' : ''}`}
                    onClick={() => setU3NoiseCount(cnt)}
                  >
                    +{cnt} cạnh
                  </button>
                ))}
              </div>
            </div>
            <div className="product-control">
              <span>Mặt nạ đồ thị (Masked Softmax)</span>
              <label className="product-toggle">
                <input
                  type="checkbox"
                  checked={!u3Masked}
                  onChange={(e) => setU3Masked(!e.target.checked)}
                />
                <span>Bỏ mặt nạ (Attention toàn đồ thị)</span>
              </label>
            </div>
          </div>

          <div className="product-stats-grid">
            <div className="product-stat">
              <span className="product-stat-label">GCN (+{u3NoiseCount} nhiễu) vs MLP</span>
              <strong className="product-stat-value">
                {fmtPct(u3Data.gcnCur.unlabeledAcc)} vs {fmtPct(baseMlp.unlabeledAcc)}
              </strong>
              <span className="product-stat-sub">MLP không dùng đồ thị (Â = I)</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Trọng số Attn cùng vs chéo chủ đề</span>
              <strong className="product-stat-value">
                {u3Data.attnCur.avgSameWeight.toFixed(3)} vs {u3Data.attnCur.avgCrossWeight.toFixed(3)}
              </strong>
              <span className="product-stat-sub">
                GCN chia gần đều: {u3Data.attnCur.gcnAvgSameWeight.toFixed(3)} vs {u3Data.attnCur.gcnAvgCrossWeight.toFixed(3)}
              </span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Trọng số rơi ngoài hàng xóm</span>
              <strong className="product-stat-value">
                {fmtPct(u3Data.attnCur.outOfNeighborShare)}
              </strong>
              <span className="product-stat-sub">
                {u3Masked ? 'Có mặt nạ: đúng 0.0%' : 'Bỏ mặt nạ: chú ý cả bài không trích dẫn'}
              </span>
            </div>
          </div>

          {u3NoiseCount > 0 && (
            <p className="product-alert warn">
              Khi bơm thêm {u3NoiseCount} cạnh nhiễu chéo chủ đề, độ chính xác GCN tụt từ {fmtPct(u3Data.sweep[0].gcnAcc)} xuống {fmtPct(u3Data.gcnCur.unlabeledAcc)} (phép lan truyền 2 lớp không học: {fmtPct(u3Data.sweep[0].prop2Acc)} → {fmtPct(u3Data.sweep.find((s) => s.noiseCount === u3NoiseCount)?.prop2Acc ?? 0)}).
            </p>
          )}
          {!u3Masked && (
            <p className="product-alert fail">
              Cảnh báo bỏ mặt nạ: trung bình {fmtPct(u3Data.attnCur.outOfNeighborShare)} tổng trọng số attention của mỗi bài rơi ra ngoài tập hàng xóm thực sự trích dẫn (từ 0,0% khi giữ mặt nạ). Lưu ý: trên đồ thị 60 nút này, bỏ mặt nạ không làm tụt độ chính xác phân loại, nhưng phá hủy cấu trúc cạnh.
            </p>
          )}
        </div>
      )}

      {focus === 'm9-u4' && linkEval && (
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Mở nắp u4 · Ma trận nhầm lẫn &amp; Link Prediction ROC-AUC</span>
              <h3>Đánh giá trung thực vs Rò rỉ cạnh test &amp; Tự chấm nhãn train</h3>
            </div>
          </div>

          <div className="product-controls">
            <label className="product-toggle">
              <input
                type="checkbox"
                checked={u4Leaky}
                onChange={(e) => setU4Leaky(e.target.checked)}
              />
              <span>Rò rỉ: giữ 17 cạnh test trong đồ thị lan truyền</span>
            </label>
            <label className="product-toggle">
              <input
                type="checkbox"
                checked={u4EvalOnLabeled}
                onChange={(e) => setU4EvalOnLabeled(e.target.checked)}
              />
              <span>Chấm trên 6 bài đã biết nhãn thay vì 54 bài chưa biết</span>
            </label>
          </div>

          <div className="product-stats-grid">
            <div className="product-stat">
              <span className="product-stat-label">Độ chính xác phân loại</span>
              <strong className="product-stat-value">
                {u4EvalOnLabeled ? fmtPct(baseGcn.labeledAcc) : fmtPct(baseGcn.unlabeledAcc)}
              </strong>
              <span className="product-stat-sub">
                {u4EvalOnLabeled ? '6 bài đã biết nhãn (tập train)' : '54 bài chưa biết nhãn'}
              </span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">AUC gợi ý trích dẫn</span>
              <strong className="product-stat-value">
                {(u4Leaky ? linkEval.aucLeaky : linkEval.aucHonest).toFixed(3)}
              </strong>
              <span className="product-stat-sub">
                Chỉ đặc trưng gốc: {linkEval.aucRaw.toFixed(3)} · Hàng xóm chung: {linkEval.aucCommonNeighbors.toFixed(3)}
              </span>
            </div>
          </div>

          {u4Leaky && (
            <p className="product-alert fail">
              Cảnh báo rò rỉ dữ liệu: giữ 17 cạnh test trong đồ thị lan truyền làm ROC-AUC vọt giả tạo từ {linkEval.aucHonest.toFixed(3)} lên {linkEval.aucLeaky.toFixed(3)} vì vector hai đầu cạnh đã trực tiếp trao đổi thông tin với nhau.
            </p>
          )}
          {u4EvalOnLabeled && (
            <p className="product-alert warn">
              Cảnh báo tự chấm bài đã thấy: chấm trên 6 bài đã gắn nhãn cho độ chính xác {fmtPct(baseGcn.labeledAcc)}, che giấu hoàn toàn sai số trên 54 bài chưa biết nhãn ({fmtPct(baseGcn.unlabeledAcc)}).
            </p>
          )}

          <div className="product-grid">
            <RocCurveSvg
              rocHonest={linkEval.rocHonest}
              rocLeaky={linkEval.rocLeaky}
              aucHonest={linkEval.aucHonest}
              aucLeaky={linkEval.aucLeaky}
              showLeaky={u4Leaky}
            />
            <div className="product-table-wrap">
              <table className="grad-table">
                <thead>
                  <tr>
                    <th>Thật ↓ / GCN đoán →</th>
                    {TOPIC_NAMES.map((t) => <th key={t}>{t}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {baseGcn.confusion.map((row, rIdx) => (
                    <tr key={rIdx}>
                      <th>{TOPIC_NAMES[rIdx]}</th>
                      {row.map((val, cIdx) => (
                        <td key={cIdx} style={{ fontWeight: rIdx === cIdx ? 700 : 400 }}>
                          {val}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="product-table-wrap">
            <table className="grad-table">
              <thead>
                <tr>
                  <th>17 cạnh test (ẩn khi tính trung thực)</th>
                  <th>Chủ đề</th>
                  <th>Điểm trung thực</th>
                  <th>Điểm rò rỉ</th>
                </tr>
              </thead>
              <tbody>
                {linkEval.testPairs.map((pair, idx) => (
                  <tr key={idx}>
                    <td>
                      #{pair.u} {graph.nodes[pair.u].title} ↔ #{pair.v} {graph.nodes[pair.v].title}
                    </td>
                    <td>
                      {graph.nodes[pair.u].topic === graph.nodes[pair.v].topic
                        ? TOPIC_NAMES[graph.nodes[pair.u].topic]
                        : `${TOPIC_NAMES[graph.nodes[pair.u].topic]} ↔ ${TOPIC_NAMES[graph.nodes[pair.v].topic]}`}
                    </td>
                    <td>{pair.honestScore.toFixed(3)}</td>
                    <td>{pair.leakyScore.toFixed(3)}</td>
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
