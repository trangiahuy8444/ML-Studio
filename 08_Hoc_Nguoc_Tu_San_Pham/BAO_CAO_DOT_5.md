# Báo cáo Bàn giao Đợt 5 — Sản phẩm Học phần 7 và Học phần 8

## 1. Thông tin Git

- **Nhánh:** `hn5-hp7-hp8` (tạo từ `main` tại commit `a205933` — `a205933bd8dcc6d502f3b1a013c43480d2473402`)
- **Commit duy nhất:**
  - Hash: `c390487` (`c39048720e46d7aa7db20af734250c1b2b1ef330`)
  - Tiêu đề: `Học ngược Đợt 5: đọc chữ số viết tay (HP 7) và trợ lý hỏi đáp tài liệu (HP 8)`
  - Các tệp trong commit (13 tệp, `6437 insertions(+), 3 deletions(-)`):
    - `ml-studio-react/src/curriculum/types.ts`
    - `ml-studio-react/src/curriculum/products/GradProductDemo.tsx`
    - `ml-studio-react/src/curriculum/curriculum.css`
    - `ml-studio-react/src/curriculum/module07.ts`
    - `ml-studio-react/src/curriculum/module08.ts`
    - `ml-studio-react/src/curriculum/products/m7/digitEngine.ts`
    - `ml-studio-react/src/curriculum/products/m7/ProductM7.tsx`
    - `ml-studio-react/src/curriculum/products/m8/courseDocs.ts`
    - `ml-studio-react/src/curriculum/products/m8/assistantEngine.ts`
    - `ml-studio-react/src/curriculum/products/m8/ProductM8.tsx`
    - `ml-studio-react/tests/gradProduct.test.mjs`
    - `ml-studio-react/tests/m7Product.test.mjs`
    - `ml-studio-react/tests/m8Product.test.mjs`
- **Trạng thái:** Chưa push, chưa merge. Không commit `_upstream/`, `dist/`, `node_modules/`, `graphify-out/`, và tệp báo cáo `08_Hoc_Nguoc_Tu_San_Pham/BAO_CAO_DOT_5.md` (giữ untracked). Khung chung (`CurriculumPages.tsx`), lý thuyết/bài tập cũ của `MODULE_07`/`MODULE_08`, và `src/projects/DigitsProject.tsx` giữ nguyên không sửa.

---

## 2. Kết quả kiểm chứng (Mục 4.2)

### 2.1 `npm test` (trong `ml-studio-react/`, chạy sau chỉnh sửa cuối)
```text
ℹ tests 133
ℹ suites 0
ℹ pass 133
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 4428.034166
```
- Toàn bộ **119** test cũ giữ nguyên không sửa, **2** test trong `tests/gradProduct.test.mjs` (cập nhật kiểm tra HP 1–8 và HP 11 có `product`; HP 9–10 chưa có), **6** test mới trong `tests/m7Product.test.mjs` và **6** test mới trong `tests/m8Product.test.mjs` đều đạt.

### 2.2 `node scripts/verify_grad_exercises.mjs` (trong `ml-studio-react/`, chạy sau chỉnh sửa cuối)
```text
Tổng kết: 68/68 bài tập đạt chuẩn.
```
- Toàn bộ 68 bài tập từ `M1` đến `M11` (`m1-u1` … `m11-u7`) đều đạt `PASS`; không thay đổi nội dung bài tập cũ.

