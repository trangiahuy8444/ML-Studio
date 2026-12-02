# Báo cáo Bàn giao Đợt 3 — Sản phẩm Học phần 3 và Học phần 4

## 1. Thông tin Git

- **Nhánh:** `hn3-hp3-hp4` (tạo từ `main` tại commit `3219b04` — `3219b04f5eca75da92fa04b51c69ed0f2ea2b9ff`)
- **Commit duy nhất:**
  - Hash: `aa44271` (`aa442717680a1e8a48d7d7ec3e66068d54cdd700`)
  - Tiêu đề: `Học ngược Đợt 3: máy huấn luyện mô hình (HP 3) và sàng lọc khối u (HP 4)`
  - Các tệp trong commit (12 tệp):
    - `ml-studio-react/src/curriculum/types.ts`
    - `ml-studio-react/src/curriculum/products/GradProductDemo.tsx`
    - `ml-studio-react/src/curriculum/curriculum.css`
    - `ml-studio-react/src/curriculum/module03.ts`
    - `ml-studio-react/src/curriculum/module04.ts`
    - `ml-studio-react/src/curriculum/products/m3/trainerEngine.ts`
    - `ml-studio-react/src/curriculum/products/m3/ProductM3.tsx`
    - `ml-studio-react/src/curriculum/products/m4/screeningEngine.ts`
    - `ml-studio-react/src/curriculum/products/m4/ProductM4.tsx`
    - `ml-studio-react/tests/gradProduct.test.mjs`
    - `ml-studio-react/tests/m3Product.test.mjs`
    - `ml-studio-react/tests/m4Product.test.mjs`
- **Trạng thái:** Chưa push, chưa merge. Không commit `_upstream/`, `dist/`, `node_modules/`, `graphify-out/`, và tệp báo cáo `08_Hoc_Nguoc_Tu_San_Pham/BAO_CAO_DOT_3.md` (giữ untracked). Khung chung (`CurriculumPages.tsx`), lý thuyết/bài tập cũ của `MODULE_03`/`MODULE_04`, và các class HP 11 giữ nguyên không sửa.

---

## 2. Kết quả kiểm chứng (Mục 4.2)

### 2.1 `npm test` (trong `ml-studio-react/`)
```text
ℹ tests 109
ℹ suites 0
ℹ pass 109
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```
- Toàn bộ **95** test cũ giữ nguyên không sửa, **2** test trong `tests/gradProduct.test.mjs` (đã cập nhật kiểm tra HP 1, 2, 3, 4, 11 có `product`; HP 5–10 chưa có), **6** test mới trong `tests/m3Product.test.mjs` và **6** test mới trong `tests/m4Product.test.mjs` đều đạt.

### 2.2 `node scripts/verify_grad_exercises.mjs` (trong `ml-studio-react/`)
```text
Tổng kết: 68/68 bài tập đạt chuẩn.
```
- Toàn bộ 68 bài tập từ `M1` đến `M11` (`m1-u1` … `m11-u7`) đều đạt `PASS`; không thay đổi nội dung bài tập cũ.

### 2.3 `npx tsc -b` và `npx vite build` (trong `ml-studio-react/`)
- `npx tsc -b`: thoát mã `0`, không lỗi TypeScript.
- Dung lượng `dist/assets/app.js` của `npx vite build`:
  - **Trước Đợt 3 (trên `hn3-hp3-hp4` từ `main` tại `3219b04`):** `3,341.40 kB │ gzip: 872.85 kB` (`dist/index.html: 0.69 kB │ gzip: 0.38 kB`, 2004 modules)
  - **Sau Đợt 3 (trên `hn3-hp3-hp4`):** `3,420.15 kB │ gzip: 894.44 kB` (`dist/index.html: 0.69 kB │ gzip: 0.38 kB`, 2008 modules)
  - **Chênh lệch:** `+78.75 kB` chưa nén (`+21.59 kB` gzip) cho cả hai sản phẩm HP 3 và HP 4.

