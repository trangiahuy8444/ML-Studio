# Báo cáo Bàn giao Đợt 4 — Sản phẩm Học phần 5 và Học phần 6

## 1. Thông tin Git

- **Nhánh:** `hn4-hp5-hp6` (tạo từ `main` tại commit `0002e24` — `0002e2445935cea60037ca9ff6b0c2ea3ef87f6a`)
- **Commit duy nhất:**
  - Hash: `1222a7d` (`1222a7d09c7da6e013bac8002da04e745cc6210b`)
  - Tiêu đề: `Học ngược Đợt 4: duyệt khoản vay (HP 5) và phân khúc khách hàng (HP 6)`
  - Các tệp trong commit (14 tệp):
    - `ml-studio-react/src/curriculum/types.ts`
    - `ml-studio-react/src/curriculum/products/GradProductDemo.tsx`
    - `ml-studio-react/src/curriculum/curriculum.css`
    - `ml-studio-react/src/curriculum/module05.ts`
    - `ml-studio-react/src/curriculum/module06.ts`
    - `ml-studio-react/src/curriculum/products/m5/loanData.ts`
    - `ml-studio-react/src/curriculum/products/m5/loanEngine.ts`
    - `ml-studio-react/src/curriculum/products/m5/ProductM5.tsx`
    - `ml-studio-react/src/curriculum/products/m6/customerData.ts`
    - `ml-studio-react/src/curriculum/products/m6/segmentEngine.ts`
    - `ml-studio-react/src/curriculum/products/m6/ProductM6.tsx`
    - `ml-studio-react/tests/gradProduct.test.mjs`
    - `ml-studio-react/tests/m5Product.test.mjs`
    - `ml-studio-react/tests/m6Product.test.mjs`
- **Trạng thái:** Chưa push, chưa merge. Không commit `_upstream/`, `dist/`, `node_modules/`, `graphify-out/`, `09_Du_An_1_Hoi_Quy_Tuyen_Tinh/`, và tệp báo cáo `08_Hoc_Nguoc_Tu_San_Pham/BAO_CAO_DOT_4.md` (giữ untracked). Khung chung (`CurriculumPages.tsx`), lý thuyết/bài tập cũ của `MODULE_05`/`MODULE_06`, và `src/projects/CustomersProject.tsx` giữ nguyên không sửa.

---

## 2. Kết quả kiểm chứng (Mục 4.2)

### 2.1 `npm test` (trong `ml-studio-react/`)
```text
ℹ tests 121
ℹ suites 0
ℹ pass 121
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1965.98575
```
- Toàn bộ **107** test cũ giữ nguyên không sửa, **2** test trong `tests/gradProduct.test.mjs` (cập nhật kiểm tra HP 1–6 và HP 11 có `product`; HP 7–10 chưa có), **6** test mới trong `tests/m5Product.test.mjs` và **6** test mới trong `tests/m6Product.test.mjs` đều đạt.

### 2.2 `node scripts/verify_grad_exercises.mjs` (trong `ml-studio-react/`)
```text
Tổng kết: 68/68 bài tập đạt chuẩn.
```
- Toàn bộ 68 bài tập từ `M1` đến `M11` (`m1-u1` … `m11-u7`) đều đạt `PASS`; không thay đổi nội dung bài tập cũ.

### 2.3 `npx tsc -b` và `npx vite build` (trong `ml-studio-react/`)
- `npx tsc -b`: thoát mã `0`, không lỗi TypeScript.
- Dung lượng `dist/assets/app.js` của `npx vite build`:
  - **Trước Đợt 4 (trên `main` tại `0002e24`):** `3,420.19 kB │ gzip: 894.50 kB` (`dist/index.html: 0.69 kB │ gzip: 0.38 kB`, 2008 modules)
  - **Sau Đợt 4 (trên `hn4-hp5-hp6` tại `1222a7d`):** `3,518.54 kB │ gzip: 921.16 kB` (`dist/index.html: 0.69 kB │ gzip: 0.38 kB`, 2014 modules)
  - **Chênh lệch:** `+98.35 kB` chưa nén (`+26.66 kB` gzip) cho cả hai sản phẩm HP 5 và HP 6.

