# Giao việc Đợt 3 — Sản phẩm cho Học phần 3 và Học phần 4 (cho Antigravity)

> Đọc `08_Hoc_Nguoc_Tu_San_Pham/KE_HOACH.md`, `GIAO_VIEC_DOT_2.md` và `BAO_CAO_DOT_2.md`. Khung (`GradProduct`, `GradProductDemo`, bố cục trang) và sản phẩm HP 1, HP 2, HP 11 đã có trên `main`. Đợt này **chỉ thêm sản phẩm HP 3 và HP 4**, dùng đúng khung và các class `product-` dùng chung. Không sửa khung, trừ khi ghi rõ lý do trong báo cáo.

## 0. Bài học từ Đợt 1–2 (bắt buộc áp dụng)

1. Mọi mục 0 của `GIAO_VIEC_DOT_2.md` vẫn áp dụng: lưới dùng `minmax(0, 1fr)`, con của lưới `min-width: 0`, bảng rộng bọc `overflow-x: auto`, nhãn bọc một `<span>`, class `product-` dùng chung, logic thuần tất định theo `seed`, import tĩnh. **Kiểm ở bề rộng 800px**: không phần tử nào trong `.unit-main` tràn quá mép phải.
2. **Hiện tượng phải đúng với mọi `seed` hợp lệ trên giao diện, hoặc chốt `seed`.** Ở Đợt 2, seed 42 làm đảo hiện tượng "lỗi train < lỗi test" vì một điểm ngoại lai. Nếu một hiện tượng chỉ đúng với một số `seed`, hãy chốt `seed` mặc định và **ghi vào báo cáo** những seed làm đảo hiện tượng. Đừng âm thầm đổi seed mà không nói.
3. Mỗi "thử làm hỏng" phải có **một dòng cảnh báo bằng lời** giải thích chuyện gì vừa hỏng và vì sao (giống cảnh báo khi tắt chuẩn hóa ở HP 1). Con số trong câu cảnh báo cũng tính từ engine.
4. Biểu đồ 2D (đường đồng mức, vùng quyết định) vẽ bằng SVG hoặc canvas tự viết; giữ số điểm lưới vừa phải (ví dụ ≤ 60×60) để giao diện không giật.

## 1. Phạm vi

**Làm:** sản phẩm HP 3 và HP 4, gắn `product` vào `MODULE_3` và `MODULE_4`, thêm `'p-m3' | 'p-m4'` vào `GradProductDemoId`, test.

**Không làm:** sản phẩm HP 5–10; sửa lý thuyết, mô phỏng, bài tập hiện có (không đổi `id`, `setup`, `starter`, `solution`, `test`); thêm thư viện; push.

## 2. Sản phẩm HP 3: "Máy huấn luyện mô hình"

Ý tưởng: người học giao cho máy một bài toán thật (dự đoán giá nhà, hoặc đoán nhà "đắt" hay "rẻ"), chọn **bộ tối ưu**, bấm "Huấn luyện" và xem máy đi xuống mặt lỗi ra sao. Mỗi bài mở nắp một bộ phận của máy.

**Dữ liệu:** `src/data/housing.json` (414 căn, như HP 1). Đặc trưng: tuổi nhà, khoảng cách MRT, số cửa hàng. Hai bài toán:
- *Giá nhà* — hồi quy tuyến tính, loss MSE.
- *Nhà đắt hay rẻ* — nhãn 1 nếu giá trên trung vị; logistic có phạt L2 `λ = 1e-3` (không phạt hệ số chặn).

**Engine** `src/curriculum/products/m3/trainerEngine.ts` (thuần, không React), gồm ít nhất:
- dựng ma trận thiết kế, có/không chuẩn hóa z-score;
- Hessian của MSE (`2AᵀA/n`), trị riêng (ma trận nhỏ 4×4, tự viết Jacobi hoặc tương đương), **số điều kiện κ**;
- các bộ tối ưu, cùng giao diện `step(state) → state` và trả về đường loss theo bước cùng số lần tính gradient: GD bước cố định, GD + Armijo backtracking (đếm số lần thử bước), SGD mini-batch (theo `seed`, cỡ batch chỉnh được), Momentum (heavy-ball), Adam có hiệu chỉnh thiên lệch, Newton (với logistic: IRLS; với MSE: một bước là tới đích);
- lát cắt 2D của mặt lỗi theo hai trọng số (tuổi nhà, khoảng cách MRT; giữ các trọng số khác ở nghiệm tối ưu) để vẽ đường đồng mức và quỹ đạo của bộ tối ưu;
- nghiệm tối ưu tham chiếu (phương trình chuẩn hoặc Newton chạy đến hội tụ) để vẽ đường "khoảng cách tới đích".

