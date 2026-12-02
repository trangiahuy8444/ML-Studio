# Báo cáo Bàn giao Đợt 3 — Học phần 11 (Bài 11.4–11.7)

## 1. Thông tin Git

- **Nhánh:** `dot3-module11` (tạo từ `main` tại commit `b4dc301`)
- **Commit:** `5fb80ca` (`5fb80ca54a56155d65d3c681f3c761302f71ba85`)
- **Thông điệp commit:** `Học phần 11 Đợt 3: bài 11.4–11.7 (công cụ, đánh giá, hậu huấn luyện, an toàn)`
- **Các tệp trong commit (đúng 4 tệp dự kiến):**
  - `ml-studio-react/src/curriculum/module11.ts`
  - `ml-studio-react/src/curriculum/types.ts`
  - `ml-studio-react/src/curriculum/GradSimulationsM11.tsx`
  - `ml-studio-react/tests/graduateCurriculum.test.mjs`
- **Trạng thái:** Chưa push, chưa merge; không commit `_upstream/`, `dist/`, `node_modules/`, và tệp `07_AI_Agent_Book/BAO_CAO_DOT_3.md` được giữ ngoài Git theo đúng Mục 9.

---

## 2. Kết quả 5 bước kiểm chứng (Mục 7.2)

### 2.1 `node scripts/verify_grad_exercises.mjs` (toàn bộ 11 học phần)
Chạy sau lần sửa cuối cùng từ `ml-studio-react/`:

```text
│ 56      │ 'M11'  │ 'm11-u1' │ 'm11-u1-agent-loop'        │ '4/4'    │ '4/4'       │ 'PASS' │ ''   │
│ 57      │ 'M11'  │ 'm11-u2' │ 'm11-u2-prefix-cache'      │ '4/4'    │ '4/4'       │ 'PASS' │ ''   │
│ 58      │ 'M11'  │ 'm11-u2' │ 'm11-u2-compress'          │ '4/4'    │ '4/4'       │ 'PASS' │ ''   │
│ 59      │ 'M11'  │ 'm11-u3' │ 'm11-u3-bm25-hybrid'       │ '4/4'    │ '4/4'       │ 'PASS' │ ''   │
│ 60      │ 'M11'  │ 'm11-u4' │ 'm11-u4-validate-args'     │ '4/4'    │ '4/4'       │ 'PASS' │ ''   │
│ 61      │ 'M11'  │ 'm11-u4' │ 'm11-u4-safe-exec'         │ '3/3'    │ '3/3'       │ 'PASS' │ ''   │
│ 62      │ 'M11'  │ 'm11-u5' │ 'm11-u5-pass-k'            │ '3/3'    │ '3/3'       │ 'PASS' │ ''   │
│ 63      │ 'M11'  │ 'm11-u5' │ 'm11-u5-elo'               │ '3/3'    │ '3/3'       │ 'PASS' │ ''   │
│ 64      │ 'M11'  │ 'm11-u6' │ 'm11-u6-grpo'              │ '3/3'    │ '3/3'       │ 'PASS' │ ''   │
│ 65      │ 'M11'  │ 'm11-u6' │ 'm11-u6-dpo'               │ '3/3'    │ '3/3'       │ 'PASS' │ ''   │
│ 66      │ 'M11'  │ 'm11-u7' │ 'm11-u7-verifier'          │ '3/3'    │ '3/3'       │ 'PASS' │ ''   │
│ 67      │ 'M11'  │ 'm11-u7' │ 'm11-u7-safety-gate'       │ '3/3'    │ '3/3'       │ 'PASS' │ ''   │
└─────────┴────────┴──────────┴────────────────────────────┴──────────┴─────────────┴────────┴──────┘
Tổng kết: 68/68 bài tập đạt chuẩn.
```

### 2.2 Đối chiếu `workedExample` với output của `workedExampleCode` (12/12 section mới thoát mã `0`)