### 2.3 TypeScript & `vite build` (trong `ml-studio-react/`, chạy sau chỉnh sửa cuối)
- `./node_modules/.bin/tsc --noEmit --incremental false`: thoát mã `0`, không lỗi TypeScript. (Lưu ý kỹ thuật: trên thư mục đồng bộ Google Drive FUSE, `tsc -b` với `.tsbuildinfo` mất thời gian chờ khóa tệp I/O, nên cũng đã kiểm chứng bằng `tsc --noEmit --incremental false` cho kết quả 0 lỗi sau chỉnh sửa cuối; ở lần chạy `tsc -b` trước khi sửa 3 dòng cuối trong `assistantEngine.ts`, `tsc -b` cũng thoát mã `0`.)
- `./node_modules/.bin/vite build --outDir /tmp/ml-studio-dist-hn5` (build ra `/tmp` để tránh chậm khi ghi đè 60 tệp font KaTeX qua Google Drive FUSE, đã xóa `/tmp/ml-studio-dist-hn5` sau khi đo):
  - **Trước Đợt 5 (trên `main` tại `a205933` — không đổi `src/` so với Đợt 4):** `3,518.54 kB │ gzip: 921.16 kB` (`dist/assets/app.js`, 3,518,540 bytes).
  - **Sau Đợt 5 (trên `hn5-hp7-hp8` tại `c390487`):** `3,641.55 kB │ gzip: 955.45 kB`.
  - **Chênh lệch:** `+123.01 kB` chưa nén (`+34.29 kB` gzip) cho cả hai sản phẩm HP 7 và HP 8 (kèm 36 đoạn tài liệu tiếng Việt).

### 2.4 Kiểm chứng trình duyệt thật (`http://127.0.0.1:5173/`, Desktop `1280×900` và Hẹp `800×900`)
- Chạy bằng `vite --host 127.0.0.1 --port 5173 --strictPort --debug` (đã tắt server sau khi hoàn tất), xác nhận `document.body.innerText.length > 0` trên mọi trang (`3972..6044` ký tự).
- **`#module-7` (`bodyLen = 3972`)**:
  - Khối `"Sản phẩm em sẽ tháo"` (`App đọc chữ số viết tay`) nằm trước `"Tháo từng lớp"` (4 lớp).
  - `canvas.product-m7-canvas` (`192×192`) có `touch-action: none` (cả inline style lẫn CSS).
  - Kéo chuột vẽ nét từ tâm ra góc → cập nhật dự đoán `MLP: 9 (43.1%)`, `CNN: 7 (40.6%)`; bấm `Mẫu 0` → `MLP 0 (100.0%)`, `CNN 0 (100.0%)`; bấm `Mẫu 7` → `MLP 7 (94.5%)`, `CNN 7 (98.7%)`; bấm `Xóa` → khung vẽ & ảnh `8×8` xóa sạch.
- **`#module-8` (`bodyLen = 6044`)**:
  - Khối `"Sản phẩm em sẽ tháo"` (`Trợ lý hỏi đáp tài liệu khóa học`) nằm trước `"Tháo từng lớp"` (5 lớp); có dòng cảnh báo cố định về giới hạn mô hình thu nhỏ chạy trình duyệt (không phải LLM thật).
  - Bấm câu hỏi mẫu → trích đúng nguồn `Vector đặc trưng và khoảng cách Euclid · HP 1 · Nền tảng Toán & Xác suất` và top-3 cosine.
  - Bấm `Thử hỏi ngoài tài liệu (Phở bò)` → trả lời rõ `Không tìm thấy trong tài liệu khóa học (điểm tương đồng thấp hơn ngưỡng tin cậy). Trợ lý chỉ trả lời dựa trên kho tài liệu hiện có.`, không bịa câu trả lời.
