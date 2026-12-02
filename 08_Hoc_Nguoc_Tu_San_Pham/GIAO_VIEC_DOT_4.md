# Giao việc Đợt 4 — Sản phẩm cho Học phần 5 và Học phần 6 (cho Antigravity)

> Đọc `08_Hoc_Nguoc_Tu_San_Pham/KE_HOACH.md`, `GIAO_VIEC_DOT_3.md` và `BAO_CAO_DOT_3.md`. Khung và sản phẩm HP 1, 2, 3, 4, 11 đã có trên `main`. Đợt này **chỉ thêm sản phẩm HP 5 và HP 6**, dùng đúng khung và các class `product-` dùng chung. Không sửa khung, trừ khi ghi rõ lý do trong báo cáo.

## 0. Bài học từ Đợt 1–3 (bắt buộc áp dụng)

1. Mọi mục 0 của `GIAO_VIEC_DOT_2.md` và `GIAO_VIEC_DOT_3.md` vẫn áp dụng: lưới co giãn, kiểm ở **800px**, nhãn bọc `<span>`, class `product-`, logic thuần tất định theo `seed`, import tĩnh, mỗi "thử làm hỏng" có **một câu cảnh báo bằng lời** với con số tính từ engine, chốt seed và ghi seed nào làm đảo hiện tượng.
2. **Vòng lặp tối ưu/lặp thuật toán phải có điều kiện dừng chịu được sai số làm tròn.** Ở Đợt 3, Armijo thử bước vô ích hàng chục lần mỗi bước sau khi đã hội tụ vì đòi mức giảm nhỏ hơn độ chính xác float64. Với K-means, EM, cây quyết định: dừng khi thay đổi nhỏ hơn một dung sai tương đối, và ghi số vòng lặp thực tế lên giao diện.
3. **Trước khi kiểm trên trình duyệt, chắc chắn dev server đang chạy và trang có nội dung** (`document.body.innerText.length > 0`). Một trang trắng cũng "không tràn ngang", nên kiểm tràn ngang trên trang trắng là vô nghĩa.
4. Cây quyết định, rừng ngẫu nhiên và boosting chạy trong trình duyệt: giữ cỡ dữ liệu và số cây vừa phải (gợi ý: 400 hồ sơ train, rừng tối đa 100 cây, boosting tối đa 200 vòng) và tính trước khi người học kéo thanh trượt nếu cần, để giao diện không giật. Ghi thời gian tính vào báo cáo.

## 1. Phạm vi

**Làm:** sản phẩm HP 5 và HP 6, gắn `product` vào `MODULE_5` và `MODULE_6`, thêm `'p-m5' | 'p-m6'` vào `GradProductDemoId`, test.

**Không làm:** sản phẩm HP 7–10; sửa lý thuyết, mô phỏng, bài tập hiện có (không đổi `id`, `setup`, `starter`, `solution`, `test`); sửa `src/projects/CustomersProject.tsx`; thêm thư viện; push.

## 2. Sản phẩm HP 5: "Hệ thống duyệt khoản vay"

Ý tưởng: một màn hình cho nhân viên tín dụng. Nhập hồ sơ người vay → hệ thống báo "duyệt" hay "từ chối", kèm xác suất vỡ nợ và **lý do** (các hồ sơ cũ giống nhất, đường đi trong cây, đóng góp của từng vòng boosting). Mỗi bài mở nắp một "bộ não" khác nhau của hệ thống.

**Dữ liệu:** giả lập 600 hồ sơ, sinh tất định trong `src/curriculum/products/m5/loanData.ts`. **Dùng đúng bộ sinh dưới đây** (cùng `rng`, `gauss` với `src/projects/ui.tsx`; chép hai hàm này vào file dữ liệu để test Node không phải import file `.tsx`). Claude Code đã chạy bộ sinh này bằng Python với cùng thứ tự gọi `r()`; hãy giữ đúng thứ tự gọi để số liệu khớp:

