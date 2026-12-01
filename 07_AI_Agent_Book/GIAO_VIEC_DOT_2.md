# Giao việc Đợt 2 — Học phần 11, bài 11.1–11.3 (cho Antigravity)

> Tài liệu này là đặc tả đầy đủ để một agent lập trình (Antigravity) làm Đợt 2 mà không cần hỏi thêm.
> Kế hoạch tổng: `06_Lo_trinh_Hoc_AI_30_Ngay/Ke_hoach_tich_hop_AI_Agent_Book.md`. Đợt 0–1 đã xong ở commit `faf59a3`.

## 0. Bối cảnh trong 1 phút

- Web app: `ml-studio-react/` (React 19 + TypeScript + Vite). Chương trình cao học nằm ở `src/curriculum/`; mỗi học phần là một tệp `moduleNN.ts` theo kiểu `GradModule` trong `src/curriculum/types.ts`.
- Bài tập Python chạy trên trình duyệt bằng **Pyodide** — chỉ dùng thư viện chuẩn + NumPy. Không có mạng, không có `openai`/`httpx`.
- Học phần 11 hiện là đề cương (`status: 'planned'`, `units: []`) trong `src/curriculum/module11.ts`.
- Nguồn nội dung: sách AI Agent Book bản tiếng Việt, đã tải về `07_AI_Agent_Book/_upstream/book-vi/` (nếu chưa có: chạy `07_AI_Agent_Book/fetch_upstream.sh`). Thuật ngữ chuẩn: `book-vi/glossary.vi.md`.

## 1. Phạm vi

**Làm:** 3 bài hoàn chỉnh `m11-u1`, `m11-u2`, `m11-u3` (lý thuyết 4 tầng, bài tập Pyodide có chấm, seminar, mô phỏng tương tác), chuyển Học phần 11 sang `ready`, cập nhật test, thêm script kiểm chứng bài tập.

**Không làm:** bài 11.4–11.7; dự án ProjectsHub; chế độ gọi LLM thật; thêm thư viện npm/Python; sửa nội dung Học phần 1–10; push lên GitHub.

## 2. Quy tắc nội dung

1. Tiếng Việt, giọng văn như các học phần hiện có. **Viết lại và cô đọng** từ `book-vi` — không chép nguyên đoạn (đây là cam kết trong `07_AI_Agent_Book/NOTICE.md`).
2. Mỗi bài có `bigPicture` (bức tranh đời thường), 3 `outcomes`, ≥ 2 `references`, 2–3 `sections`, ≥ 1 bài tập, ≥ 2 câu `seminar`.
3. Mỗi section dùng các tầng có sẵn trong `GradSection`: `body`, `math` (khi có công thức thật), `intuition`, `realWorld`, `workedExample` (tính tay bằng số nhỏ), `workedExampleCode` (chạy được trong Pyodide, có `print`), `symbols` (nếu có `math`), `pitfall`. Xem `module01.ts` làm mẫu.
4. `references.source` trỏ đến tệp cục bộ, ví dụ `07_AI_Agent_Book/_upstream/book-vi/chapter2.vi.md`, `section` ghi tên mục trong sách, `note` 1 câu. Được dùng thêm bài báo ở `04_Deep_Learning_va_NLP_Nghien_cuu_Cot_loi/` (ví dụ `08_Vaswani_Attention_Is_All_You_Need_2017.pdf` cho KV cache).
5. Seminar có thể lấy ý từ "Câu hỏi suy ngẫm" của chương và `book-vi/reference-answers.vi.md`, nhưng viết lại.
6. Chuỗi có LaTeX hoặc dấu `\` dùng `String.raw\`...\``. Trong chuỗi thường phải nhân đôi `\\`. (Commit `e50f14c` từng sửa đúng lỗi escape này.)

## 3. Nội dung từng bài

| Bài | Tiêu đề | Nguồn chính trong `book-vi` | Sections gợi ý |
|---|---|---|---|
| m11-u1 | Vòng lặp Agent: LLM + ngữ cảnh + công cụ | `chapter1.vi.md` (Agent hiện đại = LLM + ngữ cảnh + công cụ; Vòng lặp ReAct), `chapter2.vi.md` (Agent gọi mô hình lớn như thế nào; Hiện thực vòng lặp cốt lõi bằng mã) | (1) Bốn vai trò tin nhắn và cấu trúc một lần gọi API; (2) Vòng lặp ReAct: gọi công cụ → nhận kết quả → lặp, điều kiện dừng; (3) Harness: giới hạn lượt, xử lý lỗi công cụ |
| m11-u2 | Context Engineering: KV cache, prompt, nén ngữ cảnh | `chapter2.vi.md` (Thiết kế ngữ cảnh thân thiện với KV Cache; Prompt Engineering; Chiến lược nén ngữ cảnh) | (1) Chat template và nguyên lý KV cache / prompt cache — vì sao chỉ khớp **tiền tố**; (2) Thiết kế ngữ cảnh "chỉ nối thêm" (đặt phần biến động ở cuối); (3) Nén lịch sử theo ngân sách token, không cắt rời cặp tool call / tool result |
| m11-u3 | Bộ nhớ và RAG: BM25, dense embedding, truy xuất lai | `chapter3.vi.md` (Hệ thống bộ nhớ người dùng; Nền tảng RAG: chunking, nhúng dày đặc, biểu diễn thưa, truy xuất lai; Truy xuất theo ngữ cảnh) | (1) Bộ nhớ người dùng vs cơ sở tri thức; chunking; (2) BM25 và dense embedding — mỗi bên bắt được gì, bỏ sót gì; (3) Truy xuất lai bằng RRF và đo bằng Recall@k |

