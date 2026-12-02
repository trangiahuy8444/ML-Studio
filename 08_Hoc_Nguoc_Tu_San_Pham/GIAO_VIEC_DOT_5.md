# Giao việc Đợt 5 — Sản phẩm cho Học phần 7 và Học phần 8 (cho Antigravity)

> Đọc `08_Hoc_Nguoc_Tu_San_Pham/KE_HOACH.md`, `GIAO_VIEC_DOT_4.md` và `BAO_CAO_DOT_4.md`. Khung và sản phẩm HP 1–6, HP 11 đã có trên `main`. Đợt này **chỉ thêm sản phẩm HP 7 và HP 8**, dùng đúng khung và các class `product-` dùng chung. Không sửa khung, trừ khi ghi rõ lý do trong báo cáo.

## 0. Bài học từ Đợt 1–4 (bắt buộc áp dụng)

1. Mọi mục 0 của các đặc tả trước vẫn áp dụng: lưới co giãn, kiểm ở **800px** trên trang **có nội dung**, nhãn bọc `<span>`, class `product-`, logic thuần tất định theo `seed`, import tĩnh, mỗi "thử làm hỏng" có **một câu cảnh báo bằng lời** với con số tính từ engine, chốt seed và ghi seed nào làm đảo hiện tượng, vòng lặp có điều kiện dừng chịu được sai số làm tròn.
2. **Dev server:** chạy `npm run dev` và mở đúng địa chỉ nó in ra (`http://127.0.0.1:5173/`; `localhost` có thể không vào được vì server chỉ nghe trên `127.0.0.1`). Tắt server khi xong.
3. **Huấn luyện trong trình duyệt phải nhanh và tất định:** MLP và CNN nhỏ trên 300 ảnh 8×8 phải huấn luyện xong dưới khoảng 1 giây; nếu chậm hơn, huấn luyện sẵn khi tải trang (hoặc lưu trọng số tính sẵn bằng engine vào một file `.ts`, kèm test kiểm trọng số đó tái tạo được từ engine). Ghi thời gian vào báo cáo.
4. **Nói thật về giới hạn.** Sản phẩm HP 8 là mô hình thu nhỏ chạy trong trình duyệt, không phải một LLM thật. Giao diện ghi rõ điều đó ở chỗ dễ thấy, và không được hiển thị câu trả lời "bịa" như thể đúng.

## 1. Phạm vi

**Làm:** sản phẩm HP 7 và HP 8, gắn `product` vào `MODULE_7` và `MODULE_8`, thêm `'p-m7' | 'p-m8'` vào `GradProductDemoId`, test.

**Không làm:** sản phẩm HP 9–10; sửa lý thuyết, mô phỏng, bài tập hiện có (không đổi `id`, `setup`, `starter`, `solution`, `test`); sửa `src/projects/DigitsProject.tsx`; thêm thư viện; push.

## 2. Sản phẩm HP 7: "App đọc chữ số viết tay"

Ý tưởng: người học **tự vẽ một chữ số** bằng chuột hoặc ngón tay, app đọc ra số đó kèm xác suất cho 10 chữ số, và cho xem ảnh đi qua từng tầng của mạng.

**Dữ liệu:** `src/track-py/data/digits.json` (400 ảnh 8×8 thật, UCI Optical Recognition of Handwritten Digits, giá trị 0–16; trường `samples.pixels`, `samples.label`). Chia 300 train / 100 test theo `seed`. Chuẩn hóa về `[0, 1]` (chia 16).

**Engine** `src/curriculum/products/m7/digitEngine.ts` (thuần), gồm ít nhất:
- tiền xử lý: thu nét vẽ từ khung vẽ lớn (ví dụ 32×32) về 8×8 bằng lấy trung bình ô; tùy chọn "giấy xám" (nền sáng thêm `bg`: `x' = x·(1−bg) + bg`); kéo giãn tương phản và cân bằng histogram (CDF); tích chập 2D "valid" với các bộ lọc cạnh dọc, cạnh ngang, làm mờ;
- MLP 64 → 32 (ReLU) → 10 (softmax), lan truyền ngược viết tay, kiểm tra gradient bằng sai phân hữu hạn; tùy chọn khởi tạo He / toàn số 0 / rất lớn (σ = 5); Dropout (train và eval khác nhau), BatchNorm (train dùng thống kê lô, eval dùng trung bình trượt EMA);
- CNN nhỏ: 8 bộ lọc 3×3 → ReLU → MaxPool 2×2 → dense 10; vùng tiếp nhận (receptive field) theo tầng;
- dịch ảnh `dx`, `dy` pixel để thử độ bền.

