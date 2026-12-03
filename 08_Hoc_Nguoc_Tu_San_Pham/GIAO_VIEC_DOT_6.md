# Giao việc Đợt 6 — Sản phẩm cho Học phần 9 và Học phần 10 (cho Antigravity)

> Đọc `08_Hoc_Nguoc_Tu_San_Pham/KE_HOACH.md`, `GIAO_VIEC_DOT_5.md` và `BAO_CAO_DOT_5.md`. Khung và sản phẩm HP 1–8, HP 11 đã có trên `main`. Đợt này **chỉ thêm sản phẩm HP 9 và HP 10**, là đợt cuối: xong đợt này cả 11 học phần đều có sản phẩm. Dùng đúng khung và các class `product-` dùng chung. Không sửa khung, trừ khi ghi rõ lý do trong báo cáo.

## 0. Bài học từ Đợt 1–5 (bắt buộc áp dụng)

1. Mọi mục 0 của các đặc tả trước vẫn áp dụng: lưới co giãn, kiểm ở **800px** trên trang **có nội dung**, nhãn bọc `<span>`, class `product-`, logic thuần tất định theo `seed`, import tĩnh, mỗi "thử làm hỏng" có **một câu cảnh báo bằng lời** với con số tính từ engine, chốt seed và ghi seed nào làm đảo hiện tượng, vòng lặp có điều kiện dừng chịu được sai số làm tròn. Dev server: `http://127.0.0.1:5173/`.
2. **Dữ liệu sinh theo bộ sinh cho sẵn phải khớp số.** Đợt này đưa nguyên văn bộ sinh dữ liệu (dùng `rng` và `gauss` trong `src/projects/ui.tsx`, import tĩnh hoặc chép y nguyên). Claude đã chạy cùng bộ sinh bằng Python với cùng thứ tự gọi `rng`, nên các con số **về dữ liệu** (số cạnh, số cạnh chéo chủ đề, nút cô lập) phải khớp đúng. Các con số **về huấn luyện** có thể lệch vì khởi tạo và thứ tự gọi `rng` khác, nhưng hiện tượng phải giữ. Lệch ở đâu thì ghi vào báo cáo.
3. **Không hứa điều dữ liệu không cho thấy.** Claude đã thử và thấy vài "hiện tượng sách giáo khoa" **không** xuất hiện ở quy mô này (ghi rõ ở từng mục bên dưới). Đừng chỉnh số để ép chúng xuất hiện; giao diện nói đúng điều đo được.

## 1. Phạm vi

**Làm:** sản phẩm HP 9 và HP 10, gắn `product` vào `MODULE_9` và `MODULE_10`, thêm `'p-m9' | 'p-m10'` vào `GradProductDemoId`, test.

**Không làm:** sửa lý thuyết, mô phỏng, bài tập hiện có (không đổi `id`, `setup`, `starter`, `solution`, `test`); sửa `src/projects/GnnProject.tsx`, `src/projects/RLProject.tsx`; thêm thư viện; push.

## 2. Sản phẩm HP 9: "Phân loại bài báo và gợi ý trích dẫn"

Ý tưởng: một thư viện 60 bài báo nối với nhau bằng trích dẫn, chỉ 6 bài đã gắn nhãn chủ đề. Sản phẩm **đoán chủ đề 54 bài còn lại** và **gợi ý những trích dẫn còn thiếu**. Người học bấm vào một bài để xem nó được đoán thế nào, từ những hàng xóm nào.

**Vì sao không dùng đồ thị 14 bài của dự án `gnn`:** 14 nút quá ít để chấm dự đoán liên kết và phân cụm phổ 3 chủ đề có nghĩa. Dự án `gnn` trong phòng lab giữ nguyên.

**Dữ liệu** `src/curriculum/products/m9/paperGraph.ts`, sinh đúng như sau (thứ tự gọi `rng` quan trọng):

