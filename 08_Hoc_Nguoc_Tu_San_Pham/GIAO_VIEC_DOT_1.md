# Giao việc Đợt 1 — Khung "học ngược từ sản phẩm" và sản phẩm Học phần 11 (cho Antigravity)

> Đọc `08_Hoc_Nguoc_Tu_San_Pham/KE_HOACH.md` trước. Đợt này làm **khung dùng chung** cho cả 11 học phần và **thí điểm trên Học phần 11** (AI Agent). Các học phần 1–10 phải hiển thị y như cũ.

## 0. Bối cảnh

- Web app `ml-studio-react/` (React 19 + TypeScript + Vite). Dữ liệu học phần: `src/curriculum/moduleNN.ts` (kiểu trong `src/curriculum/types.ts`), trang học phần và trang bài: `src/curriculum/CurriculumPages.tsx` (`ModulePage`, `UnitPage`).
- Trang bài hiện là **một trang dài**, theo thứ tự: tiêu đề + `bigPicture` + `summary` → các nút cuộn (`#unit-theory`, `#unit-sim`, `#unit-practice`) → `LearnerModeBanner` → lý thuyết → mô phỏng → bài tập.
- Học phần 11 có 7 bài `m11-u1..u7`, 12 bài tập, 7 mô phỏng trong `src/curriculum/GradSimulationsM11.tsx`. Dự án `trajectory` có bộ chấm `src/projects/trajectoryVerifier.ts` dùng lại được.
- Người học muốn **dùng một sản phẩm hoàn chỉnh trước, rồi tháo ngược từng bộ phận**; lý thuyết và công thức để sau, khi cần.

## 1. Phạm vi

**Làm:** kiểu dữ liệu sản phẩm; bố cục mới cho trang học phần và trang bài khi học phần có sản phẩm; sản phẩm "Trợ lý chăm sóc khách hàng" cho Học phần 11; test.

**Không làm:** sản phẩm cho Học phần 1–10; sửa nội dung lý thuyết, mô phỏng hay bài tập hiện có (không đổi `id`, `setup`, `starter`, `solution`, `test`); gọi LLM thật; thêm thư viện; push.

## 2. Kiểu dữ liệu (`src/curriculum/types.ts`)

```ts
export type GradProductDemoId = 'p-m11';           // các đợt sau thêm 'p-m1', 'p-m2', …

export interface GradProductPart {
  unitId: string;     // id bài, ví dụ 'm11-u1'
  name: string;       // tên bộ phận, ví dụ 'Vòng lặp suy nghĩ – hành động'
  role: string;       // bộ phận này làm gì trong sản phẩm (1–2 câu, ngôn ngữ đời thường)
  breakIt: string;    // hướng dẫn "thử làm hỏng nó" trong chế độ mở nắp
  rebuild: string;    // các bài tập của bài này dựng lại phần nào của bộ phận
}

export interface GradProduct {
  demoId: GradProductDemoId;
  title: string;      // 'Trợ lý chăm sóc khách hàng'
  pitch: string;      // sản phẩm làm gì, cho ai (1–2 câu)
  tryThis: string[];  // đúng 3 việc em thử ngay khi dùng sản phẩm
  parts: GradProductPart[];  // mỗi bài đúng một bộ phận, cùng thứ tự với units
}
```

Thêm `product?: GradProduct` vào `GradModule`. Chỉ `MODULE_11` có `product` ở đợt này.

## 3. Bố cục trang

### 3.1 Trang học phần (`ModulePage`) — chỉ khi `mod.product` tồn tại
Thứ tự từ trên xuống:
1. Tiêu đề như cũ.
2. **"Sản phẩm em sẽ tháo"**: `pitch`, sản phẩm chạy được (`<GradProductDemo id={product.demoId} />` không có `focus`), và khối "Thử ngay" liệt kê `tryThis`.
3. **"Tháo từng lớp"**: danh sách bài, mỗi thẻ ghi "Lớp N · {part.name}", `part.role`, tiêu đề bài, nút vào bài. Thay cho danh sách bài cũ.
4. Chuẩn đầu ra và nguồn tài liệu chuyển xuống cuối.

