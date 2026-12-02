# Giao việc Đợt 2 — Sản phẩm cho Học phần 1 và Học phần 2 (cho Antigravity)

> Đọc `08_Hoc_Nguoc_Tu_San_Pham/KE_HOACH.md`, `GIAO_VIEC_DOT_1.md` và `BAO_CAO_DOT_1.md`. Đợt 1 đã làm xong khung (`GradProduct`, bố cục trang học phần và trang bài, `GradProductDemo`) và sản phẩm HP 11 (`src/curriculum/products/m11/`). Đợt này **chỉ thêm sản phẩm**, dùng đúng khung đó. Không sửa khung, trừ khi ghi rõ lý do trong báo cáo.

## 0. Bài học từ Đợt 1 (bắt buộc áp dụng)

1. **Bố cục co giãn:** mọi lưới (`display:grid`) trong sản phẩm dùng `minmax(0, 1fr)` hoặc `minmax(min(Npx, 100%), 1fr)`; phần tử con của lưới có `min-width: 0`; bảng rộng bọc trong khung `overflow-x: auto`. Ở Đợt 1, bảng đơn hàng đã đẩy sản phẩm tràn ngang trên màn hình hẹp. **Kiểm tra ở bề rộng 800px**: không phần tử nào trong `.unit-main` tràn quá mép phải.
2. **Nhãn điều khiển:** chữ nhãn bọc trong một `<span>` duy nhất trước `<input>`/`<select>` (tránh lỗi mỗi thẻ con xuống một dòng).
3. **CSS dùng chung:** đặt class chung cho sản phẩm với tiền tố `product-` (khung, thẻ, bảng điều khiển, khối thống kê) để HP 1, HP 2 và các đợt sau dùng lại; class riêng từng sản phẩm dùng tiền tố `product-m1-`, `product-m2-`. Không đổi tên class của HP 11.
4. **Logic thuần tách khỏi giao diện**, tất định theo `seed`, có test; mọi con số hiển thị tính từ engine, không ghi cứng.
5. Import tĩnh trong `GradProductDemo.tsx` (bản build dùng `format: 'iife'`).

## 1. Phạm vi

**Làm:** sản phẩm HP 1 và HP 2, gắn `product` vào `MODULE_1` và `MODULE_2`, thêm `'p-m1' | 'p-m2'` vào `GradProductDemoId`, test.

**Không làm:** sản phẩm HP 3–10; sửa lý thuyết, mô phỏng, bài tập hiện có (không đổi `id`, `setup`, `starter`, `solution`, `test`); thêm thư viện; push.

## 2. Sản phẩm HP 1: "Ứng dụng định giá nhà có khoảng tin cậy"

**Dữ liệu:** `src/data/housing.json` (414 giao dịch thật, UCI Real Estate Valuation; cột `id, transaction_date, age_years, mrt_distance_m, stores, latitude, longitude, price_10k_ntd_per_ping`). Giá tính theo đơn vị gốc "10.000 Đài tệ / ping" (1 ping ≈ 3,3 m²); ghi rõ đơn vị trên giao diện.

**Engine** `src/curriculum/products/m1/pricingEngine.ts` (thuần, không React), gồm ít nhất:
- đọc dữ liệu, chọn đặc trưng (tuổi nhà, khoảng cách tới MRT, số cửa hàng), chia train/validation/test theo `seed`;
- chuẩn hóa z-score (tham số học **chỉ trên tập train**), có tùy chọn tắt chuẩn hóa;
- huấn luyện hồi quy tuyến tính bằng gradient descent (trả về đường loss), và tìm `k` căn nhà giống nhất theo khoảng cách Euclid;
- ước lượng độ nhiễu σ bằng MLE từ phần dư, khoảng dự đoán 95% `ŷ ± 1,96σ`, tỷ lệ phủ trên tập test;
- mô hình đa thức theo khoảng cách MRT (đã chuẩn hóa) với bậc 1–15, trả lỗi train và test theo bậc; bias² và phương sai bằng bootstrap ở một điểm;
- tùy chọn "rò rỉ dữ liệu": chuẩn hóa trên toàn bộ dữ liệu trước khi chia; tùy chọn "chấm trên tập train".

**Giao diện** `ProductM1.tsx`:
- **Không có `focus`:** ba thanh trượt (tuổi nhà, khoảng cách MRT, số cửa hàng) → giá dự đoán kèm khoảng 95%, 3 căn giống nhất trong dữ liệu thật, và nhãn độ tin cậy (khoảng hẹp/rộng).
- **Theo `focus`:**