```ts
const r = rng(9);                       // rng, gauss từ src/projects/ui.tsx
const N = 60;                           // 3 chủ đề × 20 bài
const topic = (i:number) => Math.floor(i / 20);     // 0 Thị giác, 1 Ngôn ngữ, 2 Học tăng cường
const misleading = (i:number) => i % 20 >= 15;      // 15 bài "gây hiểu nhầm"
const labeled = (i:number) => i % 20 <= 1;          // 6 bài đã biết nhãn
// 8 đặc trưng = tỉ lệ từ khóa: 0 "ảnh", 1 "điểm ảnh", 2 "câu", 3 "từ vựng",
// 4 "phần thưởng", 5 "tác tử", 6 "mạng", 7 "dữ liệu"
for (let i = 0; i < N; i++) {
  const t = misleading(i) ? (topic(i) + 1) % 3 : topic(i);   // bài gây nhiễu mang từ khóa của chủ đề kế tiếp
  const mean = [.1,.1,.1,.1,.1,.1,.35,.35]; mean[2*t] = .6; mean[2*t+1] = .6;
  for (let d = 0; d < 8; d++) X[i][d] = clamp(mean[d] + .15 * gauss(r), 0, 1);
}
for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++)
  if (r() < (topic(i) === topic(j) ? .18 : .012)) edges.push([i, j]);
// Cạnh nhiễu (chỉ dùng cho "thử làm hỏng"): rng(99), lặp: i = floor(r()*N), j = floor(r()*N);
// bỏ nếu i===j, cùng chủ đề, hoặc cạnh đã có; lấy đủ 80 cạnh chéo chủ đề theo thứ tự sinh ra.
```

Kết quả Python phải khớp: **116 cạnh, 13 cạnh chéo chủ đề (homophily 0,888), bậc trung bình 3,87, bậc lớn nhất 8, có nút bậc 0** (xử lý nút cô lập: không chia cho 0). Em tự đặt 60 tên bài báo tiếng Việt hợp chủ đề (20 mỗi chủ đề; có thể dùng lại 7 tên Thị giác và 7 tên Ngôn ngữ từ dự án `gnn`); bài gây nhiễu nên có tên cho thấy vì sao nó dùng từ khóa của chủ đề khác (ví dụ "Chú thích ảnh tự động" thuộc Thị giác nhưng nhiều từ ngôn ngữ).

**Engine** `src/curriculum/products/m9/graphEngine.ts` (thuần), gồm ít nhất:
- **u1 Laplacian:** ma trận kề, Laplacian chuẩn hóa `I − D^−½ A D^−½`, phân rã trị riêng (ma trận đối xứng 60×60: Jacobi hoặc lặp lũy thừa có khử; ghi phương pháp vào báo cáo), năng lượng Dirichlet `½ Σ_(i,j)∈E ‖y_i − y_j‖²`, phân cụm phổ (3 vector riêng nhỏ nhất, chuẩn hóa hàng, k-means khởi tạo điểm xa nhất bắt đầu từ nút 0), lan truyền GCN tái chuẩn hóa `D̃^−½ (A+I) D̃^−½`;
- **u2 Truyền thông điệp:** gộp trung bình có nhánh tự thân, số lớp chỉnh được; phân loại bằng tâm lớp của 6 bài có nhãn (nearest centroid); hoán vị thứ tự nút theo `seed` để kiểm đẳng biến; một bộ gộp **phụ thuộc thứ tự** cho "thử làm hỏng" (mỗi nút lấy `½·mình + ½·hàng xóm có số thứ tự nhỏ nhất`);
- **u3 GCN và attention:** GCN 2 tầng `softmax(Â·ReLU(Â X W₁) W₂)`, ẩn 16, huấn luyện trên 6 bài có nhãn (cross-entropy, GD toàn lô, tốc độ học 0,2, weight decay 5e-4, 300 bước, khởi tạo He theo `seed`); MLP cùng cấu hình nhưng không dùng đồ thị (`Â = I`) làm mốc. Attention một đầu có mặt nạ: điểm `e_ij` = cosine giữa các vector **đã lan truyền 2 lớp và trừ trung bình**, chia nhiệt độ `τ = 0,2`, softmax chỉ trên hàng xóm và chính nó;
- **u4 Đánh giá:** độ chính xác và ma trận nhầm lẫn trên 54 bài chưa biết nhãn; dự đoán liên kết: xáo các cạnh bằng `rng(4)` (Fisher–Yates như `shuffled`), giữ 15% (17 cạnh) làm test, lấy 17 cặp không có cạnh làm mẫu âm bằng cùng `rng` đó, điểm = cosine của vector lan truyền 2 lớp (trừ trung bình) **tính trên đồ thị đã bỏ cạnh test**; ROC-AUC tính bằng đếm cặp.

