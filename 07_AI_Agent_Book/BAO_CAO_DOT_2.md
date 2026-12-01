# Báo cáo Bàn giao Đợt 2 — Học phần 11 (Bài 11.1–11.3)

## 1. Thông tin Git

- **Nhánh:** `dot2-module11` (tạo từ `main`)
- **Commit:** `d8ddb12` (`d8ddb12feffd7ccd24148125ed22ee61c42fed9d`)
- **Thông điệp commit:** `Học phần 11 Đợt 2: bài 11.1–11.3 (vòng lặp Agent, Context Engineering, RAG)`
- **Các tệp trong commit (đúng 7 tệp dự kiến):**
  - `ml-studio-react/src/curriculum/module11.ts`
  - `ml-studio-react/src/curriculum/types.ts`
  - `ml-studio-react/src/curriculum/GradSimulations.tsx`
  - `ml-studio-react/src/curriculum/GradSimulationsM11.tsx` (mới)
  - `ml-studio-react/src/curriculum/CurriculumPages.tsx`
  - `ml-studio-react/tests/graduateCurriculum.test.mjs`
  - `ml-studio-react/scripts/verify_grad_exercises.mjs` (mới)
- **Trạng thái đẩy/hợp nhất:** Chưa push, chưa merge vào `main`; không commit `_upstream/`, `dist/`, `node_modules/`.
- **Ghi chú:** Tệp `07_AI_Agent_Book/BAO_CAO_DOT_2.md` được giữ ngoài commit `d8ddb12` để bảo toàn hash commit ghi trong báo cáo và giữ commit đúng 7 tệp theo Mục 8 của đặc tả.

---

## 2. Kết quả kiểm chứng CLI (Mục 7.3)

### 2.1 `node scripts/verify_grad_exercises.mjs --module 11`
Chạy từ `ml-studio-react/` với Python 3.9.6 + NumPy 2.0.2:

```text
Kết quả kiểm chứng bài tập Pyodide:
┌─────────┬────────┬──────────┬───────────────────────┬──────────┬─────────────┬────────┬──────┐
│ (index) │ module │ unit     │ id                    │ solution │ starterFail │ status │ note │
├─────────┼────────┼──────────┼───────────────────────┼──────────┼─────────────┼────────┼──────┤
│ 0       │ 'M11'  │ 'm11-u1' │ 'm11-u1-agent-loop'   │ '4/4'    │ '4/4'       │ 'PASS' │ ''   │
│ 1       │ 'M11'  │ 'm11-u2' │ 'm11-u2-prefix-cache' │ '4/4'    │ '4/4'       │ 'PASS' │ ''   │
│ 2       │ 'M11'  │ 'm11-u2' │ 'm11-u2-compress'     │ '4/4'    │ '4/4'       │ 'PASS' │ ''   │
│ 3       │ 'M11'  │ 'm11-u3' │ 'm11-u3-bm25-hybrid'  │ '4/4'    │ '4/4'       │ 'PASS' │ ''   │
└─────────┴────────┴──────────┴───────────────────────┴──────────┴─────────────┴────────┴──────┘
Tổng kết: 4/4 bài tập đạt chuẩn.
```

Ngoài ra, 9/9 đoạn `workedExampleCode` trong `m11-u1`, `m11-u2`, `m11-u3` đã được chạy thử trực tiếp bằng `python3` và đều thoát với mã `0`.

**Chạy mở rộng trên toàn bộ 11 học phần (`node scripts/verify_grad_exercises.mjs`):**
- Đạt **57/60** bài tập.
- 3 bài tập cũ ở Học phần 1 và Học phần 4 trượt (không sửa theo đúng phạm vi Đợt 2):
  - `m1-u1-pairwise`: `solution 1/2`
  - `m1-u1-housing-pipeline`: `FileNotFoundError: [Errno 2] No such file or directory: 'data/real_estate.csv'` (cần nạp file dữ liệu giả lập trong môi trường Pyodide/browser)
  - `m4-u3-rbf-krr`: `solution 1/2`

### 2.2 `npm test`
Chạy từ `ml-studio-react/` (`node --test tests/*.test.mjs`):

```text
✔ graduate curriculum defines 11 contiguous modules within graduate CS scope (1.802916ms)
✔ Modules 1 to 11 have 44 complete graduate units with theory, references, exercises and seminar (1.009917ms)
✔ graduate curriculum routes round-trip and invalid module ids fall back to home (2.328458ms)
✔ Module 11 (AI Agent Book) is ready with units 11.1–11.3, 4 planned topics and attribution (0.536334ms)
...
ℹ tests 73
ℹ suites 0
ℹ pass 73
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 743.828667
```