| focus | Mở nắp gì | Thử làm hỏng |
|---|---|---|
| m1-u1 | Căn nhà dưới dạng vector, giá trị z-score, khoảng cách tới các căn giống nhất, đường loss khi huấn luyện | Tắt chuẩn hóa: khoảng cách bị cột MRT (đơn vị mét) lấn át, đổi danh sách căn giống nhất; gradient descent cùng tốc độ học bị phân kỳ |
| m1-u2 | Biểu đồ phần dư và đường Gaussian khớp bằng MLE; σ và bề rộng khoảng 95%; tỷ lệ phủ trên tập test, ước lượng thêm bằng Beta–Binomial (MLE so với MAP khi mới kiểm vài căn) | Thanh "số căn dùng để ước lượng σ" kéo xuống rất ít: khoảng tin cậy dao động mạnh |
| m1-u3 | Lỗi train và test theo bậc đa thức (đường cong chữ U), bias² và phương sai bằng bootstrap | Kéo bậc lên cao: giá dự đoán vọt vô lý |
| m1-u4 | Chia train/validation/test theo `seed`, so sánh lỗi | Bật "rò rỉ dữ liệu" hoặc "chấm trên tập train": lỗi đẹp giả tạo |

- `MODULE_1.product`: `demoId:'p-m1'`, tiêu đề, `pitch`, 3 `tryThis`, 4 `parts` theo bảng. Mỗi `rebuild` nhắc đúng tên các bài tập hiện có của bài đó: u1 có 4 bài (chuẩn hóa z-score, khoảng cách Euclid, gradient MSE, quy trình giá nhà UCI); u2 có 2 (Gaussian MLE, Beta–Binomial MLE/MAP); u3 có 1 (Bias²/Variance); u4 có 2 (chia train/val/test theo seed, chuẩn hóa không rò rỉ).

**Đã kiểm trước bằng Python** (cùng dữ liệu; số của TypeScript có thể khác chút do cách chia, nhưng hiện tượng phải giữ): với 120 căn train, chuẩn hóa MRT, lỗi test thấp nhất quanh bậc 4 (≈ 82) rồi tăng vọt từ bậc 8 (≈ 291) và bùng nổ ở bậc 15; gradient descent trên dữ liệu thô với tốc độ học `1e-3` cho loss `inf` sau 50 bước.

## 3. Sản phẩm HP 2: "Bảng dự báo bán hàng"

**Dữ liệu:** giả lập một cửa hàng trong khoảng 180 ngày, sinh tất định theo `seed`, tự viết trong `src/curriculum/products/m2/salesData.ts`. Mỗi ngày có: chi quảng cáo, giảm giá, cuối tuần, mưa, doanh thu, số lượt khách, số đơn; mỗi lượt khách có nhãn "có mua" và nhóm hàng (3 nhóm). Có **một ngày đặc biệt** (ví dụ ngày lễ) với chi quảng cáo rất lớn và doanh thu bất thường; có **những ngày vắng** số đơn rất nhỏ (0–2).

**Engine** `src/curriculum/products/m2/salesEngine.ts` (thuần), gồm ít nhất:
- OLS bằng phương trình chuẩn và bằng SVD; ma trận chiếu và leverage từng ngày;
- tùy chọn thêm cột trùng lặp (cùng chi quảng cáo nhưng đơn vị khác) để tạo đa cộng tuyến;
- tùy chọn thêm 30 đặc trưng nhiễu; Ridge (không phạt hệ số chặn) và Lasso bằng coordinate descent với soft-thresholding, theo `λ`;
- logistic cho xác suất mua và softmax cho nhóm hàng, có bản tính "ngây thơ" và bản ổn định số (log-sum-exp);
- Poisson GLM cho số đơn mỗi ngày (link log), so với OLS trên cùng dữ liệu đếm.

**Giao diện** `ProductM2.tsx`:
- **Không có `focus`:** chọn một ngày tới (chi quảng cáo, giảm giá, cuối tuần, mưa) → dự báo doanh thu, xác suất một khách ghé sẽ mua, nhóm hàng được chọn nhiều nhất, số đơn dự kiến; biểu đồ 180 ngày đã qua.
- **Theo `focus`:**

| focus | Mở nắp gì | Thử làm hỏng |
|---|---|---|
| m2-u1 | Đường dự báo doanh thu, leverage từng ngày (ngày đặc biệt nổi bật), so phương trình chuẩn với SVD | Thêm cột trùng lặp: phương trình chuẩn cho hệ số vô lý hoặc lỗi; SVD vẫn ổn. Bỏ ngày đặc biệt: độ dốc đổi rõ |
| m2-u2 | Lỗi train/test theo `λ` của Ridge và Lasso; danh sách đặc trưng Lasso giữ lại | Thêm 30 đặc trưng nhiễu với `λ = 0`: lỗi test tăng |
| m2-u3 | Xác suất mua và phân bố 3 nhóm hàng, so cách tính ngây thơ với ổn định | Đẩy điểm số (logit) lên rất lớn: cách ngây thơ ra `NaN`/`Infinity`, cách ổn định vẫn đúng |
| m2-u4 | Số đơn dự báo theo ngày bằng Poisson so với OLS | Dùng OLS cho ngày vắng: dự báo số đơn âm |