**Giao diện** `ProductM9.tsx`:
- **Không có `focus`:** bản đồ đồ thị 60 nút (bố cục tất định, ví dụ lấy tọa độ từ 2 vector riêng của u1 rồi đẩy nhau vài chục bước cho khỏi chồng; 6 bài có nhãn viền trắng), màu = chủ đề đoán được; bấm một bài → tên, chủ đề đoán, xác suất 3 chủ đề, các hàng xóm và trọng số của từng hàng xóm, 3 trích dẫn được gợi ý (cặp chưa có cạnh có điểm cao nhất); thẻ số: độ chính xác trên 54 bài, AUC gợi ý trích dẫn, mốc "chỉ đọc nội dung".
- **Theo `focus`:**

| focus | Mở nắp gì | Thử làm hỏng |
|---|---|---|
| m9-u1 | Phổ trị riêng; tô màu nút theo vector riêng thứ 2; phân cụm phổ **không dùng nhãn**; năng lượng Dirichlet của nhãn thật so với nhãn xáo | Bỏ chuẩn hóa (lan truyền bằng `A + I` thô): độ lớn đặc trưng nổ theo số lớp (Python: ×4,5 sau 1 lớp, ×746 sau 4 lớp, ×7,5·10⁵ sau 8 lớp) và độ chính xác giảm (85% → 69% ở 8 lớp); có chuẩn hóa thì độ lớn giữ quanh ×0,8 |
| m9-u2 | Thanh trượt số lớp; giá trị của một bài trước/sau mỗi lớp; độ chính xác theo số lớp | (a) Chồng 30 lớp: over-smoothing, độ chính xác tụt về 50%. (b) Đổi số thứ tự các bài (hoán vị): bộ gộp trung bình cho **0** dự đoán đổi; bộ gộp phụ thuộc thứ tự cho 32/60 dự đoán đổi |
| m9-u3 | So GCN với MLP không đồ thị; trọng số attention trên từng cạnh của bài đang chọn; trung bình trọng số cạnh cùng chủ đề và cạnh chéo chủ đề | Thêm 20/40/60 cạnh nhiễu chéo chủ đề: GCN tụt (Python: 91% → 81% → 74% → 59%, phép lan truyền không học). Attention cho cạnh chéo trọng số thấp hơn nhiều (Python, không nhiễu: 0,025 so với 0,156 của cạnh cùng chủ đề; GCN chia gần đều: 0,186 so với 0,192). Bỏ mặt nạ: mỗi bài dồn trọng số vào những bài nó không hề trích dẫn (hiển thị tỉ lệ trọng số rơi ra ngoài hàng xóm) |
| m9-u4 | Ma trận nhầm lẫn 3×3; đường ROC và AUC gợi ý trích dẫn; danh sách 17 cạnh test và điểm của chúng | (a) Rò rỉ: tính vector bằng đồ thị **còn giữ** cạnh test → AUC đẹp giả tạo (Python: 0,83 → 0,90). (b) Chấm trên 6 bài đã có nhãn thay vì 54 bài chưa biết: độ chính xác 100%, nói rõ đó là điểm tự chấm bài đã thấy |

- **Điều Python cho thấy KHÔNG xảy ra (đừng hứa trên giao diện):** attention **không** chắc chắn cho độ chính xác cao hơn GCN khi có cạnh nhiễu (Python: lúc hơn lúc kém tùy số cạnh nhiễu); bỏ mặt nạ **không** làm độ chính xác tụt (93%), nên "thử làm hỏng" của mặt nạ đo bằng tỉ lệ trọng số rơi ra ngoài hàng xóm, không đo bằng độ chính xác.
- `MODULE_9.product`: `demoId:'p-m9'`, tiêu đề, `pitch`, 3 `tryThis`, 4 `parts`. `rebuild` nhắc đúng tên bài tập: u1 (Dirichlet Energy & Tầng truyền GCN Tái chuẩn hóa); u2 (MPNN Tách nhánh Tự thân & Kiểm chứng Đẳng biến Hoán vị); u3 (Single-Head Graph Attention (GAT) & Masked Softmax); u4 (Batched Graph Readout & Link Prediction ROC-AUC).

