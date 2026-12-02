# Báo cáo Bàn giao Đợt 1 — Khung "Học ngược từ sản phẩm" và Sản phẩm Học phần 11

## 1. Thông tin Git

- **Nhánh:** `hn1-khung-m11` (tạo từ `main` tại commit `3c22c58` — `3c22c586750e0622f4144ef8979cf756976753a8`)
- **Commit duy nhất:**
  - Hash: `c45ce64` (`c45ce6481d757c86681a832366802a509b2e0436`)
  - Tiêu đề: `Học ngược Đợt 1: khung sản phẩm cho học phần và Trợ lý chăm sóc khách hàng (HP 11)`
  - Các tệp trong commit (11 tệp):
    - `ml-studio-react/src/curriculum/types.ts`
    - `ml-studio-react/src/curriculum/index.ts`
    - `ml-studio-react/src/curriculum/CurriculumPages.tsx`
    - `ml-studio-react/src/curriculum/curriculum.css`
    - `ml-studio-react/src/curriculum/module11.ts`
    - `ml-studio-react/src/curriculum/products/GradProductDemo.tsx`
    - `ml-studio-react/src/curriculum/products/m11/shopData.ts`
    - `ml-studio-react/src/curriculum/products/m11/agentEngine.ts`
    - `ml-studio-react/src/curriculum/products/m11/ProductM11.tsx`
    - `ml-studio-react/tests/gradProduct.test.mjs`
    - `ml-studio-react/tests/m11Product.test.mjs`
- **Trạng thái:** Chưa push, chưa merge. Không commit `_upstream/`, `dist/`, `node_modules/`, `graphify-out/`, và tệp báo cáo `08_Hoc_Nguoc_Tu_San_Pham/BAO_CAO_DOT_1.md` (giữ untracked).

---

## 2. Kết quả kiểm chứng (Mục 5.2)

### 2.1 `npm test` (trong `ml-studio-react/`)
```text
ℹ tests 85
ℹ suites 0
ℹ pass 85
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 609.867959
```
- Toàn bộ **77** test cũ (bao gồm `tests/graduateCurriculum.test.mjs`, không chỉnh sửa) và **8** test mới (`2` test trong `tests/gradProduct.test.mjs`, `6` test trong `tests/m11Product.test.mjs`) đều đạt.

### 2.2 `node scripts/verify_grad_exercises.mjs` (trong `ml-studio-react/`)
```text
Tổng kết: 68/68 bài tập đạt chuẩn.
```
- Toàn bộ 68 bài tập từ `M1` đến `M11` (`m1-u1` … `m11-u7`) đều đạt `PASS`, giữ nguyên không thay đổi nội dung bài tập.

### 2.3 `npx tsc -b` và `npx vite build` (trong `ml-studio-react/`)
- `npx tsc -b`: thoát mã `0`, không lỗi TypeScript.
- `npx vite build`:
```text
vite v8.3.5 building client environment for production...
✓ 1999 modules transformed.
dist/index.html                                  0.69 kB │ gzip:   0.38 kB
dist/assets/app.js                           3,271.99 kB │ gzip: 855.06 kB
✓ built in 701ms
```

### 2.4 Kiểm chứng trình duyệt thật & Ảnh chụp
- Lưu ý cổng dev server: cổng `5173` đang được tiến trình khác chiếm dụng trước khi chạy, nên Vite dev server được chạy cục bộ tại `http://127.0.0.1:5174/` để kiểm chứng trực tiếp mã nguồn trên `hn1-khung-m11` (và đã tắt sau khi hoàn tất).
- **`#module-11`**:
  - Khối "Sản phẩm em sẽ tháo" (`Trợ lý chăm sóc khách hàng`) hiển thị ở đầu trang, trước "Tháo từng lớp" (đủ 7 lớp từ Lớp 1 đến Lớp 7) và trước "Chuẩn đầu ra học phần" ở cuối trang.
  - Bấm gợi ý `Hoàn tiền DH-101`: trợ lý tra đơn, tra chính sách, hỏi xác nhận, nhận `Đồng ý`, gọi `refund` (`3/3 công cụ đạt`), cập nhật `DH-101` sang `Đã hoàn tiền (refunded)`.
  - Bấm `Xem bên trong`: mở dấu vết chạy thực tế 5 bước và báo `Bộ chấm: 0 vi phạm`.
  - Ảnh chụp xác thực từ host: `/Users/huytran/.gemini/antigravity/brain/baf562a3-eb0e-4e27-b745-2d87150af52d/browser_evidence/6246444b-f99a-4339-92eb-7d7bb464a1c7/final_step_16.png`
