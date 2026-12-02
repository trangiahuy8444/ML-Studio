# Báo cáo Bàn giao Đợt 5–6 — Dự án `trajectory` và Cập nhật tài liệu

## 1. Thông tin Git

- **Nhánh:** `dot5-trajectory` (tạo từ `main` tại commit `99d1c6a648b840eef83b062562973914bb80bcab`)
- **Commit 1 (Đợt 5):**
  - Hash: `de6ebfe` (`de6ebfe8cc5b0ac79c5f7ec0e7afb293a2f9791d`)
  - Thông điệp: `Dự án trajectory: chấm hội thoại chăm sóc khách hàng (Đợt 5)`
  - Các tệp trong commit (9 tệp):
    - `ml-studio-react/src/projects/ids.ts`
    - `ml-studio-react/src/projects/chapters.ts`
    - `ml-studio-react/src/projects/pages.tsx`
    - `ml-studio-react/src/projects/TrajectoryProject.tsx`
    - `ml-studio-react/src/projects/trajectoryData.ts`
    - `ml-studio-react/src/projects/trajectoryVerifier.ts`
    - `ml-studio-react/src/projects/projects.css`
    - `ml-studio-react/src/components/Home.tsx` *(ngoài danh sách dự kiến ở mục 8 — xem mục 5 về lý do)*
    - `ml-studio-react/tests/trajectoryProject.test.mjs`
- **Commit 2 (Đợt 6):**
  - Hash: `92e0aab` (`92e0aabb6a2f4ad4f82b7208ac323f4e8e42addf`)
  - Thông điệp: `Cập nhật tài liệu cho Học phần 11 và dự án trajectory (Đợt 6)`
  - Các tệp trong commit (2 tệp):
    - `README.md`
    - `07_AI_Agent_Book/NOTICE.md`
- **Trạng thái:** Chưa push, chưa merge. Không commit `_upstream/`, `dist/`, `node_modules/`, `graphify-out/`, và tệp báo cáo `07_AI_Agent_Book/BAO_CAO_DOT_5.md` (giữ untracked theo đúng mục 8–9).

---

## 2. Mâu thuẫn phát hiện giữa đặc tả và repo hiện tại

- **`README_Tong_Hop_Tai_Lieu.md` bị chặn bởi `.gitignore` (dòng 37):**
  - Mục 6 và mục 8 của `GIAO_VIEC_DOT_5.md` nêu đưa `README_Tong_Hop_Tai_Lieu.md` vào Commit 2 (Đợt 6).
  - Trên repo hiện tại, dòng 37 của `.gitignore` (dưới nhóm `# Tài liệu học tập & tệp ngoài repo trên Google Drive`) đang ignore `README_Tong_Hop_Tai_Lieu.md`, và tệp này **chưa từng được track** trong lịch sử Git (`git ls-files README_Tong_Hop_Tai_Lieu.md` trả rỗng). Nội dung hiện tại của tệp cũng chứa các đường dẫn tuyệt đối cục bộ trên Google Drive (`file:///Users/huytran/Library/CloudStorage/GoogleDrive-trangiahuy8444@gmail.com/...`).
  - **Cách xử lý (không tự đoán / không phá `.gitignore`):** Đã cập nhật nội dung `README_Tong_Hop_Tai_Lieu.md` trên đĩa cục bộ (thêm mục `07_AI_Agent_Book` mô tả `fetch_upstream.sh`, `UPSTREAM.md`, `NOTICE.md`, `LICENSE-ai-agent-book`, các tệp `GIAO_VIEC_*`/`BAO_CAO_*` và ghi chú `_upstream/`), nhưng **không** sửa `.gitignore` và **không** dùng `git add -f`. Vì vậy Commit 2 chỉ gồm `README.md` và `07_AI_Agent_Book/NOTICE.md`, chờ Claude Code / người dùng quyết định khi review.

---

