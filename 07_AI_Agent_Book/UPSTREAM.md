# Nguồn upstream: AI Agent Book

| Mục | Giá trị |
|---|---|
| Repo | https://github.com/bojieli/ai-agent-book |
| Commit đang ghim | `b8cdc9c0470836bb1e78514baeb52d831597a6ef` |
| Ngày commit | 2026-11-29 |
| Ngày lấy về | 2026-12-01 |
| Giấy phép | Apache-2.0 (bản sao: [LICENSE-ai-agent-book](LICENSE-ai-agent-book)) |

## Lấy mã nguồn

```bash
./fetch_upstream.sh
```

Script chỉ tải những thư mục cần dùng (khoảng 27 MB thay vì 1,6 GB) vào `_upstream/`. Thư mục này nằm trong `.gitignore`, không commit lên git.

| Thư mục upstream | Dùng cho |
|---|---|
| `book-vi/` | Lý thuyết tiếng Việt, bảng thuật ngữ, đáp án câu hỏi suy ngẫm |
| `chapter1/web-search-agent` | m11-u1: vòng lặp Agent |
| `chapter2/kv-cache`, `chapter2/context-compression` | m11-u2: Context Engineering |
| `chapter3/sparse-embedding`, `dense-embedding`, `retrieval-pipeline` | m11-u3: Bộ nhớ và RAG |
| `chapter4/execution-tools` | m11-u4: Công cụ và Code as Action |
| `chapter7/elo-leaderboard` | m11-u5: Đánh giá Agent |
| `chapter8/premature-completion-dpo` | m11-u6: Hậu huấn luyện |
| `chapter9/trajectory-verifier`, `harness-safety-gate` | m11-u7: Tự tiến hóa và an toàn |

## Cập nhật lên bản mới

1. Chạy `./fetch_upstream.sh --latest`.
2. Xem thay đổi: `git -C _upstream diff b8cdc9c0 HEAD --stat -- book-vi` (khi bản cũ còn trong lịch sử tải về), hoặc so trên GitHub.
3. Sửa nội dung Học phần 11 nếu cần, rồi cập nhật `PINNED_COMMIT` trong `fetch_upstream.sh` và bảng ở trên.
