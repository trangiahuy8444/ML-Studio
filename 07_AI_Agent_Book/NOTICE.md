# NOTICE: ghi công và sửa đổi

Học phần 11 ("AI Agent: Thiết kế và Kỹ thuật") của ML Studio dựa trên:

> Lý Bác Kiệt (李博杰), *深入理解 AI Agent：设计原理与工程实践* (AI Agent Book), cùng bản dịch tiếng Việt và mã thí nghiệm đi kèm.
> https://github.com/bojieli/ai-agent-book. Giấy phép Apache License 2.0.

Toàn văn giấy phép: [LICENSE-ai-agent-book](LICENSE-ai-agent-book).

## Những gì đã sửa đổi

- Nội dung lý thuyết được **viết lại và cô đọng** từ `book-vi/` cho khớp cấu trúc 4 tầng của ML Studio. Đây không phải bản sao nguyên văn.
- Bài tập là **chuyển thể** từ các thí nghiệm của sách: bỏ phụ thuộc vào API mô hình thật, thay bằng LLM giả lập để chạy offline trên Pyodide.
- Dự án `trajectory` ("Chấm hội thoại chăm sóc khách hàng" trong `ml-studio-react/src/projects/`) chuyển thể **Thí nghiệm 9-1** (`chapter9/trajectory-verifier/`), chạy offline bằng TypeScript với bộ dữ liệu 7 hội thoại tiếng Việt tự soạn.
- Ảnh từ `book-vi/images/` (nếu dùng) giữ nguyên và ghi nguồn ngay tại chỗ dùng.

Mỗi bài trong Học phần 11 ghi chương nguồn của sách trong mục `references`.