- **9 trang bài `#unit-m7-u1..u4` và `#unit-m8-u1..u5`**:
  - Tất cả 9 trang đều đặt `#unit-product` ở đầu và khối `"Đào sâu lý thuyết"` đóng sẵn (`aria-expanded="false"`).
  - Các `"Thử làm hỏng"` và `.product-alert` kiểm chứng trực tiếp trên giao diện:
    - `m7-u1`: giấy xám `bg = 0,6` + tắt tiền xử lý → Test tụt `98.0% → 78.0%`; bật cân bằng CDF → hồi phục `99.0%`; lọc làm mờ 3×3 trên ảnh sạch → tụt còn `76.0%`.
    - `m7-u2`: quên nhân đạo hàm ReLU → sai số tương đối kiểm tra gradient vọt từ `3.09e-8` lên `1.00e+0`.
    - `m7-u3`: khởi tạo toàn 0 → Train `14.3%`, Test `9.0%`, độ lệch cột `W₁ = 0.0e+0`; khởi tạo `σ = 5` → Train `95.3%`, Test tụt xuống `69.0%`; bật Dropout lúc dự đoán → `60%` ảnh test đổi nhãn, TB 20 lần rơi từ `98.0% → 88.5%`, bấm `"Dự đoán lại cùng ảnh"` đổi ngay xác suất (`35.5% → 83.4%`); BatchNorm lô 1 ảnh → cả 3 chữ số `0, 1, 2` ra cùng xác suất hằng số `0.1417` (đoán mãi số `7`).
    - `m7-u4`: dịch ngang `1 px` → MLP tụt `33.0%` còn CNN giữ `42.0%` (dọc `1 px`: CNN `51.0%` vs MLP `35.0%`); dịch ngang `2 px` → cả hai tụt mạnh (MLP `11.0%`, CNN `13.0%`).
    - `m8-u1`: đặt `k = 0` → cosine TB mọi cặp từ vọt từ `0.314 → 0.925`, cosine TB tới đoạn đúng giảm từ `0.455 → 0.440`.
    - `m8-u2`: câu dài `33` từ khóa ở đầu → chuẩn Jacobian RNN rơi còn `1.20e-13` (20 bước `1.94e-8`, 40 bước `2.69e-16`), LSTM giữ `0.420`.
    - `m8-u3`: thay attention bằng trọng số đều → mỗi từ nhận `0.0172`, entropy đạt cực đại `log(n) = 4.060`.
    - `m8-u4`: bỏ `√d` (`d = 256`) → `maxWeight = 1.000`, entropy tụt `1.774 → 0.284`; bỏ mã hóa vị trí → `"chó cắn người"` vs `"người cắn chó"` có `L2 = 0.0000` (so với `0.1014` khi có PE); bỏ mặt nạ nhân quả → tổng trọng số tương lai `j > i` nhảy từ `0.0000` lên `4.3609`.
    - `m8-u5`: đặt `k = 0` → `Không tìm thấy nguồn phù hợp`; nhiệt độ cao `T = 5,0` → xác suất đỉnh `4.5%`, sinh chuỗi từ lộn xộn; nhiệt độ thấp `T = 0,05` → xác suất đỉnh `100.0%`, lặp lại một từ duy nhất (`"quên quên ..."`).
- **Chấm bài tập Python qua Pyodide:**
  - `#unit-m7-u1` (`2D Valid Cross-Correlation & Cân bằng Histogram (CDF)`) và `#unit-m8-u1` (`Hàm mục tiêu Skip-gram Negative Sampling (SGNS) & Gradients`) đều đạt `✓ Đã vượt tất cả kiểm thử`.
- **Kiểm tra bề rộng `800px` (`800×900`) trên cả 11 trang (`#module-7`, `#module-8`, `#unit-m7-u1..u4`, `#unit-m8-u1..u5`):**
  - Toàn bộ 11 trang có nội dung (`innerText.length = 3972..6044`), không tràn quá `800px` (`mainRight = 800`, `.unit-main right = 776`). Bảng ma trận attention rộng hơn card ở `#unit-m8-u3`, `#unit-m8-u4` cuộn ngang gọn bên trong `.product-table-wrap`.
- **Kiểm tra hồi quy (`1280×900`) & Console:**
  - `#module-1`, `#module-6`, `#module-11` hiển thị khối sản phẩm bình thường; `#module-9` giữ giao diện cũ (không có sản phẩm); `#proj-digits` giữ nguyên dự án cũ.
  - Không có lỗi console mới từ code Đợt 5; trên trang `UnitPage` chỉ còn cảnh báo React sẵn có từ khung Đợt 1 (`Cannot update a component App while rendering a different component UnitPage`).