### 2.4 Kiểm chứng trình duyệt thật (Desktop `1280×900` và Hẹp `800×900`)
- Chạy trên Vite dev server cục bộ `http://127.0.0.1:5173/` (`npm run dev`, đã tắt sau khi hoàn tất), xác nhận `document.body.innerText.length > 0` trên mọi trang (`4109..5208` ký tự).
- **`#module-5` & `#module-6`:**
  - `#module-5`: khối `"Sản phẩm em sẽ tháo"` (`Hệ thống duyệt khoản vay`) nằm ở đầu trước `"Tháo từng lớp"` (4 lớp). Thử bấm hồ sơ `"Hồ sơ an toàn (thu nhập ổn)"` và chuyển lần lượt 4 thẻ mô hình (`KNN 0.0%`, `CART 2.7%`, `Rừng ngẫu nhiên 0.0%`, `XGBoost 0.3%`): cả bảng lý do láng giềng, đường đi cây, phiếu bầu 60 cây và đóng góp từng vòng đều cập nhật tức thì.
  - `#module-6`: khối `"Sản phẩm em sẽ tháo"` (`Phân khúc khách hàng và phát hiện khách bất thường`) nằm ở đầu trước `"Tháo từng lớp"` (4 lớp). Bản đồ PCA 2D, 3 thẻ cảnh báo (`A1 -57.85`, `A2 -146.84`, `A3 -17.84` so với ngưỡng `-4.54`), và 4 thẻ nhóm hiển thị đầy đủ; chuyển sang `GMM` và kéo `K = 3` cập nhật ngay thành 3 nhóm (`23`, `45`, `22` khách).
- **8 trang bài `#unit-m5-u1..u4` và `#unit-m6-u1..u4`:**
  - Tất cả 8 trang đều đặt `#unit-product` ở đầu và khối `"Đào sâu lý thuyết"` đóng sẵn (`aria-expanded="false"`).
  - Kiểm chứng từng `"Thử làm hỏng"` và câu cảnh báo `.product-alert`:
    - `m5-u1`: bấm `"Thử làm hỏng: Tắt chuẩn hóa"` → thu nhập & tiền vay (đồng) chiếm `100.0%` khoảng cách tới hàng xóm gần nhất, Test tụt từ `76.5%` xuống `64.0%`; bấm `"Thử làm hỏng: Thêm 50 cột nhiễu"` → không gian `56` chiều làm Test giảm từ `76.5%` xuống `71.5%`.
    - `m5-u2`: bấm `"Thử làm hỏng: Bỏ giới hạn độ sâu"` → Train `100.0%`, `66` lá (sâu `11` tầng), Test tụt còn `72.5%` (thấp hơn `78.0%` ở độ sâu tốt nhất); bấm `"Bật cắt tỉa α = 0,01"` → gộp `32` nút nhánh thừa còn `9` lá, Test hồi phục lên `77.0%`.
    - `m5-u3`: mặc định `60` cây có tỷ lệ OOB `36.9%` (`≈ 1/e`), OOB acc `80.5%`, Test `75.0%`; bấm `"Thử làm hỏng: Chỉ dùng 1 cây"` → 20 cây đơn đạt Test trung bình `71.6%`, độ lệch chuẩn dự đoán cùng hồ sơ nhảy lên `0.357` (so với `0.032` của rừng 60 cây qua các seed).
    - `m5-u4`: bấm `"Thử làm hỏng: Dán nhãn sai 5% hồ sơ"` trên AdaBoost → `20/400` hồ sơ sai nhãn chiếm `16.1%` tổng trọng số sau `40` vòng (`3.2×` phần công bằng); chuyển sang `XGBoost` và bấm `"Thử làm hỏng: Đặt λ = 0 & lá 1 mẫu"` → `max |w*|` vọt lên `5.90` (gấp `2.6×` so với `2.24` ở `λ = 1`).
    - `m6-u1`: mặc định `K = 4` chuẩn hóa hội tụ sau `4` vòng (`inertia = 45.5`, `ARI = 1.000`); bấm `"Thử làm hỏng: Tắt chuẩn hóa"` → `ARI` tụt xuống `0.819`; bấm `"Thử làm hỏng: 1 lần khởi tạo xấu"` → kẹt ở `inertia = 73.5` (`1.6×` nghiệm tốt nhất, `ARI = 0.669`); trên hai vầng trăng (`γ = 30`), K-means đạt `ARI = 0.246` còn phân cụm phổ đạt `ARI = 1.000` (`70` vòng).
    - `m6-u2`: mặc định `GMM 4` bắt đủ `A1 (-57.85)`, `A2 (-146.84)`, `A3 (-17.84)` dưới ngưỡng `-4.54`; bấm `"Thử làm hỏng: GMM 1 thành phần"` → `A3` đạt `-3.68` cao hơn ngưỡng `-7.08` và cao hơn `90/90` khách bình thường nên thoát cảnh báo; bấm `"Thử làm hỏng: KDE h = 0,8"` → `A3` đạt `-4.83` (`> -5.26`, cao hơn `34/90` khách) nên tiếp tục thoát cảnh báo.
    - `m6-u3`: bật sàn `1e-3` cho EM ổn định `5` vòng (`-385.11 → -216.69`); bấm `"Thử làm hỏng: Sàn = 0 + đặt lên A2"` → phương sai co về `0.0e+0`, log-likelihood thành `NaN / ∞` ở vòng `2`.
    - `m6-u4`: đã chuẩn hóa PC1 `52.4%`, PC2 `40.6%` (tổng 2D `93.0%`), sai số tái tạo khớp tổng trị riêng bị bỏ (lệch `2.0e-17`); bấm `"Thử làm hỏng: Tắt chuẩn hóa"` → PC1 nuốt `99.8%` phương sai theo cột chi tiêu, bản đồ 2D bẹp thành vệt dài.