### 2.4 Kiểm chứng trình duyệt thật (Desktop `1280×900` và Mobile/Hẹp `800×900`)
- Lưu ý cổng dev server: cổng `5173` đã có tiến trình `node` khác chiếm dụng từ trước nên kiểm tra trên Vite dev server cục bộ tại `http://127.0.0.1:5175/` (đã tắt sau khi hoàn tất).
- **`#module-3` & `#module-4`:**
  - `#module-3`: khối `"Sản phẩm em sẽ tháo"` (`Máy huấn luyện mô hình`) nằm ở đầu trước `"Tháo từng lớp"` (4 lớp). Mặc định (Giá nhà MSE): GD `84.7607` (8 bước), Momentum `84.7637` (45 bước), Adam `382.9016` (>120 bước). Đổi sang `"Nhà đắt hay rẻ (Logistic L2)"` và bấm `"Huấn luyện"`: bảng & biểu đồ cập nhật mượt (GD `0.4177`, Momentum `0.4041`, Adam `0.4041`). *(Ghi chú có sẵn từ trước của khung/nội dung cũ: phần mô tả banner tổng quan `#module-3` có sẵn chuỗi LaTeX thô `$L$`, `$\mu$`, `$\kappa(H)$`.)*
  - `#module-4`: khối `"Sản phẩm em sẽ tháo"` (`Hệ thống sàng lọc khối u`) nằm ở đầu trước `"Tháo từng lớp"` (3 lớp), ghi rõ chỉ số chuẩn hóa `"0 là mức trung bình, 1 là cao hơn trung bình một độ lệch chuẩn"`. Mặc định (LDA @ 50%): Recall `79.7%` (`51/64`), FN `13 ca`, FP `5 ca`, Test acc `89.3%`. Đổi sang Kernel RBF ở ngưỡng 25%: Recall tăng lên `95.3%`, FN giảm còn `3 ca`, FP `21 ca`; chuyển về LDA ở 25%: Recall `90.6%`, FN `6 ca`, FP `13 ca`.
- **7 trang bài `#unit-m3-u1..u4` và `#unit-m4-u1..u3`:**
  - Tất cả 7 trang đều đặt `#unit-product` ở đầu và khối `"Đào sâu lý thuyết"` đóng sẵn (`aria-expanded="false"`).
  - Kiểm chứng từng "Thử làm hỏng" & dòng cảnh báo `.product-alert`:
    - `m3-u1`: bấm `"Thử làm hỏng: Tắt chuẩn hóa"` → `κ` nhảy từ `4.08` lên `2.59e+7`, `L_smooth = 5.53e+6`, tỉ lệ trục elip `√κ ≈ 5091:1`, hiển thị cảnh báo đỏ giải thích nguyên nhân.
    - `m3-u2`: bấm `"Thử làm hỏng: Kéo η vượt 1/L (η = 0.70)"` → MSE bùng nổ lên `8.36e+20` (ngưỡng `1/L = 0.624`); bấm `"Bật Armijo tự cứu"` → Armijo thu bước (`2310` lần thử bước) đưa MSE hồi phục về `84.76`.
    - `m3-u3`: bấm `"Thử làm hỏng: Tắt chuẩn hóa (1000 bước)"` → GD ở `0.9/L` bò chậm tại `MSE = 1084.51` vs Adam `102.96`; bấm `"Thử làm hỏng: Batch = 1 + η lớn"` → SGD nhảy loạn kết thúc ở `MSE = 1.02e+5`.
    - `m3-u4`: bảng mặc định Logistic L2 ghi nhận Newton sau 5 bước đạt `0.40413` (`‖∇J‖ = 8.19e-6`) vs GD 200 bước `0.40488` (`‖∇J‖ = 0.005`); bấm `"Bài toán Giá nhà (MSE — 1 bước)"` → Newton đạt tối ưu `MSE = 84.760706` (`‖∇J‖ = 9.60e-15`) sau đúng 1 bước.
    - `m4-u1`: bấm `"Hạ π xuống 1% (sàng lọc cộng đồng)"` → số ca test báo nghi ác tính giảm từ `56` xuống `16 ca` mà không huấn luyện lại; bấm `"Thử làm hỏng: Đặt α = 0 (Naive Bayes)"` → cảnh báo `29 / 169` ca test rơi vào ngăn số đếm `0`, làm `log = −∞` phủ quyết bằng chứng.
    - `m4-u2`: bấm `"Thử làm hỏng: Kéo C = 100 (lề hẹp)"` → lề co lại còn `0.894` (`114` điểm trong/sát lề); bấm `"Thử làm hỏng: Kéo C = 0.01 (lề quá rộng)"` → lề phình rộng `2.269` (`229 / 400` điểm trong lề, `220` phạm lề), test acc tụt xuống `86.4%` (so với `89.3%` ở `C=1`).
    - `m4-u3`: bấm `"Thử làm hỏng: Kéo γ = 100 (học vẹt)"` → Train `100.0%`, Test tụt xuống `86.4%`; bấm `"Thử làm hỏng: Vành khuyên + đường thẳng"` → Train `56.0%`, Test `57.0%`; bấm `"Vành khuyên + Kernel RBF (γ = 1)"` → Train `100.0%`, Test `100.0%`.