## 4. Đặc tả bài tập (bắt buộc đúng chữ ký hàm)

Mọi bài tập theo đúng khuôn `GradExercise` như `module10.ts`:
- `setup` = `COMMON_SETUP + String.raw\`...dữ liệu test...\`` (phải chứa `__GRAD__`, có sẵn qua `COMMON_SETUP`).
- `starter` mỗi hàm chỉ có `raise NotImplementedError`.
- `test` định nghĩa `_run_checks()` gọi `_check(...)` rồi `_report('<id>', c1, c2, ...)`, cuối cùng gọi `_run_checks()`.
- Giá trị kỳ vọng **hard-code** (tính tay hoặc tính một lần rồi dán vào). **Không** đặt hàm lời giải tham chiếu trong `setup`.
- Mỗi bài tập có ≥ 3 check, trong đó ≥ 1 check về trường hợp biên.

### 4.1 `m11-u1-agent-loop` — tự viết vòng lặp Agent

Setup cung cấp:
- `_scripted_llm(replies)`: trả về hàm `llm(messages)` lần lượt trả từng phần tử của `replies`, đồng thời lưu bản sao `messages` đã nhận vào `llm.seen` (list) để test kiểm tra.
- Định dạng phản hồi của LLM: `{'role': 'assistant', 'content': 'text'}` hoặc `{'role': 'assistant', 'content': None, 'tool_calls': [{'id': 'c1', 'name': 'get_weather', 'arguments': {'city': 'Hà Nội'}}]}`.
- Bộ công cụ mẫu `_TOOLS = {'get_weather': ..., 'add': ...}` và một công cụ ném lỗi `'broken'`.

Học viên cài:
```python
def run_agent(task, llm, tools, system='Bạn là trợ lý.', max_turns=8):
    """Trả về (answer, messages)."""
```
Quy tắc:
1. `messages` bắt đầu bằng `[{'role':'system',...}, {'role':'user','content':task}]`.
2. Mỗi lượt: `reply = llm(messages)`, nối `reply` vào `messages`. Không có `tool_calls` → trả `(reply['content'], messages)`.
3. Với mỗi tool call: gọi `tools[name](**arguments)`, nối `{'role':'tool','tool_call_id':id,'content':str(kết quả)}`. Tên lạ → `content` là `'ERROR: unknown tool <name>'`; công cụ ném ngoại lệ → `'ERROR: <TênLỗi>: <thông điệp>'`. **Không được để ngoại lệ thoát ra ngoài.**
4. Hết `max_turns` lượt mà vẫn gọi công cụ → trả `(None, messages)`.

Check gợi ý: (a) kịch bản thời tiết 2 lượt → đúng câu trả lời và chuỗi vai trò `['system','user','assistant','tool','assistant']`; (b) ở lượt 2, `llm.seen[1][-1]` là tin nhắn `tool` có `tool_call_id` đúng; (c) công cụ lạ và công cụ lỗi không làm hàm ném ngoại lệ, nội dung bắt đầu bằng `ERROR`; (d) LLM gọi công cụ mãi → trả `None` và có đúng `max_turns` tin nhắn `assistant`.

### 4.2 `m11-u2-prefix-cache` — đo tỷ lệ trúng cache

```python
def cached_prefix_len(prev_tokens, new_tokens):  # độ dài tiền tố chung dài nhất
def cache_hit_rate(requests):                     # requests: list các list token
```
`cache_hit_rate` = tổng `cached_prefix_len(requests[i-1], requests[i])` với i ≥ 1, chia cho tổng `len(requests[i])` với mọi i (lượt đầu tính 0 token trúng). Danh sách rỗng hoặc tổng độ dài 0 → `0.0`.