- **Chấm bài tập Python qua Pyodide:**
  - `#unit-m5-u1` (`Vectorized KNN Classifier & Khoảng cách Mahalanobis`) và `#unit-m6-u1` (`Cài đặt K-means Lloyd Algorithm`) đều đạt `✓ Đã vượt tất cả kiểm thử`.
- **Kiểm tra hồi quy:**
  - `#module-1`, `#module-2`, `#module-3`, `#module-4`, `#module-11` hiển thị khối sản phẩm bình thường; `#module-7` giữ giao diện cũ (không có khối sản phẩm); dự án khách hàng `#proj-customers` trong phòng lab giữ nguyên không đổi.
- **Kiểm tra bề rộng `800px` (`800×900`) trên cả 10 trang (`#module-5`, `#module-6`, `#unit-m5-u1..u4`, `#unit-m6-u1..u4`):**
  - Toàn bộ 10 trang có `html` / `body` width `= 800`, `bodyTextLen = 4109..5208`.
  - Toàn bộ phần tử sản phẩm mới (`#unit-product`, `.product-*`) không có phần tử nào tràn quá mép phải `.unit-main` (`776px`) hay `800px` trên cả 10 trang (`8/10` trang đạt `0` phần tử tràn tuyệt đối).
  - *Ghi nhận sẵn có từ nội dung lý thuyết cũ (không sửa theo phạm vi Đợt 4):* ở `800px`, công thức KaTeX dài có sẵn trong `MODULE_05.outcomes[2]` (`\text{Var}(\bar{f}) = ...`, trên `#module-5` chạm `815.1px`) và trong `m5-u4.seminar[0]` (`\ell(y, \hat{y}) = ...`, trên `#unit-m5-u4` chạm `790.1px` bên trong khối seminar) hơi rộng hơn khung; các khối sản phẩm Đợt 4 nằm gọn hoàn toàn trong `776px`.
- **Ảnh chụp xác thực từ host (`BROWSER_HOST_FACTS`):**
  - `/Users/huytran/.gemini/antigravity/brain/f66fe66d-5854-4b1b-80bc-8421bcfd217d/browser_evidence/e2ad199f-0738-4260-bb2b-0b31c7f3a337/final_step_51.png` (`#unit-m6-u1` ở bề rộng `800×900`, `visited_origins: http://127.0.0.1:5173`, `blocked_origins: none`).