**Đã kiểm trước bằng Python** (đúng bộ sinh trên):
- Chỉ đọc nội dung (tâm lớp của 6 bài có nhãn trên đặc trưng gốc): 72,2% trên 54 bài.
- Lan truyền tái chuẩn hóa: 1 / 2 / 4 / 8 / 30 lớp → 88,9% / 90,7% / 100% / 98,1% / 50,0%. Gộp trung bình `D̃⁻¹(A+I)`: 90,7% / 96,3% / 100% / 98,1% / 92,6%.
- Phân cụm phổ không dùng nhãn: 95% (sau khi ghép cụm với chủ đề). Trị riêng nhỏ nhất: 0; 0,080; 0,105; 0,227. Năng lượng Dirichlet (one-hot): nhãn thật 13, nhãn xáo 73.
- GCN 2 tầng huấn luyện trên 6 nhãn, 5 seed khởi tạo: 92,6–98,1%; MLP không đồ thị: 72–74%; GCN với 40 cạnh nhiễu: 74–78%.
- Dự đoán liên kết: AUC trung thực 0,827; rò rỉ 0,900; chỉ dùng đặc trưng gốc 0,564; đếm hàng xóm chung 0,618.

## 3. Sản phẩm HP 10: "Robot giao hàng tự học đường"

Ý tưởng: một robot trong nhà kho phải mang hàng từ **kho** tới **quầy giao** mà không lao vào **lối xe nâng**. Robot không có bản đồ, tự học qua thử và sai. Trước khi vào kho, mỗi sáng robot còn phải chọn **một trong 4 tuyến giao ngoài phố** mà nó chưa biết tuyến nào hay đúng giờ.

**Môi trường** `src/curriculum/products/m10/warehouseEnv.ts` (thuần):
- Lưới 5 hàng × 8 cột, tọa độ `(hàng, cột)`, hàng 0 ở trên. Kho `(4,0)`, quầy giao `(4,7)`. Lối xe nâng: hàng 4, cột 1…6. Kệ hàng (tường): `(1,2) (1,3) (1,5) (0,5)`.
- 4 hành động ↑ → ↓ ←. Đi vào tường hoặc ra ngoài: đứng yên. Mỗi bước −1. Vào quầy giao: +20, hết lượt. Vào lối xe nâng: −100, hết lượt (robot bị đưa về kho). Tùy chọn **sàn trơn** `slip`: với xác suất `slip`, hành động bị thay bằng một hướng ngẫu nhiên đều trong 4 hướng (có thể trùng hướng định đi).
- **Vì sao phạt −100 chứ không phải −50:** Claude thử −50 với giới hạn 60 bước thì lao vào lối xe nâng (−50) "rẻ" hơn đi lạc hết lượt (−60), và một lần chạy PPO học đúng cách tự lao vào để kết thúc sớm. Phạt rơi phải tệ hơn mọi cách đi lạc.
- Tuyến giao ngoài phố (bandit): xác suất đúng giờ `[0,25; 0,45; 0,62; 0,38]` cho tuyến A, B, C, D, ẩn với robot; 300 ngày.

**Engine** `src/curriculum/products/m10/robotEngine.ts` (thuần, theo `seed`):
- **u1 Bandit:** tham lam (ε = 0), ε-greedy (0,1), UCB1, Thompson Sampling (Beta, lấy mẫu Beta tất định theo `seed`, ví dụ Gamma Marsaglia–Tsang); regret tích lũy; tỉ lệ seed tìm ra tuyến tốt nhất.
- **u2 Bellman:** value iteration với `γ`, số vòng tối đa, `slip`; dừng khi thay đổi lớn nhất < 1e-9; chính sách tham lam và đường đi từ kho (giới hạn 40 bước, báo "đi vòng không tới" nếu không tới quầy).
- **u3 TD:** Q-learning và SARSA, `α = 0,5`, `ε = 0,1` cố định, `γ = 1`, 500 lượt, tối đa 200 bước mỗi lượt, Q khởi tạo 0, tie-break chọn hành động chỉ số nhỏ nhất; đếm số lần rơi; đường tham lam sau khi học.
- **u4 PPO:** chính sách softmax dạng bảng `θ[ô][hành động]`, bảng giá trị `V` (cập nhật `V += 0,1·(target − V)`), GAE (`γ = 0,99`, `λ = 0,95`), mỗi vòng 16 lượt (tối đa 100 bước), chuẩn hóa advantage, 10 epoch trên cùng lô, tốc độ học 0,05, clip `ε = 0,2`, 50 vòng; ghi entropy chính sách ở ô kho và tỉ số `π_mới/π_cũ` lớn nhất mỗi vòng.
- **u5 Thí nghiệm:** chạy Q-learning và SARSA trên 20 seed; mỗi seed ghi số lần rơi và điểm thưởng trung bình 500 lượt; bootstrap ghép cặp (2000 lần, `rng` theo `seed`) cho khoảng tin cậy 95% của hiệu số; chế độ "chỉ báo 1 seed" và "chỉ 3 seed".