- **Chấm bài tập Python qua Pyodide:**
  - `#unit-m3-u1` (`hessian_condition_number`) và `#unit-m4-u1` (`fit_predict_lda`, `multinomial_nb_log_probs`) đều đạt `✓ Đã vượt tất cả kiểm thử`.
- **Kiểm tra hồi quy:** `#module-1`, `#module-2`, `#module-11` hiển thị sản phẩm bình thường; `#module-5` giữ nguyên giao diện cũ (không có khối sản phẩm).
- **Kiểm tra bề rộng `800px` (`800×900`) trên cả 9 route (`#module-3`, `#module-4`, `#unit-m3-u1..u4`, `#unit-m4-u1..u3`):**
  - Toàn bộ 9 trang có `html` width `= 800`, `body` width `= 800`, `main` right `= 800` (`overflows = []`).
  - Trên cả 7 trang bài, `.unit-main` và `#unit-product` có `right = 776`, và `0` phần tử con tràn quá mép phải `.unit-main`.
- **Ảnh chụp xác thực từ host (`BROWSER_HOST_FACTS`):**
  - `/Users/huytran/.gemini/antigravity/brain/c8add012-8418-42ef-809b-d0ff9957b296/browser_evidence/26fed0fb-f98d-47fd-b180-9abc760be0ba/final_step_45.png` (`#unit-m4-u2` ở bề rộng `800×900`).
- **Console trình duyệt:** Không có lỗi console mới từ code Đợt 3; chỉ còn cảnh báo React sẵn có từ Đợt 1 (`Cannot update a component App while rendering a different component UnitPage`).

---

## 3. Các con số thực tế từ test engine

### 3.1 Sản phẩm HP 3 (`trainerEngine.ts` trên `housing.json` — 414 căn)
- **Seed mặc định:** `DEFAULT_M3_SEED = 42`.
- **Phổ Hessian MSE (`2AᵀA/n`):**
  - Chưa chuẩn hóa: trị riêng `[0.2133, 24.1202, 633.5081, 5528043.7803]`, `tr(H) = 5528701.6219`, `det(H) = 18016723021.6414`, **`κ = 25,917,976.48` (`≈ 2.59×10⁷`)**, `L = λ_max(AᵀA/n) = 2,764,021.89`, `1/L = 3.618×10⁻⁷`.
  - Đã chuẩn hóa: trị riêng `[0.7856, 2.0000, 2.0084, 3.2060]`, `tr(H) = 8.0000`, `det(H) = 10.1172`, **`κ = 4.0807`**, `L = 1.6030`, **`1/L = 0.6238`**, MSE tối ưu `= 84.7607`.
- **GD bước cố định & Armijo (đã chuẩn hóa, 100 bước):**
  - GD `lr = 0.9/L`: `MSE = 84.7607` (khớp tối ưu).
  - GD `lr = 1.1/L`: `MSE = 6.032×10¹⁷` (phân kỳ).
  - Armijo khởi đầu `lr = 5/L`: giảm đơn điệu tuyệt đối, đạt `MSE = 84.7607` (`2310` lần thử bước).
- **So sánh chưa chuẩn hóa (1000 bước):**
  - GD `lr = 0.9/L`: `MSE = 1084.5055` (`> 12.7×` tối ưu).
  - Adam `lr = 1.0`: `MSE = 102.9556` (nhỏ hơn GD **`10.53×`**).
