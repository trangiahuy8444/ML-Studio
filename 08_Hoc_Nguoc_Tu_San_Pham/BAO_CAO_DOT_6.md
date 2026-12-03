# Báo cáo Bàn giao Đợt 6 — Sản phẩm Học phần 9 và Học phần 10

## 1. Thông tin Git

- **Nhánh:** `hn6-hp9-hp10` (tạo từ `main` tại commit `a1a0667` — `a1a06678cc60fec1c552ba260614adfffed0e8ef`)
- **Commit duy nhất:**
  - Hash: `66a2a80` (`66a2a801d94d731cb317c86019697060606fc6e6`)
  - Tiêu đề: `Học ngược Đợt 6: phân loại bài báo từ đồ thị (HP 9) và robot giao hàng tự học (HP 10)`
  - Các tệp trong commit (14 tệp, `4874 insertions(+), 8 deletions(-)`):
    - `ml-studio-react/src/curriculum/products/m9/paperGraph.ts`
    - `ml-studio-react/src/curriculum/products/m9/graphEngine.ts`
    - `ml-studio-react/src/curriculum/products/m9/ProductM9.tsx`
    - `ml-studio-react/src/curriculum/products/m10/warehouseEnv.ts`
    - `ml-studio-react/src/curriculum/products/m10/robotEngine.ts`
    - `ml-studio-react/src/curriculum/products/m10/ProductM10.tsx`
    - `ml-studio-react/src/curriculum/module09.ts`
    - `ml-studio-react/src/curriculum/module10.ts`
    - `ml-studio-react/src/curriculum/products/GradProductDemo.tsx`
    - `ml-studio-react/src/curriculum/types.ts`
    - `ml-studio-react/src/curriculum/curriculum.css`
    - `ml-studio-react/tests/gradProduct.test.mjs`
    - `ml-studio-react/tests/m9Product.test.mjs`
    - `ml-studio-react/tests/m10Product.test.mjs`
- **Trạng thái:** Chưa push, chưa merge. Không commit `_upstream/`, `dist/`, `node_modules/`, `graphify-out/`, và tệp báo cáo `08_Hoc_Nguoc_Tu_San_Pham/BAO_CAO_DOT_6.md` (giữ untracked). Khung chung (`CurriculumPages.tsx`), lý thuyết/bài tập cũ của `MODULE_09`/`MODULE_10`, `src/projects/GnnProject.tsx` và `src/projects/RLProject.tsx` giữ nguyên không sửa.

---

## 2. Kết quả kiểm chứng (Mục 4.2)

### 2.1 `npm test` (trong `ml-studio-react/`, chạy sau chỉnh sửa cuối)
```text
ℹ tests 145
ℹ suites 0
ℹ pass 145
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 4868.026458
```
- Toàn bộ **131** test cũ giữ nguyên không sửa, **2** test trong `tests/gradProduct.test.mjs` (cập nhật kiểm cả **11/11** học phần đều có `product` và khớp tên bài tập), **6** test mới trong `tests/m9Product.test.mjs` và **6** test mới trong `tests/m10Product.test.mjs` đều đạt.

### 2.2 `node scripts/verify_grad_exercises.mjs` (trong `ml-studio-react/`, chạy sau chỉnh sửa cuối)
```text
Tổng kết: 68/68 bài tập đạt chuẩn.
```
- Toàn bộ 68 bài tập từ `M1` đến `M11` (`m1-u1` … `m11-u7`) đều đạt `PASS`; không thay đổi nội dung bài tập cũ.

### 2.3 TypeScript & `vite build` (trong `ml-studio-react/`, chạy sau chỉnh sửa cuối)
- `./node_modules/.bin/tsc -b`: thoát mã `0`, không lỗi TypeScript.
- `./node_modules/.bin/vite build --outDir /tmp/ml-studio-dist-hn6` (build ra `/tmp` để tránh chậm khi ghi đè các tệp font KaTeX qua Google Drive FUSE, đã xóa `/tmp/ml-studio-dist-hn6` sau khi đo):
  - **Trước Đợt 6 (trên `main` tại `a1a0667` — không đổi `ml-studio-react/` so với Đợt 5 `c390487`):** `3,641.55 kB │ gzip: 955.45 kB`.
  - **Sau Đợt 6 (trên `hn6-hp9-hp10` tại `66a2a80`):** `3,728.90 kB │ gzip: 980.43 kB`.
  - **Chênh lệch:** `+87.35 kB` chưa nén (`+24.98 kB` gzip) cho cả hai sản phẩm HP 9 và HP 10.