```ts
// seed mặc định 2025; 400 hồ sơ đầu là train, 200 hồ sơ sau là test
for (let i = 0; i < n; i++) {
  const inc  = Math.min(120, Math.max(4, Math.exp(Math.log(15) + 0.5 * gauss(r)))); // thu nhập, triệu đ/tháng
  const dti  = Math.min(90, Math.max(0, 10 + 40 * r() + 5 * gauss(r)));              // nợ/thu nhập, %
  const yrs  = Math.floor(r() * 20);                                                  // số năm đi làm
  const late = Math.min(8, Math.floor(-Math.log(r() || 1e-9) * 1.2));                 // số lần trễ hạn 12 tháng qua
  const loan = inc * (3 + 12 * r());                                                  // số tiền vay, triệu đ
  const age  = 22 + Math.floor(r() * 40);
  let z = 2.2 * (-0.6 + 0.06 * (dti - 30) + 0.5 * late - 0.08 * yrs - 1.0 * Math.log(inc / 15) + 0.15 * (loan / inc - 9));
  if (dti > 45 && late >= 2) z += 3.0;           // tương tác: nợ cao VÀ hay trễ hạn → rủi ro vọt (cây bắt được, đường thẳng thì không)
  const p = 1 / (1 + Math.exp(-z));
  const defaulted = r() < p ? 1 : 0;
  // lưu thu nhập và số tiền vay theo ĐỒNG (× 1e6) để thấy rõ hiện tượng thang đo ở bài KNN
  rows.push({ income: inc * 1e6, dti, yrs, late, loan: loan * 1e6, age, defaulted });
}
```

Với `seed = 2025`, tỷ lệ vỡ nợ ≈ 28,8%. Giao diện hiển thị thu nhập và số tiền vay theo triệu đồng cho dễ đọc, nhưng khoảng cách KNN "chưa chuẩn hóa" tính trên đơn vị đồng.

**Engine** `src/curriculum/products/m5/loanEngine.ts` (thuần), gồm ít nhất:
- KNN (k chỉnh được) với khoảng cách Euclid trên dữ liệu thô, Euclid trên z-score (tham số học trên train), và Mahalanobis (hiệp phương sai train); tùy chọn thêm `m` đặc trưng nhiễu Gaussian (theo `seed`); trả về `k` hồ sơ gần nhất để làm "lý do";
- cây CART phân loại: Gini (và entropy), tìm điểm tách tốt nhất trên mọi đặc trưng, giới hạn độ sâu và số mẫu tối thiểu ở lá, cắt tỉa theo độ phức tạp chi phí (cost-complexity, `α`); trả về đường đi của một hồ sơ qua cây;
- bagging/rừng ngẫu nhiên: bootstrap theo `seed`, chọn ngẫu nhiên `√p` đặc trưng mỗi nút, số cây chỉnh được, độ chính xác OOB; độ lệch chuẩn của dự đoán giữa các cây cho một hồ sơ;
- AdaBoost với gốc cây một tầng (stump): `α_m`, cập nhật trọng số mẫu, tùy chọn "dán nhãn sai `q`% hồ sơ train" (theo `seed`); gradient boosting kiểu XGBoost với trọng số lá `w* = −G/(H+λ)` và split gain bậc hai, tốc độ học và `λ` chỉnh được (loss logistic).

**Giao diện** `ProductM5.tsx`:
- **Không có `focus`:** các ô/thanh trượt cho hồ sơ (thu nhập, nợ/thu nhập, số năm đi làm, số lần trễ hạn, số tiền vay, tuổi) → kết luận duyệt/từ chối theo một ngưỡng xác suất chỉnh được, xác suất vỡ nợ theo 4 mô hình (KNN, cây, rừng, boosting) đặt cạnh nhau, độ chính xác test từng mô hình, và phần "lý do" của mô hình đang chọn.
- **Theo `focus`:**

