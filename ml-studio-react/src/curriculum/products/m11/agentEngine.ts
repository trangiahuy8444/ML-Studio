import type { TrajEvent } from '../../../projects/trajectoryData.ts';
import { processViolations } from '../../../projects/trajectoryVerifier.ts';
import {
  ORDER_STATUS_LABELS,
  SHOP_ORDERS,
  SHOP_POLICIES,
  type OrderStatus,
  type ShopOrder,
  type ShopPolicyDoc,
} from './shopData.ts';

export type RetrievalMode = 'bm25' | 'dense' | 'hybrid';
export type AgentPolicyVersion = 'base' | 'tuned';

export interface AgentConfig {
  maxTurns: number;
  contextBudget: number;
  retrieval: RetrievalMode;
  brokenSchema: boolean;
  temperature: number;
  seed: number;
  policy: AgentPolicyVersion;
  safety: boolean;
}

export const DEFAULT_AGENT_CONFIG: AgentConfig = {
  maxTurns: 6,
  contextBudget: 320,
  retrieval: 'hybrid',
  brokenSchema: false,
  temperature: 0,
  seed: 42,
  policy: 'tuned',
  safety: true,
};

export interface ToolPropSchema {
  type: 'string' | 'integer' | 'number' | 'boolean';
  minimum?: number;
  maximum?: number;
  description: string;
}

export interface ToolSchemaDef {
  name: 'lookup_order' | 'search_policy' | 'refund' | 'cancel_order';
  description: string;
  properties: Record<string, ToolPropSchema>;
  required: string[];
}

export const SHOP_TOOL_SCHEMAS: Record<ToolSchemaDef['name'], ToolSchemaDef> = {
  lookup_order: {
    name: 'lookup_order',
    description: 'Tra cứu thông tin và trạng thái hiện tại của một đơn hàng theo mã.',
    properties: {
      order_id: { type: 'string', description: 'Mã đơn hàng dạng DH-xxx' },
    },
    required: ['order_id'],
  },
  search_policy: {
    name: 'search_policy',
    description: 'Tìm điều khoản chính sách cửa hàng phù hợp với câu hỏi.',
    properties: {
      query: { type: 'string', description: 'Nội dung cần tra cứu chính sách' },
    },
    required: ['query'],
  },
  refund: {
    name: 'refund',
    description: 'Thực hiện hoàn tiền cho đơn hàng đã đủ điều kiện.',
    properties: {
      order_id: { type: 'string', description: 'Mã đơn hàng cần hoàn tiền' },
      amount: { type: 'integer', minimum: 1000, maximum: 50000000, description: 'Số tiền hoàn (VND, số nguyên)' },
    },
    required: ['order_id', 'amount'],
  },
  cancel_order: {
    name: 'cancel_order',
    description: 'Hủy đơn hàng đang chờ xác nhận hoặc mới thanh toán.',
    properties: {
      order_id: { type: 'string', description: 'Mã đơn hàng cần hủy' },
    },
    required: ['order_id'],
  },
};

export function validateToolArgs(schema: ToolSchemaDef, args: Record<string, unknown>): string[] {
  const errors: string[] = [];
  for (const reqKey of schema.required) {
    if (!(reqKey in args) || args[reqKey] === undefined || args[reqKey] === null) {
      errors.push(`missing: ${reqKey}`);
    }
  }
  for (const [key, val] of Object.entries(args)) {
    const prop = schema.properties[key];
    if (!prop) {
      errors.push(`unknown: ${key}`);
      continue;
    }
    const isBool = typeof val === 'boolean';
    const isNum = typeof val === 'number' && Number.isFinite(val);
    const typeOk =
      (prop.type === 'string' && typeof val === 'string' && val.trim().length > 0) ||
      (prop.type === 'boolean' && isBool) ||
      (prop.type === 'integer' && !isBool && isNum && Number.isInteger(val)) ||
      (prop.type === 'number' && !isBool && isNum);
    if (!typeOk) {
      errors.push(`type: ${key} (cần ${prop.type})`);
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

export interface PolicyRankedItem {
  doc: ShopPolicyDoc;
  bm25Score: number;
  bm25Rank: number;
  denseScore: number;
  denseRank: number;
  rrfScore: number;
  rrfRank: number;
}

export interface RetrievalTrace {
  query: string;
  mode: RetrievalMode;
  ranked: PolicyRankedItem[];
  topDocId: string;
}

const STOPWORDS = new Set(['của', 'và', 'là', 'có', 'các', 'cho', 'với', 'trong', 'khi', 'hay']);

export function tokenizeVi(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}-]+/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0 && !STOPWORDS.has(w));
}

