# Dự án 1 — Mô hình tuyến tính: Máy ước tính chi phí y tế

**Dùng sản phẩm trước:** mở `san_pham.html` (hoặc bản trực tuyến riêng tư: https://claude.ai/artifact/XWY6tUDnoaXcSdbz5V2wFa). Nhập hồ sơ một người, máy đoán chi phí y tế một năm và cho thấy con số được cộng từ những phần nào.

## Dữ liệu

`data/insurance.csv`: Medical Cost Personal Dataset, 1.338 hồ sơ ở Mỹ (tuổi, giới tính, BMI, số con, hút thuốc, vùng → chi phí USD/năm). Nguồn: sách *Machine Learning with R* (Brett Lantz), kho https://github.com/stedy/Machine-Learning-with-R-datasets. Tải ngày 2026-12-02, SHA-256 `505c1cbc…68281`.

## Kết quả (chia 80% học / 20% chấm, seed 42)

| Bộ não | Sai số trung bình trên 268 người chưa thấy | R² |
|---|---|---|
| Không học gì (đoán bằng mức trung bình) | $8.322 | — |
| Bản đơn giản (7 đặc trưng gốc) | $3.955 | 0,756 |
| **Sản phẩm** (+ hút thuốc × béo phì, tuổi²) | **$2.260** | **0,882** |

Hệ số khớp scikit-learn tới sai số 1e-10.

## Chạy lại

```bash
python3 train.py          # huấn luyện, in hệ số và độ đo, ghi model.json
python3 build_product.py  # ghép model.json vào san_pham.html
```

## Tháo ngược (thứ tự gợi ý)

1. **Con số là một phép cộng.** Trong sản phẩm, kéo từng thanh trượt và xem chỉ một thanh đóng góp thay đổi.
2. **Mỗi phần = hệ số × giá trị.** Mở `model.json`, tìm `coef`; đối chiếu với các thanh trong sản phẩm.
3. **Hệ số đến từ đâu.** Đọc `fit_least_squares` trong `train.py`: tìm bộ hệ số làm tổng bình phương sai số nhỏ nhất.
4. **Chấm điểm thật.** Đọc phần chia train/test trong `main()`; trên sản phẩm, chuyển sang "Không học gì" để thấy mốc so sánh.
5. **Đặc trưng tự tạo.** Chuyển sang "Bản đơn giản" và nhìn các chấm cam lệch khỏi đường chéo; đọc hàm `features` để thấy hai đặc trưng mới.

Gợi ý tự làm sau đó: thêm đặc trưng "BMI × hút thuốc" (liên tục thay vì ngưỡng 30), chạy lại `train.py` và so sai số.
