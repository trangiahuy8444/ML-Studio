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

export function GradSimulationM11({ id }: { id: GradSimulationId }) {
  if (id === 'm11-u1') return <SimAgentLoop />;
  if (id === 'm11-u2') return <SimKvCachePrefix />;
  if (id === 'm11-u3') return <SimHybridRetrieval />;
  return null;
}