### 2.4 Kiểm chứng trình duyệt thật (`http://127.0.0.1:5173/`, Desktop `1280×900` và Hẹp `800×900`)
- Lưu ý: Khi khởi chạy `npm run dev`, cổng `5173` đã có Vite dev server chạy sẵn trên máy (`http://127.0.0.1:5173/`); trình duyệt đã tải và xác thực trực tiếp toàn bộ nội dung mới (và sau chỉnh sửa cuối ở `ProductM9.tsx`) qua HMR trên cổng đó.
- **`#module-9`**:
  - Khối `"Phân loại bài báo và gợi ý trích dẫn"` ở đầu trang, trước `"Tháo từng lớp"` (4 lớp).
  - Đồ thị 60 nút hiển thị, thống kê `116 cạnh · 13 chéo`, Homophily `0.888`, Bậc TB `3.87`, GCN 2 tầng `92.6%`, MLP `72.2%`, AUC `0.827`.
  - Bấm vào nút trên đồ thị (`#0`) và chọn bài (`#31`) đều cập nhật tên bài, chủ đề đoán, thanh xác suất 3 chủ đề (đã chỉnh lại cột lưới `96px minmax(0, 1fr) 40px` để nhãn không chạm thanh màu), danh sách hàng xóm và 3 trích dẫn gợi ý.
- **4 trang bài `#unit-m9-u1..u4`**:
  - Cả 4 trang có `#unit-product` ở đầu và `"Đào sâu lý thuyết"` đóng sẵn (`aria-expanded="false"`).
  - `m9-u1`: bật `Bỏ chuẩn hóa (dùng A + I thô)` → `.product-alert` hiện biên độ nổ `×745.63` (làm tròn `×746`) ở lớp 4 (`83.3%`) và `×7.45e+5` ở lớp 8 (`68.5%`); chuyển sang chế độ `Vector riêng thứ 2 (Fiedler)` hiển thị đúng.
  - `m9-u2`: bấm `Thử chồng 30 lớp` → over-smoothing tụt từ `100.0%` (4 lớp) xuống `50.0%` (30 lớp); phép thử hoán vị (seed 17) báo gộp trung bình `0/60 đổi` vs phụ thuộc thứ tự `22/60 đổi`.
  - `m9-u3`: bấm `+40 cạnh` → GCN tụt từ `92.6%` xuống `74.1%`; bật `Bỏ mặt nạ` → tỷ lệ trọng số attention rơi ngoài hàng xóm tăng từ `0.0%` lên `60.4%` (tại `+40 cạnh`; ở `+0 cạnh` là `66.5%`).
  - `m9-u4`: bật `Rò rỉ: giữ 17 cạnh test trong đồ thị lan truyền` → AUC nhảy giả tạo `0.827 → 0.900`; bật `Chấm trên 6 bài đã biết nhãn` → `100.0%` tự chấm bài đã thấy.
- **`#module-10`**:
  - Khối `"Robot giao hàng tự học đường"` ở đầu trang, trước `"Tháo từng lớp"` (5 lớp).
  - Bản đồ kho `5×8` hiển thị; Q-learning (seed 0) cho `9 bước`, `93 lần rơi`, `Tuyến C (56%)`; bấm `Chạy robot` và `Dừng` hoạt động mượt; đổi sang `SARSA` (`11 bước`, `43 lần rơi`) và `PPO` (`15 bước`, `68 lần rơi`) cập nhật tức thời.
