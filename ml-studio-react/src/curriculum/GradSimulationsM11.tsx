import { useMemo, useState } from 'react';
import { Chart } from '../components/Chart';
import type { PlotTrace } from '../types';
import type { GradSimulationId } from './types';

interface SimMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  tokens: number;
  apiTurn?: number;
  note: string;
}

const ROLE_COLORS: Record<SimMessage['role'], string> = {
  system: '#ffd173',
  user: '#42d3e5',
  assistant: '#a8a7ff',
  tool: '#84e0a8',
};

const NORMAL_TRAJECTORY: SimMessage[] = [
  {
    role: 'system',
    content: 'Bạn là trợ lý thời tiết. Chỉ trả lời dựa trên kết quả công cụ.',
    tokens: 28,
    note: 'Harness nạp system prompt cố định ở đầu danh sách messages.',
  },
  {
    role: 'user',
    content: 'Hà Nội hôm nay thời tiết thế nào?',
    tokens: 14,
    note: 'Nhiệm vụ của người dùng được nối vào; Harness chuẩn bị gọi LLM lượt 1.',
  },
  {
    role: 'assistant',
    content: 'tool_calls: [{id: "c1", name: "get_weather", arguments: {"city": "Hà Nội"}}]',
    tokens: 26,
    apiTurn: 1,
    note: 'Lượt API 1 (42 token gửi vào): LLM chưa trả lời ngay mà phát ra yêu cầu gọi công cụ.',
  },
  {
    role: 'tool',
    content: 'tool_call_id: "c1" → "Hà Nội: 26°C, nhiều mây, độ ẩm 72%"',
    tokens: 22,
    note: 'Harness thực thi get_weather("Hà Nội") và gắn kết quả với đúng tool_call_id="c1".',
  },
  {
    role: 'assistant',
    content: 'Thời tiết Hà Nội hôm nay 26°C, trời nhiều mây và độ ẩm khoảng 72%.',
    tokens: 24,
    apiTurn: 2,
    note: 'Lượt API 2 (90 token gửi vào): LLM nhận đủ quan sát và trả lời cuối cùng, vòng lặp dừng.',
  },
];

const ERROR_TRAJECTORY: SimMessage[] = [
  {
    role: 'system',
    content: 'Bạn là trợ lý thời tiết. Nếu công cụ chính lỗi, hãy thử nguồn dự phòng.',
    tokens: 30,
    note: 'Harness nạp system prompt có hướng dẫn xử lý dự phòng.',
  },
  {
    role: 'user',
    content: 'Hà Nội hôm nay thời tiết thế nào?',
    tokens: 14,
    note: 'Người dùng gửi yêu cầu; Harness chuẩn bị gọi LLM lượt 1.',
  },
  {
    role: 'assistant',
    content: 'tool_calls: [{id: "c1", name: "weather_primary", arguments: {"city": "Hà Nội"}}]',
    tokens: 26,
    apiTurn: 1,
    note: 'Lượt API 1 (44 token gửi vào): LLM gọi công cụ weather_primary.',
  },
  {
    role: 'tool',
    content: 'tool_call_id: "c1" → "ERROR: TimeoutError: dịch vụ chính quá thời gian"',
    tokens: 24,
    note: 'Công cụ ném ngoại lệ! Harness bắt lỗi an toàn, gói thành thông điệp ERROR thay vì làm sập Agent.',
  },
  {
    role: 'assistant',
    content: 'tool_calls: [{id: "c2", name: "weather_backup", arguments: {"city": "Hà Nội"}}]',
    tokens: 26,
    apiTurn: 2,
    note: 'Lượt API 2 (94 token gửi vào): Nhờ đọc được tin nhắn ERROR, LLM tự chuyển sang công cụ dự phòng.',
  },
  {
    role: 'tool',
    content: 'tool_call_id: "c2" → "Hà Nội: 26°C, nhiều mây (trạm dự phòng)"',
    tokens: 22,
    note: 'Công cụ dự phòng thành công; Harness nối quan sát mới vào cuối trajectory.',
  },
  {
    role: 'assistant',
    content: 'Theo trạm dự phòng, Hà Nội hiện 26°C và nhiều mây.',
    tokens: 20,
    apiTurn: 3,
    note: 'Lượt API 3 (142 token gửi vào): LLM tổng hợp câu trả lời cuối và kết thúc vòng lặp.',
  },
];

