import type { GradModule } from './types.ts';

/**
 * Học phần 11 — dựa trên AI Agent Book (Lý Bác Kiệt, Apache-2.0).
 * Nguồn ghim và ghi công: 07_AI_Agent_Book/UPSTREAM.md, 07_AI_Agent_Book/NOTICE.md.
 * Đợt 1: chỉ có đề cương (status 'planned'); các bài m11-u1 … m11-u7 được thêm ở Đợt 2–3.
 */
export const MODULE_11: GradModule = {
  id: 11,
  title: 'AI Agent: Thiết kế & Kỹ thuật',
  englishTitle: 'AI Agents: Design Principles & Engineering Practice',
  color: '#facc15',
  status: 'planned',
  overview:
    'Từ LLM tới Agent: vòng lặp Agent = LLM + ngữ cảnh + công cụ; Context Engineering (KV cache, prompt, nén ngữ cảnh); bộ nhớ người dùng và RAG (BM25, dense embedding, contextual retrieval); công cụ và Code as Action; đánh giá Agent (pass^k, Elo); hậu huấn luyện cho Agent (SFT, GRPO, DPO) nối tiếp PPO ở Học phần 10; và tự tiến hóa có kiểm soát (trajectory verifier, cổng an toàn). Mọi bài tập chạy offline với LLM giả lập.',
  outcomes: [
    'Cài đặt vòng lặp Agent gọi công cụ từ đầu và phân tích cấu trúc ngữ cảnh mà API mô hình nhận vào mỗi lượt.',
    'Thiết kế ngữ cảnh thân thiện với KV cache và chiến lược nén lịch sử theo ngân sách token.',
    'Xây dựng đường ống truy xuất kết hợp BM25 và dense embedding, đo chất lượng bằng Recall@k.',
    'Đánh giá Agent bằng pass^k, xếp hạng Elo và khoảng tin cậy bootstrap; liên hệ GRPO/DPO với PPO.',
    'Chẩn đoán trajectory bằng quy tắc và rubric, đặt cổng xác nhận cho thao tác rủi ro cao.',
  ],
  sources: [
    'Lý Bác Kiệt — AI Agent Book (bản tiếng Việt, Apache-2.0)',
    'Vaswani et al. (2017); Nguyen & Nguyen (2020) — PhoBERT',
    'Sutton & Barto — nền PPO cho Chương 8 của sách',
  ],
  plannedTopics: [
    'Bài 11.1 · Vòng lặp Agent: LLM + ngữ cảnh + công cụ (Chương 1–2)',
    'Bài 11.2 · Context Engineering: KV cache, prompt, nén ngữ cảnh (Chương 2)',
    'Bài 11.3 · Bộ nhớ và RAG: BM25, dense embedding, contextual retrieval (Chương 3)',
    'Bài 11.4 · Công cụ và Code as Action (Chương 4–5)',
    'Bài 11.5 · Đánh giá Agent: pass^k, Elo, bootstrap (Chương 7)',
    'Bài 11.6 · Hậu huấn luyện cho Agent: SFT, GRPO, DPO (Chương 8)',
    'Bài 11.7 · Tự tiến hóa và an toàn: trajectory verifier, cổng xác nhận (Chương 9)',
  ],
  units: [],
};