- **Console trình duyệt:** Không có lỗi console mới từ code Đợt 4; `#module-5` và `#module-6` sạch hoàn toàn; các trang bài học chỉ còn cảnh báo React sẵn có từ khung Đợt 1 (`Cannot update a component App while rendering a different component UnitPage`).

---

## 3. Các con số thực tế từ test engine & Thời gian tính trên Node/trình duyệt

### 3.1 Sản phẩm HP 5 (`loanData.ts`, `loanEngine.ts` — `seed = 2025`, 400 train / 200 test)
- **Tỷ lệ vỡ nợ bộ dữ liệu:** `28.83%` (`173 / 600` hồ sơ).
- **KNN (`k = 15`):**
  - Thô (đồng): `64.0%`
  - Z-score: `76.5%` (`+12.5` điểm % so với thô)
  - Mahalanobis: `79.5%`
  - Z-score + 50 cột nhiễu: `71.5%` (`-5.0` điểm %)
- **Cây quyết định CART (Gini):**
  - Độ sâu 1..6: Train `76.0% → 91.5%`, Test `72.0% → 78.0%` (`4` & `6` đạt `78.0%`).
  - Không giới hạn độ sâu: Train **`100.0%`**, Test **`72.5%`**, **`66` lá** (sâu `11` tầng).
  - Cắt tỉa `α = 0.01`: thu gọn từ `66` lá xuống **`9` lá** (gộp `32` nút nhánh), Test hồi phục lên **`77.0%`**.
- **Rừng ngẫu nhiên (`60` cây, `maxFeatures = 2`):**
  - Tỷ lệ OOB trung bình mỗi cây: **`36.85%`** (`≈ 1/e = 36.79%`).
  - OOB accuracy: **`80.5%`**, Test accuracy: **`75.0%`** (so với trung bình 20 cây đơn **`71.6%`**).
  - Độ lệch chuẩn dự đoán cùng hồ sơ qua 20 cây đơn bootstrap: **`0.357`** (trên tập kiểm thử `m5Product.test.mjs`, các hồ sơ biên có std tới `> 0.35` ở cây đơn và giảm mạnh ở rừng).
- **AdaBoost (`40` vòng, `5%` dán nhãn sai = `20/400` hồ sơ):**
  - Tổng trọng số luôn bảo toàn `1.000000000` mỗi vòng.
  - Nhóm `5%` mẫu sai nhãn chiếm **`16.14%`** tổng trọng số sau 40 vòng (`3.23×` tỷ trọng ban đầu).
- **XGBoost (`60` vòng, `η = 0.12`, `maxDepth = 3`, `minSamplesLeaf = 1`):**
  - `λ = 0`: `max |w*| = 5.90`.
  - `λ = 1`: `max |w*| = 2.24`, Test accuracy **`80.5%`**.

### 3.2 Sản phẩm HP 6 (`customerData.ts`, `segmentEngine.ts` — 90 khách + 3 khách bất thường + 200 điểm hai vầng trăng)
- **Khách đầu tiên:** `[6.2863, 7.8220, 24.7901, 42.6101]` (khớp tuyệt đối bộ `CustomersProject.tsx`).
- **K-means (`K = 4`, 10 lần khởi tạo):**
  - Đã chuẩn hóa z-score: `ARI = 1.000`, inertia tốt nhất `45.47` (inertia xấu nhất qua 20 lần khởi tạo là `73.46`).
  - Chưa chuẩn hóa: `ARI = 0.819` (giảm `18.1` điểm %).
- **Hai vầng trăng (`200` điểm, nhiễu `0.06`, `seed = 42`):**
  - K-means (`K = 2`): `ARI = 0.246`.
  - Phân cụm phổ RBF (đặt mặc định `γ = 30` ≥ 20 theo đặc tả): **`ARI = 1.000`**.