- **5 trang bài `#unit-m10-u1..u5`**:
  - Cả 5 trang có `#unit-product` ở đầu và `"Đào sâu lý thuyết"` đóng sẵn (`aria-expanded="false"`).
  - `m10-u1`: `Tham lam (ε = 0)` → `.product-alert` báo tìm đúng Tuyến C `0.0%`, regret `111.0` (gấp `6.7×` Thompson `16.7`).
  - `m10-u2`: `γ = 0` và `Dừng sau 3 vòng` → đều báo `Đi vòng không tới`; `Sàn trơn slip = 0,2` → chuyển sang `11 bước tới quầy` (vòng cao lên hàng 2 tránh mép xe nâng).
  - `m10-u3`: `ε = 0,3` → Q-learning rơi `252.7` lần vs SARSA `128.8` lần (`20/20 seed`); bấm ô lưới cập nhật bảng Q từ `(3, 1)` sang `(2, 4)`.
  - `m10-u4`: bật `Tắt clip` → tỉ số nhảy lên `26.4` ở seed 0 (trung vị 8 seed `146.0` vs `2.7` khi có clip), entropy vòng 1 ở kho sụp từ `1,386` xuống `1.149` ở seed 0 (TB 8 seed `0.553`).
  - `m10-u5`: đủ 20 seed hiển thị CI 95% hiệu điểm thưởng `[-1.73 ; 2.58]` (chứa 0) và CI 95% hiệu số lần rơi `[35.7 ; 52.8]` (không chứa 0); bật `Chỉ báo 1 seed` và chuyển qua lại giữa `Seed 11` (`Q -3.36` vs `SARSA -13.91`) và `Seed 5` (`Q -12.29` vs `SARSA -2.34`) đảo ngược kết luận điểm thưởng.
- **Chấm bài tập Python qua Pyodide:**
  - `#unit-m9-u1` (`Dirichlet Energy & Tầng truyền GCN Tái chuẩn hóa`) và `#unit-m10-u1` (`Chiến lược UCB1 & Cập nhật Hậu nghiệm Thompson Sampling`) đều đạt `✓ Đã vượt tất cả kiểm thử`.
- **Kiểm tra `800×900` trên toàn bộ 11 trang mới (`#module-9`, `#module-10`, `#unit-m9-u1..u4`, `#unit-m10-u1..u5`):**
  - Toàn bộ 11 trang đều có nội dung (`innerText.length` từ `3,811` đến `8,987`), không tràn ngang (`html`/`body` rộng `<= 800px`), không chồng chữ.
- **Kiểm tra hồi quy (`1280×900`) & Console:**
  - `#module-1`, `#module-8`, `#module-11`, `#gnn`, `#proj-rl` hoạt động bình thường.
  - Không có lỗi JS mới; chỉ còn cảnh báo React sẵn có từ khung Đợt 1 trên `UnitPage` (`Cannot update a component App while rendering a different component UnitPage`).
- **Ảnh chụp xác thực từ host (`BROWSER_HOST_FACTS`):**
  - `/Users/huytran/.gemini/antigravity/brain/c0e3be8b-b5b6-4d70-857b-b85c6be52f57/browser_evidence/754b0a3d-af60-4576-adce-7bf8d8c57fc0/final_step_45.png`
  - `/Users/huytran/.gemini/antigravity/brain/c0e3be8b-b5b6-4d70-857b-b85c6be52f57/browser_evidence/754b0a3d-af60-4576-adce-7bf8d8c57fc0/final_step_76.png`

---

## 3. Số liệu bộ sinh HP 9 & Các con số thực tế từ test

### 3.1 Kiểm chứng bộ sinh dữ liệu HP 9 (`paperGraph.ts`)
- **Khớp hoàn toàn với đặc tả Python:**
  - Số nút: **`60`** (3 chủ đề × 20 bài; 6 bài có nhãn `#0, #1, #20, #21, #40, #41`; 15 bài từ khóa gây hiểu nhầm).
  - Tổng số cạnh: **`116`** (khớp `116`).
  - Số cạnh chéo chủ đề: **`13`** (khớp `13`, homophily **`0.8879`** ≈ `0,888`).
  - Bậc trung bình: **`3.8667`** (≈ `3,87`).
  - Bậc lớn nhất: **`8`** (khớp `8`).
  - Nút bậc `0` (cô lập): **`#31`** (khớp: có nút bậc 0).
  - Cạnh nhiễu (`rng(99)`): **`80`** cạnh chéo chủ đề, không trùng cạnh thật và không trùng nhau.