**Giao diện** `ProductM7.tsx`:
- **Không có `focus`:** khung vẽ (có nút xóa và vài chữ số mẫu lấy từ tập test để bấm thử) → chữ số đọc được, thanh xác suất 10 chữ số của MLP và CNN đặt cạnh nhau, ảnh 8×8 sau tiền xử lý, độ chính xác test của mỗi mạng.
- **Theo `focus`:**

| focus | Mở nắp gì | Thử làm hỏng |
|---|---|---|
| m7-u1 | Ảnh vẽ → ảnh 8×8 → histogram trước/sau cân bằng → bản đồ cạnh sau tích chập | Bật "giấy xám" (`bg = 0,6`) và tắt tiền xử lý: độ chính xác test tụt (Python: 100% → 80%); bật cân bằng histogram: hồi phục. Chọn bộ lọc làm mờ cho ảnh sạch: nét mảnh bị xóa, độ chính xác giảm |
| m7-u2 | Kích hoạt 32 nơ-ron ẩn cho ảnh đang vẽ; đường loss khi huấn luyện; bảng kiểm tra gradient (giải tích so với sai phân hữu hạn) | Bật "lỗi lan truyền ngược" (quên nhân đạo hàm ReLU): sai số tương đối của kiểm tra gradient vọt từ cỡ 1e-7 lên cỡ 1e-1 trở lên, cho thấy mạng đang học bằng gradient sai |
| m7-u3 | So 3 cách khởi tạo; Dropout và BatchNorm ở chế độ train/eval | Khởi tạo toàn 0: mọi nơ-ron ẩn giống hệt nhau và không học được (Python: train 13%). Khởi tạo σ = 5: train ~100% nhưng test tụt (Python: 78%). Để Dropout bật lúc dự đoán: cùng một ảnh cho kết quả khác nhau mỗi lần bấm. BatchNorm dùng thống kê của "lô" 1 ảnh lúc dự đoán: đầu ra thành hằng số |
| m7-u4 | Bản đồ đặc trưng của 8 bộ lọc, MaxPool, vùng tiếp nhận; so MLP với CNN khi dịch ảnh | Dịch ảnh 1 pixel: MLP tụt mạnh hơn CNN (Python: MLP 44%, CNN 64% khi dịch ngang 1 pixel; dịch 2 pixel thì cả hai đều tụt, nói rõ điều này trên giao diện) |

- `MODULE_7.product`: `demoId:'p-m7'`, tiêu đề, `pitch`, 3 `tryThis`, 4 `parts`. `rebuild` nhắc đúng tên bài tập: u1 (2D Valid Cross-Correlation & Cân bằng Histogram (CDF)); u2 (Vectorized 2-Layer ReLU MLP & Finite-Difference Check; Xây dựng Scalar Autograd Engine (DAG + Topological Sort)); u3 (Batch Normalization: Chế độ Train (EMA) vs Eval); u4 (Tính Receptive Field (Conv/Stride/Dilation) & MaxPool2D).

**Đã kiểm trước bằng Python** (400 ảnh, chia ngẫu nhiên 300/100, MLP 64-32-10 ReLU, softmax, GD toàn lô 300 bước, tốc độ học 0,5; CNN 8 bộ lọc 3×3 + MaxPool 2 + dense, 400 bước, tốc độ học 0,3):
- MLP khởi tạo He: train 100%, test 100%. Khởi tạo toàn 0: train 13%, test 7%. Khởi tạo σ = 5: train 99,7%, test 78%. (Softmax tuyến tính không lớp ẩn cũng đạt 99% ở bộ 400 ảnh này, nên đừng dùng "bỏ lớp ẩn" làm thử làm hỏng.)
- Dịch ảnh test: MLP dịch ngang 1 pixel 44%, dịch dọc 1 pixel 35%, dịch 2 pixel 15%. CNN: 64%, 58%, 12%.
- Giấy xám `bg` = 0,2 / 0,4 / 0,6: MLP không tiền xử lý 99% / 97% / 80%; kéo giãn tương phản hoặc cân bằng histogram: 99–100% ở cả ba mức.
- Ảnh sạch thêm nhiễu Gaussian σ = 0,15: không lọc 97%; lọc làm mờ 3×3: 76% (làm mờ xóa nét mảnh).
- Dropout 0,3 để bật lúc dự đoán, chạy 20 lần: 50% ảnh test đổi nhãn ít nhất một lần; độ chính xác trung bình 93,4% so với 99% ở chế độ eval.
- Mức độ khó: bộ 400 ảnh này dễ, nhiều cấu hình đạt 100% trên 100 ảnh test. Đó là dữ liệu thật; đừng thêm nhiễu giả tạo để làm số xấu đi.