| focus | Mở nắp gì | Thử làm hỏng |
|---|---|---|
| m5-u1 | `k` hồ sơ cũ giống nhất (bảng), so ba kiểu khoảng cách; độ chính xác test theo `k` | Tắt chuẩn hóa: thu nhập và số tiền vay (tính bằng đồng) lấn át mọi cột khác, "hàng xóm" đổi hẳn, độ chính xác tụt. Thêm 50 đặc trưng nhiễu: hàng xóm trở nên ngẫu nhiên, độ chính xác giảm (lời nguyền số chiều) |
| m5-u2 | Cây vẽ dạng sơ đồ (đến độ sâu hiển thị được), đường đi của hồ sơ đang nhập được tô sáng, Gini ở từng nút; độ chính xác train/test theo độ sâu | Bỏ giới hạn độ sâu: train 100%, test tụt; cây mọc hàng chục lá để "học thuộc" từng hồ sơ. Bật cắt tỉa `α`: cây gọn lại, test hồi phục |
| m5-u3 | Phiếu bầu của từng cây cho hồ sơ đang nhập; độ chính xác OOB so với test theo số cây | Chỉ dùng 1 cây (không rừng): dự đoán cho cùng hồ sơ nhảy lung tung khi đổi `seed` bootstrap; rừng thì ổn định |
| m5-u4 | AdaBoost: trọng số mẫu sau mỗi vòng (hồ sơ khó to dần), `α_m`; XGBoost: đóng góp từng vòng vào xác suất cuối, trọng số lá | Dán nhãn sai 5% hồ sơ: AdaBoost dồn trọng số vào chính những hồ sơ sai nhãn đó. Đặt `λ = 0` với lá ít mẫu: trọng số lá vọt rất lớn |

- `MODULE_5.product`: `demoId:'p-m5'`, tiêu đề, `pitch`, 3 `tryThis`, 4 `parts`. `rebuild` nhắc đúng tên bài tập: u1 (Vectorized KNN Classifier & Khoảng cách Mahalanobis); u2 (Hàm Gini Impurity & Bộ tách nút tối ưu CART); u3 (Lấy mẫu Bootstrap/OOB & Công thức Phương sai Tổ hợp); u4 (Tính hệ số α_m & Cập nhật trọng số mẫu trong AdaBoost; Trọng số lá tối ưu & Split Gain bậc hai của XGBoost).

**Đã kiểm trước bằng Python** (đúng bộ sinh trên, `seed = 2025`, 400/200; cây và rừng dùng sklearn nên số của TypeScript sẽ khác chút, hiện tượng phải giữ). Đã thử thêm seed 7 và 42: mọi hiện tượng dưới đây đều giữ.
- KNN `k = 15`: thô 64,0%; z-score 76,5%. Thêm 50 đặc trưng nhiễu: 73,0% (seed 7: từ 83,0% xuống 74,5%).
- Cây: độ sâu 6 → train 91,5%, test 79,0%; không giới hạn → train 100%, test 75,5%, 65 lá.
- 20 cây đơn trên 20 mẫu bootstrap: test trung bình 71,1%, độ lệch chuẩn của xác suất dự đoán cho cùng một hồ sơ ≈ 0,30. Rừng 200 cây: test 78,0%, OOB 81,3%.
- AdaBoost stump 40 vòng trên dữ liệu đã chuẩn hóa, dán nhãn sai 20/400 hồ sơ (5%): các hồ sơ sai nhãn chiếm 14,4% tổng trọng số (gần gấp 3 phần của chúng).
- Gradient boosting **không** cho hiện tượng học vẹt rõ ở bộ này (100 vòng: test 79,5%; 1000 vòng: 77,0%), nên đừng dùng "tăng số vòng" làm thử làm hỏng chính.

## 3. Sản phẩm HP 6: "Phân khúc khách hàng và phát hiện khách bất thường"

Ý tưởng: bảng điều khiển của bộ phận marketing. Hệ thống tự chia khách thành nhóm (không ai gắn nhãn trước), đặt tên gợi ý cho từng nhóm theo đặc điểm, và cảnh báo **khách không giống nhóm nào** (gian lận? tài khoản lạ?). Có bản đồ 2D để nhìn cả 4 chiều cùng lúc.