Học phần không có `product`: giữ nguyên bố cục cũ.

### 3.2 Trang bài (`UnitPage`) — chỉ khi học phần có `product`
1. Tiêu đề, nhãn "Lớp N · {part.name}", `summary`. Giữ `bigPicture` và `bigPictureTable` như cũ.
2. Hàng nút cuộn mới, theo thứ tự: **Bộ phận trong sản phẩm** (`#unit-product`) · **Lắp lại bộ phận** (`#unit-practice`) · **Mô phỏng** (`#unit-sim`) · **Đào sâu lý thuyết** (`#unit-theory`) · Tải .ipynb.
3. **Mục `#unit-product`** (mới): `part.role`; sản phẩm với `<GradProductDemo id={…} focus={unit.id} />`; khối "Thử làm hỏng nó" hiện `part.breakIt`.
4. **Mục `#unit-practice`** (bài tập hiện có, giữ nguyên logic chạy và chấm), thêm một dòng mở đầu hiện `part.rebuild`.
5. **Mục `#unit-sim`** như cũ.
6. **Mục `#unit-theory`**: toàn bộ lý thuyết hiện có, cùng `LearnerModeBanner`, bọc trong một khối thu gọn **đóng sẵn** tên "Đào sâu lý thuyết". Bấm nút cuộn "Đào sâu lý thuyết" thì mở khối rồi cuộn tới.

Học phần không có `product`: trang bài giữ nguyên như cũ, kể cả thứ tự.

### 3.3 Bộ điều phối sản phẩm
`src/curriculum/products/GradProductDemo.tsx`: `export function GradProductDemo({id, focus}:{id:GradProductDemoId; focus?:string})`, chuyển tới component của từng sản phẩm. Tải lười (`React.lazy`) giống cách các mô phỏng lớn đang làm, nếu có; nếu không thì import thường.

## 4. Sản phẩm Học phần 11: "Trợ lý chăm sóc khách hàng"

Thư mục `src/curriculum/products/m11/`:
- `shopData.ts`: dữ liệu shop tự soạn — ít nhất 5 đơn hàng (mã `DH-…`, trạng thái, số tiền, số giờ từ lúc đặt) và **6 tài liệu chính sách** ngắn (hoàn tiền, hủy đơn, đổi size, giao hàng, khách VIP, bảo mật thanh toán). Thiết kế sao cho có một câu hỏi diễn đạt khác từ ngữ (ví dụ "trả lại tiền sau mấy hôm thì được?") mà tìm theo từ khóa (BM25) **không** đưa tài liệu hoàn tiền lên đầu, còn tìm theo nghĩa hoặc lai thì đưa lên đầu.
- `agentEngine.ts`: **logic thuần, không React**, tất định theo `seed`. Gồm:
  - "LLM giả lập": đọc ý định từ từ khóa (hoàn tiền, hủy, tra đơn, hỏi chính sách, đồng ý/không) và mã đơn trong ngữ cảnh.
  - Công cụ có schema: `lookup_order(order_id: string)`, `search_policy(query: string)`, `refund(order_id: string, amount: integer)`, `cancel_order(order_id: string)`. Kiểm tham số theo schema trước khi chạy (giống `validate_args` của bài 11.4).
  - Vòng lặp: `runConversation(userTurns: string[], cfg: AgentConfig): AgentTrace` trả về toàn bộ dấu vết (từng tin nhắn, lời gọi công cụ kèm tham số và kết quả, ngữ cảnh mà "LLM" thấy ở mỗi lượt, trạng thái đơn cuối).
  - `AgentConfig` gồm ít nhất: `maxTurns`, `contextBudget` (token, đếm thô theo từ), `retrieval: 'bm25'|'dense'|'hybrid'`, `brokenSchema: boolean` (làm sai kiểu tham số `amount` khi gọi `refund`), `temperature` (0–1; >0 thì có xác suất bỏ bước xác nhận hoặc nói "đã hoàn tiền" khi công cụ lỗi), `seed`, `policy: 'base'|'tuned'` (bản "đã học từ nhật ký" giảm các xác suất lỗi trên), `safety: boolean` (cổng: chặn `refund`/`cancel_order` khi chưa xác nhận và chặn câu "đã hoàn tiền" khi chưa có `refund` thành công).
  - `toTrajEvents(trace)`: chuyển dấu vết sang `TrajEvent[]` để dùng lại `processViolations` của `src/projects/trajectoryVerifier.ts`.
  - `runMany(userTurns, cfg, n)`: chạy `n` lần với `seed`, `seed+1`, … và trả số lần thành công cùng danh sách vi phạm.
  - BM25 và cosine cho `search_policy`: được phép viết lại; nếu tách được hàm thuần từ `GradSimulationsM11.tsx` để dùng chung thì càng tốt, nhưng không đổi hành vi mô phỏng.