## 3. Sản phẩm HP 8: "Trợ lý hỏi đáp tài liệu khóa học"

Ý tưởng: người học gõ câu hỏi tiếng Việt về khóa học, trợ lý **tìm đoạn tài liệu liên quan** và **trích câu trả lời** kèm nguồn. Mỗi bài mở nắp một bộ phận: từ nhúng, bộ mã hóa câu hỏi, attention đánh dấu chỗ trả lời, khối Transformer, và vòng RAG.

**Dữ liệu (tự soạn):** `src/curriculum/products/m8/courseDocs.ts`:
- khoảng 30–40 đoạn tài liệu tiếng Việt ngắn (2–4 câu mỗi đoạn), mỗi đoạn có `id`, tiêu đề, học phần nguồn (HP 1–11), viết lại bằng lời của em từ nội dung các học phần (không chép nguyên văn sách);
- khoảng 15 câu hỏi mẫu, mỗi câu có `id` đoạn đúng, dùng để chấm truy hồi (recall@k) và làm nút "hỏi thử";
- tách từ đơn giản: chữ thường, bỏ dấu câu, giữ dấu tiếng Việt; được phép ghép sẵn một danh sách từ ghép thường gặp (ví dụ "học máy", "mô hình", "dữ liệu") thành một token.

**Engine** `src/curriculum/products/m8/assistantEngine.ts` (thuần), gồm ít nhất:
- **u1 Từ nhúng:** huấn luyện Skip-gram Negative Sampling trên chính kho tài liệu (cửa sổ, số mẫu âm `k`, số chiều chỉnh được, theo `seed`); từ gần nghĩa theo cosine; dùng để **mở rộng truy vấn** (thêm vài từ gần nhất của từ khóa vào câu hỏi) trước khi tìm;
- **u2 Bộ mã hóa câu hỏi:** RNN tanh và LSTM một tầng với trọng số khởi tạo cố định theo `seed` (không cần huấn luyện), tính "mức ảnh hưởng" của từng từ trong câu hỏi lên trạng thái cuối bằng chuẩn của Jacobian `∂h_T/∂x_t` (hoặc `∂h_T/∂h_t`);
- **u3 Attention cộng (Bahdanau):** trọng số căn chỉnh giữa từ câu hỏi và từ trong đoạn được tìm thấy, dùng để tô sáng câu trả lời; tùy chọn thay bằng trọng số đều;
- **u4 Khối Transformer:** scaled dot-product attention, mặt nạ nhân quả, mã hóa vị trí hình sin, LayerNorm; tùy chọn bỏ `√d`, bỏ mã hóa vị trí, bỏ mặt nạ;
- **u5 RAG:** truy hồi cosine top-`k` trên vector TF-IDF của đoạn (có hoặc không mở rộng truy vấn từ u1), recall@`k` trên 15 câu hỏi mẫu; chọn câu trả lời là câu có điểm cao nhất trong các đoạn tìm được; một "bộ sinh" nhỏ chọn từ/câu theo softmax có nhiệt độ và top-`k`, tất định theo `seed`.

**Giao diện** `ProductM8.tsx`:
- **Không có `focus`:** ô câu hỏi + các nút câu hỏi mẫu → câu trả lời trích từ tài liệu (tô sáng phần được attention chú ý), nguồn (tiêu đề đoạn, học phần), top-3 đoạn kèm điểm cosine. Khi không đoạn nào đủ điểm, trả lời rõ "không tìm thấy trong tài liệu" thay vì bịa. Dòng ghi chú cố định: đây là mô hình thu nhỏ chạy trên trình duyệt, chỉ biết những gì có trong kho tài liệu.
- **Theo `focus`:**