- **Phát hiện bất thường (`ngưỡng = phân vị 5%`):**
  - GMM 1 thành phần: `A1` và `A2` bị bắt, `A3` ("khách trung bình") **thoát** cảnh báo (log-mật độ `-3.68` > ngưỡng `-7.08`, cao hơn `90/90` khách).
  - GMM 4 thành phần: ngưỡng `-4.54`; cả 3 bị bắt (`A1 = -57.85`, `A2 = -146.84`, `A3 = -17.84`).
  - KDE (`h = 0.3` leave-one-out): ngưỡng `-4.48`; cả 3 bị bắt (`A1 = -84.57`, `A2 = -64.75`, `A3 = -4.54`). Tại `h = 0.8`, `A3` thoát (`-4.83` > `-5.26`).
- **EM (`5` thành phần trên `90` khách + `A1`, `A2`):**
  - Sàn `0` + gắn thành phần 5 lên `A2`: sụp phương sai (`0`), log-likelihood thành **`NaN`** ngay vòng `2`.
  - Sàn `1e-3`: tăng đơn điệu qua `5` vòng lên **`-216.69`**.
- **PCA (`Jacobi SVD`):**
  - Chưa chuẩn hóa: tỷ lệ phương sai `[0.9978, 0.0020, 0.0001, 0.0000]`.
  - Đã chuẩn hóa: tỷ lệ phương sai `[0.5235, 0.4061, 0.0490, 0.0214]`.
  - Sai số tương đối Eckart–Young cho `r = 1..4`: cực đại `6.17 × 10⁻¹⁷` (`< 10⁻⁶`).

### 3.3 Thời gian tính trên JavaScript (đo bằng `performance.now()`)
| Tác vụ | Thời gian (ms) | Ghi chú |
|---|---|---|
| KNN 4 cấu hình (`raw`, `zscore`, `mahalanobis`, `noise=50`) | `78.3 ms` | Ma trận khoảng cách tính 1 lần mỗi cấu hình |
| Đường cong cây CART 9 độ sâu (`1..10`, `∞`) | `17.1 ms` | Quét toàn bộ điểm tách midpoint |
| Rừng ngẫu nhiên `60` cây (`400` mẫu train) | `54.0 ms` | Dưới ngưỡng giật giao diện rất xa |
| AdaBoost `40` vòng stump (với `5%` nhiễu) | `7.4 ms` | Tiền sắp xếp chỉ số mỗi cột |
| XGBoost `60` vòng (`400` mẫu, sâu `3`) | `75.9 ms` | Tối ưu bằng `Float64Array` |
| K-means `20` lần khởi tạo (`90` khách) | `3.2 ms` | Hội tụ trong `4–7` vòng |
| Phân cụm phổ RBF (`200` điểm hai vầng trăng) | `55.0 ms` | Lặp không gian con trực giao + Rayleigh–Ritz |
| KDE Gaussian leave-one-out (`90` khách) | `1.1 ms` | Kéo thanh `h` mượt tức thì |
| GMM chéo EM (`4` thành phần) | `2.9 ms` | Hội tụ trong ~5 vòng |
| PCA (`4 × 4` Jacobi) + bảng Eckart–Young | `0.7 ms` | Chính xác máy (`~10⁻¹⁷`) |

---

## 4. Seed đã chốt và các seed làm đảo hiện tượng (Mục 0.1 & 0.2)

- **Seed đã chốt mặc định:**
  - HP 5: `DEFAULT_M5_SEED = 2025`
  - HP 6: `DEFAULT_M6_SEED = 21` (khớp `CustomersProject.tsx`), `DEFAULT_MOONS_SEED = 42`
- **Khảo sát độ nhạy theo seed trên HP 5 (`[2025, 7, 42, 101, 2024]`):**
  - `2025` và `7` giữ nguyên toàn bộ mọi hiện tượng theo đúng bảng kiểm định (trên `seed = 42`, hiệu số KNN `zscore - raw = 0.805 - 0.755 = 0.050` vừa chạm biên 5 điểm %; `adaNoisyW = 17.9%–21.6%`).
  - **`seed = 2024` làm đảo hiện tượng "cây không giới hạn tụt test so với độ sâu tốt nhất":** cả cây không giới hạn (`53` lá) lẫn độ sâu tốt nhất đều cho Test **`79.0%`** (không giảm).
  - **`seed = 101` làm lệch tỷ lệ vỡ nợ nền:** tỷ lệ vỡ nợ bộ sinh là **`24.5%`** (dưới biên dưới `25%` một chút).
