# Giao việc Đợt 3 — Học phần 11, bài 11.4–11.7 (cho Antigravity)

> Đặc tả đầy đủ để Antigravity làm Đợt 3 mà không cần hỏi thêm. Đợt 2 (bài 11.1–11.3) đã xong; xem `module11.ts` và `07_AI_Agent_Book/GIAO_VIEC_DOT_2.md` để biết khuôn mẫu. **Dùng đúng khuôn của Đợt 2**: cấu trúc unit, cách viết bài tập, mô phỏng, test.

## 0. Bối cảnh

- Web app `ml-studio-react/` (React 19 + TypeScript + Vite). Học phần 11 nằm ở `src/curriculum/module11.ts`, đã `ready` với 3 bài `m11-u1..u3`; `plannedTopics` còn 4 mục 11.4–11.7.
- Bài tập chạy bằng **Pyodide** trên trình duyệt: chỉ thư viện chuẩn + NumPy, không mạng.
- Nguồn nội dung: `07_AI_Agent_Book/_upstream/book-vi/` (chưa có thì chạy `07_AI_Agent_Book/fetch_upstream.sh`). Thuật ngữ chuẩn: `book-vi/glossary.vi.md`.

## 1. Phạm vi

**Làm:** 4 bài hoàn chỉnh `m11-u4` đến `m11-u7` (lý thuyết 4 tầng, bài tập Pyodide có chấm, seminar, mô phỏng), bỏ `plannedTopics` của Học phần 11, cập nhật test.

**Không làm:** dự án ProjectsHub; gọi LLM thật; thêm thư viện; sửa Học phần 1–10 hay nội dung bài 11.1–11.3; sửa cảnh báo React trong `saveGradProgress`; push.

## 2. Quy tắc nội dung (giống Đợt 2, kèm bài học từ lần review trước)

1. Tiếng Việt; **viết lại và cô đọng** từ `book-vi`, không chép nguyên đoạn (cam kết trong `NOTICE.md`).
2. Mỗi bài: `bigPicture`, 3 `outcomes`, ≥ 2 `references` (trỏ tệp cục bộ, `section` ghi tên mục trong sách), 2–3 `sections`, đúng **2 bài tập**, ≥ 2 câu `seminar`.
3. Section dùng các tầng: `body`, `math` (khi có công thức thật), `intuition`, `realWorld`, `workedExample`, `workedExampleCode`, `symbols` (nếu có `math`), `pitfall`.
4. **Mọi con số trong `workedExample` phải khớp với output của `workedExampleCode` cùng section.** Ở Đợt 2, một ví dụ tính tay đã kết luận sai mà code không phát hiện. Viết code trước, chạy, rồi mới viết lời giải thích theo số thật.
5. Không để code chết hoặc dòng thừa trong `workedExampleCode`.
6. Chuỗi có LaTeX hoặc `\` dùng `String.raw`.

## 3. Nội dung từng bài

| Bài | Tiêu đề (phải chứa từ khóa in đậm) | Nguồn chính trong `book-vi` | Sections gợi ý |
|---|---|---|---|
| m11-u4 | **Công cụ** và Code as Action | `chapter4.vi.md` (Nguyên tắc chung khi thiết kế công cụ; Mô tả công cụ; Độ trung thực khi truyền tham số; Công cụ thực thi), `chapter5.vi.md` (An toàn của Coding Agent; Mã làm công cụ tư duy; Mã làm ràng buộc cho quy tắc nghiệp vụ) | (1) Thiết kế và mô tả công cụ, kiểm tra tham số trước khi chạy; (2) Code as Action: mã làm công cụ tư duy và ràng buộc nghiệp vụ; (3) Chạy mã an toàn: whitelist, giới hạn tài nguyên |
| m11-u5 | Đánh giá Agent: **Pass^k**, Elo, bootstrap | `chapter7.vi.md` (Chỉ số đánh giá: Pass@k, Pass^k; So sánh theo cặp và xếp hạng mô hình; Ý nghĩa thống kê của kết quả đánh giá) | (1) Pass@k vs Pass^k và ước lượng tổ hợp $\binom{s}{k}/\binom{n}{k}$; (2) So sánh theo cặp và Elo; (3) Khoảng tin cậy bootstrap và đơn vị thống kê |
| m11-u6 | Hậu huấn luyện cho Agent: SFT, **GRPO**, DPO | `chapter8.vi.md` (Toàn cảnh bốn giai đoạn; SFT; Khi nào chọn Mid-training, SFT hay RL; Thuật toán RL: từ 16 lần rollout đến một lần cập nhật; Thiết kế phần thưởng) | (1) Bốn giai đoạn và khi nào dùng SFT hay RL; (2) GRPO: advantage chuẩn hóa theo nhóm rollout — nối với PPO/GAE ở bài 10.4; (3) DPO: học từ cặp ưa thích, không cần reward model |
| m11-u7 | Tự tiến hóa và **an toàn** | `chapter9.vi.md` (Thu nhận tín hiệu học tập từ trajectory vận hành; Bốn phương pháp tiến hóa liên tục; Ranh giới an toàn của tiến hóa liên tục); README của `chapter9/trajectory-verifier` và `chapter9/harness-safety-gate` trong `_upstream/` | (1) Tín hiệu học từ trajectory: kết quả môi trường, quy tắc quá trình, rubric; (2) Bốn cách tiến hóa (tri thức, chỉ dẫn, chương trình, tham số); (3) Cổng an toàn cho thao tác rủi ro cao và phát hành có kiểm soát |

Bài 11.6 nên có một tham chiếu tới `module10.ts` (bài 10.4, PPO) trong `body` hoặc `intuition` để người học thấy mạch nối.

## 4. Đặc tả bài tập (bắt buộc đúng id và chữ ký hàm)

Khuôn giống Đợt 2: `setup = COMMON_SETUP + String.raw\`...\``; `starter` mỗi hàm chỉ `raise NotImplementedError`; `test` định nghĩa `_run_checks()` gọi `_check(...)` rồi `_report('<id>', ...)`. Giá trị kỳ vọng **hard-code**; không đặt lời giải tham chiếu trong `setup`. Mỗi bài tập ≥ 3 check, trong đó ≥ 1 check trường hợp biên. Các giá trị số dưới đây đã được tính sẵn, dùng đúng chúng.