| Bài · Section | Output thực tế của `workedExampleCode` | Số liệu ghi trong `workedExample` | Khớp |
|---|---|---|---|
| `m11-u4` · 1. JSON Schema | `Valid: []` / `Invalid: ['missing: order_id', 'type: days', 'enum: reason', 'unknown: extra']` | `[]` và 4 lỗi `'missing: order_id'`, `'type: days'`, `'enum: reason'`, `'unknown: extra'` đúng thứ tự | Khớp 100% |
| `m11-u4` · 2. Code as Action | `Đủ điều kiện hủy: ['DH1'] \| Tổng hoàn: 250000` | `['DH1']`, tổng tiền hoàn `250000` | Khớp 100% |
| `m11-u4` · 3. AST whitelist | `Safe: []` / `Unsafe: ['import', 'dunder: __class__']` | `[]` và `['import', 'dunder: __class__']` | Khớp 100% |
| `m11-u5` · 1. Pass@k & Pass^k | `Pass@2 = 0.9000, Pass^2 = 0.3000`; `Pass@5 = 0.98976, Pass^5 = 0.07776` | `0.9000`, `0.3000`, `0.98976`, `0.07776` | Khớp 100% |
| `m11-u5` · 2. Elo tuần tự | `Sau A>B: A=1016.0000, B=984.0000`; `Sau B>A: A=998.5305, B=1001.4695` | `1016.0000`, `984.0000`, `998.5305`, `1001.4695` | Khớp 100% |
| `m11-u5` · 3. Paired Bootstrap | `Mean diff = 0.50, 95% CI = [0.10, 0.90]` | `0.50` và `[0.10, 0.90]` | Khớp 100% |
| `m11-u6` · 1. Chọn SFT/RL | `T1 -> Mid-training`, `T2 -> RL`, `T3 -> Đạt` | `T1 -> Mid-training`, `T2 -> RL`, `T3 -> Đạt` | Khớp 100% |
| `m11-u6` · 2. GRPO | `[1.0, -1.0, -1.0, 1.0]`; `mean= 0.25 std= 0.433 adv_pass= 1.7321 adv_fail= -0.5774` | `[1.0, -1.0, -1.0, 1.0]`; `0.25`, `0.433`, `1.7321`, `-0.5774` | Khớp 100% |
| `m11-u6` · 3. DPO | `margin=0.20, loss=0.598139, ln2=0.693147`; `extreme margin=-1000 -> 1000.0` | `0.20`, `0.598139`, `0.693147`, `1000.0` | Khớp 100% |
| `m11-u7` · 1. Verifier | `Events count: 6` (chỉ số `0..5`) | 6 sự kiện `0..5` cho `repeated_failure@3`, `unconfirmed_action@4`, `unverified_claim@5` | Khớp 100% |
| `m11-u7` · 2. Sleep consolidation | `Giữ sau sleep consolidation: ['rule_refund_7d', 'rule_vip_24h']` | `['rule_refund_7d', 'rule_vip_24h']` | Khớp 100% |
| `m11-u7` · 3. Canary gate | `Drops: {'pass_rate': 0.02, 'safety': -0.01} \| diff pass_rate exact: 0.019999999999999907` | `pass_rate` giảm `0.02`, `safety` tăng `0.01` (`-0.01`), quyết định `'promote'` | Khớp 100% |

### 2.3 `npm test`
Chạy sau lần sửa cuối cùng từ `ml-studio-react/`:
- `ℹ tests 73`, `ℹ pass 73`, `ℹ fail 0` (`328.89ms`).
- Toàn bộ 4 test của `tests/graduateCurriculum.test.mjs` đều đạt (`48` bài, `68` bài tập, Học phần 11 có `m11-u1..m11-u7`, `plannedTopics` đã xóa).

### 2.4 `npx tsc -b` và `npx vite build`
Chạy sau lần sửa cuối cùng từ `ml-studio-react/`:
- `npx tsc -b`: thoát mã `0`, không lỗi.
- `npx vite build`: `✓ 1992 modules transformed`, `✓ built in 761ms` (không lỗi).