**Giao diện** `ProductM10.tsx`:
- **Không có `focus`:** bản đồ kho (kệ, lối xe nâng, kho, quầy), nút "Cho robot học" (chọn Q-learning / SARSA / PPO / "có bản đồ" = value iteration, chọn seed), robot chạy theo đường đã học (hoạt cảnh đơn giản bằng SVG, có nút dừng), mũi tên chính sách trên từng ô, màu ô theo giá trị, đường học (điểm thưởng theo lượt), thẻ số: độ dài đường, số lần rơi khi học, tuyến giao ngoài phố đang chọn. Ghi rõ: số lần rơi là **lúc học** (robot vẫn còn thử ngẫu nhiên 10%).
- **Theo `focus`:**

| focus | Mở nắp gì | Thử làm hỏng |
|---|---|---|
| m10-u1 | 4 tuyến giao, số lần chọn, ước lượng xác suất từng tuyến, regret tích lũy của 4 chiến lược (trung bình 200 seed) | Tham lam (ε = 0): kẹt ở tuyến chọn đầu tiên. Python, 200 seed, 300 ngày: regret tham lam 111 so với ε-greedy 27, UCB1 32, Thompson 16; tham lam tìm ra tuyến C ở **0%** seed, ε-greedy 81%, UCB1 98,5%, Thompson 97% |
| m10-u2 | Bảng giá trị `V` sau từng vòng lặp (thanh trượt vòng); chính sách; đường đi | (a) `γ = 0`: mọi ô có giá trị −1 như nhau, robot đi vòng không tới quầy. (b) Dừng sau 3 vòng: giá trị chưa lan tới kho, robot đi vòng. (c) Bật sàn trơn 0,2: đường tối ưu đổi từ 9 bước sát lối xe nâng sang 11 bước tránh xa mép (đây là hành vi đúng, không phải lỗi; giải thích vì sao) |
| m10-u3 | Đường Q-learning và SARSA đặt cạnh nhau, số lần rơi lúc học, bảng Q của một ô | Python, 20 seed, ε = 0,1: Q-learning học đường 9 bước sát mép (hàng 3), rơi trung bình 87 lần/500 lượt; SARSA học đường 11 bước cách mép một hàng, rơi 42 lần; Q-learning rơi nhiều hơn ở **cả 20** seed. Tăng ε lên 0,3: 244 so với 129 lần |
| m10-u4 | Đường học PPO, entropy chính sách ở kho theo vòng, tỉ số `π_mới/π_cũ` lớn nhất | Tắt clip: chính sách nhảy quá xa sau mỗi lô (Python, 8 seed: tỉ số lớn nhất trung vị 440 so với 4 khi có clip); sau **một** lô 16 lượt, entropy ở kho rơi từ 1,33 xuống 0,57, robot gần như đã chốt hướng chỉ từ 16 lần thử |
| m10-u5 | Bảng 20 seed: số lần rơi, điểm thưởng trung bình; hiệu số và khoảng tin cậy bootstrap | (a) "Chỉ báo 1 seed": seed 17 cho thấy Q-learning hơn hẳn về điểm thưởng (−3,9 so với −10,7), seed 5 cho thấy ngược lại (SARSA −2,3, Q-learning −12,7). Chọn seed nào thì kết luận theo seed đó. (b) 20 seed, ghép cặp: hiệu điểm thưởng có khoảng tin cậy **chứa 0** (Python: [−1,69; 2,69]) → không kết luận được; hiệu số lần rơi [37; 52] → SARSA rơi ít hơn rõ ràng |