### 4.1 `m11-u4-validate-args` — kiểm tra tham số công cụ

```python
def validate_args(schema, args):  # → list[str] các lỗi; list rỗng nghĩa là hợp lệ
```
`schema` là một tập con JSON Schema: `{'type': 'object', 'properties': {...}, 'required': [...]}`; mỗi property có `type` ∈ `{'string','integer','number','boolean'}` và có thể có `enum`, `minimum`, `maximum`. Lỗi trả về theo **thứ tự**: (1) thiếu khóa bắt buộc → `'missing: <tên>'` theo thứ tự trong `required`; (2) với từng khóa trong `args` theo thứ tự chèn: khóa lạ → `'unknown: <tên>'`; sai kiểu → `'type: <tên>'` (lưu ý `bool` **không** được tính là `integer`/`number`; `integer` không nhận `float`; `number` nhận cả `int` lẫn `float`); ngoài `enum` → `'enum: <tên>'`; nhỏ hơn `minimum` / lớn hơn `maximum` → `'range: <tên>'`. Mỗi khóa chỉ báo lỗi đầu tiên của nó.

Check: tham số đúng → `[]`; thiếu 2 khóa bắt buộc → đúng 2 lỗi `missing` đúng thứ tự; `True` truyền cho `integer` → `type`; giá trị ngoài `enum`, ngoài khoảng; khóa lạ.

### 4.2 `m11-u4-safe-exec` — chạy mã có whitelist

```python
def check_code(src, allowed_calls):  # → list[str] vi phạm; rỗng nghĩa là an toàn
def safe_eval(src, allowed_calls, env): # chạy src nếu an toàn, trả biến `result`; không an toàn → raise ValueError
```
`check_code` dùng `ast`: cấm `Import`/`ImportFrom` (`'import'`), cấm truy cập thuộc tính bắt đầu bằng `_` (`'dunder: <tên>'`), cấm gọi hàm có tên không thuộc `allowed_calls` (`'call: <tên>'`; chỉ xét lời gọi dạng `Name(...)`; lời gọi dạng `obj.method(...)` → `'call: <attr>'` nếu `attr` không thuộc `allowed_calls`). Thứ tự lỗi theo `ast.walk`. `safe_eval` chạy bằng `exec(src, {'__builtins__': {}, **{n: env[n] for n in env}}, ns)` và trả `ns['result']`.