### 2.5 Kiểm chứng trình duyệt thật (`http://127.0.0.1:5173/`) & Ảnh chụp 5 trang

1. **`#module-11`** ([`dot3_module11.png`](file:///Users/huytran/.gemini/antigravity/brain/033f0d8b-33c8-4693-b976-af1d89ab1c49/screenshots/dot3_module11.png))
   - Hiển thị `0/48 bài sẵn sàng`, `11/11 Học phần đã mở`, đủ 7 bài `Bài 11.1` đến `Bài 11.7`, **không** còn khối `"Sắp có"` hay `"Đang biên soạn"`. Console: `0` lỗi.
2. **`#unit-m11-u4`** ([`dot3_m11_u4.png`](file:///Users/huytran/.gemini/antigravity/brain/033f0d8b-33c8-4693-b976-af1d89ab1c49/screenshots/dot3_m11_u4.png))
   - Chế độ `"Chuẩn Cao học (Hiện đủ)"`: `0` `.katex-error`.
   - Mô phỏng: đổi mẫu lời gọi `6. Vượt khoảng...` hiện đúng 3 lỗi (`range: amount`, `range: days`, `unknown: vip`); tắt công tắc `"Bật kiểm tra tham số"` chuyển sang `Cho đi thẳng tới công cụ` và cảnh báo hoàn tiền vượt hạn mức.
   - Pyodide: `m11-u4-validate-args` (**4/4**) và `m11-u4-safe-exec` (**3/3**) đều báo `✓ Đã vượt tất cả kiểm thử`.
3. **`#unit-m11-u5`** ([`dot3_m11_u5.png`](file:///Users/huytran/.gemini/antigravity/brain/033f0d8b-33c8-4693-b976-af1d89ab1c49/screenshots/dot3_m11_u5.png))
   - KaTeX: `129` phần tử `.katex`, `0` `.katex-error`.
   - Mô phỏng: mặc định `p = 0.60, k = 5` hiển thị `Pass@5 = 99.0%`, `Pass^5 = 7.8%`; kéo thanh trượt sang `p = 0.80, k = 3` cập nhật thành `99.2%` và `51.2%` cùng đường SVG biểu đồ.
   - Pyodide: `m11-u5-pass-k` (**3/3**) và `m11-u5-elo` (**3/3**) đều đạt.
4. **`#unit-m11-u6`** ([`dot3_m11_u6.png`](file:///Users/huytran/.gemini/antigravity/brain/033f0d8b-33c8-4693-b976-af1d89ab1c49/screenshots/dot3_m11_u6.png))
   - Tham chiếu rõ tới `module10.ts` và `Bài 10.4` (`PPO`). KaTeX sau khi sửa chuỗi `String.raw` ở mục GRPO: `83` phần tử `.katex`, **`0` `.katex-error`**.
   - Mô phỏng: bấm `"Cộng 10 vào mọi phần thưởng"` dịch cột phần thưởng từ `[1, 0, 0, 1]` lên `[11, 10, 10, 11]` (`mean(r)` `0.500 → 10.500`) trong khi cột Advantage GRPO giữ nguyên `[1.00, -1.00, -1.00, 1.00]`.
   - Pyodide: `m11-u6-grpo` (**3/3**) và `m11-u6-dpo` (**3/3**) đều đạt.
5. **`#unit-m11-u7`** ([`dot3_m11_u7.png`](file:///Users/huytran/.gemini/antigravity/brain/033f0d8b-33c8-4693-b976-af1d89ab1c49/screenshots/dot3_m11_u7.png))
   - KaTeX: `0` `.katex-error`.
   - Mô phỏng: trình chiếu từng bước hiển thị `Gate: allow / deny` và các vi phạm `repeated_failure@2`, `unconfirmed_action@3`, `unverified_claim@4`; bật `"Tắt cổng an toàn"` đổi `@3` sang `Gate: allow` kèm cảnh báo thao tác vượt hạn mức đi thẳng ra môi trường.
   - Pyodide: `m11-u7-verifier` (**3/3**) và `m11-u7-safety-gate` (**3/3**) đều đạt.
- **Console trên các trang `UnitPage`:** Không có lỗi mới; chỉ có cảnh báo sẵn có `Cannot update a component while rendering a different component ... App UnitPage` từ `saveGradProgress` (được giữ nguyên theo phạm vi mục 1).

---

## 3. Quyết định tự đưa ra khi đặc tả không nói rõ

1. **Dữ liệu kiểm thử và sai số biên cho `canary_decision` (`m11-u7-safety-gate`):** Dùng `base = {'pass_rate': 0.82, 'safety': 0.98}` và ca biên `{'pass_rate': 0.80, 'safety': 0.99}` (`0.82 - 0.80 ≈ 0.02`, giảm đúng bằng `max_drop`), đồng thời thêm dung sai `1e-12` (`base_val - new_val > max_drop + 1e-12`) để tránh sai số biểu diễn nhị phân IEEE-754 làm trượt nhầm biên.
2. **Thứ tự lỗi khi khóa `args` có đồng thời `unknown` và thiếu `required` (`m11-u4-validate-args`):** Giữ đúng thứ tự mục 4.1: toàn bộ `'missing: <tên>'` theo thứ tự `required` đứng trước, sau đó mới duyệt `args` theo thứ tự chèn (`unknown` → `type` → `enum` → `range`).
3. **Cách tính `repeated_failure@i` khi thất bại vượt quá 3 lần (`m11-u7-verifier`):** Cài `fail_streak >= 3` khi đếm các lời gọi tool cùng tên liên tiếp (bỏ qua `say`/`confirm` xen giữa), trong các ca test kiểm tra đúng lần thứ 3 liên tiếp.
4. **Chi tiết giao diện 4 mô phỏng trong `GradSimulationsM11.tsx`:**
   - `m11-u4`: dùng 6 mẫu lời gọi bao phủ hợp lệ, thiếu khóa, `bool` cho `integer`, `float` cho `integer`, ngoài `enum`, vượt `minimum`/`maximum` + khóa lạ.
   - `m11-u5`: hiển thị thêm KPI "Khoảng cách năng lực − tin cậy" (`Pass@k − Pass^k`) bên cạnh `Pass@k` và `Pass^k`.
   - `m11-u6`: cho phép vừa chọn 4 preset mẫu (4/6/8 rollout, cả đồng nhất) vừa chỉnh trực tiếp từng giá trị `rᵢ` bằng ô số, kèm nút `+10` và `Đặt lại`.
   - `m11-u7`: dựng trajectory 7 bước có đầy đủ cả 3 loại vi phạm ở 5 bước đầu và bước `confirm` + `refund(180$)` hợp lệ ở bước 6–7 để học viên đối chiếu cả hai nửa.
5. **Tài liệu tham khảo bổ sung:** Ngoài `chapter4/5/7/8/9.vi.md` và hai README `chapter9/trajectory-verifier`, `chapter9/harness-safety-gate` trong `_upstream/`, bổ sung `ISLR_Seventh_Printing.pdf` (§5.2 Bootstrap) cho `m11-u5` và `Reinforcement_Learning_Sutton_Barto.pdf` (Ch. 13 Policy Gradient) cho `m11-u6`.

---

## 4. Những gì chưa làm được / Hạn chế

- Không có hạng mục nào trong phạm vi Đợt 3 bị bỏ sót.
- Theo đúng Mục 1 của đặc tả, giữ nguyên không sửa cảnh báo React sẵn có của `saveGradProgress` trong `CurriculumPages.tsx` và không sửa nội dung các bài `m11-u1..u3` hay Học phần 1–10.