### 3.2 Sản phẩm HP 9 (`graphEngine.ts`, `DEFAULT_M9_SEED = 42`)
- **u1 (Laplacian & Phổ — Jacobi tuần hoàn, 50 sweep):**
  - 4 trị riêng nhỏ nhất: **`0; 0.0803; 0.1048; 0.2266`**, trị riêng lớn nhất **`1.7999`** (đều nằm trong `[0, 2]`).
  - Năng lượng Dirichlet (one-hot): nhãn thật **`13`**, nhãn xáo (`seed=42`) **`81`**.
  - Phân cụm phổ không dùng nhãn: **`95.0%`** (`≥ 85%`).
  - Bỏ chuẩn hóa (`A + I` thô): tỷ lệ chuẩn sau 1 / 4 / 8 lớp = **`×4.49` / `×745.63` / `×7.45·10⁵`**; độ chính xác ở lớp 8 tụt còn **`68.5%`**. Có chuẩn hóa (`D̃^-1/2(A+I)D̃^-1/2`): tỷ lệ chuẩn ở lớp 4 = **`0.822`**, lớp 8 = **`0.806`**.
- **u2 (Truyền thông điệp & Đẳng biến):**
  - Lan truyền tái chuẩn hóa 0 / 1 / 2 / 4 / 8 / 30 lớp → **`72.2%` / `88.9%` / `90.7%` / `100.0%` / `98.1%` / `50.0%`**.
  - Đẳng biến hoán vị (`seed=17`, 2 lớp): gộp trung bình có nhánh tự thân đổi **`0/60`** dự đoán; bộ gộp phụ thuộc thứ tự (`½·mình + ½·hàng xóm ID nhỏ nhất`) đổi **`22/60`** dự đoán.
- **u3 (GCN 2 tầng, MLP & Masked Attention):**
  - MLP không đồ thị (`seed=42`): **`72.2%`** trên 54 bài; GCN 2 tầng (`seed=42`): **`92.6%`** (`+20.4` điểm % so với MLP).
  - Bơm cạnh nhiễu `+0 / +20 / +40 / +60`: GCN đạt **`92.6%` / `83.3%` / `74.1%` / `63.0%`** (lan truyền 2 lớp không học: `90.7% / 81.5% / 74.1% / 59.3%`).
  - Masked Attention (`τ = 0.2`, không nhiễu): trọng số TB cạnh cùng chủ đề **`0.161`** vs cạnh chéo chủ đề **`0.025`** (so với GCN: `0.192` vs `0.186`); tỷ lệ trọng số rơi ngoài hàng xóm khi có mặt nạ **`0.0%`**, khi bỏ mặt nạ **`66.5%`**.
- **u4 (Dự đoán liên kết, `splitSeed = 4`, 17 cạnh test + 17 mẫu âm):**
  - AUC trung thực (ẩn 17 cạnh test): **`0.8270`** (`> 0.7`).
  - AUC rò rỉ (giữ đủ 116 cạnh): **`0.8997`**.
  - AUC chỉ đặc trưng gốc: **`0.5640`**; AUC đếm hàng xóm chung: **`0.6176`**.

### 3.3 Sản phẩm HP 10 (`warehouseEnv.ts`, `robotEngine.ts`, `DEFAULT_M10_SEED = 0`)
- **u1 (Bandit 200 seed × 300 ngày):**
  - Tham lam (`ε = 0`): regret TB **`111.0`**, tìm đúng Tuyến C **`0.0%`**.
  - `ε-greedy (0,1)`: regret TB **`27.1`**, tìm đúng Tuyến C **`81.0%`**.
  - `UCB1`: regret TB **`31.9`**, tìm đúng Tuyến C **`99.0%`**.
  - `Thompson Sampling` (Beta Marsaglia–Tsang): regret TB **`16.7`** (Tham lam gấp `6.65×`), tìm đúng Tuyến C **`96.0%`**.
- **u2 (Bellman Value Iteration):**
  - `γ = 0.95, slip = 0`: hội tụ sau **`12`** vòng, `V(kho) = 6.54`, đường **`9`** bước dọc hàng 3 tới quầy, phần dư Bellman `< 1e-9`.
  - `γ = 0` và `3 vòng`: đều đi vòng không tới quầy.
  - `γ = 0.95, slip = 0.2`: hội tụ sau **`54`** vòng, `V(kho) = -7.09`, đường **`11`** bước vòng cao lên hàng 2 (không đi qua ô nào ở hàng 3 cột 1–6).