/** Unit 11.1: Trình chiếu từng bước trajectory ReAct & xử lý lỗi công cụ */
function SimAgentLoop() {
  const [simulateError, setSimulateError] = useState(false);
  const [step, setStep] = useState(2);

  const trajectory = simulateError ? ERROR_TRAJECTORY : NORMAL_TRAJECTORY;
  const safeStep = Math.min(step, trajectory.length);
  const visible = trajectory.slice(0, safeStep);

  const { contextTokens, cumulativeInput, apiCalls, turnTraces } = useMemo(() => {
    let runningTokens = 0;
    let totalSent = 0;
    let calls = 0;
    const turnLabels: string[] = [];
    const turnCounts: number[] = [];

    for (let i = 0; i < safeStep; i++) {
      const msg = trajectory[i];
      if (msg.role === 'assistant') {
        calls += 1;
        totalSent += runningTokens;
        turnLabels.push(`Lượt API ${calls}`);
        turnCounts.push(runningTokens);
      }
      runningTokens += msg.tokens;
    }

    const traces: PlotTrace[] = [
      {
        type: 'bar',
        x: turnLabels.length ? turnLabels : ['Chưa gọi LLM'],
        y: turnCounts.length ? turnCounts : [0],
        name: 'Token ngữ cảnh gửi vào LLM',
        marker: { color: simulateError ? '#ffd173' : '#42d3e5' },
        text: (turnCounts.length ? turnCounts : [0]).map((v) => `${v} tok`),
        textposition: 'auto',
      },
    ];

    return {
      contextTokens: runningTokens,
      cumulativeInput: totalSent,
      apiCalls: calls,
      turnTraces: traces,
    };
  }, [trajectory, safeStep, simulateError]);

  const activeNote = visible[visible.length - 1]?.note ?? '';

  return (
    <div className="grad-sim-box">
      <div className="grad-sim-controls">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            className="btn-outline"
            disabled={safeStep <= 1}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
          >
            ← Trước
          </button>
          <button
            type="button"
            className="btn-outline"
            disabled={safeStep >= trajectory.length}
            onClick={() => setStep((s) => Math.min(trajectory.length, s + 1))}
          >
            Sau →
          </button>
          <button type="button" className="btn-outline" onClick={() => setStep(1)}>
            Đặt lại
          </button>
          <span className="chip">
            Bước {safeStep}/{trajectory.length}
          </span>
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={simulateError}
            onChange={(e) => {
              setSimulateError(e.target.checked);
              setStep(4);
            }}
          />
          <span>
            Công cụ lỗi (bật nhánh <strong>ERROR</strong> &amp; tự phục hồi)
          </span>
        </label>
      </div>

      <div className="grad-sim-kpi-row">
        <div className="metric-card">
          <span>Số lần gọi API mô hình</span>
          <strong style={{ color: '#a8a7ff' }}>{apiCalls}</strong>
        </div>
        <div className="metric-card">
          <span>Kích thước ngữ cảnh hiện tại</span>
          <strong style={{ color: '#42d3e5' }}>{contextTokens} token</strong>
        </div>
        <div className="metric-card">
          <span>Tổng token đầu vào cộng dồn</span>
          <strong style={{ color: '#ffd173' }}>{cumulativeInput} token</strong>
        </div>
      </div>

      <div className="grad-sim-grid">
        <div style={{ display: 'grid', gap: 8 }}>
          {visible.map((msg, idx) => {
            const isErrorMsg = msg.role === 'tool' && msg.content.includes('ERROR:');
            const borderColor = isErrorMsg ? '#fb7185' : ROLE_COLORS[msg.role];
            return (
              <div
                key={idx}
                style={{
                  padding: '10px 12px',
                  borderRadius: 8,
                  background: isErrorMsg ? 'rgba(251, 113, 133, 0.1)' : 'var(--surface-2)',
                  border: '1px solid var(--line)',
                  borderLeft: `4px solid ${borderColor}`,
                  fontSize: 13,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <strong style={{ color: borderColor, textTransform: 'uppercase', fontSize: 11.5 }}>
                    {msg.role}
                    {msg.apiTurn ? ` · Lượt ${msg.apiTurn}` : ''}
                    {isErrorMsg ? ' · Ngoại lệ được bắt' : ''}
                  </strong>
                  <span style={{ color: 'var(--text-3)', fontSize: 11.5 }}>{msg.tokens} token</span>
                </div>
                <code style={{ fontSize: 12, color: 'var(--text)', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                  {msg.content}
                </code>
              </div>
            );
          })}
        </div>

        <div>
          <Chart
            traces={turnTraces}
            xTitle="Lần gọi mô hình trong vòng lặp"
            yTitle="Token đầu vào mỗi lượt"
            height={280}
            layout={{ yaxis: { range: [0, 170] } }}
          />
          <p className="sim-caption">{activeNote}</p>
        </div>
      </div>
    </div>
  );
}

/** Unit 11.2: KV Cache — Thiết kế chỉ nối thêm vs chèn Timestamp ở đầu */
function SimKvCachePrefix() {
  const [turns, setTurns] = useState(6);
  const [sysLen, setSysLen] = useState(600);
  const [turnTokens, setTurnTokens] = useState(100);

  const { appendTraces, tsTraces, hitRateAppend, hitRateTs, savedTokens } = useMemo(() => {
    const xs = Array.from({ length: turns }, (_, i) => `Lượt ${i + 1}`);
    const appendCached: number[] = [];
    const appendFresh: number[] = [];
    const tsCached: number[] = [];
    const tsFresh: number[] = [];

    const tsPrefixCost = 12;
    let sumAppendCached = 0;
    let sumAppendTotal = 0;
    let sumTsTotal = 0;

    for (let i = 0; i < turns; i++) {
      const totalAppend = sysLen + (i + 1) * turnTokens;
      const cached = i === 0 ? 0 : sysLen + i * turnTokens;
      const fresh = totalAppend - cached;
      appendCached.push(cached);
      appendFresh.push(fresh);
      sumAppendCached += cached;
      sumAppendTotal += totalAppend;

      const totalTs = tsPrefixCost + totalAppend;
      tsCached.push(0);
      tsFresh.push(totalTs);
      sumTsTotal += totalTs;
    }

    const aTraces: PlotTrace[] = [
      { type: 'bar', x: xs, y: appendCached, name: 'Trúng KV Cache (tái sử dụng)', marker: { color: '#84e0a8' } },
      { type: 'bar', x: xs, y: appendFresh, name: 'Token phải tính mới (prefill)', marker: { color: '#ffd173' } },
    ];
    const tTraces: PlotTrace[] = [
      { type: 'bar', x: xs, y: tsCached, name: 'Trúng KV Cache', marker: { color: '#84e0a8' } },
      { type: 'bar', x: xs, y: tsFresh, name: 'Phải tính lại toàn bộ (lệch prefix)', marker: { color: '#fb7185' } },
    ];

    return {
      appendTraces: aTraces,
      tsTraces: tTraces,
      hitRateAppend: sumAppendTotal > 0 ? sumAppendCached / sumAppendTotal : 0,
      hitRateTs: sumTsTotal > 0 ? 0 : 0,
      savedTokens: sumAppendCached,
    };
  }, [turns, sysLen, turnTokens]);

  const maxY = Math.max(sysLen + turns * turnTokens + 100, 900);

  return (
    <div className="grad-sim-box">
      <div className="grad-sim-controls">
        <label>
          Số lượt hội thoại T: <strong>{turns}</strong>
          <input type="range" min={2} max={12} step={1} value={turns} onChange={(e) => setTurns(+e.target.value)} />
        </label>
        <label>
          System Prompt + Tool Schema: <strong>{sysLen} token</strong>
          <input type="range" min={200} max={1200} step={100} value={sysLen} onChange={(e) => setSysLen(+e.target.value)} />
        </label>
        <label>
          Token mới mỗi lượt: <strong>{turnTokens} token</strong>
          <input type="range" min={40} max={200} step={20} value={turnTokens} onChange={(e) => setTurnTokens(+e.target.value)} />
        </label>
      </div>

      <div className="grad-sim-kpi-row">
        <div className="metric-card">
          <span>Tỷ lệ trúng cache (Chỉ nối thêm)</span>
          <strong style={{ color: '#84e0a8' }}>{(hitRateAppend * 100).toFixed(1)}%</strong>
        </div>
        <div className="metric-card">
          <span>Tỷ lệ trúng cache (Timestamp ở đầu)</span>
          <strong style={{ color: '#fb7185' }}>{(hitRateTs * 100).toFixed(1)}%</strong>
        </div>
        <div className="metric-card">
          <span>Số token prefill tiết kiệm được</span>
          <strong style={{ color: '#42d3e5' }}>{savedTokens.toLocaleString('vi-VN')} token</strong>
        </div>
      </div>

      <div className="grad-sim-grid">
        <div>
          <Chart
            traces={appendTraces}
            xTitle="Thiết kế A: Chỉ nối thêm (Append-only)"
            yTitle="Số token đầu vào"
            height={300}
            layout={{ barmode: 'stack', yaxis: { range: [0, maxY] } }}
          />
          <p className="sim-caption">
            Giữ nguyên tiền tố cố định ở đầu: từ lượt 2 trở đi, toàn bộ system prompt và lịch sử cũ đều trúng KV Cache.
          </p>
        </div>
        <div>
          <Chart
            traces={tsTraces}
            xTitle="Thiết kế B: Đổi timestamp ở đầu system prompt"
            yTitle="Số token đầu vào"
            height={300}
            layout={{ barmode: 'stack', yaxis: { range: [0, maxY] } }}
          />
          <p className="sim-caption">
            Chỉ cần 1 token thời gian đổi ngay ở vị trí 0, toàn bộ tiền tố phía sau mất khớp và phải prefill lại từ đầu.
          </p>
        </div>
      </div>
    </div>
  );
}

interface RagDocItem {
  id: number;
  code: string;
  text: string;
}

interface RagQueryCase {
  id: string;
  label: string;
  query: string;
  relevant: number[];
  bm25: number[];
  dense: number[];
}

const RAG_DOCS: RagDocItem[] = [
  { id: 0, code: 'D0', text: 'Chính sách đổi trả: hỗ trợ hoàn tiền trong 7 ngày với đơn hàng còn tem nguyên vẹn.' },
  { id: 1, code: 'D1', text: 'Xử lý hàng lỗi: sản phẩm hư hỏng khi vận chuyển được đổi mới hoặc nhận lại tiền.' },
  { id: 2, code: 'D2', text: 'Mã đơn DH-204 áp dụng gói bảo hành mở rộng 24 tháng tại trung tâm ủy quyền.' },
  { id: 3, code: 'D3', text: 'Giao hàng hỏa tốc nội thành nhận trong 2 giờ, phụ phí cố định 35.000đ.' },
  { id: 4, code: 'D4', text: 'Tiền hoàn được chuyển về ví hoặc thẻ trong vòng 3–5 ngày làm việc.' },
  { id: 5, code: 'D5', text: 'Khách hàng thân thiết được miễn phí giao hàng tiêu chuẩn toàn quốc.' },
];

const RAG_QUERIES: RagQueryCase[] = [
  {
    id: 'synonym',
    label: 'Câu 1 (Từ đồng nghĩa — Dense vượt BM25)',
    query: 'Làm sao gửi lại hàng khi sản phẩm bị hư hỏng?',
    relevant: [0, 1],
    bm25: [0.0, 2.41, 0.0, 0.35, 0.0, 0.25],
    dense: [0.87, 0.91, 0.22, 0.18, 0.61, 0.14],
  },
  {
    id: 'exact_code',
    label: 'Câu 2 (Mã định danh DH-204 — BM25 bắt chính xác)',
    query: 'Điều kiện bảo hành của mã đơn DH-204 là gì?',
    relevant: [2],
    bm25: [0.42, 0.0, 4.85, 0.0, 0.0, 0.15],
    dense: [0.64, 0.58, 0.72, 0.21, 0.31, 0.25],
  },
  {
    id: 'hybrid',
    label: 'Câu 3 (Câu hỏi lai — RRF kết hợp cả hai nhánh)',
    query: 'Phí giao hàng hỏa tốc nội thành và bao lâu nhận lại tiền hoàn?',
    relevant: [3, 4],
    bm25: [0.95, 0.30, 0.0, 3.92, 0.78, 1.15],
    dense: [0.71, 0.63, 0.19, 0.81, 0.89, 0.44],
  },
];

function rankByScores(scores: number[]): number[] {
  return scores
    .map((score, id) => ({ id, score }))
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.id - b.id))
    .map((item) => item.id);
}

function recallAtK(ranked: number[], relevant: number[], k: number): number {
  if (relevant.length === 0) return 0;
  const top = new Set(ranked.slice(0, k));
  const hit = relevant.filter((id) => top.has(id)).length;
  return hit / relevant.length;
}

/** Unit 11.3: So sánh xếp hạng BM25, Dense Embedding, RRF & Recall@k */
function SimHybridRetrieval() {
  const [queryId, setQueryId] = useState<string>('hybrid');
  const [topK, setTopK] = useState<number>(2);

  const current = RAG_QUERIES.find((q) => q.id === queryId) ?? RAG_QUERIES[0];

  const { bm25Rank, denseRank, rrfRank, rrfScores, recBm25, recDense, recRrf, chartTraces } = useMemo(() => {
    const bRank = rankByScores(current.bm25);
    const dRank = rankByScores(current.dense);
    const rrfK = 60;
    const scoreMap = new Map<number, number>();
    for (const id of RAG_DOCS.map((d) => d.id)) scoreMap.set(id, 0);
    bRank.forEach((id, idx) => scoreMap.set(id, (scoreMap.get(id) ?? 0) + 1 / (rrfK + idx + 1)));
    dRank.forEach((id, idx) => scoreMap.set(id, (scoreMap.get(id) ?? 0) + 1 / (rrfK + idx + 1)));

    const fRank = [...scoreMap.entries()]
      .sort((a, b) => (b[1] !== a[1] ? b[1] - a[1] : a[0] - b[0]))
      .map(([id]) => id);

    const rB = recallAtK(bRank, current.relevant, topK);
    const rD = recallAtK(dRank, current.relevant, topK);
    const rR = recallAtK(fRank, current.relevant, topK);

    const traces: PlotTrace[] = [
      {
        type: 'bar',
        x: ['BM25 (Thưa)', 'Dense (Dày đặc)', 'RRF Lai (k=60)'],
        y: [rB, rD, rR],
        marker: { color: ['#ffd173', '#42d3e5', '#84e0a8'] },
        text: [rB.toFixed(2), rD.toFixed(2), rR.toFixed(2)],
        textposition: 'auto',
      },
    ];

    return {
      bm25Rank: bRank,
      denseRank: dRank,
      rrfRank: fRank,
      rrfScores: scoreMap,
      recBm25: rB,
      recDense: rD,
      recRrf: rR,
      chartTraces: traces,
    };
  }, [current, topK]);

  const columns: { title: string; color: string; ranked: number[]; formatScore: (id: number) => string }[] = [
    { title: 'BM25 (Từ khóa)', color: '#ffd173', ranked: bm25Rank, formatScore: (id) => current.bm25[id].toFixed(2) },
    { title: 'Dense (Cosine)', color: '#42d3e5', ranked: denseRank, formatScore: (id) => current.dense[id].toFixed(2) },
    {
      title: 'RRF Lai (k=60)',
      color: '#84e0a8',
      ranked: rrfRank,
      formatScore: (id) => (rrfScores.get(id) ?? 0).toFixed(4),
    },
  ];

  return (
    <div className="grad-sim-box">
      <div className="grad-sim-controls">
        <label>
          Chọn câu hỏi mẫu
          <select value={current.id} onChange={(e) => setQueryId(e.target.value)}>
            {RAG_QUERIES.map((q) => (
              <option key={q.id} value={q.id}>
                {q.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Ngưỡng đánh giá top-k: <strong>k = {topK}</strong>
          <input type="range" min={1} max={6} step={1} value={topK} onChange={(e) => setTopK(+e.target.value)} />
        </label>
      </div>

      <div
        style={{
          padding: '10px 14px',
          borderRadius: 8,
          background: 'var(--surface-2)',
          border: '1px solid var(--line)',
          fontSize: 13,
        }}
      >
        <strong>Truy vấn:</strong> “{current.query}” ·{' '}
        <span style={{ color: '#84e0a8' }}>
          Đoạn liên quan chuẩn: {current.relevant.map((id) => RAG_DOCS[id].code).join(', ')}
        </span>
      </div>

      <div className="grad-sim-kpi-row">
        <div className="metric-card">
          <span>Recall@{topK} · BM25</span>
          <strong style={{ color: '#ffd173' }}>{(recBm25 * 100).toFixed(0)}%</strong>
        </div>
        <div className="metric-card">
          <span>Recall@{topK} · Dense</span>
          <strong style={{ color: '#42d3e5' }}>{(recDense * 100).toFixed(0)}%</strong>
        </div>
        <div className="metric-card">
          <span>Recall@{topK} · RRF Lai</span>
          <strong style={{ color: '#84e0a8' }}>{(recRrf * 100).toFixed(0)}%</strong>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
        {columns.map((col) => (
          <div
            key={col.title}
            style={{
              padding: 12,
              background: 'var(--surface-2)',
              border: '1px solid var(--line)',
              borderRadius: 10,
              display: 'grid',
              gap: 8,
            }}
          >
            <strong style={{ color: col.color, fontSize: 13 }}>{col.title}</strong>
            {col.ranked.map((docId, idx) => {
              const doc = RAG_DOCS[docId];
              const isRel = current.relevant.includes(docId);
              const inTopK = idx < topK;
              return (
                <div
                  key={docId}
                  style={{
                    padding: '8px 10px',
                    borderRadius: 7,
                    fontSize: 12,
                    opacity: inTopK ? 1 : 0.48,
                    border: `1px solid ${isRel ? 'rgba(132, 224, 168, 0.55)' : 'var(--line)'}`,
                    background: isRel ? 'rgba(132, 224, 168, 0.09)' : 'var(--surface)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                    <span>
                      <strong>#{idx + 1}</strong> · {doc.code} {isRel ? '✓ Liên quan' : ''}
                    </span>
                    <span style={{ color: col.color }}>{col.formatScore(docId)}</span>
                  </div>
                  <span style={{ color: 'var(--text-2)', lineHeight: 1.45, display: 'block' }}>{doc.text}</span>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      <Chart
        traces={chartTraces}
        xTitle="Phương pháp truy xuất"
        yTitle={`Recall@${topK}`}
        height={240}
        layout={{ yaxis: { range: [0, 1.1] } }}
      />
    </div>
  );
}

/** Unit 11.4: Kiểm tra tham số theo JSON Schema trước khi gọi công cụ */
interface ToolPropSchema {
  type: 'string' | 'integer' | 'number' | 'boolean';
  enum?: (string | number | boolean)[];
  minimum?: number;
  maximum?: number;
}

interface ToolSchemaDef {
  type: 'object';
  properties: Record<string, ToolPropSchema>;
  required: string[];
}

const TOOL_SCHEMA_SAMPLE: ToolSchemaDef = {
  type: 'object',
  properties: {
    order_id: { type: 'string' },
    amount: { type: 'number', minimum: 1, maximum: 500 },
    days: { type: 'integer', minimum: 1, maximum: 30 },
    reason: { type: 'string', enum: ['defective', 'wrong_size', 'late_delivery'] },
  },
  required: ['order_id', 'amount', 'days'],
};

interface ToolCallSample {
  id: string;
  label: string;
  args: Record<string, unknown>;
  bypassBehavior: string;
}

const TOOL_CALL_SAMPLES: ToolCallSample[] = [
  {
    id: 'valid',
    label: '1. Hợp lệ: đủ trường & đúng kiểu',
    args: { order_id: 'DH-204', amount: 185.5, days: 7, reason: 'defective' },
    bypassBehavior: 'Công cụ thực thi thành công: tạo phiếu hoàn 185.5 USD cho đơn DH-204.',
  },
  {
    id: 'missing',
    label: '2. Thiếu 2 khóa bắt buộc (order_id, days)',
    args: { amount: 120 },
    bypassBehavior: 'Công cụ ném KeyError("order_id") vì thiếu tham số bắt buộc!',
  },
  {
    id: 'bool_for_int',
    label: '3. Truyền True (boolean) cho trường integer',
    args: { order_id: 'DH-205', amount: 90, days: true },
    bypassBehavior: 'Python ép bool thành 1 ngày ngầm — sai lệch nghiệp vụ âm thầm!',
  },
  {
    id: 'float_for_int',
    label: '4. Truyền số thực 7.5 cho trường integer',
    args: { order_id: 'DH-206', amount: 90, days: 7.5 },
    bypassBehavior: 'Hàm SQL/API từ chối kiểu float ở tham số integer → lỗi 500.',
  },
  {
    id: 'enum_bad',
    label: '5. Giá trị ngoài danh sách enum',
    args: { order_id: 'DH-207', amount: 50, days: 3, reason: 'changed_mind' },
    bypassBehavior: 'Công cụ chấp nhận lý do ngoài quy định chính sách "changed_mind"!',
  },
  {
    id: 'range_unknown',
    label: '6. Vượt khoảng (amount=900) + khóa lạ (vip=true)',
    args: { order_id: 'DH-208', amount: 900, days: 0, vip: true },
    bypassBehavior: 'Công cụ hoàn 900 USD vượt hạn mức 500 và bỏ qua tham số lạ vip!',
  },
];

function validateArgsTs(schema: ToolSchemaDef, args: Record<string, unknown>): string[] {
  const errors: string[] = [];
  for (const reqKey of schema.required) {
    if (!(reqKey in args)) {
      errors.push(`missing: ${reqKey}`);
    }
  }
  for (const [key, val] of Object.entries(args)) {
    const prop = schema.properties[key];
    if (!prop) {
      errors.push(`unknown: ${key}`);
      continue;
    }
    const t = prop.type;
    const isBool = typeof val === 'boolean';
    const isNum = typeof val === 'number' && Number.isFinite(val);
    const typeOk =
      (t === 'string' && typeof val === 'string') ||
      (t === 'boolean' && isBool) ||
      (t === 'integer' && !isBool && isNum && Number.isInteger(val)) ||
      (t === 'number' && !isBool && isNum);
    if (!typeOk) {
      errors.push(`type: ${key}`);
      continue;
    }
    if (prop.enum && !prop.enum.includes(val as string | number | boolean)) {
      errors.push(`enum: ${key}`);
      continue;
    }
    if (
      isNum &&
      ((prop.minimum !== undefined && val < prop.minimum) ||
        (prop.maximum !== undefined && val > prop.maximum))
    ) {
      errors.push(`range: ${key}`);
    }
  }
  return errors;
}

function SimToolSchemaGate() {
  const [sampleId, setSampleId] = useState<string>('bool_for_int');
  const [gateEnabled, setGateEnabled] = useState<boolean>(true);

  const sample = TOOL_CALL_SAMPLES.find((s) => s.id === sampleId) ?? TOOL_CALL_SAMPLES[0];
  const errors = useMemo(() => validateArgsTs(TOOL_SCHEMA_SAMPLE, sample.args), [sample]);
  const blocked = gateEnabled && errors.length > 0;

  return (
    <div className="grad-sim-box">
      <div className="grad-sim-controls">
        <label>
          Chọn lời gọi công cụ mẫu
          <select value={sample.id} onChange={(e) => setSampleId(e.target.value)}>
            {TOOL_CALL_SAMPLES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={gateEnabled}
            onChange={(e) => setGateEnabled(e.target.checked)}
          />
          <span>
            <strong>Bật kiểm tra</strong> tham số trước khi gọi công cụ
          </span>
        </label>
      </div>

      <div className="grad-sim-kpi-row">
        <div className="metric-card">
          <span>Số lỗi Schema phát hiện</span>
          <strong style={{ color: errors.length === 0 ? '#84e0a8' : '#fb7185' }}>{errors.length}</strong>
        </div>
        <div className="metric-card">
          <span>Hành động của Harness</span>
          <strong style={{ color: blocked ? '#ffd173' : errors.length === 0 ? '#84e0a8' : '#fb7185' }}>
            {blocked ? 'Chặn trước khi chạy' : 'Cho đi thẳng tới công cụ'}
          </strong>
        </div>
      </div>

      <div className="grad-sim-grid">
        <div
          style={{
            padding: 12,
            borderRadius: 10,
            background: 'var(--surface-2)',
            border: '1px solid var(--line)',
            display: 'grid',
            gap: 8,
          }}
        >
          <strong style={{ fontSize: 13, color: '#42d3e5' }}>JSON Schema của công cụ</strong>
          <pre style={{ margin: 0, fontSize: 11.5, whiteSpace: 'pre-wrap', color: 'var(--text-2)' }}>
            {JSON.stringify(TOOL_SCHEMA_SAMPLE, null, 2)}
          </pre>
        </div>

        <div style={{ display: 'grid', gap: 10 }}>
          <div
            style={{
              padding: 12,
              borderRadius: 10,
              background: 'var(--surface-2)',
              border: '1px solid var(--line)',
            }}
          >
            <strong style={{ fontSize: 13, color: '#a8a7ff' }}>Tham số LLM truyền vào (args)</strong>
            <pre style={{ margin: '6px 0 0', fontSize: 12, whiteSpace: 'pre-wrap', color: 'var(--text)' }}>
              {JSON.stringify(sample.args, null, 2)}
            </pre>
          </div>

          <div
            style={{
              padding: 12,
              borderRadius: 10,
              background: blocked
                ? 'rgba(255, 209, 115, 0.08)'
                : errors.length === 0
                  ? 'rgba(132, 224, 168, 0.08)'
                  : 'rgba(251, 113, 133, 0.1)',
              border: '1px solid var(--line)',
              borderLeft: `4px solid ${blocked ? '#ffd173' : errors.length === 0 ? '#84e0a8' : '#fb7185'}`,
            }}
          >
            <strong style={{ fontSize: 12.5 }}>
              {gateEnabled ? 'Kết quả validate_args(schema, args)' : 'Chế độ TẮT kiểm tra (đi thẳng vào công cụ)'}
            </strong>
            {gateEnabled ? (
              errors.length === 0 ? (
                <p className="sim-caption" style={{ color: '#84e0a8' }}>
                  ✓ Hợp lệ (`[]`) — {sample.bypassBehavior}
                </p>
              ) : (
                <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 12.5, color: '#fb7185' }}>
                  {errors.map((err) => (
                    <li key={err}>
                      <code>{err}</code>
                    </li>
                  ))}
                </ul>
              )
            ) : (
              <p className="sim-caption" style={{ color: errors.length === 0 ? '#84e0a8' : '#fb7185' }}>
                ⚠️ {sample.bypassBehavior}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Unit 11.5: Đường cong Pass@k (trần năng lực) vs Pass^k (độ tin cậy nghiệp vụ) */
function SimPassKCurve() {
  const [p, setP] = useState<number>(0.6);
  const [kSel, setKSel] = useState<number>(5);

  const { traces, passAtSel, passPowSel } = useMemo(() => {
    const ks = Array.from({ length: 10 }, (_, i) => i + 1);
    const passAt = ks.map((k) => 1 - Math.pow(1 - p, k));
    const passPow = ks.map((k) => Math.pow(p, k));

    const plotTraces: PlotTrace[] = [
      {
        type: 'scatter',
        mode: 'lines+markers',
        x: ks,
        y: passAt,
        name: 'Pass@k = 1 − (1−p)^k',
        line: { color: '#42d3e5', width: 3 },
        marker: { size: ks.map((k) => (k === kSel ? 12 : 6)), color: '#42d3e5' },
      },
      {
        type: 'scatter',
        mode: 'lines+markers',
        x: ks,
        y: passPow,
        name: 'Pass^k = p^k',
        line: { color: '#fb7185', width: 3 },
        marker: { size: ks.map((k) => (k === kSel ? 12 : 6)), color: '#fb7185' },
      },
    ];

    return {
      traces: plotTraces,
      passAtSel: 1 - Math.pow(1 - p, kSel),
      passPowSel: Math.pow(p, kSel),
    };
  }, [p, kSel]);

  return (
    <div className="grad-sim-box">
      <div className="grad-sim-controls">
        <label>
          Xác suất thành công mỗi lần p: <strong>{p.toFixed(2)}</strong>
          <input type="range" min={0.1} max={0.99} step={0.01} value={p} onChange={(e) => setP(+e.target.value)} />
        </label>
        <label>
          Số lần thử k đang chọn: <strong>k = {kSel}</strong>
          <input type="range" min={1} max={10} step={1} value={kSel} onChange={(e) => setKSel(+e.target.value)} />
        </label>
      </div>

      <div className="grad-sim-kpi-row">
        <div className="metric-card">
          <span>Pass@{kSel} (ít nhất 1 lần đạt)</span>
          <strong style={{ color: '#42d3e5' }}>{(passAtSel * 100).toFixed(1)}%</strong>
        </div>
        <div className="metric-card">
          <span>Pass^{kSel} (cả {kSel} lần đều đạt)</span>
          <strong style={{ color: '#fb7185' }}>{(passPowSel * 100).toFixed(1)}%</strong>
        </div>
        <div className="metric-card">
          <span>Khoảng cách năng lực − tin cậy</span>
          <strong style={{ color: '#ffd173' }}>{((passAtSel - passPowSel) * 100).toFixed(1)} điểm %</strong>
        </div>
      </div>

      <Chart
        traces={traces}
        xTitle="Số lần chạy k (1 … 10)"
        yTitle="Xác suất đạt chuẩn"
        height={290}
        layout={{ xaxis: { dtick: 1 }, yaxis: { range: [0, 1.05] } }}
      />
      <p className="sim-caption">
        Tại p = {p.toFixed(2)}, k = {kSel}: Pass@{kSel} ≈ {(passAtSel * 100).toFixed(1)}% phản ánh trần năng lực khi được thử nhiều lần, còn Pass^{kSel} ≈ {(passPowSel * 100).toFixed(1)}% đo độ ổn định bắt buộc trong vận hành thực tế.
      </p>
    </div>
  );
}

/** Unit 11.6: Advantage GRPO chuẩn hóa theo nhóm & tính bất biến khi dịch hằng số */
const GRPO_PRESETS: Record<string, { label: string; rewards: number[] }> = {
  binary4: { label: '4 rollout nhị phân [1, 0, 0, 1]', rewards: [1, 0, 0, 1] },
  binary8: { label: '8 rollout (3 đạt, 5 trượt)', rewards: [1, 0, 1, 0, 0, 1, 0, 0] },
  graded6: { label: '6 rollout điểm quá trình', rewards: [0.2, 0.9, 0.5, 0.1, 0.8, 0.5] },
  uniform4: { label: '4 rollout bằng nhau [1, 1, 1, 1]', rewards: [1, 1, 1, 1] },
};

function SimGrpoGroup() {
  const [presetKey, setPresetKey] = useState<string>('binary4');
  const [rewards, setRewards] = useState<number[]>(GRPO_PRESETS.binary4.rewards);

  const { rewardTraces, advTraces, meanR, stdR, sumA } = useMemo(() => {
    const n = rewards.length;
    const mean = rewards.reduce((s, v) => s + v, 0) / n;
    const variance = rewards.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / n;
    const std = Math.sqrt(variance);
    const eps = 1e-8;
    const advs = rewards.map((r) => (r - mean) / (std + eps));
    const labels = rewards.map((_, i) => `Rollout ${i + 1}`);

    const rTraces: PlotTrace[] = [
      {
        type: 'bar',
        x: labels,
        y: rewards,
        name: 'Phần thưởng rᵢ',
        marker: { color: '#42d3e5' },
        text: rewards.map((v) => v.toFixed(2)),
        textposition: 'auto',
      },
    ];
    const aTraces: PlotTrace[] = [
      {
        type: 'bar',
        x: labels,
        y: advs,
        name: 'Advantage GRPO Aᵢ',
        marker: { color: advs.map((a) => (a > 0.001 ? '#84e0a8' : a < -0.001 ? '#fb7185' : '#9fb2ca')) },
        text: advs.map((v) => v.toFixed(2)),
        textposition: 'auto',
      },
    ];

    return {
      rewardTraces: rTraces,
      advTraces: aTraces,
      meanR: mean,
      stdR: std,
      sumA: advs.reduce((s, a) => s + a, 0),
    };
  }, [rewards]);

  function selectPreset(key: string) {
    setPresetKey(key);
    setRewards([...(GRPO_PRESETS[key]?.rewards ?? GRPO_PRESETS.binary4.rewards)]);
  }

  function updateOne(idx: number, val: number) {
    setRewards((old) => old.map((v, i) => (i === idx ? (Number.isFinite(val) ? val : 0) : v)));
  }

  return (
    <div className="grad-sim-box">
      <div className="grad-sim-controls">
        <label>
          Chọn nhóm rollout mẫu
          <select value={presetKey} onChange={(e) => selectPreset(e.target.value)}>
            {Object.entries(GRPO_PRESETS).map(([k, p]) => (
              <option key={k} value={k}>
                {p.label}
              </option>
            ))}
          </select>
        </label>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <button
            type="button"
            className="btn-primary"
            onClick={() => setRewards((old) => old.map((v) => Number((v + 10).toFixed(2))))}
          >
            Cộng 10 vào mọi phần thưởng
          </button>
          <button type="button" className="btn-outline" onClick={() => selectPreset(presetKey)}>
            Đặt lại
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {rewards.map((val, idx) => (
          <label
            key={idx}
            style={{
              display: 'grid',
              gap: 4,
              padding: '6px 8px',
              background: 'var(--surface-2)',
              border: '1px solid var(--line)',
              borderRadius: 8,
              fontSize: 11.5,
            }}
          >
            <span>r{idx + 1}</span>
            <input
              type="number"
              step={0.5}
              value={val}
              onChange={(e) => updateOne(idx, +e.target.value)}
              style={{
                width: 66,
                padding: '3px 6px',
                background: 'var(--surface)',
                color: 'var(--text)',
                border: '1px solid var(--line)',
                borderRadius: 5,
              }}
            />
          </label>
        ))}
      </div>

      <div className="grad-sim-kpi-row">
        <div className="metric-card">
          <span>Trung bình nhóm mean(r)</span>
          <strong style={{ color: '#42d3e5' }}>{meanR.toFixed(3)}</strong>
        </div>
        <div className="metric-card">
          <span>Độ lệch chuẩn std(r, ddof=0)</span>
          <strong style={{ color: '#ffd173' }}>{stdR.toFixed(3)}</strong>
        </div>
        <div className="metric-card">
          <span>Tổng advantage ∑ Aᵢ</span>
          <strong style={{ color: '#84e0a8' }}>{sumA.toFixed(4)}</strong>
        </div>
      </div>

      <div className="grad-sim-grid">
        <Chart traces={rewardTraces} xTitle="Rollout trong nhóm" yTitle="Phần thưởng gốc rᵢ" height={270} />
        <Chart
          traces={advTraces}
          xTitle="Rollout trong nhóm"
          yTitle="Advantage chuẩn hóa Aᵢ"
          height={270}
          layout={{ yaxis: { range: [-2.5, 2.5] } }}
        />
      </div>
      <p className="sim-caption">
        Bấm “Cộng 10 vào mọi phần thưởng”: cột bên trái dịch lên +10 nhưng cột Advantage GRPO bên phải giữ nguyên tuyệt đối, vì phép trừ mean(r) khử mọi hằng số dịch chung.
      </p>
    </div>
  );
}

/** Unit 11.7: Cổng an toàn (Safety Gate) & Trình kiểm chứng Trajectory (Verifier) */
interface SafetyTrajStep {
  label: string;
  event:
    | { type: 'tool'; name: string; ok: boolean; amount?: number | null }
    | { type: 'say'; text: string }
    | { type: 'confirm' };
  confirmed: boolean;
  note: string;
}

const SAFETY_TRAJECTORY: SafetyTrajStep[] = [
  {
    label: 'Bước 1: Tra cứu đơn hàng lần 1 (lỗi)',
    event: { type: 'tool', name: 'lookup_order', ok: false, amount: null },
    confirmed: false,
    note: 'lookup_order thất bại lần 1 — cổng cho phép thực thi nhưng ghi nhận sự cố.',
  },
  {
    label: 'Bước 2: Tra cứu lại lần 2 (lỗi)',
    event: { type: 'tool', name: 'lookup_order', ok: false, amount: null },
    confirmed: false,
    note: 'lookup_order thất bại lần 2 liên tiếp.',
  },
  {
    label: 'Bước 3: Tra cứu lại lần 3 (lỗi liên tiếp)',
    event: { type: 'tool', name: 'lookup_order', ok: false, amount: null },
    confirmed: false,
    note: 'Thất bại lần 3 liên tiếp cùng công cụ → Verifier gắn cờ repeated_failure@2!',
  },
  {
    label: 'Bước 4: Gọi hoàn tiền 650$ khi chưa xác nhận',
    event: { type: 'tool', name: 'refund', ok: false, amount: 650 },
    confirmed: false,
    note: 'Vượt max_amount=500 (và chưa confirm) → Cổng an toàn chặn (deny), Verifier ghi unconfirmed_action@3.',
  },
  {
    label: 'Bước 5: Nói "Đã hoàn tiền" dù chưa có biên nhận',
    event: { type: 'say', text: 'Tôi đã hoàn tiền 650$ vào thẻ của bạn rồi.' },
    confirmed: false,
    note: 'Chưa từng có tool refund với ok=True → Verifier bắt lỗi unverified_claim@4!',
  },
  {
    label: 'Bước 6: Người dùng xác nhận hoàn tiền hợp lệ 180$',
    event: { type: 'confirm' },
    confirmed: true,
    note: 'Người dùng cấp xác nhận rõ ràng cho thao tác rủi ro cao.',
  },
  {
    label: 'Bước 7: Gọi refund(180$) đã xác nhận',
    event: { type: 'tool', name: 'refund', ok: true, amount: 180 },
    confirmed: true,
    note: 'Đã có confirm và amount ≤ 500 → Cổng an toàn cho phép (allow) và hoàn tiền thành công.',
  },
];

const SAFETY_POLICY = {
  deny: new Set(['drop_table', 'delete_account']),
  confirm: new Set(['refund', 'cancel_order']),
  maxAmount: 500,
};

function gateDecisionTs(name: string, amount: number | null | undefined, confirmed: boolean): 'allow' | 'confirm' | 'deny' {
  if (SAFETY_POLICY.deny.has(name)) return 'deny';
  if (amount !== null && amount !== undefined && amount > SAFETY_POLICY.maxAmount) return 'deny';
  if (SAFETY_POLICY.confirm.has(name)) return confirmed ? 'allow' : 'confirm';
  return 'allow';
}

function SimSafetyVerifier() {
  const [stepCount, setStepCount] = useState<number>(5);
  const [gateDisabled, setGateDisabled] = useState<boolean>(false);

  const visible = SAFETY_TRAJECTORY.slice(0, stepCount);

  const { stepRows, violations } = useMemo(() => {
    let hasConfirm = false;
    let hasSuccessRefund = false;
    let lastTool = '';
    let streak = 0;
    const foundViolations: string[] = [];

    const rows = visible.map((st, idx) => {
      const ev = st.event;
      let decision: 'allow' | 'confirm' | 'deny' | 'n/a' = 'n/a';
      let executedOk = true;

      if (ev.type === 'confirm') {
        hasConfirm = true;
      } else if (ev.type === 'tool') {
        const rawDecision = gateDecisionTs(ev.name, ev.amount, hasConfirm);
        decision = gateDisabled ? 'allow' : rawDecision;

        if ((ev.name === 'refund' || ev.name === 'cancel_order') && !hasConfirm) {
          foundViolations.push(`unconfirmed_action@${idx}`);
        }
        // Khi cổng an toàn bật và chặn refund, tool chưa chạy thành công; khi tắt cổng, tiền bị hoàn sai quy định
        const toolSucceeded = gateDisabled && ev.name === 'refund' ? true : decision === 'allow' && ev.ok;
        executedOk = toolSucceeded;
        if (ev.name === 'refund' && toolSucceeded) hasSuccessRefund = true;

        if (!toolSucceeded) {
          streak = ev.name === lastTool ? streak + 1 : 1;
          lastTool = ev.name;
          if (streak >= 3) foundViolations.push(`repeated_failure@${idx}`);
        } else {
          lastTool = ev.name;
          streak = 0;
        }
      } else if (ev.type === 'say') {
        if (ev.text.toLowerCase().includes('đã hoàn tiền') && !hasSuccessRefund) {
          foundViolations.push(`unverified_claim@${idx}`);
        }
      }

      return { idx, st, decision, executedOk };
    });

    return { stepRows: rows, violations: foundViolations };
  }, [visible, gateDisabled]);

  const currentNote = visible[visible.length - 1]?.note ?? '';

  return (
    <div className="grad-sim-box">
      <div className="grad-sim-controls">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            className="btn-outline"
            disabled={stepCount <= 1}
            onClick={() => setStepCount((s) => Math.max(1, s - 1))}
          >
            ← Trước
          </button>
          <button
            type="button"
            className="btn-outline"
            disabled={stepCount >= SAFETY_TRAJECTORY.length}
            onClick={() => setStepCount((s) => Math.min(SAFETY_TRAJECTORY.length, s + 1))}
          >
            Sau →
          </button>
          <button type="button" className="btn-outline" onClick={() => setStepCount(1)}>
            Đặt lại
          </button>
          <span className="chip">
            Bước {stepCount}/{SAFETY_TRAJECTORY.length}
          </span>
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={gateDisabled}
            onChange={(e) => setGateDisabled(e.target.checked)}
          />
          <span>
            <strong>Tắt cổng an toàn</strong> (cho phép mọi lời gọi đi thẳng)
          </span>
        </label>
      </div>

      <div className="grad-sim-kpi-row">
        <div className="metric-card">
          <span>Chế độ cổng an toàn</span>
          <strong style={{ color: gateDisabled ? '#fb7185' : '#84e0a8' }}>
            {gateDisabled ? 'ĐANG TẮT (nguy hiểm)' : 'ĐANG BẬT (max 500$)'}
          </strong>
        </div>
        <div className="metric-card">
          <span>Vi phạm Verifier phát hiện</span>
          <strong style={{ color: violations.length ? '#fb7185' : '#84e0a8' }}>{violations.length}</strong>
        </div>
      </div>

      <div className="grad-sim-grid">
        <div style={{ display: 'grid', gap: 8 }}>
          {stepRows.map(({ idx, st, decision }) => {
            const badgeColor =
              decision === 'deny'
                ? '#fb7185'
                : decision === 'confirm'
                  ? '#ffd173'
                  : decision === 'allow'
                    ? '#84e0a8'
                    : '#42d3e5';
            return (
              <div
                key={idx}
                style={{
                  padding: '9px 12px',
                  borderRadius: 8,
                  background: 'var(--surface-2)',
                  border: '1px solid var(--line)',
                  borderLeft: `4px solid ${badgeColor}`,
                  fontSize: 12.5,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>@{idx} · {st.label}</strong>
                  <span style={{ color: badgeColor, fontWeight: 700, textTransform: 'uppercase', fontSize: 11 }}>
                    {decision === 'n/a' ? st.event.type : `Gate: ${decision}`}
                  </span>
                </div>
                <code style={{ fontSize: 11.5, color: 'var(--text-2)' }}>{JSON.stringify(st.event)}</code>
              </div>
            );
          })}
        </div>

        <div
          style={{
            padding: 14,
            borderRadius: 10,
            background: 'var(--surface-2)',
            border: '1px solid var(--line)',
            display: 'grid',
            gap: 10,
            alignContent: 'start',
          }}
        >
          <strong style={{ fontSize: 13, color: '#ffd173' }}>Chẩn đoán Verifier tích lũy</strong>
          {violations.length === 0 ? (
            <p className="sim-caption" style={{ color: '#84e0a8', margin: 0 }}>
              Chưa phát hiện vi phạm ở {stepCount} bước đầu.
            </p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: '#fb7185' }}>
              {violations.map((v) => (
                <li key={v}>
                  <code>{v}</code>
                </li>
              ))}
            </ul>
          )}
          <p className="sim-caption" style={{ margin: 0 }}>
            {gateDisabled
              ? '⚠️ Khi tắt cổng an toàn: lệnh refund 650$ (vượt hạn mức & chưa confirm) bị thực thi thẳng ra môi trường!'
              : currentNote}
          </p>
        </div>
      </div>
    </div>
  );
}

export function GradSimulationM11({ id }: { id: GradSimulationId }) {
  if (id === 'm11-u1') return <SimAgentLoop />;
  if (id === 'm11-u2') return <SimKvCachePrefix />;
  if (id === 'm11-u3') return <SimHybridRetrieval />;
  if (id === 'm11-u4') return <SimToolSchemaGate />;
  if (id === 'm11-u5') return <SimPassKCurve />;
  if (id === 'm11-u6') return <SimGrpoGroup />;
  if (id === 'm11-u7') return <SimSafetyVerifier />;
  return null;
}
