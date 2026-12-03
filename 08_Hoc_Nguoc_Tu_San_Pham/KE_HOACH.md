# Kế hoạch: chuyển Học phần 1–11 sang học ngược từ sản phẩm

> Yêu cầu gốc của người học: học trực quan, học qua dự án, không thích bắt đầu bằng khái niệm và công thức. Hiện 11 học phần (48 bài, 68 bài tập) đều đi từ lý thuyết. Chỉ phòng lab dự án (`src/projects/`) và dự án giá nhà có chế độ học ngược.

## 1. Nguyên tắc

1. **Mỗi học phần có một sản phẩm hoàn chỉnh**, chạy được ngay trên trình duyệt, offline, dữ liệu thật hoặc giả lập có hạt giống cố định. Người học **dùng sản phẩm trước**.
2. **Mỗi bài là một bộ phận của sản phẩm.** Trang bài mở ra ở chính sản phẩm đó, với bộ phận của bài được "mở nắp": em thấy nó làm gì, làm hỏng nó thì sản phẩm hỏng ra sao.
3. **Bài tập là lắp lại bộ phận vừa tháo.** Giữ nguyên 68 bài tập hiện có (đã kiểm chứng 68/68), chỉ đổi cách giới thiệu: mỗi bài tập nói rõ nó dựng lại bộ phận nào.
4. **Lý thuyết không bị xóa**, chuyển xuống tab cuối "Đào sâu lý thuyết". Chế độ 3 tầng và chế độ Cao học vẫn giữ trong tab đó.
5. **Một khung dùng chung** cho cả 11 học phần, để các đợt sau chỉ việc thêm sản phẩm, không sửa giao diện.

## 2. Khung chung (làm ở Đợt 1)

- Kiểu dữ liệu mới `GradProduct` gắn vào `GradModule.product`: tên, lời giới thiệu, 3 việc "thử ngay", và danh sách bộ phận — **mỗi bài đúng một bộ phận, theo thứ tự tháo**.
- Mỗi sản phẩm là một component React nhận `focus` (id bài): không có `focus` thì là sản phẩm hoàn chỉnh; có `focus` thì mở nắp bộ phận của bài đó.
- **Trang học phần:** sản phẩm chạy được lên đầu → "Tháo từng lớp" (danh sách bài, đánh số theo lớp) → chuẩn đầu ra và nguồn xuống cuối.
- **Trang bài:** thứ tự tab mới, mặc định mở tab đầu:
  1. *Bộ phận trong sản phẩm* (sản phẩm với `focus`, kèm "Bộ phận này làm gì" và "Thử làm hỏng nó")
  2. *Lắp lại bộ phận* (bài tập Python)
  3. *Mô phỏng*
  4. *Đào sâu lý thuyết* (toàn bộ nội dung hiện có)
- Học phần chưa có sản phẩm giữ nguyên giao diện cũ, nên có thể làm cuốn chiếu.

## 3. Sản phẩm cho từng học phần

| HP | Sản phẩm | Dữ liệu | Bộ phận ↔ bài |
|---|---|---|---|
| 11 | **Trợ lý chăm sóc khách hàng** của một shop online | hội thoại kịch bản, LLM giả lập | u1 vòng lặp · u2 ngữ cảnh · u3 tra cứu chính sách · u4 công cụ · u5 đo độ ổn định · u6 học từ nhật ký · u7 bộ chấm và cổng an toàn |
| 1 | **Ứng dụng định giá nhà có khoảng tin cậy** | UCI Real Estate (đã có) | u1 biến căn nhà thành vector · u2 ước lượng độ nhiễu giá · u3 độ phức tạp mô hình vs sai số · u4 chia dữ liệu và kiểm tra tổng quát |
| 2 | **Bảng dự báo bán hàng**: doanh thu, xác suất khách mua, số đơn mỗi ngày | giả lập, hạt giống cố định | u1 đường dự báo doanh thu · u2 chống học vẹt khi nhiều đặc trưng · u3 xác suất mua · u4 đếm số đơn (Poisson) |
| 3 | **Máy huấn luyện mô hình** chọn được bộ tối ưu | dữ liệu giá nhà | u1 hình dạng mặt lỗi · u2 bước đi gradient · u3 Adam/momentum · u4 bước Newton |
| 4 | **Hệ thống sàng lọc khối u** | Breast Cancer Wisconsin (đã có ở dự án tumor) | u1 mô hình sinh vs phân biệt · u2 lề an toàn SVM · u3 kernel cho ranh giới cong |
| 5 | **Hệ thống duyệt khoản vay** | giả lập | u1 khách giống nhất (KNN) · u2 cây quyết định · u3 rừng ngẫu nhiên · u4 boosting |
| 6 | **Phân khúc khách hàng và phát hiện bất thường** | 90 khách giả lập (đã có ở dự án customers) | u1 chia nhóm · u2 mật độ và điểm lạ · u3 EM · u4 nhìn nhiều chiều bằng PCA |
| 7 | **App đọc chữ số viết tay** | UCI Digits 8×8 (đã có) | u1 lọc ảnh · u2 mạng MLP và lan truyền ngược · u3 khởi tạo, BatchNorm, Dropout · u4 tích chập |
| 8 | **Trợ lý hỏi đáp tài liệu tiếng Việt** | tài liệu khóa học tự soạn | u1 embedding · u2 RNN · u3 attention · u4 Transformer · u5 RAG |
| 9 | **Phân loại bài báo / gợi ý từ đồ thị trích dẫn** | đồ thị trích dẫn 60 bài, 3 chủ đề, sinh theo hạt giống (14 bài của dự án gnn quá ít để chấm dự đoán liên kết; đổi ở Đợt 6) | u1 Laplacian · u2 truyền thông điệp · u3 GCN/GAT · u4 đánh giá |
| 10 | **Robot giao hàng tự học đường** | môi trường lưới, hạt giống cố định | u1 chọn chiến lược thử/khai thác · u2 Bellman · u3 Q-learning · u4 PPO · u5 thí nghiệm và ablation |

Các sản phẩm dùng lại dữ liệu và logic đã có trong `src/projects/` khi được.

## 4. Lộ trình

| Đợt | Việc | Người làm |
|---|---|---|
| 1 | Khung chung + sản phẩm HP 11 (thí điểm) | Antigravity, Claude Code review |
| 2 | HP 1 và HP 2 | như trên |
| 3 | HP 3 và HP 4 | như trên |
| 4 | HP 5 và HP 6 | như trên |
| 5 | HP 7 và HP 8 | như trên |
| 6 | HP 9 và HP 10 | như trên |

Mỗi đợt có đặc tả riêng (`GIAO_VIEC_DOT_N.md`), viết sau khi review đợt trước để mang bài học sang đợt sau. Mỗi đợt: một nhánh, test xanh, 68/68 bài tập vẫn đạt, kiểm tra trên trình duyệt, báo cáo bàn giao.

## 5. Điều kiện chung của mọi đợt

- Không đổi `id`, chữ ký hàm, `setup`/`solution`/`test` của bài tập cũ.
- Không thêm thư viện; sản phẩm viết bằng TypeScript chạy trong trình duyệt.
- Mọi con số hiển thị trong sản phẩm phải tính từ dữ liệu, không ghi cứng.
- Test tự động kiểm: học phần có sản phẩm thì số bộ phận bằng số bài, đúng thứ tự, mỗi bài một bộ phận.