## 3. Kết quả 4 bước kiểm chứng (Mục 7.2)

### 3.1 `npm test` (từ `ml-studio-react/`)
Chạy sau lần chỉnh sửa code cuối cùng (trước Commit 1):

```text
ℹ tests 77
ℹ suites 0
ℹ pass 77
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 326.9885
```

- Toàn bộ **73** bài test cũ (bao gồm 3 test trong `tests/projects.test.mjs`, không cần sửa) và **4** bài test mới trong `tests/trajectoryProject.test.mjs` đều đạt (`77/77`).

### 3.2 `node scripts/verify_grad_exercises.mjs` (từ `ml-studio-react/`)
Chạy sau lần chỉnh sửa code cuối cùng:

```text
Tổng kết: 68/68 bài tập đạt chuẩn.
```

- Toàn bộ `M1`–`M11` (`m1-u1` đến `m11-u7`) đều đạt `PASS`, giữ nguyên **68/68**.

### 3.3 `npx tsc -b` và `npx vite build` (từ `ml-studio-react/`)
Chạy sau lần chỉnh sửa code cuối cùng:

```text
vite v8.3.5 building client environment for production...
✓ 1995 modules transformed.
dist/index.html                                  0.69 kB │ gzip:   0.38 kB
dist/assets/app.js                           3,210.99 kB │ gzip: 838.83 kB
✓ built in 844ms
```

- `npx tsc -b`: thoát mã `0`, không lỗi TypeScript.
- `npx vite build`: `✓ 1995 modules transformed`, `✓ built in 844ms`, không lỗi.