- **Newton/IRLS vs GD trên Logistic L2 (`λ = 1e-3`, đã chuẩn hóa):**
  - Loss tối ưu tham chiếu: `0.40413006`.
  - Newton/IRLS: sau 5 bước loss `0.40413006`, `‖∇J‖ = 8.194×10⁻⁶`; sau 8 bước `‖∇J‖ = 2.142×10⁻¹⁷`.
  - GD `lr = 0.5` sau 200 bước: loss `0.40488222` (`> Newton`).
  - Newton trên MSE: sau đúng 1 bước đạt `MSE = 84.760706` (sai lệch trọng số `< 10⁻¹⁴`).

### 3.2 Sản phẩm HP 4 (`screeningEngine.ts` trên `breast2d.json` — 569 ca & dữ liệu vành khuyên 300 điểm)
- **Seed mặc định:** `DEFAULT_M4_SEED = 42` → chia `400 train / 169 test` rời nhau.
- **LDA & tỷ lệ bệnh `π` (`seed = 42`):**
  - Độ chính xác test LDA mặc định: **`89.35%`** (Logistic `90.53%`).
  - Hạ `π` xuống `0.01` (không huấn luyện lại `μ₀, μ₁, Σ`): số ca test báo nghi ác tính giảm từ **`56`** xuống **`16`**.
- **Naive Bayes 8 ngăn trên `[-3, 4]` (`seed = 42`):**
  - `α = 0`: **`29 / 169`** ca test có log-xác suất `−∞` ở ít nhất một lớp.
  - `α = 1`: `0 / 169` ca có `−∞` (100% hữu hạn).
- **Soft-Margin SVM Primal & Dual (`seed = 42`):**
  - `C = 0.01`: bề rộng lề `2.2693` (dual `2.2689`), `229` điểm trong lề, test `86.39%`.
  - `C = 1`: bề rộng lề `0.9386` (dual `0.8903`), `117` điểm trong lề, test `89.35%`.
  - `C = 100`: bề rộng lề `0.8943` (dual `0.8405`), `114` điểm trong lề, test `89.35%`.
- **Kernel Ridge RBF (`λ = 1e-3`, `seed = 42`) & Dữ liệu vành khuyên:**
  - `breast2d`: tốt nhất trên tập `γ` là `89.94%` (tại `γ = 0.05`); tại `γ = 100` (cực đại giao diện): train **`100.0%`**, test **`86.39%`** (tụt **`3.55` điểm %**).
  - Vành khuyên (`300` điểm, `200 train / 100 test`): mô hình tuyến tính chỉ đạt **`56.0%`** train / **`57.0%`** test; Kernel RBF (`γ = 1.0`) đạt **`100.0%`** train / **`100.0%`** test.

---

## 4. Seed đã chốt và các seed làm đảo hiện tượng (Mục 0.2)

- **Seed đã chốt:** `DEFAULT_M3_SEED = 42` (HP 3) và `DEFAULT_M4_SEED = 42` (HP 4).
- **Khảo sát độ nhạy theo seed trên HP 4 (`[7, 27, 42, 101, 2024]`):**
  - Các seed `7`, `27`, `42`, `101` đều giữ đúng toàn bộ hiện tượng của mục 4.1 (`LDA test >= 88%`, `Naive Bayes α=0` có `28–39/169` ca `−∞`, `KRR γ=100` tụt `3.55–5.33` điểm % so với `γ` tốt nhất).
  - **`seed = 2024` làm đảo/trượt 2 ngưỡng kiểm định trên bộ 400/169:**
    1. LDA test accuracy chỉ đạt **`87.57%`** (`< 88%`, tương tự Logistic `86.39%`) do ngẫu nhiên rơi nhiều ca vùng chồng lấn vào tập test 169 ca.
    2. Tại `γ = 100`, KRR chỉ tụt **`2.37` điểm %** (`88.76% → 86.39%`, `< 3` điểm %) do tập test ngẫu nhiên dễ hơn với hạt nhân hẹp. *(Lưu ý thêm: ở `γ = 500` trên một số seed như `2024`, độ chính xác test có thể trùng hợp giữ mức `90.53%` nên giao diện giữ dải `γ ∈ [0.05, 100]`.)*