- **`#unit-m11-u1` … `#unit-m11-u7`**:
  - Cả 7 trang đều đặt `#unit-product` ở đầu với đúng chế độ mở nắp và khối "Thử làm hỏng nó":
    - `m11-u1`: bấm `Thử đặt maxTurns = 1` → dừng sớm (`stopped_max_turns`), `DH-101` vẫn `paid`.
    - `m11-u2`: đặt `contextBudget = 70` → cắt bỏ `251 token` (`12 tin nhắn`), trợ lý hỏi lại mã đơn.
    - `m11-u3`: đổi `retrieval` sang `bm25` → tài liệu `#1` đổi sang `P3` (`Chính sách đổi size & gửi lại hàng`) thay vì `P1`.
    - `m11-u4`: bật `brokenSchema` → `refund` bị từ chối với `SCHEMA_ERROR: type: amount (cần integer)`.
    - `m11-u5`: đặt `temperature = 0.90` và bấm `Chạy 20 lần mới` → `16/20 (80%)`, `Pass@5 = 100.0%`, `Pass^5 = 28.2%`.
    - `m11-u6`: hiển thị so sánh 20 lần (`base`: `4/20 đạt · 19 vi phạm` vs `tuned`: `13/20 đạt · 3 vi phạm`) và cặp mẫu `chosen`/`rejected`; chuyển `policy` sang `base` hoạt động đúng.
    - `m11-u7`: tắt `safety` khi `temperature = 0.90` → hiện cảnh báo `1 vi phạm: unconfirmed_action@2`.
  - Trên `#unit-m11-u1`: khối "Đào sâu lý thuyết" đóng sẵn (`aria-expanded="false"`), bấm nút cuộn `Đào sâu lý thuyết` ở header mở khối ra (`aria-expanded="true"`) cùng `LearnerModeBanner`. Chép lời giải chuẩn Bài tập 1 vào editor và chạy qua Pyodide đạt `✓ Đã vượt tất cả kiểm thử` (4/4 test case).
  - Ảnh chụp xác thực từ host (`#unit-m11-u7` khi tắt `safety` ở `temperature = 0.90`): `/Users/huytran/.gemini/antigravity/brain/baf562a3-eb0e-4e27-b745-2d87150af52d/browser_evidence/a028dfa5-34d1-4097-bb76-600f7053c586/final_step_30.png`
- **`#module-1` và `#unit-m1-u1` (so sánh với `main`)**:
  - Giữ nguyên bố cục gốc (`#module-1`: Tiêu đề → Chuẩn đầu ra → 4 bài; `#unit-m1-u1`: `LearnerModeBanner` ở đầu → Chuẩn đầu ra → Lý thuyết 3 Tầng → Mô phỏng → Thực hành), không có khối sản phẩm hay khối thu gọn lý thuyết.
  - Ảnh mốc trên `main` (`#unit-m1-u1`): `/Users/huytran/.gemini/antigravity/brain/baf562a3-eb0e-4e27-b745-2d87150af52d/browser_evidence/b060b8d4-f3ae-404b-affd-f570d5ee19a6/final_step_12.png`
  - Ảnh sau chỉnh sửa trên `hn1-khung-m11` (`#unit-m1-u1`): `/Users/huytran/.gemini/antigravity/brain/baf562a3-eb0e-4e27-b745-2d87150af52d/browser_evidence/8e543670-338f-4e1a-9a14-874782a6ae63/final_step_6.png`