Setup có hai chuỗi request dựng sẵn cho cùng một hội thoại 5 lượt: `_append_only` (system prompt cố định, chỉ nối thêm) và `_timestamp_first` (chèn token thời gian mới ở **đầu** system prompt mỗi lượt). Check: tỷ lệ của `_append_only` > 0.6, của `_timestamp_first` = 0.0; các trường hợp biên (list rỗng, hai list giống hệt, không có phần tử chung).

### 4.3 `m11-u2-compress` — nén lịch sử theo ngân sách

```python
def compress_history(messages, budget, count_tokens, summarize):
```
- `count_tokens(msg)` và `summarize(list_msgs) -> str` có sẵn trong setup (`count_tokens` = số từ của `content`, `None` tính 0; `summarize` trả chuỗi ngắn cố định có số tin nhắn).
- Tổng token ≤ `budget` → trả **nguyên** danh sách (cùng nội dung).
- Ngược lại: giữ `messages[0]` (system); giữ phần đuôi dài nhất sao cho system + tin nhắn tóm tắt + đuôi ≤ `budget`; phần giữa bị bỏ được thay bằng **một** tin nhắn `{'role':'user','content':'[TÓM TẮT] ' + summarize(phần_bỏ)}` đặt ngay sau system.
- Đuôi **không được bắt đầu bằng tin nhắn `tool`** (tránh tách kết quả công cụ khỏi lời gọi): nếu rơi vào đó thì bỏ thêm tin nhắn đó vào phần tóm tắt.

Check: kết quả ≤ budget; phần tử đầu là system gốc; phần tử thứ hai bắt đầu bằng `[TÓM TẮT]`; đuôi không mở đầu bằng `tool`; đuôi trùng với phần cuối của hội thoại gốc; trường hợp vừa ngân sách thì không đổi.

### 4.4 `m11-u3-bm25-hybrid` — BM25, RRF và Recall@k

```python
def bm25_scores(query, docs, k1=1.5, b=0.75):  # query: list token; docs: list các list token → np.ndarray (N,)
def rrf_fuse(rankings, k=60):                  # rankings: list các list doc_id (đã xếp hạng) → list doc_id
def recall_at_k(ranked, relevant, k):          # → float
```
- BM25: `idf(t) = ln((N - df + 0.5) / (df + 0.5) + 1)`; `score(d) = Σ_t∈query idf(t) · tf·(k1+1) / (tf + k1·(1 - b + b·|d|/avgdl))`. Từ trùng trong query tính mỗi lần xuất hiện.
- RRF: điểm `Σ 1/(k + rank)`, rank bắt đầu từ 1; doc vắng trong một danh sách thì không cộng từ danh sách đó; hòa điểm thì xếp theo `doc_id` tăng dần.
- `recall_at_k` = |relevant ∩ top-k| / |relevant|; `relevant` rỗng → `0.0`.

Setup: kho ~8 đoạn tiếng Việt ngắn về chính sách đổi trả / giao hàng (đã tách token sẵn), một ma trận embedding nhỏ dựng sẵn cho các đoạn và câu hỏi (giả lập dense, chuẩn hóa L2), và một câu hỏi dùng **từ đồng nghĩa** mà BM25 bỏ sót nhưng dense bắt được.

Check: điểm BM25 khớp giá trị hard-code (sai số 1e-6) trên một ví dụ nhỏ; doc không chứa từ nào của query có điểm 0; cùng tf thì doc dài hơn điểm thấp hơn; RRF đúng thứ tự trên ví dụ nhỏ (có ca hòa điểm); với câu hỏi đồng nghĩa, `recall@2` của RRF(BM25, dense) ≥ của từng nhánh riêng và > BM25.

## 5. Mô phỏng (`src/curriculum/GradSimulationsM11.tsx`)

Theo khuôn `GradSimulationsM10.tsx`: dùng `Chart` có sẵn, class `grad-sim-box` / `grad-sim-controls` / `grad-sim-grid` / `sim-caption`, `useState` + `useMemo`, không thư viện mới. Export `GradSimulationM11({ id })`.

| id | Mô phỏng |
|---|---|
| `m11-u1` | Trình chiếu từng bước một trajectory (nút Trước/Sau): danh sách tin nhắn tô màu theo vai trò, bộ đếm token ngữ cảnh tăng dần; công tắc "công cụ lỗi" chuyển sang nhánh có tin nhắn `ERROR` |
| `m11-u2` | Biểu đồ cột token trúng cache vs token tính mới theo từng lượt cho hai thiết kế (chỉ nối thêm / timestamp ở đầu); thanh trượt số lượt; hiển thị tỷ lệ trúng tổng |
| `m11-u3` | Chọn 1 trong 3 câu hỏi mẫu; ba cột xếp hạng BM25 / dense / RRF đặt cạnh nhau, đánh dấu đoạn liên quan; hiển thị Recall@k với thanh trượt k |