### 2.3 `npx tsc -b` và `npx vite build`
Chạy từ `ml-studio-react/`:
- `npx tsc -b`: thoát mã `0`, không có lỗi kiểu TypeScript.
- `npx vite build`: `✓ 1992 modules transformed`, `✓ built in 965ms`, tạo bản dựng `dist/index.html` và `dist/assets/app.js` không lỗi.

---

## 3. Kiểm chứng trên trình duyệt & Ảnh chụp 4 trang

Mở lần lượt 4 URL trên `http://127.0.0.1:5173/` (máy chủ dev đang chạy sẵn tại cổng 5173):

1. **`http://127.0.0.1:5173/#module-11`**
   - Hiển thị `11/11 Học phần đã mở`, Học phần 11 ở trạng thái sẵn sàng với `3 Bài giảng & Thực hành Tích hợp` (`Bài 11.1`, `Bài 11.2`, `Bài 11.3`) và khối `Lộ trình tiếp theo · Sắp có` liệt kê đủ 4 bài đang biên soạn (`Bài 11.4` đến `Bài 11.7`).
   - Console: `0` lỗi.
   - Ảnh chụp: [`m11_module.png`](file:///Users/huytran/.gemini/antigravity/brain/033f0d8b-33c8-4693-b976-af1d89ab1c49/screenshots/m11_module.png)

2. **`http://127.0.0.1:5173/#unit-m11-u1`**
   - Hiển thị đầy đủ lý thuyết 3 tầng, `21` phần tử `.katex` render đúng (`0` `.katex-error`).
   - Mô phỏng `#unit-sim`: bấm `Sau →` cập nhật từng bước trajectory; bật công tắc `Công cụ lỗi (bật nhánh ERROR & tự phục hồi)` chuyển sang nhánh hiển thị tin nhắn `tool` chứa `ERROR: TimeoutError: dịch vụ chính quá thời gian` và tự phục hồi sang `weather_backup`, biểu đồ token cập nhật bình thường.
   - Thực hành Pyodide: chạy lời giải mẫu `m11-u1-agent-loop` đạt **4/4** (`✓ Đã vượt tất cả kiểm thử`).
   - Ảnh chụp: [`m11_u1.png`](file:///Users/huytran/.gemini/antigravity/brain/033f0d8b-33c8-4693-b976-af1d89ab1c49/screenshots/m11_u1.png)

3. **`http://127.0.0.1:5173/#unit-m11-u2`**
   - Hiển thị đầy đủ lý thuyết, `41` phần tử `.katex` render sạch (`0` `.katex-error`).
   - Mô phỏng `#unit-sim`: kéo thanh trượt `Số lượt hội thoại T` (`6` → `10`) và `System Prompt + Tool Schema` (`600` → `1000` token) cập nhật cả 2 biểu đồ KV Cache (`Thiết kế A: Chỉ nối thêm` và `Thiết kế B: Đổi timestamp ở đầu system prompt`), tỷ lệ trúng tăng từ `78.9%` lên `87.1%`.
   - Thực hành Pyodide: chạy lời giải mẫu `m11-u2-prefix-cache` đạt **4/4** và `m11-u2-compress` đạt **4/4**.
   - Ảnh chụp: [`m11_u2.png`](file:///Users/huytran/.gemini/antigravity/brain/033f0d8b-33c8-4693-b976-af1d89ab1c49/screenshots/m11_u2.png)

4. **`http://127.0.0.1:5173/#unit-m11-u3`**
   - Hiển thị đầy đủ lý thuyết, `96` phần tử `.katex` render sạch (`0` `.katex-error`).
   - Mô phỏng `#unit-sim`: đổi câu hỏi mẫu sang `Câu 2 (Mã định danh DH-204)` và kéo thanh trượt `k` (`2` → `1`) cập nhật 3 cột xếp hạng `BM25 / Dense / RRF` và biểu đồ cột `Recall@k`.
   - Thực hành Pyodide: chạy lời giải mẫu `m11-u3-bm25-hybrid` đạt **4/4**.
   - Ảnh chụp: [`m11_u3.png`](file:///Users/huytran/.gemini/antigravity/brain/033f0d8b-33c8-4693-b976-af1d89ab1c49/screenshots/m11_u3.png)

**Lưu ý quan sát được trên console & giao diện ở các trang `#unit-m11-u*` (lỗi nền sẵn có của ứng dụng, không sửa ngoài phạm vi):**
- Khi bài tập Pyodide chấm đạt trên `UnitPage`, console ghi cảnh báo React: `Cannot update a component (App) while rendering a different component (UnitPage)`. Nguyên nhân đến từ mã sẵn có ở `CurriculumPages.tsx` (dòng ~641) gọi `saveGradProgress(next)` (phát sự kiện `mlstudio-grad-progress` khiến `App` gọi `setGradTick`) ngay bên trong hàm cập nhật state `setStore((old) => ...)`.
- Trên viewport hẹp ngay trên ngưỡng 900px (ví dụ cửa sổ kiểm thử `946px`), cột `.unit-aside` sticky trong `curriculum.css` hơi chồng nhẹ lên mép phải của cột nội dung chính.

---

## 4. Quyết định tự đưa ra khi đặc tả không nói rõ

1. **Thiết kế ca bẫy `tool` mồ côi trong `m11-u2-compress`:** Để chắc chắn thuật toán tham lam bỏ qua ràng buộc "đuôi không bắt đầu bằng `tool`" bị bắt lỗi ngay ở mức ngân sách vừa chạm, hội thoại mẫu `_CONV` dùng một phản hồi `assistant` gọi song song 2 công cụ (`c1`, `c2`) với `content: None`, kèm `budget = 37`. Ở mức `37`, đuôi cắt từ tin nhắn `tool` thứ hai (`c2`) cho tổng đúng `37` token nên cách làm ngây thơ sẽ chọn nhầm, trong khi cách làm đúng phải đẩy `c2` vào `[TÓM TẮT]` và giữ 2 tin nhắn cuối (`29` token).
2. **Thiết kế dữ liệu kiểm thử `m11-u3-bm25-hybrid`:** Kho `_DOCS` gồm 8 đoạn chính sách đổi trả / giao hàng tiếng Việt không dấu (đã tách token sẵn); câu hỏi đồng nghĩa `_Q_SYN` cố ý dùng các từ xuất hiện ở hai đoạn nhiễu (`D6`, `D7`) nhưng không trùng từ khóa ở hai đoạn mục tiêu (`D0`, `D3`), còn embedding 4 chiều `_DOC_EMBS` / `_Q_SYN_EMB` chuẩn hóa $L_2$ phản ánh đúng ngữ nghĩa để `Recall@2` của BM25 là `0.00`, của Dense là `1.00` và của RRF là `1.00`.
3. **Cách đánh giá `starter` trong `verify_grad_exercises.mjs`:** Yêu cầu `setup + starter + test` phải thoát với mã `0`, xuất dòng `__GRAD__` hợp lệ theo `ex.id` và có ít nhất 1 check `ok: false` (thay vì chấp nhận crash cú pháp). Script cũng xử lý trường hợp `docs` rỗng hoặc `avgdl == 0` một cách an toàn ở giải pháp mẫu.
4. **Dữ liệu mô phỏng trong `GradSimulationsM11.tsx`:**
   - `m11-u1` cung cấp 2 trajectory hoàn chỉnh (5 bước chuẩn và 7 bước có lỗi công cụ `TimeoutError` + công cụ dự phòng) kèm biểu đồ số token gửi vào theo từng lượt gọi LLM.
   - `m11-u2` thêm thanh trượt độ dài `System Prompt + Tool Schema` và `Token mới mỗi lượt` bên cạnh thanh trượt số lượt $T \in [2, 12]$ để minh họa trực quan tỷ lệ trúng cache của thiết kế chỉ nối thêm so với chèn timestamp ở đầu.
   - `m11-u3` cung cấp 3 câu hỏi mẫu (đồng nghĩa, mã định danh chính xác, và câu lai) cùng thanh trượt $k \in [1, 6]$ và biểu đồ `Recall@k` đặt ngay dưới 3 cột xếp hạng.
5. **Tài liệu tham khảo cho `m11-u3`:** Bổ sung `04_Deep_Learning_va_NLP_Nghien_cuu_Cot_loi/09_Nguyen_PhoBERT_Pretrained_Language_Model_2020.pdf` bên cạnh `07_AI_Agent_Book/_upstream/book-vi/chapter3.vi.md` để liên hệ với bài toán nhúng và tách từ tiếng Việt.
6. **Khối "Sắp có" trong `CurriculumPages.tsx`:** Dùng `eyebrow` `"Lộ trình tiếp theo"` và tiêu đề `<h2>Sắp có</h2>` với cấu trúc `.unit-list` / `.unit-card` / `.module-status-pill` ("Đang biên soạn") nhất quán với nhánh `planned` hiện có.

---

## 5. Những gì chưa làm được / Hạn chế

- Không có hạng mục nào thuộc phạm vi Đợt 2 bị bỏ sót; tất cả yêu cầu của `GIAO_VIEC_DOT_2.md` (bài `m11-u1`..`m11-u3`, mô phỏng, chuyển trạng thái Học phần 11 sang `ready`, cập nhật test, script `verify_grad_exercises.mjs`, build, kiểm thử trình duyệt và commit nhánh `dot2-module11`) đều đã hoàn thành.
- Không sửa 3 bài tập cũ bị trượt ở Học phần 1 và 4 (`m1-u1-pairwise`, `m1-u1-housing-pipeline`, `m4-u3-rbf-krr`) cũng như cảnh báo React sẵn có của `saveGradProgress` trong `CurriculumPages.tsx` để giữ đúng giới hạn phạm vi Đợt 2.