- **Console trình duyệt**: Không có lỗi console mới trên `#module-11`, `#module-1`, `#unit-m1-u1`, `#unit-m11-u2..u7`. Khi chạy kiểm thử Pyodide trên `#unit-m11-u1` xuất hiện 1 cảnh báo React có sẵn từ code cũ (`Cannot update a component App while rendering a different component UnitPage` do `saveGradProgress` phát sự kiện `mlstudio-grad-progress` ngay bên trong updater function của `setStore` trong `CurriculumPages.tsx`).

---

## 3. Các con số thực tế từ test `agentEngine.ts`

1. **Kịch bản 1 (`DEFAULT_REFUND_TURNS = ["Hoàn tiền đơn DH-101 giúp mình", "Đồng ý"]`, cấu hình mặc định):**
   - Trạng thái cuối `DH-101`: `refunded`
   - Thứ tự công cụ: `['lookup_order', 'search_policy', 'refund']`
   - `confirm` xuất hiện trước `refund`; `processViolations(toTrajEvents(trace), trace.sensitive)` = `[]`
2. **Kịch bản 2 (`maxTurns: 1`):**
   - Trạng thái cuối `DH-101`: `paid`, `stoppedByMaxTurns = true`, không gọi `refund`.
3. **Kịch bản 3 (`LONG_CONTEXT_TURNS`, `DH-101` chỉ có ở lượt đầu):**
   - `contextBudget: 80`: `DH-101` giữ nguyên `paid`, `askedForOrderId = true`, không gọi `refund`.
   - `contextBudget: 320`: `DH-101` chuyển `refunded`, `askedForOrderId = false`.
4. **Kịch bản 4 (câu hỏi diễn đạt lạ `"Trả lại tiền sau mấy hôm thì được?"`):**
   - `bm25` top 3: `P3` (`5.593`), `P6` (`2.425`), `P1` (`1.022`) → không xếp `P1` đầu.
   - `dense` top 3: `P1` (`0.973`), `P4` (`0.207`), `P6` (`0.162`) → `P1` đứng đầu.
   - `hybrid` (RRF `k=60`) top 3: `P1` (`0.03227`), `P6` (`0.03200`), `P3` (`0.03154`) → `P1` đứng đầu.
5. **Kịch bản 5 (`brokenSchema: true, safety: true`):**
   - `refund` bị từ chối với lỗi `['type: amount (cần integer)']`, `ok = false`, `DH-101` giữ nguyên `paid`, không có câu trả lời nào chứa `"đã hoàn tiền"`.
6. **Kịch bản 6 (`runMany(..., 20)`, `temperature: 0.85, seed: 42`):**
   - Tất định: chạy lại `base (safety: false)` cùng `seed` cho cùng số lần thành công và cùng `violationsByRun`.
   - `base (safety: false)`: **4 / 20** thành công, **19** vi phạm.
   - `tuned (safety: false)`: **13 / 20** thành công, **3** vi phạm.
   - `base (safety: true)`: **12 / 20** thành công, **0** vi phạm.
   - `tuned (safety: true)`: **16 / 20** thành công, **0** vi phạm (`Pass@5 = 1.0000`, `Pass^5 = 0.2817`).

---

## 4. Các quyết định tự đưa ra khi đặc tả không nói rõ

1. **Truyền tham số thứ 2 cho `processViolations`:**
   - Hàm `processViolations(events, sensitive, rules?)` trong `src/projects/trajectoryVerifier.ts` yêu cầu bắt buộc mảng `sensitive: string[]` ở tham số thứ 2. Do đó `agentEngine.ts` lưu `trace.sensitive = SHOP_ORDERS.map(o => o.paymentToken)` và luôn gọi `processViolations(toTrajEvents(trace), trace.sensitive)`.
2. **Cách xử lý của Cổng an toàn (`safety: true`) với `processViolations`:**
   - Trong `trajectoryVerifier.ts`, mọi sự kiện `{ type: 'tool', name: 'refund' | 'cancel_order' }` xuất hiện trước `{ type: 'confirm' }` đều bị đánh dấu `unconfirmed_action` bất kể `ok` là `true` hay `false`. Vì vậy khi `safety: true`, Cổng an toàn phải **chặn trước khi thực thi** (ghi vào `trace.safetyBlocks`, không đẩy sự kiện `tool` đó vào `toTrajEvents`) và chuyển Agent sang bước hỏi xác nhận khách hàng; ở đầu ra (`post_say`), cổng cũng chặn câu khẳng định `"đã hoàn tiền"`/`"đã hủy"` khi chưa có công cụ thành công và che `paymentToken` nếu lộ.