- **Điều Python cho thấy KHÔNG xảy ra (đừng hứa trên giao diện):** PPO có clip **không** chắc chắn cho điểm thưởng cao hơn bản tắt clip ở bài toán bảng nhỏ này (tắt clip với tốc độ học 0,05 vẫn học được, có lúc tốt hơn). Thứ đo được chắc chắn là chính sách đổi quá xa sau mỗi lô và entropy sụp sớm. SARSA **không** có điểm thưởng trung bình cao hơn Q-learning một cách có ý nghĩa thống kê ở 20 seed; khác biệt chắc chắn là số lần rơi.
- SARSA với `α = 0,5` sau 500 lượt: đường tham lam tới quầy ở 17/20 seed, 3 seed còn đi vòng. Chọn seed mặc định là seed mà cả hai thuật toán đều tới quầy, và khi người học chọn seed đi vòng thì hiển thị đúng là "chưa học xong đường", không giấu.
- `MODULE_10.product`: `demoId:'p-m10'`, tiêu đề, `pitch`, 3 `tryThis`, 5 `parts`. `rebuild` nhắc đúng tên bài tập: u1 (Chiến lược UCB1 & Cập nhật Hậu nghiệm Thompson Sampling); u2 (Quy hoạch động MDP: Thuật toán Value Iteration); u3 (Cập nhật On-Policy SARSA vs Off-Policy Q-Learning); u4 (Generalized Advantage Estimation (GAE) & PPO-Clip Objective); u5 (Expected Calibration Error (ECE) & Paired Bootstrap Test).

**Đã kiểm trước bằng Python** (môi trường đúng như trên):
- Value iteration `γ = 0,95`: hội tụ sau 12 vòng, `V(kho) = 6,54`, đường 9 bước dọc hàng 3. `γ = 0`: đi vòng. 3 vòng: đi vòng. `slip = 0,2`: hội tụ sau 54 vòng, `V(kho) = −7,09`, đường 11 bước, cao nhất tới hàng 2.
- Q-learning / SARSA và PPO: số liệu ở bảng trên. Bandit: số liệu ở bảng trên.
- Q-learning và SARSA với `rng` từ seed 0…19, mỗi lượt gọi `rng` theo thứ tự: chọn hành động (một lần `r()` cho ε, thêm một lần nếu khám phá). Thứ tự gọi của em khác thì số lệch, hiện tượng phải giữ.

## 4. Test và kiểm chứng

### 4.1 Test mới
- `tests/gradProduct.test.mjs`: cập nhật để kiểm **cả 11 học phần** có `product`, số `parts` bằng số bài.
- `tests/m9Product.test.mjs`:
  1. Bộ sinh: 60 nút, 116 cạnh, 13 cạnh chéo chủ đề, tất định; 80 cạnh nhiễu đều chéo chủ đề và không trùng cạnh thật.
  2. Laplacian chuẩn hóa đối xứng, trị riêng nhỏ nhất ≈ 0, mọi trị riêng trong `[0, 2]`; năng lượng Dirichlet nhãn thật < nhãn xáo; phân cụm phổ ≥ 85%.
  3. Không chuẩn hóa: độ lớn sau 4 lớp > 100 lần ban đầu; có chuẩn hóa: < 2 lần. 30 lớp tái chuẩn hóa cho độ chính xác thấp hơn 2 lớp.
  4. Đẳng biến: hoán vị nút rồi hoán vị ngược cho cùng dự đoán với bộ gộp trung bình; bộ gộp phụ thuộc thứ tự đổi ít nhất 5 dự đoán.
  5. GCN cao hơn MLP không đồ thị ít nhất 15 điểm phần trăm; trọng số attention mỗi hàng cộng bằng 1, bằng 0 ngoài hàng xóm khi có mặt nạ; trung bình trọng số cạnh chéo < trung bình cạnh cùng chủ đề.
  6. Liên kết: 17 cạnh test không có trong đồ thị dùng để tính vector; AUC trung thực > 0,7; AUC rò rỉ > AUC trung thực; AUC chỉ đặc trưng < AUC trung thực.