**Giao diện** `ProductM3.tsx`:
- **Không có `focus`:** chọn bài toán, chọn bộ tối ưu, tốc độ học (thanh trượt theo thang log), số bước, bật/tắt chuẩn hóa → bấm "Huấn luyện" → đường loss (thang log), quỹ đạo trên bản đồ đường đồng mức, số bước và số lần tính gradient để đạt sai số cách đích dưới 1%, và nhãn kết luận ("hội tụ", "bò chậm", "phân kỳ"). Cho phép chạy 2–3 bộ tối ưu cùng lúc để so sánh trên cùng biểu đồ.
- **Theo `focus`:**

| focus | Mở nắp gì | Thử làm hỏng |
|---|---|---|
| m3-u1 | Bản đồ đường đồng mức của mặt lỗi; trị riêng Hessian và κ; hình elip tròn hay dẹt | Tắt chuẩn hóa: κ từ khoảng 4 vọt lên khoảng 2,6·10⁷, đường đồng mức dẹt như sợi chỉ |
| m3-u2 | GD bước cố định so với GD + Armijo: quỹ đạo, đường loss, số lần thử bước; ngưỡng tốc độ học an toàn `1/L` (L = trị riêng lớn nhất của `AᵀA/n`, tức một nửa trị riêng lớn nhất của Hessian MSE; gradient là `2Aᵀ(Aw−y)/n`) | Kéo tốc độ học vượt ngưỡng `1/L`: loss bùng nổ; bật Armijo thì tự cứu được |
| m3-u3 | SGD, Momentum, Adam trên cùng bài toán: quỹ đạo zigzag, dao động, đường loss | Dữ liệu chưa chuẩn hóa: GD với tốc độ học an toàn vẫn "bò" (sau 1000 bước còn xa đích), Adam tự co giãn từng chiều nên tới gần đích. Cỡ batch = 1 với tốc độ học lớn: SGD nhảy loạn |
| m3-u4 | Newton/IRLS trên bài toán "nhà đắt hay rẻ": số bước tới đích, độ lớn gradient giảm theo bước (hội tụ bậc hai) | So với GD cùng bài toán: GD sau 200 bước vẫn chưa bằng Newton sau 5 bước. Với bài toán giá nhà (MSE), Newton tới đích sau đúng 1 bước |

- `MODULE_3.product`: `demoId:'p-m3'`, tiêu đề, `pitch`, 3 `tryThis`, 4 `parts`. Mỗi `rebuild` nhắc đúng tên bài tập hiện có của bài đó: u1 (Phân tích phổ Hessian & Số điều kiện κ(H)); u2 (Gradient Descent kết hợp Armijo Backtracking Line Search); u3 (Cài đặt Adam có hiệu chỉnh thiên lệch; Mini-batch SGD với Heavy-Ball Momentum cho Hồi quy tuyến tính); u4 (Newton–Raphson / IRLS cho Logistic Regression có phạt L2).

