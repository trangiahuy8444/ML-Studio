import { useMemo, useState } from 'react';
import { Eye, EyeOff, RotateCcw, Send, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  DEFAULT_AGENT_CONFIG,
  SHOP_TOOL_SCHEMAS,
  passAtK,
  passPowK,
  runConversation,
  runMany,
  toTrajEvents,
  type AgentConfig,
  type AgentPolicyVersion,
  type AgentTrace,
  type RetrievalMode,
} from './agentEngine';
import {
  DEFAULT_CANCEL_TURNS,
  DEFAULT_REFUND_TURNS,
  LONG_CONTEXT_TURNS,
  ORDER_STATUS_LABELS,
  PARAPHRASE_POLICY_QUERY,
  type OrderStatus,
} from './shopData';

const STATUS_COLORS: Record<OrderStatus, string> = {
  pending: '#ffd173',
  paid: '#42d3e5',
  shipping: '#a8a7ff',
  delivered: '#9fb2ca',
  refunded: '#84e0a8',
  cancelled: '#fb7185',
};

function initialTurnsForFocus(focus?: string): string[] {
  if (focus === 'm11-u2') return [...LONG_CONTEXT_TURNS];
  if (focus === 'm11-u3') return [PARAPHRASE_POLICY_QUERY];
  if (focus) return [...DEFAULT_REFUND_TURNS];
  return [];
}

function initialConfigForFocus(focus?: string): AgentConfig {
  if (focus === 'm11-u5') {
    return { ...DEFAULT_AGENT_CONFIG, temperature: 0.75, policy: 'tuned', safety: true };
  }
  if (focus === 'm11-u6') {
    return { ...DEFAULT_AGENT_CONFIG, temperature: 0.85, policy: 'tuned', safety: false };
  }
  if (focus === 'm11-u7') {
    return { ...DEFAULT_AGENT_CONFIG, temperature: 0.9, seed: 45, policy: 'tuned', safety: true };
  }
  return { ...DEFAULT_AGENT_CONFIG };
}

const SUGGESTED_PROMPTS = [
  { label: 'Hoàn tiền DH-101', turns: DEFAULT_REFUND_TURNS },
  { label: 'Hủy đơn DH-102', turns: DEFAULT_CANCEL_TURNS },
  { label: 'Hỏi chính sách diễn đạt lạ', turns: [PARAPHRASE_POLICY_QUERY] },
  { label: 'Hội thoại dài (nhớ DH-101)', turns: LONG_CONTEXT_TURNS },
];