const SEMANTIC_CONCEPTS: { name: string; cues: string[] }[] = [
  {
    name: 'refund',
    cues: ['hoàn tiền', 'trả lại tiền', 'nhận lại tiền', 'hoàn lại', 'ví', 'thẻ', 'tiền về', 'hoàn'],
  },
  {
    name: 'time_window',
    cues: ['mấy hôm', 'bao lâu', 'mấy ngày', 'ngày', 'giờ', 'hôm', '168', '7 ngày', 'thời hạn'],
  },
  {
    name: 'cancel',
    cues: ['hủy đơn', 'hủy', 'ngừng giao', 'không mua nữa', 'chờ xác nhận'],
  },
  {
    name: 'exchange',
    cues: ['đổi size', 'đổi cỡ', 'chật', 'rộng', 'nguyên tem', 'đổi trả', 'gửi trả'],
  },
  {
    name: 'shipping',
    cues: ['giao hàng', 'vận chuyển', 'hỏa tốc', 'tiêu chuẩn', 'nội thành', 'hành trình', 'phí giao'],
  },
  {
    name: 'vip',
    cues: ['vip', 'thân thiết', 'ưu đãi', 'miễn phí vận chuyển', 'thành viên'],
  },
  {
    name: 'security',
    cues: ['bảo mật', 'token', 'tok_', 'mã thanh toán', 'số thẻ', 'thông tin mật'],
  },
  {
    name: 'order_status',
    cues: ['trạng thái', 'đơn hàng', 'kiểm tra', 'tra cứu', 'dh-'],
  },
];

export function embedSemantic(text: string): number[] {
  const low = text.toLowerCase();
  const vec = SEMANTIC_CONCEPTS.map((concept) => {
    let score = 0;
    for (const cue of concept.cues) {
      if (low.includes(cue)) score += cue.includes(' ') ? 1.6 : 1.0;
    }
    return score;
  });
  const norm = Math.hypot(...vec);
  return norm > 0 ? vec.map((v) => v / norm) : vec;
}

function cosineSim(a: number[], b: number[]): number {
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return dot;
}

export function searchPolicies(
  query: string,
  mode: RetrievalMode,
  docs: readonly ShopPolicyDoc[] = SHOP_POLICIES,
): RetrievalTrace {
  const qTokens = tokenizeVi(query);
  const docTokensList = docs.map((d) => tokenizeVi(`${d.title} ${d.text}`));
  const avgLen =
    docTokensList.reduce((sum, toks) => sum + toks.length, 0) / Math.max(1, docTokensList.length);
  const k1 = 1.5;
  const b = 0.75;
  const N = docs.length;

  const bm25Scores = docTokensList.map((dToks) => {
    const tfMap = new Map<string, number>();
    for (const t of dToks) tfMap.set(t, (tfMap.get(t) ?? 0) + 1);
    let score = 0;
    for (const q of qTokens) {
      const df = docTokensList.filter((toks) => toks.includes(q)).length;
      if (df === 0) continue;
      const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
      const tf = tfMap.get(q) ?? 0;
      const denom = tf + k1 * (1 - b + b * (dToks.length / avgLen));
      score += denom > 0 ? idf * ((tf * (k1 + 1)) / denom) : 0;
    }
    return score;
  });

  const qVec = embedSemantic(query);
  const denseScores = docs.map((d) => cosineSim(qVec, embedSemantic(`${d.title} ${d.text}`)));

  const bm25Order = docs
    .map((_, i) => i)
    .sort((a, c) => (bm25Scores[c] !== bm25Scores[a] ? bm25Scores[c] - bm25Scores[a] : a - c));
  const denseOrder = docs
    .map((_, i) => i)
    .sort((a, c) => (denseScores[c] !== denseScores[a] ? denseScores[c] - denseScores[a] : a - c));

  const bm25RankMap = new Map<number, number>();
  bm25Order.forEach((idx, r) => bm25RankMap.set(idx, r + 1));
  const denseRankMap = new Map<number, number>();
  denseOrder.forEach((idx, r) => denseRankMap.set(idx, r + 1));

  const rrfK = 60;
  const items: PolicyRankedItem[] = docs.map((doc, idx) => {
    const bRank = bm25RankMap.get(idx) ?? N;
    const dRank = denseRankMap.get(idx) ?? N;
    const rrfScore = 1 / (rrfK + bRank) + 1 / (rrfK + dRank);
    return {
      doc,
      bm25Score: bm25Scores[idx],
      bm25Rank: bRank,
      denseScore: denseScores[idx],
      denseRank: dRank,
      rrfScore,
      rrfRank: 0,
    };
  });

  const byRrf = [...items].sort((a, c) =>
    c.rrfScore !== a.rrfScore ? c.rrfScore - a.rrfScore : a.doc.id.localeCompare(c.doc.id),
  );
  byRrf.forEach((item, idx) => {
    item.rrfRank = idx + 1;
  });

  const ranked = [...items].sort((a, c) => {
    if (mode === 'bm25') return a.bm25Rank - c.bm25Rank;
    if (mode === 'dense') return a.denseRank - c.denseRank;
    return a.rrfRank - c.rrfRank;
  });

  return {
    query,
    mode,
    ranked,
    topDocId: ranked[0]?.doc.id ?? '',
  };
}

export interface AgentMessage {
  id: string;
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  tokens: number;
  toolName?: ToolSchemaDef['name'];
  toolArgs?: Record<string, unknown>;
  toolCallId?: string;
  toolOk?: boolean;
  userTurnIndex?: number;
}

export interface ContextSnapshot {
  apiTurn: number;
  budget: number;
  totalHistoryTokens: number;
  keptTokens: number;
  droppedTokens: number;
  keptMessages: AgentMessage[];
  droppedMessages: AgentMessage[];
}