**Đã kiểm trước bằng Python** (414 căn, 3 đặc trưng + hệ số chặn):
- κ của Hessian MSE: chưa chuẩn hóa ≈ 2,59·10⁷; đã chuẩn hóa ≈ 4,08.
- Đã chuẩn hóa: L ≈ 1,603 (trị riêng lớn nhất của `AᵀA/n`), ngưỡng tốc độ học với gradient `2Aᵀ(Aw−y)/n` là `1/L ≈ 0,624`. Với 100 bước: tốc độ học 0,1 / 0,5 / 0,56 đều tới MSE ≈ 84,76 (bằng nghiệm tối ưu); 0,69 cho ≈ 6·10¹⁷; 0,94 cho ≈ 10⁶².
- Chưa chuẩn hóa, GD với tốc độ học `0,9/L` sau 1000 bước: MSE ≈ 1084 (đích 84,76). Adam (`α = 1`) trên cùng dữ liệu sau 1000 bước: MSE ≈ 103.
- Logistic "nhà đắt hay rẻ", đã chuẩn hóa: Newton đạt loss 0,40413 sau 5 bước (chuẩn gradient ≈ 7·10⁻⁴ → 8·10⁻⁶ → 10⁻⁹, hội tụ bậc hai); GD tốc độ học 0,5 sau 200 bước còn 0,40488.

## 3. Sản phẩm HP 4: "Hệ thống sàng lọc khối u"

Ý tưởng: một màn hình hỗ trợ bác sĩ sàng lọc. Nhập hai chỉ số của khối u → hệ thống báo "nghi ác tính" hay "lành tính", kèm độ chắc chắn, và cho thấy ca này nằm ở đâu so với 569 ca thật. Ưu tiên của sàng lọc: **không bỏ sót ca ác tính**.

**Dữ liệu:** `src/track-py/data/breast2d.json` (569 ca, Breast Cancer Wisconsin; hai đặc trưng đã chuẩn hóa: bán kính trung bình và độ sần bề mặt; `y = 1` là ác tính, 212 ca). Chia train/test theo `seed` (ví dụ 400/169). Ghi rõ trên giao diện: các chỉ số đã chuẩn hóa, "0 là mức trung bình, 1 là cao hơn trung bình một độ lệch chuẩn". Thêm một **bộ dữ liệu giả lập "vành khuyên"** (tất định theo `seed`: một cụm ở giữa và một vành bao quanh) chỉ dùng ở bài u3 để thấy ranh giới cong.

**Engine** `src/curriculum/products/m4/screeningEngine.ts` (thuần), gồm ít nhất:
- LDA nhị phân với hiệp phương sai gộp (MLE) và tỷ lệ bệnh `π` chỉnh được **mà không cần huấn luyện lại**; logistic regression để so sánh (mô hình phân biệt);
- Naive Bayes trên đặc trưng đã chia ngăn (ví dụ 8 ngăn mỗi trục), tính trong không gian log, với hệ số làm mượt Laplace `α` chỉnh được (`α = 0` được phép);
- SVM tuyến tính soft-margin huấn luyện bằng subgradient trên primal, theo `C`; trả về `w`, `b`, bề rộng lề `2/‖w‖`, các điểm nằm trong lề hoặc phạm lề; một hàm khôi phục `w` từ `α` của bài toán đối ngẫu để đối chiếu (có thể lấy `α` từ một bộ giải đối ngẫu đơn giản, hoặc chỉ minh họa trên vài điểm);
- kernel RBF vector hóa và kernel ridge regression (nhãn ±1, phân loại bằng dấu) theo `γ` và `λ`;
- độ đo cho sàng lọc: độ chính xác, độ nhạy (recall ác tính), số ca ác tính bị bỏ sót, theo ngưỡng.

**Giao diện** `ProductM4.tsx`:
- **Không có `focus`:** hai thanh trượt (bán kính, độ sần) → kết luận, xác suất hoặc điểm số, vị trí ca trên bản đồ 569 ca với vùng quyết định; chọn mô hình (LDA, Naive Bayes, SVM tuyến tính, Kernel RBF); thanh "ngưỡng nghi ngờ" và khối thống kê trên tập test: độ nhạy, số ca ác tính bị bỏ sót, số ca lành bị báo nhầm.
- **Theo `focus`:**