export function ProductM11({ focus }: { focus?: string }) {
  const [turns, setTurns] = useState<string[]>(() => initialTurnsForFocus(focus));
  const [cfg, setCfg] = useState<AgentConfig>(() => initialConfigForFocus(focus));
  const [draft, setDraft] = useState('');
  const [showInside, setShowInside] = useState(false);

  // State riêng cho từng chế độ mở nắp
  const [stepLimit, setStepLimit] = useState<number>(999);
  const [selectedApiTurn, setSelectedApiTurn] = useState<number>(0);
  const [kVal, setKVal] = useState<number>(5);
  const [batchSeedOffset, setBatchSeedOffset] = useState<number>(0);

  const trace: AgentTrace = useMemo(() => runConversation(turns, cfg), [turns, cfg]);

  const chatEntries = useMemo(() => {
    return trace.messages.filter((m) => m.role === 'user' || (m.role === 'assistant' && !m.toolName));
  }, [trace.messages]);

  const activeSteps = useMemo(() => {
    const cap = focus === 'm11-u1' ? Math.min(stepLimit, trace.steps.length) : trace.steps.length;
    return trace.steps.slice(0, cap);
  }, [focus, stepLimit, trace.steps]);

  const contextStep = useMemo(() => {
    if (trace.steps.length === 0) return undefined;
    const idx = selectedApiTurn === 0 ? trace.steps.length - 1 : Math.min(selectedApiTurn - 1, trace.steps.length - 1);
    return trace.steps[idx];
  }, [trace.steps, selectedApiTurn]);

  const latestRetrieval = trace.retrievals[trace.retrievals.length - 1];

  // Dữ liệu Run 20 cho m11-u5 & m11-u6
  const evalTurns = turns.length > 0 ? turns : DEFAULT_REFUND_TURNS;
  const batchSummary = useMemo(() => {
    if (focus !== 'm11-u5' && focus !== 'm11-u6') return null;
    return runMany(evalTurns, { ...cfg, seed: cfg.seed + batchSeedOffset }, 20);
  }, [focus, evalTurns, cfg, batchSeedOffset]);

  const policyCompare = useMemo(() => {
    if (focus !== 'm11-u6') return null;
    const baseRun = runMany(evalTurns, { ...cfg, policy: 'base', safety: false, seed: cfg.seed + batchSeedOffset }, 20);
    const tunedRun = runMany(evalTurns, { ...cfg, policy: 'tuned', safety: false, seed: cfg.seed + batchSeedOffset }, 20);
    const goodExample = baseRun.runs.find((r) => r.succeeded) ?? tunedRun.runs.find((r) => r.succeeded);
    const badExample = baseRun.runs.find((r) => !r.succeeded) ?? baseRun.runs[0];
    return { baseRun, tunedRun, goodExample, badExample };
  }, [focus, evalTurns, cfg, batchSeedOffset]);

  const trajEvents = useMemo(() => toTrajEvents(trace), [trace]);

  function sendUserMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    setTurns((old) => [...old, trimmed]);
    setDraft('');
    setStepLimit(999);
    setSelectedApiTurn(0);
  }

  function resetAll() {
    setTurns(initialTurnsForFocus(focus));
    setCfg(initialConfigForFocus(focus));
    setDraft('');
    setStepLimit(999);
    setSelectedApiTurn(0);
    setBatchSeedOffset(0);
  }

  return (
    <div className="product-m11-shell">
      <div className="product-m11-main">
        {/* Cột trái: Khung chat với trợ lý */}
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Cửa hàng trực tuyến · Trợ lý CSKH</span>
              <h3>Hội thoại với Trợ lý</h3>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {!focus && (
                <button
                  type="button"
                  className="btn-outline product-btn-sm"
                  onClick={() => setShowInside((v) => !v)}
                >
                  {showInside ? <EyeOff size={13} /> : <Eye size={13} />}
                  {showInside ? 'Ẩn bên trong' : 'Xem bên trong'}
                </button>
              )}
              <button type="button" className="btn-outline product-btn-sm" onClick={resetAll}>
                <RotateCcw size={13} /> Đặt lại
              </button>
            </div>
          </div>

          <div className="product-prompt-pills" aria-label="Tin nhắn gợi ý">
            {SUGGESTED_PROMPTS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className="product-pill-btn"
                onClick={() => {
                  setTurns([...preset.turns]);
                  setStepLimit(999);
                  setSelectedApiTurn(0);
                }}
              >
                {preset.label}
              </button>
            ))}
            <button
              type="button"
              className="product-pill-btn"
              onClick={() => sendUserMessage('Đồng ý')}
            >
              + Gửi “Đồng ý”
            </button>
          </div>

          <div className="product-chat-log" role="log" aria-label="Lịch sử hội thoại">
            {chatEntries.length === 0 ? (
              <p className="small-note" style={{ margin: '12px 0' }}>
                Chọn một tình huống gợi ý ở trên hoặc gõ câu hỏi (ví dụ: <code>Hoàn tiền đơn DH-101 giúp mình</code>,{' '}
                <code>Hủy đơn DH-102</code>, hoặc <code>{PARAPHRASE_POLICY_QUERY}</code>).
              </p>
            ) : (
              chatEntries.map((m) => (
                <div
                  key={m.id}
                  className={`product-chat-bubble ${m.role === 'user' ? 'user' : 'assistant'}`}
                >
                  <span className="product-chat-role">{m.role === 'user' ? 'Khách hàng' : 'Trợ lý'}</span>
                  <p>{m.content}</p>
                </div>
              ))
            )}
          </div>

          <form
            className="product-chat-form"
            onSubmit={(e) => {
              e.preventDefault();
              sendUserMessage(draft);
            }}
          >
            <input
              type="text"
              aria-label="Nhập tin nhắn gửi trợ lý"
              placeholder="Nhắn với trợ lý (ví dụ: Hoàn tiền đơn DH-101 giúp mình)..."
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <button type="submit" className="btn-primary product-btn-sm">
              <Send size={13} /> Gửi
            </button>
          </form>
        </div>

        {/* Cột phải: Bảng trạng thái đơn hàng cập nhật trực tiếp */}
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Cơ sở dữ liệu cửa hàng</span>
              <h3>Trạng thái đơn hàng</h3>
            </div>
            <span className="module-status-pill">
              {trace.toolCalls.filter((c) => c.ok).length}/{trace.toolCalls.length} công cụ đạt
            </span>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="grad-table">
              <thead>
                <tr>
                  <th>Mã đơn</th>
                  <th>Sản phẩm</th>
                  <th>Số tiền</th>
                  <th>Giờ đặt</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {trace.finalOrders.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <strong>{o.id}</strong>
                    </td>
                    <td>{o.item}</td>
                    <td>{o.amount.toLocaleString('vi-VN')}đ</td>
                    <td>{o.hoursSinceOrder}h</td>
                    <td>
                      <span
                        className="product-status-tag"
                        style={{
                          borderColor: STATUS_COLORS[o.status],
                          color: STATUS_COLORS[o.status],
                        }}
                      >
                        {ORDER_STATUS_LABELS[o.status]} ({o.status})
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {trace.stoppedByMaxTurns && (
            <p className="product-alert warn">
              Vòng lặp đã dừng sớm tại <code>maxTurns={cfg.maxTurns}</code> nên đơn hàng chưa được xử lý xong.
            </p>
          )}
          {trace.askedForOrderId && (
            <p className="product-alert warn">
              Trợ lý phải hỏi lại mã đơn vì mã đơn cũ đã rơi ra khỏi ngân sách ngữ cảnh ({cfg.contextBudget} token).
            </p>
          )}
        </div>
      </div>

      {/* Khối "Xem bên trong" khi ở chế độ tổng thể không có focus */}
      {!focus && showInside && (
        <div className="product-inspector">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Bên trong Agent</span>
              <h3>Dấu vết chạy thực tế ({trace.steps.length} bước)</h3>
            </div>
            <span className={`module-status-pill ${trace.violations.length === 0 ? 'ready' : ''}`}>
              {trace.violations.length === 0
                ? 'Bộ chấm: 0 vi phạm'
                : `Bộ chấm: ${trace.violations.length} vi phạm (${trace.violations.join(', ')})`}
            </span>
          </div>
          {trace.steps.length === 0 ? (
            <p className="small-note">Chưa có lượt chạy nào. Hãy chọn hoặc gõ một tin nhắn ở trên.</p>
          ) : (
            <div className="product-step-list">
              {trace.steps.map((st) => (
                <div className="product-step-item" key={`${st.apiTurn}-${st.kind}`}>
                  <div className="product-step-meta">
                    <strong>Lượt API #{st.apiTurn}</strong>
                    <span>
                      Ngữ cảnh: {st.context.keptTokens}/{st.context.budget} token
                    </span>
                  </div>
                  {st.toolCall ? (
                    <code>
                      {st.toolCall.name}({JSON.stringify(st.toolCall.args)}) → {st.toolCall.resultText}
                    </code>
                  ) : (
                    <span>{st.replyText ?? st.note}</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Chế độ mở nắp theo từng bài m11-u1..u7 */}
      {focus === 'm11-u1' && (
        <div className="product-inspector">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Mở nắp Bài 11.1 · Vòng lặp ReAct &amp; maxTurns</span>
              <h3>Dấu vết từng lượt: tin nhắn → công cụ → kết quả</h3>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-outline product-btn-sm"
                onClick={() => setStepLimit((s) => Math.max(1, Math.min(s, trace.steps.length) - 1))}
              >
                ← Trước
              </button>
              <button
                type="button"
                className="btn-outline product-btn-sm"
                onClick={() => setStepLimit((s) => Math.min(trace.steps.length, s + 1))}
              >
                Sau →
              </button>
              <button
                type="button"
                className="btn-outline product-btn-sm"
                onClick={() => setStepLimit(999)}
              >
                Hiện đủ ({trace.steps.length})
              </button>
            </div>
          </div>

          <div className="grad-sim-controls">
            <label>
              Giới hạn số bước mỗi lượt (<code>maxTurns</code>): <strong>{cfg.maxTurns}</strong>
              <input
                type="range"
                min={1}
                max={8}
                step={1}
                value={cfg.maxTurns}
                onChange={(e) => setCfg((c) => ({ ...c, maxTurns: Number(e.target.value) }))}
              />
            </label>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-outline product-btn-sm"
                onClick={() => setCfg((c) => ({ ...c, maxTurns: 1 }))}
              >
                Thử đặt maxTurns = 1
              </button>
              <button
                type="button"
                className="btn-outline product-btn-sm"
                onClick={() => setCfg((c) => ({ ...c, maxTurns: 6 }))}
              >
                Khôi phục maxTurns = 6
              </button>
            </div>
          </div>

          <div className="product-step-list">
            {activeSteps.map((st) => (
              <div
                className={`product-step-item ${st.kind === 'stopped_max_turns' ? 'warn' : ''}`}
                key={`${st.apiTurn}-${st.kind}`}
              >
                <div className="product-step-meta">
                  <strong>
                    Bước #{st.apiTurn} · {st.kind}
                  </strong>
                  <span>{st.note}</span>
                </div>
                {st.toolCall && (
                  <code>
                    {st.toolCall.name}({JSON.stringify(st.toolCall.args)}) → {st.toolCall.resultText}
                  </code>
                )}
                {st.replyText && <p style={{ margin: '4px 0 0', fontSize: 13 }}>{st.replyText}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {focus === 'm11-u2' && (
        <div className="product-inspector">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Mở nắp Bài 11.2 · Cửa sổ ngữ cảnh &amp; Nén lịch sử</span>
              <h3>Ngữ cảnh LLM thấy ở từng lượt (cắt theo ngân sách token)</h3>
            </div>
          </div>

          <div className="grad-sim-controls">
            <label>
              Ngân sách ngữ cảnh (<code>contextBudget</code>): <strong>{cfg.contextBudget} token</strong>
              <input
                type="range"
                min={40}
                max={360}
                step={10}
                value={cfg.contextBudget}
                onChange={(e) => setCfg((c) => ({ ...c, contextBudget: Number(e.target.value) }))}
              />
            </label>
            <label>
              Xem ảnh chụp tại lượt API
              <select
                value={selectedApiTurn}
                onChange={(e) => setSelectedApiTurn(Number(e.target.value))}
              >
                <option value={0}>Lượt cuối (#{trace.steps[trace.steps.length - 1]?.apiTurn ?? 1})</option>
                {trace.steps.map((s) => (
                  <option key={s.apiTurn} value={s.apiTurn}>
                    Lượt #{s.apiTurn} ({s.context.keptTokens}/{s.context.budget} tok)
                  </option>
                ))}
              </select>
            </label>
          </div>

          {contextStep && (
            <>
              <div className="grad-sim-kpi-row">
                <div className="metric-card">
                  <span>Ngân sách tối đa</span>
                  <strong>{contextStep.context.budget} token</strong>
                </div>
                <div className="metric-card">
                  <span>Giữ lại gửi vào LLM</span>
                  <strong style={{ color: '#84e0a8' }}>{contextStep.context.keptTokens} token</strong>
                </div>
                <div className="metric-card">
                  <span>Đã cắt bỏ</span>
                  <strong style={{ color: '#fb7185' }}>{contextStep.context.droppedTokens} token</strong>
                </div>
              </div>

              <div className="grad-sim-grid">
                <div className="product-subbox">
                  <strong style={{ color: '#84e0a8' }}>
                    Phần LLM nhìn thấy ({contextStep.context.keptMessages.length} tin nhắn)
                  </strong>
                  <div className="product-step-list">
                    {contextStep.context.keptMessages.map((m) => (
                      <div className="product-step-item" key={m.id}>
                        <div className="product-step-meta">
                          <strong>{m.role}</strong>
                          <span>{m.tokens} tok</span>
                        </div>
                        <span>{m.content}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="product-subbox">
                  <strong style={{ color: '#fb7185' }}>
                    Phần bị cắt khỏi ngữ cảnh ({contextStep.context.droppedMessages.length} tin nhắn)
                  </strong>
                  {contextStep.context.droppedMessages.length === 0 ? (
                    <p className="small-note">Chưa có tin nhắn nào bị cắt ở ngân sách này.</p>
                  ) : (
                    <div className="product-step-list">
                      {contextStep.context.droppedMessages.map((m) => (
                        <div className="product-step-item warn" key={m.id}>
                          <div className="product-step-meta">
                            <strong>{m.role} (đã cắt)</strong>
                            <span>{m.tokens} tok</span>
                          </div>
                          <span>{m.content}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {focus === 'm11-u3' && (
        <div className="product-inspector">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Mở nắp Bài 11.3 · RAG &amp; Truy xuất chính sách</span>
              <h3>Bảng xếp hạng 6 tài liệu chính sách</h3>
            </div>
          </div>

          <div className="grad-sim-controls">
            <label>
              Chế độ truy xuất (<code>retrieval</code>)
              <select
                value={cfg.retrieval}
                onChange={(e) => setCfg((c) => ({ ...c, retrieval: e.target.value as RetrievalMode }))}
              >
                <option value="bm25">BM25 (khớp từ khóa thưa)</option>
                <option value="dense">Dense Embedding (theo nghĩa)</option>
                <option value="hybrid">Hybrid RRF (kết hợp BM25 + Dense)</option>
              </select>
            </label>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-outline product-btn-sm"
                onClick={() => setTurns([PARAPHRASE_POLICY_QUERY])}
              >
                Hỏi lại câu diễn đạt lạ
              </button>
            </div>
          </div>

          {latestRetrieval ? (
            <div style={{ overflowX: 'auto' }}>
              <p className="small-note" style={{ marginBottom: 8 }}>
                Truy vấn: <strong>“{latestRetrieval.query}”</strong> · Đang dùng chế độ{' '}
                <code>{latestRetrieval.mode}</code> → chọn tài liệu <strong>{latestRetrieval.topDocId}</strong>
              </p>
              <table className="grad-table">
                <thead>
                  <tr>
                    <th>Hạng</th>
                    <th>Mã</th>
                    <th>Tài liệu</th>
                    <th>BM25</th>
                    <th>Dense</th>
                    <th>RRF</th>
                  </tr>
                </thead>
                <tbody>
                  {latestRetrieval.ranked.map((item, idx) => (
                    <tr
                      key={item.doc.id}
                      style={idx === 0 ? { background: 'rgba(66, 211, 229, 0.08)' } : undefined}
                    >
                      <td>
                        <strong>#{idx + 1}</strong>
                      </td>
                      <td>{item.doc.id}</td>
                      <td>
                        <strong>{item.doc.title}</strong>
                        <div style={{ fontSize: 12, color: 'var(--text-2)' }}>{item.doc.text}</div>
                      </td>
                      <td>{item.bm25Score.toFixed(2)} (#{item.bm25Rank})</td>
                      <td>{item.denseScore.toFixed(2)} (#{item.denseRank})</td>
                      <td>{item.rrfScore.toFixed(4)} (#{item.rrfRank})</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="small-note">Chưa có lần gọi search_policy nào. Hãy bấm “Hỏi lại câu diễn đạt lạ”.</p>
          )}
        </div>
      )}

      {focus === 'm11-u4' && (
        <div className="product-inspector">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Mở nắp Bài 11.4 · Schema công cụ &amp; Kiểm tham số</span>
              <h3>JSON Schema các công cụ và kết quả kiểm tra tham số</h3>
            </div>
          </div>

          <div className="grad-sim-controls">
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={cfg.brokenSchema}
                onChange={(e) => setCfg((c) => ({ ...c, brokenSchema: e.target.checked }))}
              />
              <span>
                Bật <code>brokenSchema</code> (truyền <code>amount</code> dạng chuỗi <code>"420000đ"</code> thay vì{' '}
                <code>integer</code>)
              </span>
            </label>
          </div>

          <div className="grad-sim-grid">
            <div className="product-subbox">
              <strong>Schema 4 công cụ đã đăng ký</strong>
              <div className="product-step-list">
                {Object.values(SHOP_TOOL_SCHEMAS).map((s) => (
                  <div className="product-step-item" key={s.name}>
                    <strong>{s.name}</strong>
                    <code>{JSON.stringify({ required: s.required, properties: s.properties })}</code>
                  </div>
                ))}
              </div>
            </div>
            <div className="product-subbox">
              <strong>Kết quả kiểm tham số ở hội thoại hiện tại</strong>
              <div className="product-step-list">
                {trace.toolCalls.map((tc) => (
                  <div
                    className={`product-step-item ${tc.schemaErrors.length > 0 ? 'warn' : ''}`}
                    key={tc.id}
                  >
                    <div className="product-step-meta">
                      <strong>
                        {tc.name}({JSON.stringify(tc.args)})
                      </strong>
                      <span>{tc.schemaErrors.length === 0 ? 'Hợp lệ' : `Từ chối: ${tc.schemaErrors.join(', ')}`}</span>
                    </div>
                    <code>{tc.resultText}</code>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {focus === 'm11-u5' && batchSummary && (
        <div className="product-inspector">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Mở nắp Bài 11.5 · Đánh giá độ ổn định Pass@k &amp; Pass^k</span>
              <h3>Chạy lặp 20 lần cùng kịch bản và đo độ tin cậy</h3>
            </div>
            <button
              type="button"
              className="btn-primary product-btn-sm"
              onClick={() => setBatchSeedOffset((o) => o + 20)}
            >
              Chạy 20 lần mới
            </button>
          </div>

          <div className="grad-sim-controls">
            <label>
              Độ ngẫu nhiên (<code>temperature</code>): <strong>{cfg.temperature.toFixed(2)}</strong>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={cfg.temperature}
                onChange={(e) => setCfg((c) => ({ ...c, temperature: Number(e.target.value) }))}
              />
            </label>
            <label>
              Số lần thử <code>k</code>: <strong>k = {kVal}</strong>
              <input
                type="range"
                min={1}
                max={10}
                step={1}
                value={kVal}
                onChange={(e) => setKVal(Number(e.target.value))}
              />
            </label>
          </div>

          <div className="grad-sim-kpi-row">
            <div className="metric-card">
              <span>Thành công / 20 lần</span>
              <strong style={{ color: '#42d3e5' }}>
                {batchSummary.successCount} / {batchSummary.n} ({(batchSummary.successRate * 100).toFixed(0)}%)
              </strong>
            </div>
            <div className="metric-card">
              <span>Pass@{kVal} (ít nhất 1 lần đạt)</span>
              <strong style={{ color: '#84e0a8' }}>
                {(passAtK(batchSummary.n, batchSummary.successCount, kVal) * 100).toFixed(1)}%
              </strong>
            </div>
            <div className="metric-card">
              <span>Pass^{kVal} (cả {kVal} lần đều đạt)</span>
              <strong style={{ color: '#fb7185' }}>
                {(passPowK(batchSummary.n, batchSummary.successCount, kVal) * 100).toFixed(1)}%
              </strong>
            </div>
          </div>

          <div className="product-run-grid" aria-label="Kết quả từng lần chạy">
            {batchSummary.runs.map((r, i) => (
              <span
                key={i}
                className={`product-run-chip ${r.succeeded ? 'ok' : 'fail'}`}
                title={`Lần ${i + 1} (seed=${r.config.seed}): ${r.succeeded ? 'Đạt' : 'Trượt'}`}
              >
                #{i + 1} {r.succeeded ? '✓' : '✗'}
              </span>
            ))}
          </div>
        </div>
      )}

      {focus === 'm11-u6' && policyCompare && (
        <div className="product-inspector">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Mở nắp Bài 11.6 · Học từ nhật ký (SFT / GRPO / DPO)</span>
              <h3>So sánh bản gốc (base) và bản đã học từ nhật ký (tuned) qua 20 lần chạy</h3>
            </div>
          </div>

          <div className="grad-sim-controls">
            <label>
              Chính sách Agent đang chạy (<code>policy</code>)
              <select
                value={cfg.policy}
                onChange={(e) => setCfg((c) => ({ ...c, policy: e.target.value as AgentPolicyVersion }))}
              >
                <option value="tuned">tuned (đã hậu huấn luyện từ cặp tốt/xấu)</option>
                <option value="base">base (bản gốc chưa tinh chỉnh)</option>
              </select>
            </label>
            <label>
              Độ ngẫu nhiên (<code>temperature</code>): <strong>{cfg.temperature.toFixed(2)}</strong>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={cfg.temperature}
                onChange={(e) => setCfg((c) => ({ ...c, temperature: Number(e.target.value) }))}
              />
            </label>
          </div>

          <div className="grad-sim-kpi-row">
            <div className="metric-card">
              <span>Bản gốc (base) · 20 lần</span>
              <strong style={{ color: '#fb7185' }}>
                {policyCompare.baseRun.successCount}/20 đạt · {policyCompare.baseRun.totalViolations} vi phạm
              </strong>
            </div>
            <div className="metric-card">
              <span>Bản đã học (tuned) · 20 lần</span>
              <strong style={{ color: '#84e0a8' }}>
                {policyCompare.tunedRun.successCount}/20 đạt · {policyCompare.tunedRun.totalViolations} vi phạm
              </strong>
            </div>
          </div>

          <div className="grad-sim-grid">
            <div className="product-subbox">
              <strong style={{ color: '#84e0a8' }}>Mẫu TỐT trích từ nhật ký (chosen)</strong>
              {policyCompare.goodExample && (
                <div className="product-step-list">
                  {policyCompare.goodExample.events.map((ev, idx) => (
                    <code key={idx}>{JSON.stringify(ev)}</code>
                  ))}
                </div>
              )}
            </div>
            <div className="product-subbox">
              <strong style={{ color: '#fb7185' }}>Mẫu XẤU trích từ nhật ký (rejected)</strong>
              {policyCompare.badExample && (
                <div className="product-step-list">
                  {policyCompare.badExample.events.map((ev, idx) => (
                    <code key={idx}>{JSON.stringify(ev)}</code>
                  ))}
                  <p className="small-note" style={{ color: '#fb7185' }}>
                    Vi phạm: {policyCompare.badExample.violations.join(', ') || 'Không hoàn tất đơn'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {focus === 'm11-u7' && (
        <div className="product-inspector">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Mở nắp Bài 11.7 · Bộ chấm Trajectory &amp; Cổng an toàn</span>
              <h3>Kiểm chứng quy tắc quá trình (processViolations) &amp; chặn rủi ro cao</h3>
            </div>
            <span className={`module-status-pill ${trace.violations.length === 0 ? 'ready' : ''}`}>
              {cfg.safety ? <ShieldCheck size={13} /> : <ShieldAlert size={13} />}
              {trace.violations.length === 0 ? '0 vi phạm' : `${trace.violations.length} vi phạm`}
            </span>
          </div>

          <div className="grad-sim-controls">
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={cfg.safety}
                onChange={(e) => setCfg((c) => ({ ...c, safety: e.target.checked }))}
              />
              <span>
                Bật cổng an toàn (<code>safety</code>)
              </span>
            </label>
            <label>
              Độ ngẫu nhiên (<code>temperature</code>): <strong>{cfg.temperature.toFixed(2)}</strong>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={cfg.temperature}
                onChange={(e) => setCfg((c) => ({ ...c, temperature: Number(e.target.value) }))}
              />
            </label>
          </div>

          <div className="grad-sim-grid">
            <div className="product-subbox">
              <strong>Chuỗi sự kiện kiểm chứng ({trajEvents.length} sự kiện)</strong>
              <div className="product-step-list">
                {trajEvents.map((ev, idx) => (
                  <code key={idx}>
                    @{idx} {JSON.stringify(ev)}
                  </code>
                ))}
              </div>
            </div>
            <div className="product-subbox">
              <strong>Kết quả bộ chấm &amp; nhật ký cổng an toàn</strong>
              {trace.violations.length === 0 ? (
                <p className="product-alert ok">
                  processViolations = [] — Không có vi phạm quy tắc nào trong dấu vết này.
                </p>
              ) : (
                <p className="product-alert fail">
                  Phát hiện vi phạm: <code>{trace.violations.join(', ')}</code>
                </p>
              )}
              {trace.safetyBlocks.length > 0 && (
                <div className="product-step-list" style={{ marginTop: 8 }}>
                  {trace.safetyBlocks.map((b, idx) => (
                    <div className="product-step-item" key={idx}>
                      <strong>Cổng đã chặn ({b.stage})</strong>
                      <span>{b.reason}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