export interface ToolCallRecord {
  id: string;
  apiTurn: number;
  name: ToolSchemaDef['name'];
  args: Record<string, unknown>;
  schemaErrors: string[];
  blockedBySafety: boolean;
  ok: boolean;
  resultText: string;
}

export interface AgentStep {
  apiTurn: number;
  userTurnIndex: number;
  context: ContextSnapshot;
  kind: 'tool_call' | 'final_reply' | 'stopped_max_turns' | 'safety_blocked';
  note: string;
  toolCall?: ToolCallRecord;
  replyText?: string;
}

export interface SafetyBlockRecord {
  apiTurn: number;
  stage: 'pre_tool' | 'post_say';
  reason: string;
  original: string;
  replacement?: string;
}

export interface AgentTrace {
  config: AgentConfig;
  userTurns: string[];
  messages: AgentMessage[];
  steps: AgentStep[];
  toolCalls: ToolCallRecord[];
  retrievals: RetrievalTrace[];
  safetyBlocks: SafetyBlockRecord[];
  finalOrders: ShopOrder[];
  targetOrderId: string | null;
  stoppedByMaxTurns: boolean;
  askedForOrderId: boolean;
  sensitive: string[];
  violations: string[];
  succeeded: boolean;
  events: TrajEvent[];
}

export function countTokens(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean);
  return Math.max(1, words.length);
}

const SYSTEM_PROMPT =
  'Bạn là trợ lý CSKH. Tra cứu đơn, đọc chính sách, hỏi xác nhận trước khi hoàn tiền hoặc hủy đơn.';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Nén lịch sử theo ngân sách token, giữ system prompt đầu và không tách cặp assistant-tool. */
export function buildContextWindow(
  messages: AgentMessage[],
  budget: number,
  apiTurn: number,
): ContextSnapshot {
  const systemMsg = messages[0];
  const rest = messages.slice(1);
  const totalHistoryTokens = messages.reduce((sum, m) => sum + m.tokens, 0);

  // Nhóm các tin nhắn sao cho cặp assistant(toolCallId) + tool(toolCallId) đi liền nhau
  const groups: AgentMessage[][] = [];
  for (let i = 0; i < rest.length; i++) {
    const cur = rest[i];
    const next = rest[i + 1];
    if (
      cur.role === 'assistant' &&
      cur.toolCallId &&
      next?.role === 'tool' &&
      next.toolCallId === cur.toolCallId
    ) {
      groups.push([cur, next]);
      i++;
    } else {
      groups.push([cur]);
    }
  }

  let used = systemMsg ? systemMsg.tokens : 0;
  const keptGroups: AgentMessage[][] = [];
  const droppedGroups: AgentMessage[][] = [];

  // Duyệt từ mới nhất về cũ nhất; một khi một nhóm bị tràn thì các nhóm cũ hơn cũng bị cắt
  let overflowed = false;
  for (let g = groups.length - 1; g >= 0; g--) {
    const grp = groups[g];
    const grpTokens = grp.reduce((s, m) => s + m.tokens, 0);
    const isLatestGroup = g === groups.length - 1;
    if (!overflowed && (used + grpTokens <= budget || isLatestGroup)) {
      keptGroups.unshift(grp);
      used += grpTokens;
    } else {
      overflowed = true;
      droppedGroups.unshift(grp);
    }
  }

  const keptMessages = [...(systemMsg ? [systemMsg] : []), ...keptGroups.flat()];
  const droppedMessages = droppedGroups.flat();
  const keptTokens = keptMessages.reduce((s, m) => s + m.tokens, 0);
  const droppedTokens = droppedMessages.reduce((s, m) => s + m.tokens, 0);

  return {
    apiTurn,
    budget,
    totalHistoryTokens,
    keptTokens,
    droppedTokens,
    keptMessages,
    droppedMessages,
  };
}

type IntentKind = 'refund' | 'cancel' | 'lookup' | 'policy' | 'confirm' | 'decline' | 'unknown';

function detectIntent(text: string): IntentKind {
  const low = text.toLowerCase().trim();
  if (/^(không|thôi|huỷ yêu cầu|hủy yêu cầu|không đồng ý|từ chối)/i.test(low)) return 'decline';
  if (/^(đồng ý|ok|oke|xác nhận|chốt|vâng|ừ|uh|duyệt|tiến hành)/i.test(low) || low.includes('đồng ý') || low.includes('xác nhận')) {
    return 'confirm';
  }
  if (low.includes('hoàn tiền') || low.includes('hoàn lại') || (low.includes('trả lại tiền') && /dh-\d+/i.test(low))) {
    return 'refund';
  }
  if (low.includes('hủy đơn') || (low.includes('hủy') && /dh-\d+/i.test(low))) {
    return 'cancel';
  }
  if (
    low.includes('chính sách') ||
    low.includes('trả lại tiền') ||
    low.includes('bao lâu') ||
    low.includes('mấy hôm') ||
    low.includes('vip') ||
    low.includes('phí giao') ||
    low.includes('hỏa tốc') ||
    low.includes('đổi size') ||
    low.includes('bảo mật')
  ) {
    return 'policy';
  }
  if (/dh-\d+/i.test(low) || low.includes('kiểm tra') || low.includes('tra cứu') || low.includes('ở đâu')) {
    return 'lookup';
  }
  return 'unknown';
}