- `tests/m10Product.test.mjs`:
  1. Môi trường: tường giữ nguyên vị trí, rơi cho −100 và hết lượt, quầy cho +20; `slip = 0` tất định.
  2. Bandit: tham lam có regret trung bình lớn hơn Thompson ít nhất 3 lần (≥ 100 seed); UCB1 thử mỗi tuyến ít nhất một lần.
  3. Value iteration: thỏa phương trình Bellman tại điểm hội tụ (sai số < 1e-6); `γ = 0,95` cho đường 9 bước tới quầy; `γ = 0` và 3 vòng không tới quầy; `slip = 0,2` cho đường 11 bước không đi qua ô nào ở hàng 3, cột 1–6 (Python: lên hàng 2 ngay ở cột 0, xuống lại ở cột 7).
  4. TD: trên 20 seed, Q-learning rơi nhiều hơn SARSA ở trung bình và ở ít nhất 18/20 seed; đường tham lam Q-learning dài 9 hoặc 11 bước.
  5. PPO: tỉ số lớn nhất khi tắt clip > 10 lần khi có clip (trung vị nhiều seed); entropy ở kho sau vòng 1 thấp hơn khi tắt clip; ratio clip và GAE khớp tính tay trên một ví dụ nhỏ.
  6. Thí nghiệm: khoảng tin cậy hiệu số lần rơi không chứa 0; tồn tại seed mà Q-learning có điểm thưởng cao hơn SARSA và seed ngược lại.
  Ghi các con số thực tế vào báo cáo.
- Các test cũ phải đạt không cần sửa (trừ `gradProduct.test.mjs` như trên).

### 4.2 Điều kiện hoàn thành (chạy trong `ml-studio-react/`)
1. `npm test` — toàn bộ đạt.
2. `node scripts/verify_grad_exercises.mjs` — vẫn **68/68**.
3. `npx tsc -b` và `npx vite build` — không lỗi; ghi dung lượng `app.js` trước và sau.
4. `npm run dev` (mục 0.1), kiểm tra và chụp ảnh `#module-9`, `#module-10`, cùng 9 trang bài `#unit-m9-u1..u4`, `#unit-m10-u1..u5`: sản phẩm ở đầu, mỗi "thử làm hỏng" cho ra đúng hiện tượng ở các bảng trên và có câu cảnh báo, bấm được vào nút đồ thị, hoạt cảnh robot dừng được, bài tập vẫn chạy và chấm đạt bằng lời giải, khối "Đào sâu lý thuyết" đóng sẵn. Kiểm ở **800px** (đồ thị 60 nút và lưới kho phải co theo chiều rộng, chữ không chồng). `#module-1` … `#module-8`, `#module-11` vẫn như trước; dự án `gnn` và `rl` trong phòng lab không đổi. Ghi thời gian tính toán lúc tải trang (phân rã trị riêng, huấn luyện GCN, 20 seed × 2 thuật toán, PPO); nếu tổng quá khoảng 1 giây thì tính lười theo bài đang mở. Console không có lỗi mới.

## 5. Git

- **Tạo nhánh `hn6-hp9-hp10` từ `main` hiện tại ở máy.** Một commit: `Học ngược Đợt 6: phân loại bài báo từ đồ thị (HP 9) và robot giao hàng tự học (HP 10)`, kèm danh sách thay đổi.
- **Không push, không merge.** Không commit `_upstream/`, `dist/`, `node_modules/`, `graphify-out/`, báo cáo bàn giao.

## 6. Báo cáo bàn giao

Viết `08_Hoc_Nguoc_Tu_San_Pham/BAO_CAO_DOT_6.md` (không commit): nhánh và hash; output các bước ở 4.2; số liệu bộ sinh HP 9 (khớp hay lệch với 116 / 13); các con số thực tế từ test; thời gian tính toán; ảnh chụp; seed đã chốt và seed nào làm đảo hiện tượng; quyết định tự đưa ra khi đặc tả không nói rõ; những gì chưa làm được; ghi chú tổng kết cả 6 đợt (chỗ nào trong khung nên dọn sau này). Nếu đặc tả mâu thuẫn với code hiện tại thì **dừng lại và ghi vào báo cáo, không tự đoán**.