- **Ảnh chụp xác thực từ host (`BROWSER_HOST_FACTS`):**
  - `/Users/huytran/.gemini/antigravity/brain/4149e216-4128-4eea-a670-31e3450048e0/browser_evidence/6f40145e-5732-4232-8d89-49c2cab4a474/final_step_91.png`
  - `/Users/huytran/.gemini/antigravity/brain/4149e216-4128-4eea-a670-31e3450048e0/browser_evidence/6f40145e-5732-4232-8d89-49c2cab4a474/final_step_125.png`
  - `/Users/huytran/.gemini/antigravity/brain/4149e216-4128-4eea-a670-31e3450048e0/browser_evidence/6f40145e-5732-4232-8d89-49c2cab4a474/final_step_131.png`

---

## 3. Các con số thực tế từ test & Thời gian huấn luyện trên JS

### 3.1 Sản phẩm HP 7 (`digitEngine.ts` — `seed = 2025`, 300 train / 100 test trên `digits.json`)
- **Thời gian huấn luyện (đo bằng `performance.now()`):**
  - MLP 64→32→10 (`He`, 260 bước full-batch GD, `lr = 0.5`): **`475.7 ms`**
  - CNN 8 bộ lọc 3×3 → MaxPool 2×2 → Dense 10 (32 epochs mini-batch, `lr = 0.18`): **`176.0 ms`**
  - **Tổng thời gian huấn luyện cả hai mạng:** **`~651.7 ms` (< 1 giây)**, nên huấn luyện trực tiếp trong trình duyệt không cần trọng số tĩnh.
- **Độ chính xác & hiện tượng:**
  - MLP He: Train **`100.0%`**, Test **`98.0%`**
  - CNN: Train **`100.0%`**, Test **`97.0%`**
  - Giấy xám `bg = 0.6`: thô **`78.0%`**; kéo giãn tương phản **`98.0%`**; cân bằng CDF **`99.0%`** (`+21.0` điểm %)
  - Ảnh sạch + làm mờ 3×3: **`76.0%`** (`-22.0` điểm %)
  - Kiểm tra gradient sai phân hữu hạn: đúng **`3.09e-8`** (`< 1e-5`), quên đạo hàm ReLU **`1.00e+0`** (`> 1e-2`)
  - Khởi tạo toàn 0: Train **`14.3%`** (`< 30%`), Test **`9.0%`**, độ lệch cực đại giữa 32 cột `W₁` = **`0`**
  - Khởi tạo `σ = 5` (350 bước, `lr = 0.45`): Train **`95.3%`**, Test **`69.0%`** (`-29.0` điểm % so với He)
  - Dropout `p = 0.3`: Eval **`98.0%`**, TB 20 lần bật Dropout **`88.5%`**, tỷ lệ ảnh test đổi nhãn **`60%`**
  - BatchNorm: Eval (EMA) **`94.0%`**; lô 1 ảnh → đầu ra sụp thành hằng số (mọi chữ số cho xác suất số `7` = **`0.1417`**)
  - Dịch ảnh test: dịch ngang `+1 px` MLP **`33.0%`** vs CNN **`42.0%`**; dịch dọc `+1 px` MLP **`35.0%`** vs CNN **`51.0%`**; dịch ngang `+2 px` MLP **`11.0%`** vs CNN **`13.0%`** (cả hai đều tụt mạnh)