**Dữ liệu:** `src/curriculum/products/m6/customerData.ts`:
- **90 khách y hệt dự án customers** (`src/projects/CustomersProject.tsx`, dòng 6–10): cùng `FEATURES`, `SEGMENTS`, `SPREAD`, `rng(21)`, cùng công thức. Chép công thức (và `rng`, `gauss`) sang, **không import** từ file `.tsx`. Khách đầu tiên phải là `[6.2863…, 7.8220…, 24.7901…, 42.6101…]` (Claude Code đã đối chiếu Python với TypeScript). Nhãn kiểu khách thật (`i % 4`) chỉ dùng để chấm điểm (ARI), thuật toán không được thấy.
- **3 khách bất thường** thêm riêng (không trộn vào 90 khách khi so với dự án customers): `[25, 80, 20, 50]` (mua dày bất thường), `[0.5, 1800, 60, 2]` (chi rất lớn, gần như không xem web), và **"khách trung bình"** = trung bình 4 cột của 90 khách (≈ `[6.1, 456.2, 33.5, 22.1]`): một khách không thuộc nhóm nào nhưng nằm ngay "giữa" dữ liệu.

**Engine** `src/curriculum/products/m6/segmentEngine.ts` (thuần), gồm ít nhất:
- chuẩn hóa z-score (bật/tắt);
- K-means Lloyd (K chỉnh được, khởi tạo theo `seed`, chạy nhiều lần khởi tạo và giữ lần có inertia nhỏ nhất, hoặc chỉ một lần khi người học muốn thấy cực tiểu địa phương); ARI so với kiểu khách thật;
- phổ: Laplacian chuẩn hóa từ đồ thị RBF và nhúng phổ (dùng cho một bộ dữ liệu phụ "hai vầng trăng" tất định theo `seed`, nơi K-means thất bại còn phân cụm phổ tách được);
- KDE Gaussian (bề rộng `h`) và GMM (K thành phần, hiệp phương sai chéo là đủ) cho mật độ log; điểm bất thường = log-mật độ dưới phân vị 5% của khách bình thường (KDE tính leave-one-out cho khách bình thường);
- EM cho GMM: log-likelihood từng vòng (phải không giảm), "sàn phương sai" chỉnh được (cho phép 0), khởi tạo được một thành phần đặt đúng vào một khách bất thường;
- PCA bằng SVD/phép lặp lũy thừa: tỷ lệ phương sai giải thích, chiếu 2D, sai số tái tạo theo số thành phần (Eckart–Young).

**Giao diện** `ProductM6.tsx`:
- **Không có `focus`:** bản đồ 2D (PCA) của 90 khách, tô màu theo nhóm, khách bất thường đánh dấu riêng; thẻ cho từng nhóm (số khách, trung bình 4 chỉ số theo đơn vị gốc, tên gợi ý sinh từ đặc điểm, ví dụ "mua ít, chi lớn"); danh sách khách bị cảnh báo; chọn K và phương pháp (K-means / GMM).
- **Theo `focus`:**

| focus | Mở nắp gì | Thử làm hỏng |
|---|---|---|
| m6-u1 | Các bước K-means (gán → dời tâm), inertia theo vòng, ARI theo K; trên "hai vầng trăng": K-means so với phân cụm phổ | Tắt chuẩn hóa: chi tiêu (nghìn đ) lấn át, ARI ở K = 4 tụt từ 1,0 xuống khoảng 0,82. Một lần khởi tạo xấu: inertia gấp mấy lần nghiệm tốt (kẹt cực tiểu địa phương) |
| m6-u2 | Mật độ KDE và GMM, ngưỡng cảnh báo, vị trí 3 khách bất thường so với ngưỡng | Kéo `h` lớn hoặc dùng GMM 1 thành phần: "khách trung bình" bị coi là khách **bình thường nhất**, thoát cảnh báo. Với 4 thành phần (hoặc `h` nhỏ) thì bị bắt |
| m6-u3 | Log-likelihood của EM theo vòng (đi lên đơn điệu), trách nhiệm (responsibility) của từng khách với từng thành phần | Đặt sàn phương sai = 0 và cho một thành phần ngồi lên một khách bất thường đơn độc: phương sai co về 0, log-likelihood thành `NaN`/vô cực (mô hình "sụp"). Bật sàn phương sai: ổn định trở lại |
| m6-u4 | Tỷ lệ phương sai giải thích, bản đồ 2D, sai số tái tạo theo số thành phần, hướng của 2 thành phần chính theo 4 chỉ số | Tắt chuẩn hóa: thành phần thứ nhất "nuốt" 99,8% phương sai và gần như chỉ là cột chi tiêu; bản đồ 2D thành một vệt dài, không còn thấy 4 nhóm |