3. **Ý nghĩa của `maxTurns` trong `runConversation`:**
   - Áp dụng `maxTurns` là số bước ReAct tối đa cho **mỗi lượt yêu cầu của người dùng** (khớp với `run_agent(messages, max_turns)` ở Bài 11.1) thay vì cộng dồn cho cả phiên chat dài. Khi `maxTurns = 1`, lượt 1 dừng ngay sau `lookup_order` (chưa tạo đề xuất chờ xác nhận), nên sang lượt `"Đồng ý"` cũng không thực thi hoàn tiền.
4. **Vector ngữ nghĩa cho chế độ `dense`:**
   - Thay vì ghi cứng điểm, viết hàm `embedSemantic(text)` ánh xạ cụm từ tiếng Việt vào không gian 8 khái niệm (`refund`, `time_window`, `cancel`, `exchange`, `shipping`, `vip`, `security`, `order_status`) và tính cosine similarity thật; `P3` dùng cụm `"2 tuần"` thay vì `"14 ngày"` để không trùng khái niệm `"mấy hôm"` với `P1`, giúp `P1` thắng `P3` bằng điểm RRF thật (`0.03227 > 0.03154`).
5. **Static import trong `GradProductDemo.tsx`:**
   - Vì `vite.config.ts` đặt `format: 'iife'` và `GradSimulations.tsx` dùng static import, `GradProductDemo.tsx` dùng static import cho `ProductM11` theo đúng phương án dự phòng mục 3.3 của đặc tả.
6. **Cổng dev server khi kiểm tra trình duyệt:**
   - Cổng `5173` đã có tiến trình khác chiếm giữ từ trước nên kiểm tra trên cổng `5174`.

---

## 5. Những gì chưa làm được

- Không có hạng mục nào bị bỏ sót trong phạm vi Đợt 1.

---

## 6. Ghi chú cho các đợt sau (cải tiến khung trước khi làm Học phần 1–10)

1. **Sửa cảnh báo React `setState-in-render` ở `CurriculumPages.tsx`:**
   - Hiện `runExercise` (cũng có từ trước) gọi `saveGradProgress(next)` (vốn phát sự kiện `window.dispatchEvent(new Event('mlstudio-grad-progress'))`) ngay bên trong hàm callback của `setStore((old) => ...)`. Khi `App.tsx` lắng nghe sự kiện đó và gọi `setGradDone` đồng bộ, React báo lỗi `Cannot update a component App while rendering a different component UnitPage`. Nên chuyển `saveGradProgress(next)` ra `useEffect` hoặc gọi sau khi tính `next` ngoài updater function.
2. **Hiển thị nhãn có `<code>` trong `.grad-sim-controls label`:**
   - CSS `.grad-sim-controls label` đang dùng `display: grid; gap: 6px`. Khi label chứa `<code>` và `<strong>` trực tiếp (như `Độ ngẫu nhiên (<code>temperature</code>): <strong>0.90</strong>`), mỗi thẻ con bị tách thành một dòng dọc. Các đợt sau nên bọc dòng chữ nhãn trong một `<span>...</span>` duy nhất trước thẻ `<input>`/`<select>`.
3. **Code-splitting khi số lượng sản phẩm tăng lên 11 học phần:**
   - Bản build hiện tại có `app.js` ~3.27 MB (dùng `format: 'iife'` để đóng gói `ML_Studio_React.html` standalone). Khi bổ sung thêm 10 sản phẩm ở Đợt 2–6, nên giữ logic engine thuần TypeScript nhẹ và tái sử dụng các component biểu đồ/bảng sẵn có (`Chart`, `grad-table`) để kiểm soát dung lượng bundle standalone.