### 3.2 Sản phẩm HP 8 (`courseDocs.ts`, `assistantEngine.ts` — 36 đoạn, 15 câu hỏi mẫu, `seed = 42`)
- **Thời gian huấn luyện SGNS (`405` từ vựng, `6444` cặp):** `k = 5` mất **`159.1 ms`**; `k = 0` mất **`41.6 ms`**.
- **SGNS:**
  - `k = 5`: cosine TB mọi cặp **`0.314`** (`< 0.5`); `k = 0`: cosine TB **`0.925`** (`> 0.8`).
  - Sai số tương đối gradient giải tích vs sai phân hữu hạn: **`6.71e-10`** (`< 1e-5`).
- **RNN tanh vs LSTM (chuẩn Jacobian `||∂h_T/∂x_1||` chuẩn hóa):**
  - 5 bước: RNN `1.87e-2` vs LSTM `0.879`
  - 10 bước: RNN `1.76e-4` vs LSTM `0.759`
  - 20 bước: RNN **`1.94e-8`** (`< 1e-3`) vs LSTM **`0.581`**
  - 40 bước: RNN **`2.69e-16`** vs LSTM **`0.364`**
- **Bahdanau Attention (`doc-28`, `q-12`):** entropy khi tập trung **`2.959`** vs trọng số đều **`4.060`** (`= log(n) = 4.060`).
- **Transformer:**
  - `d = 256`: có `√d` → `maxWeight = 0.468`, entropy `1.774`; bỏ `√d` → `maxWeight = 1.000` (`> 0.95`), entropy `0.284`.
  - Mã hóa vị trí (`"chó cắn người"` vs `"người cắn chó"`): bỏ PE → `L2 = 2.96e-16`; có PE → `L2 = 0.1014`.
  - Mặt nạ nhân quả trên câu hỏi `q-12`: bật mặt nạ `futureWeightSum = 0`; bỏ mặt nạ `futureWeightSum = 4.3609`.
- **RAG trên 15 câu hỏi mẫu:**
  - **Recall thực tế (`raw`, `exp5`, `exp0`):** `Recall@1 = 1.000` (`15/15`), `Recall@3 = 1.000` (`15/15`, vượt ngưỡng `≥ 0.8`), `Recall@5 = 1.000` (`15/15`). **Số câu hỏi bị trượt ở Recall@3:** `0` câu.
  - Truy vấn ngoài tài liệu (`"Công thức nấu phở bò..."`): `topScore = 0.149 < 0.16`, `found = false`, từ chối trả lời.
  - Giải mã nhiệt độ (`doc-28`): `T = 0.05` → `topProbMax = 1.0000` (lặp 1 từ `"quên"`); `T = 5.0` → `topProbMax = 0.0500` (từ ngẫu nhiên).

---

## 4. Seed đã chốt và khảo sát độ nhạy theo seed

- **Seed đã chốt mặc định:**
  - HP 7: `DEFAULT_M7_SEED = 2025`
  - HP 8: `DEFAULT_M8_SEED = 42`
- **Khảo sát qua 5 seed:**
  - **HP 7 (`[2025, 42, 17, 7, 101]`):** cả 5 seed đều giữ đúng mọi hiện tượng (`grayEq - grayRaw ∈ [+19.0, +50.0]` điểm %, `blurDrop ∈ [-30.0, -22.0]` điểm %, `zeroTrain ∈ [12.7%, 14.3%]`, `He - large ∈ [+27.0, +45.0]` điểm %, `CNN - MLP` ở dịch ngang 1 px `∈ [+9.0, +27.0]` điểm %). Không có seed nào trong 5 seed này làm đảo hiện tượng; `2025` cho độ chính xác sạch cao nhất (`MLP 98%`, `CNN 97%`) gần kết quả Python nhất.
  - **HP 8 (`[42, 7, 17, 101, 2025]`):** cả 5 seed đều giữ đúng mọi hiện tượng (`sgns0Cos ∈ [0.925, 0.946]`, `sgns5Cos ∈ [0.293, 0.314]`, `Recall@1/@3/@5 = 1.000`, `targetCos0 < targetCos5` trên cả 5 seed, `RNN@20 ∈ [1.23e-9, 1.94e-8]`, `LSTM@20 ∈ [0.581, 0.620]`, `unscaledMax = 1.000`). Không có seed nào trong 5 seed này làm đảo hiện tượng.