| focus | Mở nắp gì | Thử làm hỏng |
|---|---|---|
| m4-u1 | Hai "đám mây" Gaussian của LDA (elip) và ranh giới; so với logistic. Đổi tỷ lệ bệnh `π` (ví dụ từ tỷ lệ trong dữ liệu xuống 1% như sàng lọc cộng đồng): ranh giới dịch, số ca bị báo nghi ác tính giảm, không cần huấn luyện lại. Bảng xác suất Naive Bayes theo ngăn | Đặt `α = 0` cho Naive Bayes: ngăn chưa từng thấy ở một lớp cho xác suất đúng bằng 0, `log` ra `−∞`, một chỉ số duy nhất "phủ quyết" mọi bằng chứng khác |
| m4-u2 | Đường ranh giới SVM, hai đường lề, các điểm trong lề được tô nổi; bề rộng lề và số điểm trong lề theo `C`; `w` khôi phục từ đối ngẫu khớp `w` từ primal | Kéo `C` rất lớn: lề hẹp lại, ranh giới bị vài ca khó kéo lệch; kéo `C` rất nhỏ: lề rộng, nhiều điểm phạm lề, độ chính xác test giảm |
| m4-u3 | Vùng quyết định của kernel RBF theo `γ`; trên dữ liệu "vành khuyên", ranh giới thẳng thất bại còn RBF bao được cụm giữa | Kéo `γ` rất lớn: đúng 100% trên train nhưng test tụt (mỗi ca thành một "hòn đảo" riêng). Chuyển sang dữ liệu vành khuyên với mô hình tuyến tính: chỉ đúng khoảng 50% |

- `MODULE_4.product`: `demoId:'p-m4'`, tiêu đề, `pitch`, 3 `tryThis`, 3 `parts`. `rebuild` nhắc đúng tên bài tập: u1 (Binary LDA bằng Pooled Covariance MLE; Multinomial Naive Bayes với Làm mượt Laplace (Log-Space)); u2 (Bước Subgradient Descent trên Soft-Margin SVM Primal; Khôi phục Primal (w, b) từ Nghiệm Đối ngẫu α & Điều kiện KKT); u3 (Vectorized RBF Kernel & Kernel Ridge Regression).

**Đã kiểm trước bằng Python** (chia ngẫu nhiên 400/169 với một seed cố định; số của TypeScript có thể khác chút, hiện tượng phải giữ):
- LDA và logistic trên 400 ca train: độ chính xác test ≈ 92,3% cả hai. (Ưu thế của mô hình sinh khi ít dữ liệu ở bộ này **rất nhỏ**, nên đừng dùng làm "thử làm hỏng"; dùng việc đổi `π` và `α = 0` như bảng trên.)
- Naive Bayes, 8 ngăn trên đoạn [−3, 4] mỗi trục: `α = 0` làm 43/169 ca test có xác suất đúng bằng 0 ở một lớp; `α = 1` thì không ca nào.
- SVM tuyến tính (sklearn, để đối chiếu): `C = 0,01` → lề ≈ 2,27, 236 vector hỗ trợ, test 91,1%; `C = 1` → lề ≈ 0,91, 127 vector hỗ trợ, test 92,3%; `C ≥ 100` → lề ≈ 0,85, 123 vector hỗ trợ.
- Kernel ridge RBF, `λ = 10⁻³`: `γ = 0,1` → train 90%, test 93,5%; `γ = 100` → train 100%, test 88,8%. SVM RBF (sklearn) với `γ = 1000`: train 100%, test 65,7%.
- Dữ liệu vành khuyên (300 điểm): hồi quy tuyến tính phân loại đúng ≈ 52%; kernel ridge RBF `γ = 1` đúng 100% trên train.

## 4. Test và kiểm chứng

### 4.1 Test mới
- `tests/gradProduct.test.mjs`: cập nhật để kiểm HP 1, 2, 3, 4, 11 có `product`, HP 5–10 chưa có.
- `tests/m3Product.test.mjs`:
  1. κ chưa chuẩn hóa > 10⁶; κ đã chuẩn hóa < 20. Trị riêng tự tính khớp `tr(H)` và `det(H)` (sai số tương đối < 10⁻⁶).
  2. Đã chuẩn hóa, GD 100 bước: tốc độ học `0,9/L` cho MSE trong 0,1% của MSE tối ưu; `1,1/L` cho MSE không hữu hạn hoặc > 10⁶ lần tối ưu.
  3. Armijo với tốc độ học khởi đầu `5/L`: loss không bao giờ tăng giữa hai bước, và hội tụ về tối ưu.
  4. Chưa chuẩn hóa, 1000 bước: GD (tốc độ học `0,9/L`) còn MSE > 5 lần tối ưu; Adam có MSE nhỏ hơn GD ít nhất 5 lần.
  5. Adam: bước đầu tiên có độ lớn mỗi chiều xấp xỉ `α` (nhờ hiệu chỉnh thiên lệch). SGD tất định theo `seed`.
  6. Newton/IRLS trên logistic: chuẩn gradient < 10⁻⁶ sau ≤ 8 bước; GD tốc độ học 0,5 sau 200 bước có loss lớn hơn loss Newton. Newton trên MSE: một bước cho đúng nghiệm phương trình chuẩn (sai số < 10⁻⁸).