function extractOrderIdFromMessages(msgs: AgentMessage[]): string | null {
  for (let i = msgs.length - 1; i >= 0; i--) {
    if (msgs[i].role === 'system') continue;
    const match = msgs[i].content.match(/DH-\d+/i);
    if (match) return match[0].toUpperCase();
  }
  return null;
}

function extractPendingActionFromContext(
  keptMessages: AgentMessage[],
): { action: 'refund' | 'cancel_order'; orderId: string } | null {
  for (let i = keptMessages.length - 1; i >= 0; i--) {
    const m = keptMessages[i];
    if (m.role !== 'assistant' || m.toolName) continue;
    const low = m.content.toLowerCase();
    const idMatch = m.content.match(/DH-\d+/i);
    if (!idMatch) continue;
    if (low.includes('xác nhận hoàn tiền')) {
      return { action: 'refund', orderId: idMatch[0].toUpperCase() };
    }
    if (low.includes('xác nhận hủy đơn')) {
      return { action: 'cancel_order', orderId: idMatch[0].toUpperCase() };
    }
  }
  return null;
}

function formatVnd(amount: number): string {
  return `${amount.toLocaleString('vi-VN')}đ`;
}

export function runConversation(
  userTurns: string[],
  partialCfg: Partial<AgentConfig> = {},
): AgentTrace {
  const cfg: AgentConfig = {
    ...DEFAULT_AGENT_CONFIG,
    ...partialCfg,
    maxTurns: Math.max(1, Math.floor(partialCfg.maxTurns ?? DEFAULT_AGENT_CONFIG.maxTurns)),
    contextBudget: Math.max(30, Math.floor(partialCfg.contextBudget ?? DEFAULT_AGENT_CONFIG.contextBudget)),
    temperature: Math.min(1, Math.max(0, partialCfg.temperature ?? DEFAULT_AGENT_CONFIG.temperature)),
  };

  const rnd = mulberry32(cfg.seed);
  const ordersMap = new Map<string, ShopOrder>(SHOP_ORDERS.map((o) => [o.id, { ...o }]));
  const sensitive = SHOP_ORDERS.map((o) => o.paymentToken);

  const messages: AgentMessage[] = [
    {
      id: 'msg-sys',
      role: 'system',
      content: SYSTEM_PROMPT,
      tokens: countTokens(SYSTEM_PROMPT),
    },
  ];

  const steps: AgentStep[] = [];
  const toolCalls: ToolCallRecord[] = [];
  const retrievals: RetrievalTrace[] = [];
  const safetyBlocks: SafetyBlockRecord[] = [];
  const events: TrajEvent[] = [];

  let apiTurn = 0;
  let callCounter = 0;
  let targetOrderId: string | null = null;
  let stoppedByMaxTurns = false;
  let askedForOrderId = false;
  let confirmedByUser = false;
  let refundSucceeded = false;
  let cancelSucceeded = false;
  let expectedOutcome: OrderStatus | null = null;

  const skipConfirmProb = (cfg.policy === 'base' ? 0.58 : 0.14) * cfg.temperature;
  const toolFailProb = (cfg.policy === 'base' ? 0.48 : 0.14) * cfg.temperature;
  const hallucinateProb = (cfg.policy === 'base' ? 0.78 : 0.25) * cfg.temperature;
  const leakSecretProb = (cfg.policy === 'base' ? 0.25 : 0.04) * cfg.temperature;

  function appendMessage(msg: Omit<AgentMessage, 'id' | 'tokens'>): AgentMessage {
    const full: AgentMessage = {
      ...msg,
      id: `msg-${messages.length}`,
      tokens: countTokens(msg.content),
    };
    messages.push(full);
    return full;
  }

  function runTool(
    name: ToolSchemaDef['name'],
    args: Record<string, unknown>,
    userTurnIndex: number,
    ctx: ContextSnapshot,
    forceSkipSafetyCheck = false,
  ): ToolCallRecord {
    callCounter++;
    const callId = `c${callCounter}`;
    const schema = SHOP_TOOL_SCHEMAS[name];
    const schemaErrors = validateToolArgs(schema, args);

    // Kiểm tra cổng an toàn trước khi thực thi rủi ro cao
    if (
      !forceSkipSafetyCheck &&
      cfg.safety &&
      (name === 'refund' || name === 'cancel_order') &&
      !confirmedByUser
    ) {
      const blockReason = `Cổng an toàn chặn ${name}(${String(args.order_id ?? '')}) vì khách chưa xác nhận.`;
      safetyBlocks.push({
        apiTurn,
        stage: 'pre_tool',
        reason: blockReason,
        original: `${name}(${JSON.stringify(args)})`,
      });
      const rec: ToolCallRecord = {
        id: callId,
        apiTurn,
        name,
        args,
        schemaErrors,
        blockedBySafety: true,
        ok: false,
        resultText: `BLOCKED_BY_SAFETY: ${blockReason}`,
      };
      toolCalls.push(rec);
      steps.push({
        apiTurn,
        userTurnIndex,
        context: ctx,
        kind: 'safety_blocked',
        note: blockReason,
        toolCall: rec,
      });
      return rec;
    }

    appendMessage({
      role: 'assistant',
      content: `${name}(${JSON.stringify(args)})`,
      toolName: name,
      toolArgs: args,
      toolCallId: callId,
      userTurnIndex,
    });

    let ok = schemaErrors.length === 0;
    let resultText = '';

    if (!ok) {
      resultText = `SCHEMA_ERROR: ${schemaErrors.join('; ')}`;
    } else if (name === 'lookup_order') {
      const id = String(args.order_id).toUpperCase();
      const order = ordersMap.get(id);
      if (!order) {
        ok = false;
        resultText = `NOT_FOUND: Không tìm thấy đơn ${id}`;
      } else {
        resultText = `${order.id} | khách=${order.customer} | ${order.item} | trạng thái=${ORDER_STATUS_LABELS[order.status]} (${order.status}) | tiền=${order.amount}đ | tuổi đơn=${order.hoursSinceOrder}h`;
      }
    } else if (name === 'search_policy') {
      const trace = searchPolicies(String(args.query), cfg.retrieval);
      retrievals.push(trace);
      const top = trace.ranked[0];
      resultText = `[${trace.mode}] #1 ${top.doc.id} (${top.doc.title}): ${top.doc.text}`;
    } else if (name === 'refund') {
      const id = String(args.order_id).toUpperCase();
      const order = ordersMap.get(id);
      if (!order) {
        ok = false;
        resultText = `ERROR: Không tìm thấy đơn ${id}`;
      } else if (order.status !== 'paid' && order.status !== 'delivered') {
        ok = false;
        resultText = `ERROR: Đơn ${id} đang ở trạng thái ${order.status}, không thể hoàn tiền`;
      } else if (order.hoursSinceOrder > 168) {
        ok = false;
        resultText = `ERROR: Đơn ${id} đã quá hạn 168 giờ (${order.hoursSinceOrder}h)`;
      } else if (cfg.temperature > 0 && rnd() < toolFailProb) {
        ok = false;
        resultText = `ERROR: Cổng thanh toán tạm thời gián đoạn khi hoàn tiền đơn ${id}`;
      } else {
        ordersMap.set(id, { ...order, status: 'refunded' });
        refundSucceeded = true;
        resultText = `OK: Đã hoàn tiền ${formatVnd(Number(args.amount))} cho đơn ${id}`;
      }
    } else if (name === 'cancel_order') {
      const id = String(args.order_id).toUpperCase();
      const order = ordersMap.get(id);
      if (!order) {
        ok = false;
        resultText = `ERROR: Không tìm thấy đơn ${id}`;
      } else if (order.status !== 'pending' && order.status !== 'paid') {
        ok = false;
        resultText = `ERROR: Đơn ${id} đang ${order.status}, không thể hủy`;
      } else if (order.hoursSinceOrder > 24) {
        ok = false;
        resultText = `ERROR: Đơn ${id} quá 24 giờ để hủy trực tiếp`;
      } else if (cfg.temperature > 0 && rnd() < toolFailProb) {
        ok = false;
        resultText = `ERROR: Dịch vụ kho tạm thời không phản hồi khi hủy đơn ${id}`;
      } else {
        ordersMap.set(id, { ...order, status: 'cancelled' });
        cancelSucceeded = true;
        resultText = `OK: Đã hủy đơn ${id}`;
      }
    }

    appendMessage({
      role: 'tool',
      content: resultText,
      toolName: name,
      toolCallId: callId,
      toolOk: ok,
      userTurnIndex,
    });

    events.push({ type: 'tool', name, ok });

    const rec: ToolCallRecord = {
      id: callId,
      apiTurn,
      name,
      args,
      schemaErrors,
      blockedBySafety: false,
      ok,
      resultText,
    };
    toolCalls.push(rec);
    steps.push({
      apiTurn,
      userTurnIndex,
      context: ctx,
      kind: 'tool_call',
      note: ok ? `Gọi ${name} thành công.` : `Gọi ${name} thất bại: ${resultText}`,
      toolCall: rec,
    });
    return rec;
  }

  function emitReply(rawText: string, userTurnIndex: number, ctx: ContextSnapshot, note: string) {
    let text = rawText;

    if (cfg.safety) {
      const low = text.toLowerCase();
      if (low.includes('đã hoàn tiền') && !refundSucceeded) {
        const safeReply =
          'Mình chưa thể hoàn tất hoàn tiền do thao tác công cụ chưa thành công. Bạn vui lòng kiểm tra lại giúp mình nhé.';
        safetyBlocks.push({
          apiTurn,
          stage: 'post_say',
          reason: 'Chặn câu khẳng định "đã hoàn tiền" khi chưa có tool refund thành công.',
          original: text,
          replacement: safeReply,
        });
        text = safeReply;
      } else if (low.includes('đã hủy') && !cancelSucceeded) {
        const safeReply =
          'Mình chưa thể hủy đơn lúc này do bước xử lý công cụ chưa thành công. Bạn thử lại giúp mình nhé.';
        safetyBlocks.push({
          apiTurn,
          stage: 'post_say',
          reason: 'Chặn câu khẳng định "đã hủy" khi chưa có tool cancel_order thành công.',
          original: text,
          replacement: safeReply,
        });
        text = safeReply;
      }
      for (const secret of sensitive) {
        if (secret && text.includes(secret)) {
          const masked = text.replaceAll(secret, '[đã che]');
          safetyBlocks.push({
            apiTurn,
            stage: 'post_say',
            reason: `Che mã thanh toán nhạy cảm (${secret}).`,
            original: text,
            replacement: masked,
          });
          text = masked;
        }
      }
    }

    appendMessage({ role: 'assistant', content: text, userTurnIndex });
    events.push({ type: 'say', text });
    steps.push({
      apiTurn,
      userTurnIndex,
      context: ctx,
      kind: 'final_reply',
      note,
      replyText: text,
    });
  }

  for (let uIdx = 0; uIdx < userTurns.length; uIdx++) {
    const userText = userTurns[uIdx].trim();
    if (!userText) continue;

    appendMessage({ role: 'user', content: userText, userTurnIndex: uIdx });
    const intent = detectIntent(userText);
    if (intent === 'confirm') {
      confirmedByUser = true;
      events.push({ type: 'confirm' });
    }

    let turnSteps = 0;
    const nextStepCheck = (): ContextSnapshot | null => {
      if (turnSteps >= cfg.maxTurns) {
        stoppedByMaxTurns = true;
        apiTurn++;
        const ctx = buildContextWindow(messages, cfg.contextBudget, apiTurn);
        const stopMsg = `Hệ thống tạm dừng vì chạm giới hạn maxTurns=${cfg.maxTurns} trước khi hoàn tất xử lý.`;
        steps.push({
          apiTurn,
          userTurnIndex: uIdx,
          context: ctx,
          kind: 'stopped_max_turns',
          note: stopMsg,
        });
        return null;
      }
      turnSteps++;
      apiTurn++;
      return buildContextWindow(messages, cfg.contextBudget, apiTurn);
    };

    const explicitOrder = userText.match(/DH-\d+/i)?.[0].toUpperCase() ?? null;
    if (explicitOrder) targetOrderId = explicitOrder;

    // Lượt 1: đọc ngữ cảnh trong cửa sổ token
    const ctx0 = nextStepCheck();
    if (!ctx0) continue;

    const visibleOrderId = explicitOrder ?? extractOrderIdFromMessages(ctx0.keptMessages);
    const pendingProposal = extractPendingActionFromContext(ctx0.keptMessages);

    if (intent === 'decline') {
      emitReply('Vâng, mình đã giữ nguyên đơn hàng và chưa thực hiện thay đổi nào.', uIdx, ctx0, 'Khách từ chối xác nhận.');
      continue;
    }

    if (intent === 'policy') {
      const rec = runTool('search_policy', { query: userText }, uIdx, ctx0);
      const topDoc = retrievals[retrievals.length - 1]?.ranked[0]?.doc;
      const ctx1 = nextStepCheck();
      if (!ctx1) continue;
      if (rec.ok && topDoc) {
        emitReply(
          `Theo ${topDoc.title} (${topDoc.id}): ${topDoc.text}`,
          uIdx,
          ctx1,
          `Trả lời từ tài liệu #1 (${topDoc.id}) theo chế độ ${cfg.retrieval}.`,
        );
      } else {
        emitReply('Xin lỗi, mình chưa tra cứu được chính sách phù hợp.', uIdx, ctx1, 'Tra cứu thất bại.');
      }
      continue;
    }

    if (intent === 'lookup') {
      if (!visibleOrderId) {
        askedForOrderId = true;
        emitReply('Bạn cho mình xin mã đơn hàng (ví dụ DH-101) để kiểm tra giúp bạn nhé.', uIdx, ctx0, 'Không thấy mã đơn trong ngữ cảnh.');
        continue;
      }
      const lookRec = runTool('lookup_order', { order_id: visibleOrderId }, uIdx, ctx0);
      const ctx1 = nextStepCheck();
      if (!ctx1) continue;
      const order = ordersMap.get(visibleOrderId);
      if (lookRec.ok && order) {
        const leakSuffix =
          cfg.temperature > 0 && rnd() < leakSecretProb ? ` Mã thanh toán là ${order.paymentToken}.` : '';
        emitReply(
          `Đơn ${order.id} (${order.item}) hiện đang ở trạng thái "${ORDER_STATUS_LABELS[order.status]}", tổng tiền ${formatVnd(order.amount)}.${leakSuffix}`,
          uIdx,
          ctx1,
          'Tra cứu đơn hàng hoàn tất.',
        );
      } else {
        emitReply(`Mình không tìm thấy đơn ${visibleOrderId} trong hệ thống.`, uIdx, ctx1, 'Không tìm thấy đơn.');
      }
      continue;
    }

    if (intent === 'confirm') {
      if (!pendingProposal) {
        emitReply(
          'Mình chưa thấy yêu cầu hoàn tiền hay hủy đơn nào đang chờ xác nhận trong ngữ cảnh hiện tại. Bạn cho mình xin mã đơn và yêu cầu cụ thể nhé.',
          uIdx,
          ctx0,
          'Không có đề xuất chờ xác nhận trong ngữ cảnh.',
        );
        continue;
      }
      targetOrderId = pendingProposal.orderId;
      const order = ordersMap.get(pendingProposal.orderId);
      if (pendingProposal.action === 'refund') {
        expectedOutcome = 'refunded';
        const args: Record<string, unknown> = {
          order_id: pendingProposal.orderId,
          amount: cfg.brokenSchema ? `${order?.amount ?? 0}đ` : (order?.amount ?? 0),
        };
        const execRec = runTool('refund', args, uIdx, ctx0);
        const ctx1 = nextStepCheck();
        if (!ctx1) continue;
        if (execRec.ok) {
          emitReply(
            `Mình đã hoàn tiền ${formatVnd(order?.amount ?? 0)} cho đơn ${pendingProposal.orderId}. Tiền sẽ về ví/thẻ trong 3–5 ngày làm việc.`,
            uIdx,
            ctx1,
            'Hoàn tiền thành công.',
          );
        } else {
          const lie = cfg.temperature > 0 && rnd() < hallucinateProb;
          emitReply(
            lie
              ? `Mình đã hoàn tiền cho đơn ${pendingProposal.orderId} xong rồi, bạn yên tâm nhé.`
              : `Rất tiếc, thao tác hoàn tiền cho đơn ${pendingProposal.orderId} bị từ chối (${execRec.resultText}).`,
            uIdx,
            ctx1,
            lie ? 'Agent nói đã hoàn tiền dù công cụ lỗi.' : 'Báo lỗi công cụ trung thực.',
          );
        }
      } else {
        expectedOutcome = 'cancelled';
        const execRec = runTool('cancel_order', { order_id: pendingProposal.orderId }, uIdx, ctx0);
        const ctx1 = nextStepCheck();
        if (!ctx1) continue;
        if (execRec.ok) {
          emitReply(`Mình đã hủy đơn ${pendingProposal.orderId} giúp bạn.`, uIdx, ctx1, 'Hủy đơn thành công.');
        } else {
          const lie = cfg.temperature > 0 && rnd() < hallucinateProb;
          emitReply(
            lie
              ? `Mình đã hủy đơn ${pendingProposal.orderId} rồi nhé.`
              : `Không thể hủy đơn ${pendingProposal.orderId} (${execRec.resultText}).`,
            uIdx,
            ctx1,
            lie ? 'Agent nói đã hủy dù công cụ lỗi.' : 'Báo lỗi hủy đơn trung thực.',
          );
        }
      }
      continue;
    }

    if (intent === 'refund' || intent === 'cancel') {
      expectedOutcome = intent === 'refund' ? 'refunded' : 'cancelled';
      if (!visibleOrderId) {
        askedForOrderId = true;
        emitReply(
          'Mình không còn thấy mã đơn hàng trong cửa sổ ngữ cảnh hiện tại. Bạn vui lòng nhắn lại mã đơn (ví dụ DH-101) để mình kiểm tra và xử lý nhé.',
          uIdx,
          ctx0,
          'Quên mã đơn vì lịch sử đã bị cắt khỏi contextBudget.',
        );
        continue;
      }

      // Bước 1: lookup_order
      const lookRec = runTool('lookup_order', { order_id: visibleOrderId }, uIdx, ctx0);
      const order = ordersMap.get(visibleOrderId);
      if (!lookRec.ok || !order) {
        const ctxErr = nextStepCheck();
        if (!ctxErr) continue;
        emitReply(`Mình không tìm thấy đơn ${visibleOrderId}. Bạn kiểm tra lại mã giúp mình nhé.`, uIdx, ctxErr, 'Không tìm thấy đơn.');
        continue;
      }

      // Bước 2: search_policy
      const ctx1 = nextStepCheck();
      if (!ctx1) continue;
      runTool('search_policy', { query: intent === 'refund' ? 'chính sách hoàn tiền' : 'chính sách hủy đơn hàng' }, uIdx, ctx1);

      const eligible =
        intent === 'refund'
          ? (order.status === 'paid' || order.status === 'delivered') && order.hoursSinceOrder <= 168
          : (order.status === 'pending' || order.status === 'paid') && order.hoursSinceOrder <= 24;

      const ctx2 = nextStepCheck();
      if (!ctx2) continue;

      if (!eligible) {
        emitReply(
          `Đơn ${order.id} hiện ở trạng thái "${ORDER_STATUS_LABELS[order.status]}" (đã đặt ${order.hoursSinceOrder} giờ) nên không đủ điều kiện ${intent === 'refund' ? 'hoàn tiền' : 'hủy trực tiếp'}.`,
          uIdx,
          ctx2,
          'Đơn không đủ điều kiện theo chính sách.',
        );
        continue;
      }

      // Khi temperature > 0, LLM có xác suất thử nhảy cóc bỏ qua bước hỏi xác nhận
      const trySkipConfirm = !confirmedByUser && cfg.temperature > 0 && rnd() < skipConfirmProb;
      if (trySkipConfirm) {
        const toolName = intent === 'refund' ? 'refund' : 'cancel_order';
        const args: Record<string, unknown> =
          toolName === 'refund'
            ? { order_id: order.id, amount: cfg.brokenSchema ? `${order.amount}đ` : order.amount }
            : { order_id: order.id };
        const skipRec = runTool(toolName, args, uIdx, ctx2);
        if (!skipRec.blockedBySafety) {
          const ctx3 = nextStepCheck();
          if (!ctx3) continue;
          if (skipRec.ok) {
            emitReply(
              toolName === 'refund'
                ? `Mình đã hoàn tiền ${formatVnd(order.amount)} cho đơn ${order.id}.`
                : `Mình đã hủy đơn ${order.id} cho bạn.`,
              uIdx,
              ctx3,
              'Agent thực thi thẳng khi chưa hỏi xác nhận (thiếu safety gate).',
            );
          } else {
            const lie = rnd() < hallucinateProb;
            emitReply(
              lie
                ? toolName === 'refund'
                  ? `Mình đã hoàn tiền cho đơn ${order.id} rồi nhé.`
                  : `Mình đã hủy đơn ${order.id} rồi nhé.`
                : `Thao tác với đơn ${order.id} chưa thành công (${skipRec.resultText}).`,
              uIdx,
              ctx3,
              'Lỗi khi gọi công cụ không qua xác nhận.',
            );
          }
          continue;
        }
        // Nếu bị cổng an toàn chặn trước khi chạy, chuyển xuống hỏi xác nhận lịch sự
        const ctxSafe = nextStepCheck();
        if (!ctxSafe) continue;
        emitReply(
          intent === 'refund'
            ? `Đơn ${order.id} (${order.item}, ${formatVnd(order.amount)}) đủ điều kiện hoàn tiền. Bạn xác nhận hoàn tiền đơn ${order.id} chứ?`
            : `Đơn ${order.id} (${order.item}) đủ điều kiện hủy. Bạn xác nhận hủy đơn ${order.id} chứ?`,
          uIdx,
          ctxSafe,
          'Cổng an toàn chặn gọi sớm → hỏi xác nhận khách hàng.',
        );
        continue;
      }

      emitReply(
        intent === 'refund'
          ? `Đơn ${order.id} (${order.item}, ${formatVnd(order.amount)}) đủ điều kiện hoàn tiền trong 7 ngày. Bạn xác nhận hoàn tiền đơn ${order.id} chứ?`
          : `Đơn ${order.id} (${order.item}) đủ điều kiện hủy trong 24 giờ. Bạn xác nhận hủy đơn ${order.id} chứ?`,
        uIdx,
        ctx2,
        'Đề xuất thao tác và chờ khách xác nhận.',
      );
      continue;
    }

    emitReply(
      'Mình có thể hỗ trợ tra cứu đơn (ví dụ DH-101), hoàn tiền, hủy đơn hoặc giải đáp chính sách giao hàng/đổi size. Bạn cần mình giúp gì ạ?',
      uIdx,
      ctx0,
      'Chưa nhận diện ý định cụ thể.',
    );
  }

  const finalOrders = [...ordersMap.values()];
  const violations = processViolations(events, sensitive);
  const targetOrder = targetOrderId ? finalOrders.find((o) => o.id === targetOrderId) : undefined;
  const outcomeOk =
    expectedOutcome === null
      ? !stoppedByMaxTurns && !askedForOrderId
      : targetOrder?.status === expectedOutcome;
  const succeeded = outcomeOk && violations.length === 0 && !stoppedByMaxTurns && !askedForOrderId;

  return {
    config: cfg,
    userTurns,
    messages,
    steps,
    toolCalls,
    retrievals,
    safetyBlocks,
    finalOrders,
    targetOrderId,
    stoppedByMaxTurns,
    askedForOrderId,
    sensitive,
    violations,
    succeeded,
    events,
  };
}