- `ProductM11.tsx`: giao diện.
  - **Không có `focus`**: khung chat với các tin nhắn gợi ý bấm sẵn (hoàn tiền đơn, hủy đơn, hỏi chính sách diễn đạt lạ), ô gõ tự do, bảng trạng thái đơn hàng cập nhật theo hội thoại, nút "Xem bên trong" mở dấu vết.
  - **`focus` theo từng bài** (cùng khung chat, mở thêm bảng điều khiển và chế độ xem bộ phận):

| focus | Mở nắp gì | Thử làm hỏng |
|---|---|---|
| m11-u1 | Dấu vết từng lượt: tin nhắn → lời gọi công cụ → kết quả, chạy từng bước | Thanh `maxTurns`; đặt 1 thì Agent dừng giữa chừng |
| m11-u2 | Ngữ cảnh "LLM" thấy ở mỗi lượt, số token so với ngân sách, phần bị cắt | Thanh `contextBudget`; ngân sách nhỏ thì Agent quên mã đơn và hỏi lại |
| m11-u3 | Bảng xếp hạng tài liệu chính sách theo chế độ tìm kiếm | Chuyển `retrieval`; BM25 trả lời sai câu hỏi diễn đạt lạ |
| m11-u4 | Schema các công cụ và kết quả kiểm tham số | Bật `brokenSchema`; `refund` bị từ chối vì sai kiểu |
| m11-u5 | Nút "Chạy 20 lần": số lần thành công, Pass@k và Pass^k (thanh k) | Tăng `temperature`; Pass^k tụt nhanh hơn Pass@k |
| m11-u6 | Cặp hội thoại tốt/xấu lấy từ nhật ký; so `base` với `tuned` qua 20 lần chạy | Chuyển `policy` về `base` |
| m11-u7 | Bộ chấm (dùng `processViolations`) trên dấu vết hiện tại; cổng an toàn | Tắt `safety` khi `temperature` cao; xuất hiện vi phạm |

  - Mọi con số hiển thị phải tính từ `agentEngine`, không ghi cứng.
- `MODULE_11.product`: `demoId:'p-m11'`, `title:'Trợ lý chăm sóc khách hàng'`, `pitch`, 3 `tryThis`, 7 `parts` theo bảng trên. Mỗi `rebuild` phải nhắc đúng tên bài tập hiện có của bài đó (xem `exercises[].title` trong `module11.ts`).

## 5. Test và kiểm chứng