- **u3 & u5 (Q-learning vs SARSA trên 20 seed `0..19`, 500 lượt/seed, Bootstrap 2000 lần `seed=42`):**
  - `ε = 0.1`: Q-learning rơi TB **`87.0`** lần vs SARSA **`42.2`** lần; Q-learning rơi nhiều hơn ở **`20/20`** seed. Đường SARSA hội tụ tới quầy ở `17/20` seed (`3` seed còn đi vòng: `[2, 12, 19]`).
  - `ε = 0.3`: Q-learning rơi TB **`252.7`** lần vs SARSA **`128.8`** lần (`20/20` seed).
  - CI 95% hiệu số lần rơi (`Q − SARSA`): **`[35.7 ; 52.8]`** (không chứa 0).
  - CI 95% hiệu điểm thưởng (`SARSA − Q`): **`[-1.73 ; 2.58]`** (chứa 0).
  - Seed chọn lọc đảo chiều điểm thưởng: **`seed 11`** (Q thắng: `Q -3.36` vs `SARSA -13.91`), **`seed 5`** (SARSA thắng: `Q -12.29` vs `SARSA -2.34`).
- **u4 (Tabular PPO trên 8 seed `0..7`):**
  - Có clip (`ε = 0.2`): trung vị `maxRatio` **`2.71`**, entropy vòng 1 tại kho TB **`1.359`**.
  - Tắt clip: trung vị `maxRatio` **`145.99`** (gấp `53.9×`), entropy vòng 1 tại kho TB **`0.553`**.
  - Khớp tính tay GAE (`adv[1] = 0.5`, `adv[0] = 1.91`) và PPO-Clip (`0.35`).

---

## 4. Thời gian tính toán (đo trong Node bằng `performance.now()`)

- **HP 9:**
  - Sinh đồ thị + Jacobi 60×60: **`18.0 ms`**
  - Huấn luyện GCN 2 tầng (300 bước): **`43.5 ms`**
  - Dự đoán liên kết (honest + leaky + baselines): **`1.2 ms`**
- **HP 10:**
  - Bandit 200 seed × 4 chiến lược × 300 ngày: **`55.3 ms`**
  - Value Iteration (`γ=0.95` + `slip=0.2`): **`4.2 ms`**
  - TD 20 seed × 2 thuật toán + Bootstrap 2000 lần: **`39.7 ms`**
  - PPO 8 seed × 2 chế độ (clip vs tắt clip): **`439.6 ms`** (chỉ chạy lười khi mở trang `#unit-m10-u4`)

Tổng thời gian tính toán trên mọi trang đều **dưới 0,5 giây** nhờ tách tính lười theo `focus`.

---

## 5. Seed đã chốt & Khảo sát đảo hiện tượng

- **Seed mặc định đã chốt:**
  - HP 9: `DEFAULT_M9_SEED = 42`
  - HP 10: `DEFAULT_M10_SEED = 0` (cả Q-learning 9 bước và SARSA 11 bước đều đi tới quầy giao)
- **Khảo sát độ nhạy theo seed:**
  - **HP 9 (5 seed `[1, 7, 13, 42, 99]`):** GCN đạt **`92.6%–100.0%`**, MLP không đồ thị đạt **`70.4%–72.2%`**, GCN với `+40` cạnh nhiễu tụt còn **`74.1%–77.8%`**. Không có seed nào trong 5 seed này làm đảo hiện tượng GCN > MLP hoặc cạnh nhiễu làm giảm GCN.
  - **HP 10 TD (`0..19`):** Q-learning rơi nhiều hơn SARSA ở **`20/20`** seed (`ε = 0.1` lẫn `ε = 0.3`). Riêng về đường tham lam sau 500 lượt, SARSA ở **3 seed `[2, 12, 19]`** chưa học xong đường tới quầy (giao diện hiển thị trung thực `"Chưa học xong đường"`). Về **điểm thưởng trung bình**, cặp `seed 11` (Q thắng) và `seed 5` (SARSA thắng) đảo ngược hẳn kết luận nếu chỉ báo cáo 1 seed.
  - **HP 10 PPO (`0..7`):** Cả 8 seed khi tắt clip đều cho tỉ số nhảy lớn hơn và entropy vòng 1 thấp hơn rõ rệt so với khi có clip; ở **điểm thưởng cuối**, bản tắt clip có thể bằng hoặc nhỉnh hơn ở một vài seed riêng lẻ (như đặc tả đã lưu ý, giao diện không hứa clip luôn cho điểm thưởng cao hơn).

---

## 6. Các quyết định tự đưa ra khi đặc tả không nói rõ