- **HP 3:** Hiện tượng Hessian, GD, Armijo, Adam, Newton chạy trên toàn bộ 414 căn nên bất biến theo seed; riêng mini-batch SGD giữ tất định theo `DEFAULT_M3_SEED = 42`.

---

## 5. Các quyết định tự đưa ra khi đặc tả không nói rõ

1. **Không import `.json` trực tiếp trong `trainerEngine.ts` và `screeningEngine.ts`:**
   - Giống Đợt 2, `node --test` trên Node 26 yêu cầu import attribute cho JSON. Do đó hai engine nhận mảng `rows` / `points` thuần túy; `ProductM3.tsx`/`ProductM4.tsx` import tĩnh từ `../../../data` và `../../../track-py/data/breast2d.json`, còn các file test đọc JSON bằng `fs.readFileSync`.
2. **Tự viết 2D SVG (Marching Squares & Heatmap lưới ≤ 40×40) thay cho Plotly:**
   - Giúp biểu đồ đường đồng mức HP 3 (`38×38`) và bản đồ vùng quyết định HP 4 (`34×28`) phản hồi tức thì khi kéo thanh trượt tốc độ học, `C`, `γ`, `π`, và hoàn toàn co giãn trong khung ở bề rộng `800px`.
3. **Bộ giải Dual SMO đầy đủ & Cholesky phẳng cho HP 4:**
   - `solveLinearSvmDual` dùng Platt SMO 2 biến tất định duy trì `Σ αᵢ yᵢ = 0` và `0 ≤ αᵢ ≤ C` để `w` khôi phục từ đối ngẫu khớp sát nghiệm primal subgradient (`C=0.01` sai lệch `0.0002`).
   - `fitKernelRidgeRbf` dùng Cholesky trên `Float64Array` phẳng cho ma trận `400×400` để quét 8 giá trị `γ` mượt trên trình duyệt (~400ms cho cả 8 mô hình).
4. **Phân chia cân bằng theo lớp cho dữ liệu giả lập "vành khuyên":**
   - `generateAnnulusData` chia `2/3` cụm giữa và `2/3` vành ngoài vào tập train (`200/100`) để tỉ lệ 2 lớp cân bằng `50/50` ở cả train lẫn test, bảo đảm bộ phân loại tuyến tính cho đúng hiện tượng `~56–57%` thay vì lệch lớp.
5. **Cổng dev server kiểm thử:**
   - Cổng `5173` đã có tiến trình khác chiếm giữ từ trước nên kiểm tra trình duyệt trên cổng `5175`.

---

## 6. Những gì chưa làm được

- Không có hạng mục nào bị bỏ sót trong phạm vi Đợt 3.
- Không phát hiện mâu thuẫn nào giữa đặc tả `GIAO_VIEC_DOT_3.md` và mã nguồn hiện tại.

---

## 7. Ghi chú cho các đợt sau

1. **Các lớp CSS `.product-*` và SVG nội tuyến:**
   - Bổ sung `.product-pill-btn.active` vào cuối `curriculum.css`; toàn bộ giao diện HP 3 & HP 4 tái sử dụng `.product-shell`, `.product-grid`, `.product-controls`, `.product-table-wrap` và vượt qua kiểm thử `800px` với `0` tràn ngang.
2. **Lỗi React `setState-in-render` có sẵn ở `CurriculumPages.tsx` (nhắc lại từ Đợt 1–2):**
   - Lỗi `Cannot update a component App while rendering a different component UnitPage` vẫn xuất hiện khi render trang bài học do `saveGradProgress` nằm trong updater của `setStore` ở `CurriculumPages.tsx` (chưa sửa vì Đợt 3 giữ nguyên khung).
3. **Hiển thị `$L$`, `$\mu$` ở banner mô tả `MODULE_03`:**
   - Trường `overview` của `MODULE_03` (có sẵn từ trước) dùng chuỗi `$L$-smooth...` nhưng banner trang học phần render plain text thay vì `<MathText>`. Nếu được chỉnh khung ở đợt bảo trì sau có thể đổi sang `<MathText>`.