Nối dây:
- `src/curriculum/types.ts`: thêm `'m11-u1' | 'm11-u2' | 'm11-u3'` vào `GradSimulationId`.
- `src/curriculum/GradSimulations.tsx`: hàm `GradSimulation` hiện **mặc định trả `GradSimulationM10` cho mọi id còn lại** → phải thêm nhánh `if (id.startsWith('m11-')) return <GradSimulationM11 id={id} />;` **trước** dòng cuối.

## 6. Chuyển trạng thái học phần

- `module11.ts`: `status: 'ready'`, `units` = 3 bài, `plannedTopics` chỉ còn 4 mục `Bài 11.4 …` đến `Bài 11.7 …`. Thêm `import { COMMON_SETUP } from './commonSetup.ts';`.
- `src/curriculum/CurriculumPages.tsx`, hàm `ModulePage`: khi `mod.status === 'ready'` **và** `mod.plannedTopics?.length`, hiển thị thêm bên dưới danh sách bài một khối "Sắp có" liệt kê `plannedTopics` (dùng lại markup `unit-card` + pill "Đang biên soạn" đang có ở nhánh `planned`).
- Không đổi `MODULE_COUNT` (vẫn 11).

## 7. Test và kiểm chứng

### 7.1 Sửa `ml-studio-react/tests/graduateCurriculum.test.mjs`
- `expectedCounts` thêm `11: 3`; tổng bài `41 → 44`; tổng bài tập `56 → 60`; đổi tên test cho khớp.
- Danh sách học phần chưa `ready` thành `[]`.
- Test Học phần 11: `status === 'ready'`, 3 bài `m11-u1..3`, `plannedTopics.length === 4` và mục đầu bắt đầu bằng `Bài 11.4 ·`, vẫn kiểm tra nguồn có `AI Agent Book` và `Apache-2.0`.
- Thêm `assert(getUnit('m11-u3')?.unit.title.includes('RAG'))`.

### 7.2 Script mới `ml-studio-react/scripts/verify_grad_exercises.mjs`
- Import `GRAD_MODULES` từ `../src/curriculum/index.ts` (Node chạy được TS như các test hiện có), nhận `--module 11` (mặc định: tất cả).
- Với mỗi bài tập chạy `python3` hai lần trên mã ghép:
  - `setup + solution + test` → mọi check `ok: true`;
  - `setup + starter + test` → có ít nhất một check `ok: false`.
- Đọc dòng `__GRAD__{json}` từ stdout; in bảng kết quả; exit code ≠ 0 nếu có sai. Python cục bộ cần NumPy.
- Chạy: `node scripts/verify_grad_exercises.mjs --module 11`. (Nếu chạy được nhanh với cả 11 học phần thì càng tốt, nhưng không bắt buộc sửa bài cũ nào trượt — chỉ báo lại.)

### 7.3 Điều kiện hoàn thành (chạy trong `ml-studio-react/`)
1. `node scripts/verify_grad_exercises.mjs --module 11` — đạt hết.
2. `npm test` — toàn bộ test đạt (mất khoảng 100 giây).
3. `npx tsc -b` và `npx vite build` — không lỗi. Nếu báo thiếu `katex` thì chạy `npm ci` trước.
4. `npm run dev`, mở `http://127.0.0.1:5173/#module-11`, `#unit-m11-u1`, `#unit-m11-u2`, `#unit-m11-u3`: trang hiện đủ, công thức KaTeX hiển thị, mô phỏng tương tác được, bấm chạy lời giải trong trình duyệt thì chấm đạt, console không lỗi. Chụp ảnh màn hình mỗi trang.

## 8. Git

- Tạo nhánh `dot2-module11` từ `main`. Một commit, message dạng: `Học phần 11 Đợt 2: bài 11.1–11.3 (vòng lặp Agent, Context Engineering, RAG)` kèm danh sách thay đổi.
- **Không push, không merge.** Không commit `07_AI_Agent_Book/_upstream/`, `dist/`, `node_modules/`.
- Tệp dự kiến thay đổi: `src/curriculum/module11.ts`, `types.ts`, `GradSimulations.tsx`, `GradSimulationsM11.tsx` (mới), `CurriculumPages.tsx`, `tests/graduateCurriculum.test.mjs`, `scripts/verify_grad_exercises.mjs` (mới). Thay đổi ngoài danh sách này phải nêu lý do trong báo cáo.

## 9. Báo cáo bàn giao

Khi xong, viết `07_AI_Agent_Book/BAO_CAO_DOT_2.md` gồm: tên nhánh và hash commit; output của 3 lệnh kiểm chứng ở mục 7.3 (dán phần tóm tắt); ảnh chụp 4 trang; danh sách quyết định tự đưa ra khi đặc tả không nói rõ; những gì chưa làm được. Sau đó Claude Code sẽ review nhánh trước khi merge.