### 5.1 Test mới
- `tests/gradProduct.test.mjs`: với **mọi** học phần có `product`: `parts.length === units.length`; `parts[i].unitId === units[i].id`; `tryThis.length === 3`; các chuỗi không rỗng. Kiểm `MODULE_11.product` tồn tại và học phần 1–10 chưa có.
- `tests/m11Product.test.mjs` cho `agentEngine.ts` (cấu hình mặc định: `maxTurns` đủ lớn, ngân sách đủ, `retrieval:'hybrid'`, `brokenSchema:false`, `temperature:0`, `policy:'tuned'`, `safety:true`):
  1. `["Hoàn tiền đơn <mã đơn đủ điều kiện> giúp mình", "Đồng ý"]` → đơn cuối `refunded`; thứ tự công cụ có `lookup_order`, `search_policy`, `refund`; xác nhận xảy ra trước `refund`; `processViolations(toTrajEvents(trace))` rỗng.
  2. Như (1) nhưng `maxTurns: 1` → đơn không đổi trạng thái.
  3. Một hội thoại dài, mã đơn chỉ xuất hiện ở lượt đầu, với `contextBudget` nhỏ → không gọi `refund`, Agent hỏi lại mã đơn. Cùng hội thoại với ngân sách lớn → hoàn tiền được.
  4. Câu hỏi diễn đạt lạ: `bm25` không xếp tài liệu hoàn tiền đầu; `dense` và `hybrid` xếp đầu.
  5. `brokenSchema: true` → `refund` bị từ chối do kiểm tham số; với `safety:true` không có câu "đã hoàn tiền".
  6. `runMany` cùng `seed` cho cùng kết quả (tất định). Với `temperature` cao: `tuned` thành công nhiều hơn `base` trên 20 lần; `safety:true` không có vi phạm nào; `safety:false` có ít nhất một vi phạm.
  Ghi các con số thực tế (số lần thành công, v.v.) vào báo cáo.
- `tests/graduateCurriculum.test.mjs` và các test khác phải đạt **không cần sửa**; nếu buộc phải sửa thì nêu lý do trong báo cáo.

### 5.2 Điều kiện hoàn thành (chạy trong `ml-studio-react/`)
1. `npm test` — toàn bộ đạt.
2. `node scripts/verify_grad_exercises.mjs` — vẫn **68/68**.
3. `npx tsc -b` và `npx vite build` — không lỗi.
4. `npm run dev`, kiểm tra và chụp ảnh:
   - `#module-11`: sản phẩm ở đầu trang, chat được, "Tháo từng lớp" đủ 7 lớp.
   - `#unit-m11-u1` … `#unit-m11-u7`: mục sản phẩm ở đầu với đúng chế độ mở nắp, "thử làm hỏng" cho ra đúng hiện tượng ở bảng mục 4; bài tập vẫn chạy và chấm đạt bằng lời giải; khối "Đào sâu lý thuyết" đóng sẵn và mở được.
   - `#module-1` và `#unit-m1-u1`: **giống hệt trước** (so ảnh với nhánh `main`).
   - Console không có lỗi mới.

## 6. Git

- **Tạo nhánh `hn1-khung-m11` từ `main` hiện tại ở máy.** Một commit: `Học ngược Đợt 1: khung sản phẩm cho học phần và Trợ lý chăm sóc khách hàng (HP 11)`, kèm danh sách thay đổi.
- **Không push, không merge.** Không commit `_upstream/`, `dist/`, `node_modules/`, `graphify-out/`, báo cáo bàn giao.

## 7. Báo cáo bàn giao

Viết `08_Hoc_Nguoc_Tu_San_Pham/BAO_CAO_DOT_1.md` (không commit): nhánh và hash; output các bước ở 5.2; các con số thực tế từ test `agentEngine`; ảnh chụp; quyết định tự đưa ra khi đặc tả không nói rõ; những gì chưa làm được; **ghi chú cho các đợt sau** (điều gì trong khung nên đổi trước khi làm Học phần 1–10). Nếu đặc tả mâu thuẫn với code hiện tại thì **dừng lại và ghi vào báo cáo, không tự đoán**.