| focus | Mở nắp gì | Thử làm hỏng |
|---|---|---|
| m8-u1 | Bản đồ 2D (PCA) các từ nhúng, 5 từ gần nghĩa nhất của một từ chọn được, từ được thêm vào truy vấn | Đặt số mẫu âm `k = 0`: mọi vector dồn về cùng một hướng (Python: cosine trung bình giữa các từ ≈ 0,97 so với ≈ 0,21 khi `k = 5`), "từ gần nghĩa" thành ngẫu nhiên và mở rộng truy vấn làm truy hồi kém đi |
| m8-u2 | Thanh "mức ảnh hưởng" của từng từ trong câu hỏi lên trạng thái cuối, RNN so với LSTM | Câu hỏi dài với từ khóa ở đầu câu: RNN gần như "quên" từ đầu (Python: chuẩn Jacobian sau 20 bước ≈ 6·10⁻⁶, sau 40 bước ≈ 5·10⁻¹²), LSTM với cổng quên ≈ 0,97 vẫn giữ (≈ 0,54 và 0,30) |
| m8-u3 | Bản đồ nhiệt căn chỉnh giữa câu hỏi và đoạn tìm được; câu được chọn làm câu trả lời | Thay attention bằng trọng số đều: tô sáng trải khắp đoạn, không còn chỉ ra từ khóa (entropy trọng số đạt cực đại); hiển thị câu trả lời có thể đổi |
| m8-u4 | Ma trận attention của khối Transformer trên câu hỏi, mặt nạ nhân quả, mã hóa vị trí | Bỏ `√d` với `d = 256`: attention thành một-nóng (Python: trọng số lớn nhất = 1,0, entropy = 0; có chia `√d`: 0,51 và 1,58). Bỏ mã hóa vị trí: hai câu chỉ đảo thứ tự từ ("chó cắn người" và "người cắn chó") cho cùng một biểu diễn (sau khi gộp trung bình). Bỏ mặt nạ: vị trí đầu "nhìn thấy" từ phía sau |
| m8-u5 | Bảng recall@1, @3, @5 trên 15 câu hỏi mẫu; điểm cosine của các đoạn; bộ sinh với nhiệt độ | Đặt `k = 0` (không truy hồi): trợ lý không có căn cứ, phải trả lời "không biết" (không được bịa). Nhiệt độ rất cao: bộ sinh ra chuỗi từ vô nghĩa; nhiệt độ rất thấp: luôn chọn cùng một từ |

- `MODULE_8.product`: `demoId:'p-m8'`, tiêu đề, `pitch`, 3 `tryThis`, 5 `parts`. `rebuild` nhắc đúng tên bài tập: u1 (Hàm mục tiêu Skip-gram Negative Sampling (SGNS) & Gradients); u2 (Cài đặt 1 bước LSTM Cell & Kiểm chứng Constant Error Carousel); u3 (Cài đặt Bahdanau Additive Attention); u4 (Scaled Dot-Product Attention & Causal Mask; Sinusoidal Positional Encoding & Layer Normalization); u5 (RAG Cosine Top-k Retrieval & Temperature Top-k Decoding).

**Đã kiểm trước bằng Python** (cơ chế, không phải trên kho tài liệu của em; số của em sẽ khác, hiện tượng phải giữ):
- SGNS 50 từ, 16 chiều, 3000 cặp ngẫu nhiên, 30 vòng: `k = 0` → cosine trung bình giữa các cặp từ 0,970; `k = 5` → 0,215.
- RNN tanh 16 chiều, `W_h` ngẫu nhiên co về 0,9: chuẩn `∂h_T/∂h_0` sau 5 / 10 / 20 / 40 bước = 0,18 / 7·10⁻³ / 6·10⁻⁶ / 5·10⁻¹²; LSTM với cổng quên 0,97: 0,86 / 0,74 / 0,54 / 0,30.
- Softmax attention 8 khóa ngẫu nhiên: `d = 16` không chia `√d` → trọng số lớn nhất 0,72; có chia 0,33. `d = 64`: 0,86 so với 0,23. `d = 256`: 1,00 (entropy 0) so với 0,51.
- Hãy viết kho tài liệu sao cho truy hồi TF-IDF đạt recall@3 ≥ 0,8 trên 15 câu hỏi mẫu; ghi recall thực tế và các câu hỏi bị trượt vào báo cáo.

## 4. Test và kiểm chứng