- `MODULE_2.product`: `demoId:'p-m2'`, tiêu đề, `pitch`, 3 `tryThis`, 4 `parts`. `rebuild` nhắc đúng tên bài tập: u1 (OLS bằng SVD; Hat Matrix, leverage), u2 (Ridge nghiệm đóng có tâm hóa; Soft-thresholding và coordinate descent cho Lasso), u3 (BCE ổn định số; Softmax và cross-entropy bằng log-sum-exp), u4 (Poisson GLM).

## 4. Test và kiểm chứng

### 4.1 Test mới
- `tests/gradProduct.test.mjs`: cập nhật để kiểm HP 1, HP 2 và HP 11 có `product`, HP 3–10 chưa có (phần kiểm `parts` khớp `units` đã chạy cho mọi học phần có sản phẩm).
- `tests/m1Product.test.mjs`:
  1. Sau chuẩn hóa, mỗi cột train có trung bình ≈ 0, độ lệch chuẩn ≈ 1; tham số chuẩn hóa không phụ thuộc tập test.
  2. Có ít nhất một căn mà danh sách 3 căn giống nhất khác nhau giữa có và không chuẩn hóa.
  3. Gradient descent với cùng tốc độ học: có chuẩn hóa thì loss giảm và hữu hạn; không chuẩn hóa thì loss không hữu hạn hoặc tăng.
  4. σ bằng căn bậc hai trung bình bình phương phần dư; tỷ lệ phủ của khoảng 95% trên tập test trong `[0.85, 0.99]`.
  5. Lỗi train không tăng theo bậc; lỗi test ở bậc 15 lớn hơn lỗi test nhỏ nhất ít nhất 10 lần; bậc cho lỗi test nhỏ nhất nằm trong 2–7.
  6. Chia theo `seed`: tất định, ba tập rời nhau, đủ kích thước. Bật rò rỉ: tham số chuẩn hóa khác bản không rò rỉ. Chấm trên train cho lỗi nhỏ hơn chấm trên test.
- `tests/m2Product.test.mjs`:
  1. Dữ liệu tất định theo `seed`; đúng 180 ngày.
  2. Thêm cột trùng lặp: phương trình chuẩn cho kết quả không hữu hạn hoặc hệ số có độ lớn vượt 1e6 (hoặc số điều kiện vượt 1e10); SVD cho dự báo hữu hạn và gần bằng dự báo khi không có cột trùng.
  3. Ngày đặc biệt có leverage lớn nhất và lớn hơn `2p/n`; bỏ ngày đó thì hệ số chi quảng cáo đổi ít nhất 10%.
  4. Có 30 đặc trưng nhiễu: lỗi test với `λ = 0` lớn hơn lỗi test tốt nhất của Ridge; Lasso ở một `λ` nào đó đưa ít nhất 20/30 hệ số nhiễu về đúng 0.
  5. Logit 800: BCE và softmax ngây thơ không hữu hạn; bản ổn định hữu hạn; xác suất softmax cộng lại bằng 1.
  6. OLS trên số đơn cho ít nhất một dự báo âm ở ngày vắng; mọi dự báo Poisson dương.
  Ghi các con số thực tế vào báo cáo.
- Các test cũ phải đạt không cần sửa (trừ `gradProduct.test.mjs` như trên).

### 4.2 Điều kiện hoàn thành (chạy trong `ml-studio-react/`)
1. `npm test` — toàn bộ đạt.
2. `node scripts/verify_grad_exercises.mjs` — vẫn **68/68**.
3. `npx tsc -b` và `npx vite build` — không lỗi; ghi dung lượng `app.js` trước và sau.
4. `npm run dev`, kiểm tra và chụp ảnh `#module-1`, `#module-2`, cùng 8 trang bài `#unit-m1-u1..u4`, `#unit-m2-u1..u4`: sản phẩm ở đầu, "thử làm hỏng" cho ra đúng hiện tượng ở các bảng trên, bài tập vẫn chạy và chấm đạt bằng lời giải, khối "Đào sâu lý thuyết" đóng sẵn. Kiểm tra cả ở **bề rộng 800px** (mục 0.1). `#module-11` và `#module-3` vẫn như trước. Console không có lỗi mới.

## 5. Git

- **Tạo nhánh `hn2-hp1-hp2` từ `main` hiện tại ở máy.** Một commit: `Học ngược Đợt 2: sản phẩm định giá nhà (HP 1) và dự báo bán hàng (HP 2)`, kèm danh sách thay đổi.
- **Không push, không merge.** Không commit `_upstream/`, `dist/`, `node_modules/`, `graphify-out/`, báo cáo bàn giao.

## 6. Báo cáo bàn giao

Viết `08_Hoc_Nguoc_Tu_San_Pham/BAO_CAO_DOT_2.md` (không commit): nhánh và hash; output các bước ở 4.2; các con số thực tế từ test; ảnh chụp; quyết định tự đưa ra khi đặc tả không nói rõ; những gì chưa làm được; ghi chú cho đợt sau. Nếu đặc tả mâu thuẫn với code hiện tại thì **dừng lại và ghi vào báo cáo, không tự đoán**.