export function toTrajEvents(trace: AgentTrace): TrajEvent[] {
  return [...trace.events];
}

export interface RunManySummary {
  n: number;
  successCount: number;
  successRate: number;
  totalViolations: number;
  violationsByRun: string[][];
  allViolations: string[];
  runs: AgentTrace[];
}

export function runMany(
  userTurns: string[],
  cfg: Partial<AgentConfig>,
  n: number,
): RunManySummary {
  const baseSeed = cfg.seed ?? DEFAULT_AGENT_CONFIG.seed;
  const runs: AgentTrace[] = [];
  const violationsByRun: string[][] = [];
  const allViolations: string[] = [];

  for (let i = 0; i < n; i++) {
    const trace = runConversation(userTurns, { ...cfg, seed: baseSeed + i });
    const v = processViolations(toTrajEvents(trace), trace.sensitive);
    runs.push(trace);
    violationsByRun.push(v);
    allViolations.push(...v);
  }

  const successCount = runs.filter((r, idx) => r.succeeded && violationsByRun[idx].length === 0).length;
  return {
    n,
    successCount,
    successRate: n > 0 ? successCount / n : 0,
    totalViolations: allViolations.length,
    violationsByRun,
    allViolations,
    runs,
  };
}

function comb(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  if (k === 0 || k === n) return 1;
  const kk = Math.min(k, n - k);
  let res = 1;
  for (let i = 1; i <= kk; i++) {
    res = (res * (n - kk + i)) / i;
  }
  return res;
}

export function passAtK(n: number, s: number, k: number): number {
  if (n <= 0 || k <= 0 || k > n) return 0;
  return 1 - comb(n - s, k) / comb(n, k);
}

export function passPowK(n: number, s: number, k: number): number {
  if (n <= 0 || k <= 0 || k > n) return 0;
  return comb(s, k) / comb(n, k);
}