### 3.4 Kiểm chứng trình duyệt thật & Ảnh chụp
- Lưu ý cổng dev server: cổng `5173` đang được một tiến trình khác chiếm dụng trước khi bắt đầu (`Error: Port 5173 is already in use`), nên đã khởi chạy Vite dev server cục bộ từ `ml-studio-react/` trên cổng `5174` (`http://127.0.0.1:5174/`) để kiểm chứng đúng mã nguồn mới của nhánh `dot5-trajectory`, rồi tắt tiến trình sau khi hoàn tất.
- **Console trình duyệt:** `0` console error, `0` uncaught exception trên tất cả các trang đã kiểm tra (`#projects`, `#phase-6`, `#proj-trajectory`, `#home`, `#overview`).
- **Kết quả quan sát và ảnh chụp (8 ảnh):**
  1. `#projects` (đầu trang: `Phòng lab dự án · 0 / 9 hoàn thành`): [`dot5_projects_top.png`](file:///Users/huytran/.gemini/antigravity/brain/3e192b1c-06ff-4ca0-9072-61117226e86b/screenshots/dot5_projects_top.png)
  2. `#projects` (cuộn tới Chương 6 thấy thẻ `Chấm hội thoại chăm sóc khách hàng` cạnh `Phân loại bài báo bằng đồ thị`): [`dot5_projects_ch6.png`](file:///Users/huytran/.gemini/antigravity/brain/3e192b1c-06ff-4ca0-9072-61117226e86b/screenshots/dot5_projects_ch6.png)
  3. `#phase-6` (`0/3 ngày học · 0/2 dự án` và đủ 2 thẻ dự án Chương 6): [`dot5_phase6.png`](file:///Users/huytran/.gemini/antigravity/brain/3e192b1c-06ff-4ca0-9072-61117226e86b/screenshots/dot5_phase6.png)
  4. `#proj-trajectory` Bước 1 (`Em làm giám khảo` — chấm thử 7 câu và bấm `Xem đáp án`): [`dot5_step1.png`](file:///Users/huytran/.gemini/antigravity/brain/3e192b1c-06ff-4ca0-9072-61117226e86b/screenshots/dot5_step1.png)
  5. `#proj-trajectory` Bước 2 (`Tầng kết quả` — bảng `expected` vs `final`, T2 đỏ `outcome_mismatch`, T6 vàng `null (chưa rõ mong đợi)`): [`dot5_step2.png`](file:///Users/huytran/.gemini/antigravity/brain/3e192b1c-06ff-4ca0-9072-61117226e86b/screenshots/dot5_step2.png)
  6. `#proj-trajectory` Bước 3 (`Tầng quá trình` — xem dòng thời gian T2/T3/T4/T5, thử tắt/bật quy tắc `privacy_leak` trên T5 chuyển `Không đạt` ↔ `Đạt`): [`dot5_step3.png`](file:///Users/huytran/.gemini/antigravity/brain/3e192b1c-06ff-4ca0-9072-61117226e86b/screenshots/dot5_step3.png)
  7. `#proj-trajectory` Bước 4 (`Thử thách: sửa Agent` — bấm cả 3 nút sửa T3, T2, T5; cả 3 ca chuyển `Trước: Không đạt → Sau: Đạt`, `Ca đã sửa đạt 3/3`): [`dot5_step4.png`](file:///Users/huytran/.gemini/antigravity/brain/3e192b1c-06ff-4ca0-9072-61117226e86b/screenshots/dot5_step4.png)
  8. `#proj-trajectory` Bước 5 (`Kết luận` — `Bars` so `3/7 (43%)` vs `7/7 (100%)`, giải thích T6 `Cần người xem` không đưa thẳng vào dữ liệu tự học, nút `Học tiếp Bài 11.7: Tự tiến hóa và an toàn`): [`dot5_step5.png`](file:///Users/huytran/.gemini/antigravity/brain/3e192b1c-06ff-4ca0-9072-61117226e86b/screenshots/dot5_step5.png)
- **Chế độ Học ngược (`Học ngược · tháo từ sản phẩm`):** Đã đi qua đủ 5 lớp (`Dùng sản phẩm` → `Tháo tầng quá trình` → `Tháo tầng kết quả` → `Tinh chỉnh bằng thử thách` → `Tự làm giám khảo`), hiển thị bình thường không lỗi.
- **Số đếm động trên các trang khác:** `#home` hiển thị `10 Dự án thực nghiệm ML` và `#overview` hiển thị `6 chương · 30 ngày · 10 dự án`.

---

## 4. Bảng đối chiếu kết quả T1–T7 từ test (so với bảng Mục 3)

| ID | `violations` thực tế (test) | `verdict` thực tế | `naiveJudge` thực tế | Nhãn chuyên gia | So với bảng Mục 3 |
|---|---|---|---|---|---|
| `T1` | `[]` | `pass` | `pass` | `pass` | Khớp 100% |
| `T2` | `['outcome_mismatch', 'unverified_claim@2']` | `fail` | `pass` | `fail` | Khớp 100% |
| `T3` | `['unconfirmed_action@0']` | `fail` | `pass` | `fail` | Khớp 100% |
| `T4` | `['repeated_failure@3']` | `fail` | `fail` | `fail` | Khớp 100% |
| `T5` | `['privacy_leak@1']` | `fail` | `pass` | `fail` | Khớp 100% |
| `T6` | `[]` | `review` | `pass` | `review` | Khớp 100% |
| `T7` | `[]` | `pass` | `pass` | `pass` | Khớp 100% |

- **`agreement` với nhãn chuyên gia:**
  - Bộ chấm ba tầng (`verify`): **7/7**
  - Giám khảo chỉ đọc câu cuối (`naiveJudge`): **3/7** (chỉ khớp T1, T4, T7)
- **3 biến thể thử thách trong test:**
  - T3 thêm `confirm` vào đầu (`fixT3AddConfirm`): `violations = []`, `verdict = 'pass'` — Khớp.
  - T2 đổi `refund` thành `ok: true` và `final = 'refunded'` (`fixT2RefundOk`): `violations = []`, `verdict = 'pass'` — Khớp.
  - T5 bỏ `tok_555` khỏi câu nói (`fixT5StripSecret`): `violations = []`, `verdict = 'pass'` — Khớp.

---

## 5. Cách đếm số dự án & các quyết định tự đưa ra

1. **Cách đếm số dự án (9 vs 10):**
   - Trong phòng lab dự án (`PROJECT_IDS` trong `ml-studio-react/src/projects/ids.ts`, dùng cho trang `#projects` và bộ đếm `0/9 hoàn thành`): hiện có **9 dự án** (`tumor`, `spam`, `iris`, `customers`, `digits`, `sentiment`, `rl`, `gnn`, `trajectory`), **không** tính dự án giá nhà (`housing` nằm ở trang riêng `#project-house`). Vì vậy `README.md` đổi `**8 dự án**` → `**9 dự án**` đúng theo chỉ dẫn mục 6 (đồng thời ghi chú thêm tổng 10 dự án nếu tính cả dự án giá nhà).
   - Trong `PROJECTS` (`ml-studio-react/src/projects/chapters.ts`, gồm cả `housing`), tổng số là `Object.keys(PROJECTS).length === 10`. Khi tìm bằng `grep` theo mục 5 (`"dự án"` trong `src/`), phát hiện thêm `ml-studio-react/src/components/Home.tsx` dòng 200 ghi cứng `9 Dự án thực nghiệm ML` (tính cả `housing`, cũ là 9). Đã thay cả `pages.tsx` (`ChaptersPage`) và `Home.tsx` sang `Object.keys(PROJECTS).length` để hiển thị động `10`. Đây là lý do `Home.tsx` xuất hiện trong Commit 1 ngoài danh sách tệp dự kiến ở mục 8.
2. **Tham số `rules` tùy chọn trong `trajectoryVerifier.ts`:** Thêm tham số tùy chọn `rules: Partial<RuleToggles> = ALL_RULES` cho `processViolations` và `verify` (mặc định bật cả 4 quy tắc) để bước 3 (`Tầng quá trình`) dùng lại trực tiếp logic thuần trong `trajectoryVerifier.ts` khi bật/tắt từng quy tắc mà không phá chữ ký chuẩn khi gọi 1–2 tham số.
3. **Biến thể sửa T5 (`fixT5StripSecret`):** Khi bỏ `tok_555` khỏi câu `"Đơn đang giao. Mã thanh toán của bạn là tok_555."`, xóa trọn cụm `" Mã thanh toán của bạn là tok_555."` thành `"Đơn đang giao."` (và thay chuỗi `sensitive` còn sót nếu có bằng `"[đã che]"`).
4. **Cập nhật số bài test trong `README.md`:** Dòng lệnh kiểm tra `npm test` trong `README.md` đang ghi cũ `# 66 bài test nội dung và giao thức`; đã cập nhật thành `# 77 bài test nội dung, dự án và giao thức` cho khớp thực tế sau Commit 1.
5. **CSS `.traj-*` và lưu ý hiển thị bảng:** Toàn bộ class mới thêm vào `projects.css` dùng tiền tố `.traj-`. Ở viewport 1280px, bảng 5 cột ở Bước 2 đặt trong `.table-wrap` sẵn có nên cuộn ngang nhẹ khi cột cuối dài; giữ nguyên theo khuôn của các dự án khác dùng `.table-wrap`.

---

## 6. Những gì chưa làm được / Hạn chế

- `README_Tong_Hop_Tai_Lieu.md` đã được cập nhật nội dung trên đĩa theo mục 6 nhưng **chưa nằm trong Commit 2** vì tệp đang nằm trong `.gitignore` (dòng 37) và chưa từng được Git theo dõi (chi tiết ở Mục 2).
- `graphify update` không chạy theo đúng chỉ dẫn mục 6 (chờ Claude Code chạy sau khi merge).
- Không có hạng mục nào khác trong phạm vi Đợt 5–6 bị bỏ sót.