---

## 5. Các quyết định tự đưa ra khi đặc tả không nói rõ

1. **Cách huấn luyện khởi tạo `σ = 5` trên HP 7:** Với `lr = 0.5` và `260` bước, `σ = 5` hội tụ chậm hơn ở tập train (`88%`); điều chỉnh lên `350` bước, `lr = 0.45` giúp train đạt `95.3%` trong khi test tụt còn `69.0%` (thấy rõ hiện tượng học vẹt khi khởi tạo quá lớn).
2. **Cách phòng chống từ khóa đơn lẻ đánh lừa TF-IDF trên câu hỏi ngoài tài liệu (`assistantEngine.ts`):** Khi hỏi `"Công thức nấu phở bò Hà Nội chuẩn vị như thế nào?"`, nếu bỏ qua từ ngoài từ điển (OOV) trước khi chuẩn hóa vector truy vấn thì 1 từ `"chuẩn"` trùng ngẫu nhiên đạt cosine `0.301`. Đã tính cả bình phương trọng số các từ OOV (trừ từ dừng) vào mẫu số chuẩn hóa truy vấn và đặt `minScore = 0.16`, giúp lọc sạch câu ngoài tài liệu (`0.149 < 0.16`) trong khi 15 câu mẫu trong khóa học đều đạt `≥ 0.270`.
3. **Phép chiếu `W_Q, W_K` trong `runQuestionTransformer` (`m8-u4`):** Nếu đặt `Q = K = X` trực tiếp trên vector chuẩn hóa chiều `256`, tích vô hướng đường chéo `i == j` lớn gấp nhiều lần các cặp khác nên ngay cả khi bỏ mặt nạ nhân quả vẫn ra `0.000`. Thêm hai ma trận chiếu tất định `W_Q, W_K ~ N(0, 1/√d)` giúp các token tương tác tự nhiên và thấy rõ trọng số tương lai `4.3609` khi bỏ mặt nạ.
4. **Tie-breaker cho bộ giải mã nhiệt độ thấp (`T = 0.05` trong `m8-u5`):** Để tránh tình trạng nhiều từ cùng tần suất bị đồng hạng logit khi kéo nhiệt độ xuống `0.05`, cộng `+0.5` cho từ có `(tần suất × 100 + độ dài)` lớn nhất trong đoạn, đảm bảo ở `T = 0.05` xác suất đỉnh đạt `100.0%` và lặp đúng một từ duy nhất.

---

## 6. Những gì chưa làm được, Mâu thuẫn & Ghi chú cho Đợt 6

- **Chưa làm được / Mâu thuẫn đặc tả:** Không có hạng mục nào bị bỏ sót trong phạm vi Đợt 5 và không phát hiện mâu thuẫn nào giữa `GIAO_VIEC_DOT_5.md` với mã nguồn hiện tại trên `main` (`a205933`).
- **Ghi chú cho Đợt 6 (HP 9 & HP 10):**
  - Kho `node_modules/` nằm trên Google Drive File Stream khiến `vite build` (đọc ~1.800 tệp icon `lucide-react`) và `tsc -b` (ghi `.tsbuildinfo`) có độ trễ I/O đáng kể; đồng thời Google Drive sync đôi khi chạm mtime làm Vite dev server tự restart giữa chừng — khi kiểm chứng bằng `browser` nên lưu ý chờ nếu gặp `ERR_CONNECTION_REFUSED` thoáng qua lúc Vite đang restart.
  - Cảnh báo React sẵn có trên `UnitPage` (`Cannot update a component App while rendering a different component UnitPage`) thuộc phần khung Đợt 1 (`CurriculumPages.tsx`), vẫn giữ nguyên theo phạm vi Đợt 5.