- **Khảo sát trên HP 6 (hai vầng trăng qua các seed `[42, 7, 101]` với `γ = 30`):**
  - Tất cả đều giữ K-means `ARI ∈ [0.198, 0.246]` và Spectral `ARI = 1.000`.

---

## 5. Các quyết định tự đưa ra khi đặc tả không nói rõ

1. **Giá trị `γ` mặc định cho phân cụm phổ hai vầng trăng:** Chọn `DEFAULT_SPECTRAL_GAMMA = 30` (thỏa điều kiện `≥ 20` trong mục 3 để tách sạch `ARI = 1.000` trên nhiều seed).
2. **Độ sâu hiển thị sơ đồ SVG cây CART (`m5-u2`):** Hiển thị tối đa `4` tầng (`depth 0..3`) trên SVG để nhãn ngưỡng và hệ số Gini luôn đọc rõ ở bề rộng `800px` không bị chồng chữ, đồng thời bảng đường đi bên dưới liệt kê đầy đủ toàn bộ tầng tới tận lá (kể cả khi cây sâu 11 tầng ở chế độ không giới hạn).
3. **Khoảng cách Mahalanobis trong `loanEngine.ts`:** Tính trực tiếp trên vector chuẩn hóa z-score kết hợp ma trận tương quan `cov(Z) + 1e-5 I` (tương đương toán học tuyệt đối với `(x-y)ᵀ Σ⁻¹ (x-y)` nhưng tránh sai số điều kiện hóa ma trận từ chênh lệch thang đo `10¹⁴` vs `10¹` của đơn vị đồng).
4. **Cơ chế dừng tương đối cho các vòng lặp:**
   - K-means: dừng khi nhãn không đổi hoặc độ giảm inertia tương đối `≤ 1e-8` kèm dịch chuyển tâm `≤ 1e-12`; hiển thị rõ số vòng thực tế.
   - EM: dừng khi thay đổi tương đối log-likelihood `≤ 1e-8`; khi `varFloor = 0`, không chèn epsilon ẩn ở bước tính phương sai để hiện tượng sụp `NaN / ∞` xảy ra chân thực.
   - XGBoost: dừng sớm nếu mức giảm log-loss tương đối `≤ 1e-10` và trọng số lá nhỏ hơn `1e-8`, hiển thị số vòng chạy thực tế.

---

## 6. Những gì chưa làm được & Mâu thuẫn đặc tả

- Không có hạng mục nào bị bỏ sót trong phạm vi Đợt 4.
- Không phát hiện mâu thuẫn nào giữa đặc tả `GIAO_VIEC_DOT_4.md` và mã nguồn hiện tại trên `main` (`0002e24`).

---

## 7. Ghi chú cho Đợt 5 (HP 7 & HP 8)

1. **Lỗi React `setState-in-render` có sẵn ở `CurriculumPages.tsx` và công thức KaTeX dài ở `800px`:**
   - Cảnh báo `Cannot update a component App while rendering a different component UnitPage` và hai công thức KaTeX dài có sẵn trong phần lý thuyết/kết quả đầu ra cũ (`MODULE_05.outcomes[2]`, `m5-u4.seminar[0]`) vượt nhẹ `776px` ở màn hình `800px` thuộc phần khung/nội dung lý thuyết cũ (chưa đụng tới trong Đợt 4 để tuân thủ phạm vi). Có thể xử lý chung bằng `overflow-x: auto` cho `.katex-display` hoặc bọc câu dài trong đợt bảo trì khung sau.
2. **Route dự án khách hàng trong lab:**
   - Route thực tế của dự án khách hàng trong phòng lab là `#proj-customers` (không phải `#project-customers`).