1. **Tách `rng`/`gauss`/`shuffled` thuần TS vào `paperGraph.ts` và `warehouseEnv.ts`:** Chép nguyên văn từ `src/projects/ui.tsx` (giữ nguyên `r() || 1e-9` trong `gauss`) thay vì import trực tiếp `ui.tsx` vì `node --test` chạy trực tiếp `.ts` không biên dịch JSX trong `.tsx`.
2. **Phân rã trị riêng ma trận đối xứng 60×60 (`graphEngine.ts`):** Chọn phương pháp quay **Jacobi tuần hoàn** (`maxSweeps = 50`, `tol = 1e-10`), mất ~18 ms và không cần khử hay ổn định trực giao thêm như lặp lũy thừa.
3. **Năng lượng Dirichlet (`dirichletEnergy`):** Dùng `0.5 * Σ_{(u,v)∈E} ||y_u − y_v||₂²` trên danh sách cạnh vô hướng `edges` để khớp đồng thời cả công thức trong mục 2 đặc tả và kết quả tham chiếu Python (`13` cho nhãn thật).
4. **Cập nhật Tabular PPO (`runTabularPpo`):** Cập nhật `θ` theo từng bước chuyển (per-transition SGD với `lr = 0.05`, 10 epoch/lô) để điều kiện clip `ratio ∈ [1−ε, 1+ε]` cắt ngay trong vòng epoch, cho trung vị tỉ số `2.71` (có clip) vs `145.99` (tắt clip) và entropy vòng 1 `1.359` vs `0.553`.
5. **Chỉnh cột lưới thanh xác suất trong `ProductM9.tsx`:** Khi tái sử dụng `.product-m7-prob-row` (vốn đặt cột đầu `16px` cho chữ số `0–9`), nhãn chủ đề tiếng Việt bị sát thanh màu nên đã đặt `gridTemplateColumns: '96px minmax(0, 1fr) 40px'` để tách thoáng trên cả `1280px` và `800px`.

---

## 7. Những gì chưa làm được & Mâu thuẫn đặc tả

- **Mâu thuẫn đặc tả:** Không phát hiện mâu thuẫn nào giữa `GIAO_VIEC_DOT_6.md` và mã nguồn hiện có trên `main` (`a1a0667`).
- **Chưa làm được:** Không có hạng mục nào bị bỏ sót trong phạm vi Đợt 6. (Ghi chú môi trường: cổng `5173` đã có sẵn một tiến trình Vite dev server trước khi khởi chạy `npm run dev`, nên bước kiểm chứng trình duyệt dùng trực tiếp máy chủ đang lắng nghe trên `http://127.0.0.1:5173/`.)

---

## 8. Ghi chú tổng kết cả 6 đợt (những chỗ trong khung nên dọn sau này)

1. **Dọn nhánh `!hasProduct` trong `CurriculumPages.tsx`:** Sau Đợt 6, toàn bộ **11/11 học phần** (48 bài) đều đã có `product`. Phần giao diện rẽ nhánh `!hasProduct` (hiển thị danh sách bài cũ và thứ tự tab cũ) nay trở thành dead-code có thể rút gọn để đơn giản hóa `CurriculumPages.tsx`.
2. **Sửa cảnh báo React từ khung Đợt 1 trên `UnitPage`:** Khi chuyển/render `UnitPage`, React vẫn phát cảnh báo `Cannot update a component App while rendering a different component UnitPage` (liên quan `onBusy` / callback cập nhật trạng thái trong `CurriculumPages.tsx`–`App.tsx`). Nên dời cập nhật trạng thái vào `useEffect` trong một đợt dọn kỹ thuật riêng.
3. **Chuẩn hóa CSS dùng chung (`curriculum.css`):** Các class tiền tố riêng của các đợt đầu như `.product-m11-*`, `.product-m7-prob-row` (độ rộng cột `16px` cứng cho chữ số) nên được thống nhất thành các biến thể `.product-*` dùng chung có biến CSS cho độ rộng nhãn.
4. **Tách tiện ích `rng`/`gauss`/`shuffled` khỏi `src/projects/ui.tsx`:** Hiện mỗi engine/test phải chép lại hàm sinh số ngẫu nhiên vì `ui.tsx` chứa JSX nên `node --test` không import thẳng được. Nên tách bộ sinh số ngẫu nhiên ra một tệp thuần `src/lib/rng.ts` để cả `src/projects/*`, `src/curriculum/products/*` và `tests/*` dùng chung một nguồn duy nhất.