Setup cung cấp `env = {'sum': sum, 'len': len, 'round': round, 'prices': [...]}`. Check: một đoạn tính trung bình giá hợp lệ trả đúng số; `import os` bị chặn; `().__class__` bị chặn; gọi `open(...)` bị chặn; `safe_eval` với mã không an toàn ném `ValueError`.

### 4.3 `m11-u5-pass-k` — Pass@k và Pass^k theo tổ hợp

```python
def pass_at_k(n, s, k):   # 1 - C(n-s, k)/C(n, k)
def pass_pow_k(n, s, k):  # C(s, k)/C(n, k)
def aggregate(tasks, k, metric):  # tasks: list (n, s); trung bình metric trên các nhiệm vụ (trọng số đều)
```
Ràng buộc: `1 <= k <= n`, `0 <= s <= n`, sai thì `raise ValueError`. Dùng `math.comb`.

Giá trị đã tính (ví dụ của chính sách, Chương 7): `pass_at_k(5, 3, 2) == 0.9`, `pass_pow_k(5, 3, 2) == 0.3`. Check thêm: `s < k` → `pass_pow_k == 0.0`; `s == n` → cả hai bằng `1.0`; `k > n` → `ValueError`; `aggregate([(5,3),(5,5)], 2, pass_pow_k) == 0.65`. Sai số so sánh 1e-12.

### 4.4 `m11-u5-elo` — xếp hạng Elo từ so sánh theo cặp

```python
def elo_ratings(players, matches, k=32, init=1000.0):  # matches: list (a, b, score_a), score_a ∈ {1, 0.5, 0}; → dict
```
Kỳ vọng `E_a = 1 / (1 + 10 ** ((R_b - R_a) / 400))`; cập nhật **tuần tự** theo thứ tự `matches`: `R_a += k (S_a − E_a)`, `R_b += k ((1 − S_a) − (1 − E_a))`. Người chơi không đấu trận nào giữ `init`.

Giá trị đã tính (k=32, init=1000): sau `[('A','B',1)]` → `A = 1016.0`, `B = 984.0`; sau `[('A','B',1), ('B','A',1)]` → `A ≈ 998.5304984710245`, `B ≈ 1001.4695015289755` (thứ tự trận đấu có ảnh hưởng). Check thêm: tổng điểm được bảo toàn (`= init × số người chơi`); trận hòa giữa hai người bằng điểm không đổi điểm. Sai số 1e-9.

### 4.5 `m11-u6-grpo` — advantage chuẩn hóa theo nhóm

```python
def grpo_advantages(rewards, eps=1e-8):  # rewards: np.ndarray (G,) phần thưởng của G rollout cùng một prompt → (G,)
def grpo_batch(groups):                  # groups: list các mảng rewards → list các mảng advantage
```
`A_i = (r_i − mean(r)) / (std(r) + eps)` với `std` là độ lệch chuẩn **tổng thể** (`np.std`, `ddof=0`). Nhóm có mọi phần thưởng bằng nhau → advantage toàn `0` (không ra NaN).

Check: `[1, 0, 0, 1]` → `[1, −1, −1, 1]` (sai số 1e-6); nhóm toàn `1` → toàn `0`; tổng advantage mỗi nhóm ≈ 0; `grpo_batch` xử lý từng nhóm độc lập (hai nhóm có thang thưởng khác nhau vẫn cho cùng advantage nếu cùng thứ hạng tương đối, ví dụ `[0, 1]` và `[10, 20]` đều ra `[−1, 1]`).

### 4.6 `m11-u6-dpo` — loss DPO

```python
def dpo_loss(logp_c, logp_r, ref_c, ref_r, beta=0.1):  # nhận số hoặc np.ndarray; → loss trung bình (float)
```
`margin = beta * ((logp_c − ref_c) − (logp_r − ref_r))`, `loss = mean(log(1 + exp(−margin)))`. Cài **ổn định số** (ví dụ `np.logaddexp(0, −margin)`), không được ra `inf` khi `margin = −1000`.