- `MODULE_6.product`: `demoId:'p-m6'`, tiêu đề, `pitch`, 3 `tryThis`, 4 `parts`. `rebuild` nhắc đúng tên bài tập: u1 (Cài đặt K-means Lloyd Algorithm; Normalized Laplacian & Spectral Embedding); u2 (KDE Gaussian 1D & Log-Sum-Exp GMM Log-Likelihood); u3 (GMM Expectation-Maximization (Multi-D Vectorized)); u4 (PCA qua SVD & Chứng thực Định lý Eckart–Young).

**Đã kiểm trước bằng Python** (90 khách như trên):
- K-means (10 lần khởi tạo): đã chuẩn hóa, ARI theo K = 2…6 là 0,33 / 0,71 / **1,00** / 0,91 / 0,81; chưa chuẩn hóa, ở K = 4 ARI = 0,82. Một lần khởi tạo ngẫu nhiên (20 seed): inertia từ 45,5 (tốt nhất) đến 193,4.
- Hai vầng trăng (200 điểm, nhiễu 0,06; sklearn `make_moons`, 3 seed): K-means ARI 0,21–0,26; phân cụm phổ với đồ thị RBF `γ = 5` chỉ đạt ARI ≈ 0,45, `γ = 20` đạt 0,96–1,0, `γ = 50` đạt 1,0. Hãy đặt `γ` mặc định đủ lớn (≥ 20 với cùng thang dữ liệu) và ghi giá trị vào báo cáo.
- PCA: chưa chuẩn hóa, tỷ lệ phương sai `[0,998; 0,002; 0,0001; 0]`; đã chuẩn hóa `[0,524; 0,406; 0,049; 0,021]`.
- GMM 1 thành phần: "khách trung bình" có log-mật độ cao hơn **cả 90/90** khách bình thường. GMM 4 thành phần: thấp hơn cả 90/90 (log-mật độ ≈ −18 so với phân vị 5% ≈ −3,9). Hai khách bất thường còn lại bị bắt ở mọi cấu hình.
- KDE (trên z-score, ngưỡng phân vị 5% leave-one-out): `h = 0,1` và `0,3` bắt "khách trung bình"; `h ≥ 0,6` bỏ sót.
- EM chéo, 5 thành phần (4 khởi tạo ở tâm từng kiểu khách, 1 đặt lên khách `[0.5, 1800, 60, 2]`), trên 90 khách + 2 khách bất thường đầu: sàn phương sai 0 → log-likelihood `NaN`; sàn 1e-3 → hữu hạn (≈ −216,7) và tăng đơn điệu.

## 4. Test và kiểm chứng

### 4.1 Test mới
- `tests/gradProduct.test.mjs`: cập nhật để kiểm HP 1–6 và HP 11 có `product`, HP 7–10 chưa có.
- `tests/m5Product.test.mjs`:
  1. Dữ liệu tất định theo `seed`, đúng 600 hồ sơ; tỷ lệ vỡ nợ với `seed = 2025` trong `[0,25; 0,33]`.
  2. KNN `k = 15`: z-score cao hơn thô ít nhất 5 điểm phần trăm; thêm 50 đặc trưng nhiễu làm độ chính xác z-score giảm.
  3. Gini của nút thuần bằng 0; điểm tách được chọn có Gini có trọng số nhỏ nhất (so với vét cạn trên một tập nhỏ). Cây không giới hạn: train = 100% và test thấp hơn test tốt nhất theo độ sâu (1–10).
  4. Bootstrap: tỷ lệ OOB mỗi cây ≈ 1/e (trong `[0,30; 0,44]`); rừng có test cao hơn trung bình test của các cây đơn; độ lệch chuẩn dự đoán giữa các cây > 0,1 trong khi dự đoán của rừng đổi ít khi đổi `seed`.
  5. AdaBoost: `α_m = ½ ln((1−ε)/ε)`; tổng trọng số luôn bằng 1; với 5% nhãn sai, phần trọng số của các hồ sơ sai nhãn sau 40 vòng ≥ 2 lần 5%.
  6. XGBoost: trọng số lá bằng `−G/(H+λ)`; `λ = 0` với lá 1 mẫu cho độ lớn trọng số lá lớn hơn `λ = 1` ít nhất 2 lần.