### 4.1 Test mới
- `tests/gradProduct.test.mjs`: cập nhật để kiểm HP 1–8 và HP 11 có `product`, HP 9–10 chưa có.
- `tests/m7Product.test.mjs`:
  1. Chia theo `seed`: tất định, rời nhau, 300/100. Thu nhỏ 32×32 → 8×8 giữ tổng cường độ (sai số nhỏ).
  2. Tích chập valid 8×8 với lọc 3×3 cho ảnh 6×6, khớp tính tay trên một ảnh nhỏ; cân bằng histogram cho giá trị trong `[0, 1]` và không giảm theo cường độ gốc.
  3. Giấy xám `bg = 0,6`: MLP không tiền xử lý có độ chính xác test thấp hơn ít nhất 10 điểm phần trăm so với có cân bằng histogram.
  4. Kiểm tra gradient: sai số tương đối < 1e-5 với lan truyền ngược đúng; > 1e-2 khi bật "lỗi lan truyền ngược".
  5. Khởi tạo toàn 0: mọi cột trọng số lớp ẩn giống nhau sau huấn luyện và train < 30%; σ = 5: test thấp hơn He ít nhất 10 điểm phần trăm. Dropout ở chế độ eval tất định; ở chế độ train đổi kết quả giữa các lần (với `seed` khác). BatchNorm eval dùng EMA; dùng thống kê lô 1 ảnh cho đầu ra hằng số.
  6. Vùng tiếp nhận tính đúng cho một dãy conv/pool cho trước; dịch 1 pixel: độ chính xác CNN cao hơn MLP.
- `tests/m8Product.test.mjs`:
  1. Kho tài liệu: 30–40 đoạn, 15 câu hỏi mẫu, mỗi câu trỏ tới một đoạn tồn tại; tách từ tất định.
  2. SGNS: gradient giải tích khớp sai phân hữu hạn; `k = 0` cho cosine trung bình > 0,8, `k = 5` cho < 0,5.
  3. RNN: mức ảnh hưởng của từ đầu giảm theo độ dài câu và nhỏ hơn 1e-3 ở 20 bước; LSTM lớn hơn RNN ở mọi độ dài ≥ 10.
  4. Bahdanau: trọng số cộng lại bằng 1; trọng số đều có entropy = `log(n)`.
  5. Transformer: trọng số mỗi hàng cộng bằng 1; mặt nạ nhân quả cho trọng số bằng 0 ở vị trí tương lai; bỏ `√d` với `d = 256` cho trọng số lớn nhất > 0,95; bỏ mã hóa vị trí thì hai câu đảo thứ tự cho cùng biểu diễn gộp trung bình, có mã hóa vị trí thì khác.
  6. RAG: recall@3 ≥ 0,8; recall@k không giảm theo `k`; `k = 0` cho câu trả lời "không tìm thấy"; nhiệt độ → 0 cho lựa chọn tất định bằng argmax.
  Ghi các con số thực tế vào báo cáo.
- Các test cũ phải đạt không cần sửa (trừ `gradProduct.test.mjs` như trên).

### 4.2 Điều kiện hoàn thành (chạy trong `ml-studio-react/`)
1. `npm test` — toàn bộ đạt.
2. `node scripts/verify_grad_exercises.mjs` — vẫn **68/68**.
3. `npx tsc -b` và `npx vite build` — không lỗi; ghi dung lượng `app.js` trước và sau.
4. `npm run dev` (xem mục 0.2), kiểm tra và chụp ảnh `#module-7`, `#module-8`, cùng 9 trang bài `#unit-m7-u1..u4`, `#unit-m8-u1..u5`: sản phẩm ở đầu, mỗi "thử làm hỏng" cho ra đúng hiện tượng ở các bảng trên và có câu cảnh báo, khung vẽ dùng được bằng chuột (và không cuộn trang khi vẽ bằng cảm ứng), bài tập vẫn chạy và chấm đạt bằng lời giải, khối "Đào sâu lý thuyết" đóng sẵn. Kiểm ở **800px**. `#module-1` … `#module-6`, `#module-11` vẫn như trước, `#module-9` giữ giao diện cũ, dự án `digits` trong phòng lab không đổi. Console không có lỗi mới.

## 5. Git

- **Tạo nhánh `hn5-hp7-hp8` từ `main` hiện tại ở máy.** Một commit: `Học ngược Đợt 5: đọc chữ số viết tay (HP 7) và trợ lý hỏi đáp tài liệu (HP 8)`, kèm danh sách thay đổi.
- **Không push, không merge.** Không commit `_upstream/`, `dist/`, `node_modules/`, `graphify-out/`, báo cáo bàn giao.

## 6. Báo cáo bàn giao

Viết `08_Hoc_Nguoc_Tu_San_Pham/BAO_CAO_DOT_5.md` (không commit): nhánh và hash; output các bước ở 4.2; các con số thực tế từ test; thời gian huấn luyện trong trình duyệt; recall thực tế và câu hỏi bị trượt; ảnh chụp; seed đã chốt và seed nào làm đảo hiện tượng; quyết định tự đưa ra khi đặc tả không nói rõ; những gì chưa làm được; ghi chú cho đợt sau. Nếu đặc tả mâu thuẫn với code hiện tại thì **dừng lại và ghi vào báo cáo, không tự đoán**.