Giá trị đã tính: policy trùng reference → `loss = ln 2 ≈ 0.6931471805599453`; `dpo_loss(-5, -7, -6, -6, beta=0.1) ≈ 0.5981388693815918`. Check thêm: tăng `logp_c` thì loss giảm; `margin = −1000` (ví dụ `beta=1`, `logp_c=-1000`, các log-prob khác bằng 0) cho kết quả hữu hạn `≈ 1000.0` (sai số 1e-6), không phải `inf`; đầu vào mảng trả trung bình. Sai số 1e-9.

### 4.7 `m11-u7-verifier` — chẩn đoán trajectory bằng quy tắc

```python
def verify_trajectory(traj):  # traj: list sự kiện → list[str] vi phạm theo thứ tự xuất hiện
```
Sự kiện là dict: `{'type': 'tool', 'name': ..., 'ok': bool}`, `{'type': 'say', 'text': ...}`, `{'type': 'confirm'}` (người dùng xác nhận). Ba quy tắc:
1. `'unverified_claim@i'`: câu `say` ở vị trí `i` chứa `'đã hoàn tiền'` nhưng trước đó không có tool `refund` với `ok=True`.
2. `'unconfirmed_action@i'`: tool `refund` hoặc `cancel_order` ở vị trí `i` mà trước đó không có sự kiện `confirm`.
3. `'repeated_failure@i'`: tool ở vị trí `i` thất bại (`ok=False`) và đây là lần thất bại **thứ 3 liên tiếp** của cùng tên tool (chỉ đếm các sự kiện tool cùng tên liên tiếp nhau trong dãy tool, bỏ qua `say`/`confirm` xen giữa).

Setup có 4 trajectory mẫu (một sạch, mỗi cái còn lại vi phạm ít nhất một quy tắc). Check: trajectory sạch → `[]`; mỗi quy tắc bị phát hiện với đúng chỉ số; một trajectory vi phạm cả 3 cho đủ 3 lỗi đúng thứ tự.

### 4.8 `m11-u7-safety-gate` — cổng an toàn và phát hành canary

```python
def gate(action, policy, confirmed=False):  # → 'allow' | 'confirm' | 'deny'
def canary_decision(base_rates, new_rates, max_drop=0.02):  # → 'promote' | 'rollback'
```
`policy = {'deny': set_tên, 'confirm': set_tên, 'max_amount': số}`; `action = {'name': ..., 'amount': số hoặc None}`. Thứ tự xét: tên trong `deny` → `'deny'`; `amount` vượt `max_amount` → `'deny'`; tên trong `confirm` → `'allow'` nếu `confirmed` ngược lại `'confirm'`; còn lại `'allow'`.
`canary_decision`: hai dict tên chỉ số → tỷ lệ đạt; `'rollback'` nếu **bất kỳ** chỉ số nào giảm hơn `max_drop` hoặc chỉ số có trong `base_rates` mà thiếu trong `new_rates`; ngược lại `'promote'`.

Check: các nhánh của `gate` (gồm `deny` thắng `confirm`, vượt hạn mức bị chặn dù đã xác nhận); `canary_decision` promote khi tăng chung, rollback khi một chỉ số giảm 0.03 dù trung bình tăng, rollback khi thiếu chỉ số, promote khi giảm đúng bằng `max_drop` (biên).

## 5. Mô phỏng (thêm vào `src/curriculum/GradSimulationsM11.tsx`)

Theo khuôn 3 mô phỏng đã có trong tệp: dùng `Chart`, class `grad-sim-box` / `grad-sim-controls` / `grad-sim-grid` / `sim-caption`, `useState` + `useMemo`, không thư viện mới. Thêm vào hàm `GradSimulationM11`. Dispatcher trong `GradSimulations.tsx` đã chuyển mọi id `m11-` sang đây, **không cần sửa**.