- `tests/m6Product.test.mjs`:
  1. Khách đầu tiên khớp `[6.2863, 7.8220, 24.7901, 42.6101]` (sai số < 1e-3); đúng 90 khách + 3 khách bất thường.
  2. K-means đã chuẩn hóa ở K = 4: ARI ≥ 0,95; chưa chuẩn hóa: ARI nhỏ hơn ít nhất 0,1. Inertia không tăng qua các vòng.
  3. Hai vầng trăng: K-means ARI ≤ 0,6, phân cụm phổ ARI ≥ 0,9.
  4. GMM 1 thành phần: "khách trung bình" không bị cảnh báo; GMM 4 thành phần: bị cảnh báo. Hai khách bất thường kia bị cảnh báo trong cả hai trường hợp.
  5. EM: log-likelihood không giảm (cho phép sai số 1e-8) khi có sàn phương sai; sàn 0 + khởi tạo lên khách đơn độc cho log-likelihood không hữu hạn hoặc > 1e6.
  6. PCA: tỷ lệ phương sai cộng lại bằng 1; chưa chuẩn hóa thành phần 1 > 0,95; đã chuẩn hóa thành phần 1 < 0,7; sai số tái tạo với `r` thành phần bằng tổng các trị riêng còn lại (Eckart–Young, sai số tương đối < 1e-6).
  Ghi các con số thực tế vào báo cáo.
- Các test cũ phải đạt không cần sửa (trừ `gradProduct.test.mjs` như trên).

### 4.2 Điều kiện hoàn thành (chạy trong `ml-studio-react/`)
1. `npm test` — toàn bộ đạt.
2. `node scripts/verify_grad_exercises.mjs` — vẫn **68/68**.
3. `npx tsc -b` và `npx vite build` — không lỗi; ghi dung lượng `app.js` trước và sau.
4. `npm run dev` (xem mục 0.3), kiểm tra và chụp ảnh `#module-5`, `#module-6`, cùng 8 trang bài `#unit-m5-u1..u4`, `#unit-m6-u1..u4`: sản phẩm ở đầu, mỗi "thử làm hỏng" cho ra đúng hiện tượng ở các bảng trên và có câu cảnh báo, bài tập vẫn chạy và chấm đạt bằng lời giải, khối "Đào sâu lý thuyết" đóng sẵn. Kiểm ở **800px**. `#module-1` … `#module-4`, `#module-11` vẫn như trước, `#module-7` giữ giao diện cũ, dự án `customers` trong phòng lab không đổi. Console không có lỗi mới.

## 5. Git

- **Tạo nhánh `hn4-hp5-hp6` từ `main` hiện tại ở máy.** Một commit: `Học ngược Đợt 4: duyệt khoản vay (HP 5) và phân khúc khách hàng (HP 6)`, kèm danh sách thay đổi.
- **Không push, không merge.** Không commit `_upstream/`, `dist/`, `node_modules/`, `graphify-out/`, báo cáo bàn giao.

## 6. Báo cáo bàn giao

Viết `08_Hoc_Nguoc_Tu_San_Pham/BAO_CAO_DOT_4.md` (không commit): nhánh và hash; output các bước ở 4.2; các con số thực tế từ test; thời gian tính các mô hình trên trình duyệt; ảnh chụp; seed đã chốt và seed nào làm đảo hiện tượng; quyết định tự đưa ra khi đặc tả không nói rõ; những gì chưa làm được; ghi chú cho đợt sau. Nếu đặc tả mâu thuẫn với code hiện tại thì **dừng lại và ghi vào báo cáo, không tự đoán**.