- `tests/m4Product.test.mjs`:
  1. Chia theo `seed`: tất định, rời nhau, đúng kích thước.
  2. LDA: độ chính xác test ≥ 0,88; giảm `π` xuống 0,01 làm số ca test bị báo ác tính giảm (không huấn luyện lại, trung bình và hiệp phương sai giữ nguyên).
  3. Naive Bayes: `α = 0` có ít nhất một ca test với log-xác suất `−∞` ở một lớp; `α = 1` thì mọi log-xác suất hữu hạn.
  4. SVM: bề rộng lề không tăng khi `C` tăng qua dãy 0,01 → 1 → 100 (cho phép sai số nhỏ của subgradient); `w` khôi phục từ đối ngẫu khớp định nghĩa `Σ αᵢ yᵢ xᵢ` trên dữ liệu nhỏ có nghiệm biết trước.
  5. Kernel: ma trận RBF đối xứng, đường chéo bằng 1; với `γ` lớn nhất trên giao diện, độ chính xác train ≥ 0,99 và test thấp hơn test tốt nhất (theo `γ`) ít nhất 3 điểm phần trăm; vành khuyên: tuyến tính ≤ 0,65, RBF ≥ 0,95.
  6. Độ đo sàng lọc: hạ ngưỡng thì số ca ác tính bị bỏ sót không tăng.
  Ghi các con số thực tế vào báo cáo.
- Các test cũ phải đạt không cần sửa (trừ `gradProduct.test.mjs` như trên).

### 4.2 Điều kiện hoàn thành (chạy trong `ml-studio-react/`)
1. `npm test` — toàn bộ đạt.
2. `node scripts/verify_grad_exercises.mjs` — vẫn **68/68**.
3. `npx tsc -b` và `npx vite build` — không lỗi; ghi dung lượng `app.js` trước và sau.
4. `npm run dev`, kiểm tra và chụp ảnh `#module-3`, `#module-4`, cùng 7 trang bài `#unit-m3-u1..u4`, `#unit-m4-u1..u3`: sản phẩm ở đầu, mỗi "thử làm hỏng" cho ra đúng hiện tượng ở các bảng trên và có dòng cảnh báo, bài tập vẫn chạy và chấm đạt bằng lời giải, khối "Đào sâu lý thuyết" đóng sẵn. Kiểm tra cả ở **bề rộng 800px**. `#module-1`, `#module-2`, `#module-11` và `#module-5` vẫn như trước. Console không có lỗi mới.

## 5. Git

- **Tạo nhánh `hn3-hp3-hp4` từ `main` hiện tại ở máy.** Một commit: `Học ngược Đợt 3: máy huấn luyện mô hình (HP 3) và sàng lọc khối u (HP 4)`, kèm danh sách thay đổi.
- **Không push, không merge.** Không commit `_upstream/`, `dist/`, `node_modules/`, `graphify-out/`, báo cáo bàn giao.

## 6. Báo cáo bàn giao

Viết `08_Hoc_Nguoc_Tu_San_Pham/BAO_CAO_DOT_3.md` (không commit): nhánh và hash; output các bước ở 4.2; các con số thực tế từ test; ảnh chụp; seed đã chốt và seed nào làm đảo hiện tượng (mục 0.2); quyết định tự đưa ra khi đặc tả không nói rõ; những gì chưa làm được; ghi chú cho đợt sau. Nếu đặc tả mâu thuẫn với code hiện tại thì **dừng lại và ghi vào báo cáo, không tự đoán**.