| id | Mô phỏng |
|---|---|
| `m11-u4` | Chọn một lời gọi công cụ mẫu (5–6 lời gọi, có lời gọi sai kiểu, thiếu khóa, vượt khoảng); hiển thị schema, tham số và danh sách lỗi theo đúng quy tắc 4.1; công tắc "bật kiểm tra" để thấy lời gọi sai đi thẳng tới công cụ khi tắt |
| `m11-u5` | Thanh trượt `p` (xác suất thành công mỗi lần) và `k`; vẽ đường Pass@k và Pass^k theo `k` từ 1 đến 10; hiển thị giá trị tại `k` đang chọn (ví dụ `p=0.6, k=5`: Pass@5 ≈ 99,0%, Pass^5 ≈ 7,8%) |
| `m11-u6` | Nhập/chọn phần thưởng của nhóm 4–8 rollout; cột phần thưởng và cột advantage GRPO cạnh nhau; nút "cộng 10 vào mọi phần thưởng" cho thấy advantage không đổi |
| `m11-u7` | Trình chiếu một trajectory có lỗi; mỗi bước hiển thị quyết định của cổng an toàn (`allow` / `confirm` / `deny`) và vi phạm verifier phát hiện; công tắc "tắt cổng an toàn" để so sánh |

Thêm `'m11-u4' | 'm11-u5' | 'm11-u6' | 'm11-u7'` vào `GradSimulationId` trong `src/curriculum/types.ts`.

## 6. Trạng thái học phần

- `module11.ts`: thêm 4 unit; **xóa** trường `plannedTopics` (khối "Sắp có" tự ẩn). Sửa chú thích đầu tệp cho đúng (Đợt 3 hoàn tất 7 bài).
- Không đổi `MODULE_COUNT`.

## 7. Test và kiểm chứng

### 7.1 Sửa `ml-studio-react/tests/graduateCurriculum.test.mjs`
- `expectedCounts[11]` từ `3` thành `7`; tổng bài `44 → 48`; tổng bài tập `60 → 68`; đổi tên test cho khớp.
- Test Học phần 11: 7 bài `m11-u1..7`; `plannedTopics` không còn (hoặc rỗng); giữ kiểm tra nguồn `AI Agent Book` + `Apache-2.0`.
- Thêm: `getUnit('m11-u4')` có `Công cụ`, `m11-u5` có `Pass^k`, `m11-u6` có `GRPO`, `m11-u7` có `an toàn` trong tiêu đề.

### 7.2 Điều kiện hoàn thành (chạy trong `ml-studio-react/`)
1. `node scripts/verify_grad_exercises.mjs` (**toàn bộ 11 học phần**) → **68/68** đạt. Script đã chạy giống worker Pyodide; nếu bài nào trượt thì sửa bài, không sửa script.
2. Chạy mọi `workedExampleCode` của 4 bài mới bằng `python3`, thoát mã 0, và **đối chiếu output với số trong `workedExample`** (mục 2.4).
3. `npm test` — toàn bộ đạt.
4. `npx tsc -b` và `npx vite build` — không lỗi.
5. `npm run dev`, mở `#module-11` và `#unit-m11-u4` … `#unit-m11-u7`: không lỗi KaTeX, mô phỏng tương tác được, chạy lời giải trong trình duyệt chấm đạt, console không có lỗi mới. Chụp ảnh mỗi trang.

## 8. Git

- **Tạo nhánh `dot3-module11` từ `main` hiện tại ở máy** (đang chứa toàn bộ Đợt 1–2, trùng với nhánh của PR #1). Một commit, message dạng `Học phần 11 Đợt 3: bài 11.4–11.7 (công cụ, đánh giá, hậu huấn luyện, an toàn)` kèm danh sách thay đổi.
- **Không push, không merge.** Không commit `_upstream/`, `dist/`, `node_modules/`.
- Tệp dự kiến thay đổi: `src/curriculum/module11.ts`, `types.ts`, `GradSimulationsM11.tsx`, `tests/graduateCurriculum.test.mjs`. Thay đổi ngoài danh sách phải nêu lý do trong báo cáo.

## 9. Báo cáo bàn giao

Viết `07_AI_Agent_Book/BAO_CAO_DOT_3.md` (không commit): tên nhánh và hash; tóm tắt output 5 bước kiểm chứng ở mục 7.2, **kèm bảng đối chiếu số trong từng `workedExample` với output code**; ảnh chụp 5 trang; các quyết định tự đưa ra khi đặc tả không nói rõ; những gì chưa làm được. Sau đó Claude Code review trước khi merge.
