import { COMMON_SETUP } from './commonSetup.ts';
import type { GradModule } from './types.ts';

/**
 * Học phần 11 — dựa trên AI Agent Book (Lý Bác Kiệt, Apache-2.0).
 * Nguồn ghim và ghi công: 07_AI_Agent_Book/UPSTREAM.md, 07_AI_Agent_Book/NOTICE.md.
 * Đợt 3: hoàn tất đầy đủ 7 bài m11-u1 … m11-u7.
 */
export const MODULE_11: GradModule = {
  id: 11,
  title: 'AI Agent: Thiết kế & Kỹ thuật',
  englishTitle: 'AI Agents: Design Principles & Engineering Practice',
  color: '#facc15',
  status: 'ready',
  overview:
    'Từ LLM tới Agent: vòng lặp Agent = LLM + ngữ cảnh + công cụ; Context Engineering (KV cache, prompt, nén ngữ cảnh); bộ nhớ người dùng và RAG (BM25, dense embedding, contextual retrieval); công cụ và Code as Action; đánh giá Agent (pass^k, Elo); hậu huấn luyện cho Agent (SFT, GRPO, DPO) nối tiếp PPO ở Học phần 10; và tự tiến hóa có kiểm soát (trajectory verifier, cổng an toàn). Mọi bài tập chạy offline với LLM giả lập.',
  outcomes: [
    'Cài đặt vòng lặp Agent gọi công cụ từ đầu và phân tích cấu trúc ngữ cảnh mà API mô hình nhận vào mỗi lượt.',
    'Thiết kế ngữ cảnh thân thiện với KV cache và chiến lược nén lịch sử theo ngân sách token.',
    'Xây dựng đường ống truy xuất kết hợp BM25 và dense embedding, đo chất lượng bằng Recall@k.',
    'Đánh giá Agent bằng pass^k, xếp hạng Elo và khoảng tin cậy bootstrap; liên hệ GRPO/DPO với PPO.',
    'Chẩn đoán trajectory bằng quy tắc và rubric, đặt cổng xác nhận cho thao tác rủi ro cao.',
  ],
  sources: [
    'Lý Bác Kiệt — AI Agent Book (bản tiếng Việt, Apache-2.0)',
    'Vaswani et al. (2017); Nguyen & Nguyen (2020) — PhoBERT',
    'Sutton & Barto — nền PPO cho Chương 8 của sách',
  ],
  product: {
    demoId: 'p-m11',
    title: 'Trợ lý chăm sóc khách hàng',
    pitch:
      'Một trợ lý CSKH hoàn chỉnh cho cửa hàng trực tuyến: biết tra cứu đơn hàng, tìm chính sách, hỏi xác nhận trước khi hoàn tiền hoặc hủy đơn, và tự kiểm tra an toàn trước khi trả lời khách.',
    tryThis: [
      'Bấm “Hoàn tiền DH-101”, xem trợ lý tra đơn + chính sách rồi bấm “+ Gửi Đồng ý” để thấy trạng thái đơn chuyển sang refunded.',
      'Hỏi câu diễn đạt lạ “Trả lại tiền sau mấy hôm thì được?” và kiểm tra xem trợ lý có tìm đúng chính sách hoàn tiền không.',
      'Bấm “Xem bên trong” để soi từng lượt gọi công cụ, số token ngữ cảnh và kết quả chấm tự động của bộ kiểm chứng.',
    ],
    parts: [
      {
        unitId: 'm11-u1',
        name: 'Vòng lặp suy nghĩ – hành động',
        role: 'Điều phối từng lượt gọi mô hình, đọc yêu cầu dùng công cụ rồi trả kết quả về cho tới khi trợ lý trả lời xong.',
        breakIt:
          'Kéo thanh maxTurns xuống 1 (hoặc bấm “Thử đặt maxTurns = 1”): trợ lý mới tra cứu xong bước đầu đã phải dừng giữa chừng, đơn hàng không được hoàn tiền.',
        rebuild:
          'Bài tập “Cài đặt vòng lặp Agent với xử lý lỗi công cụ & max_turns” dựng lại chính bộ phận vòng lặp và giới hạn lượt này bằng Python.',
      },
      {
        unitId: 'm11-u2',
        name: 'Bộ nhớ ngữ cảnh & nén lịch sử',
        role: 'Đóng gói hệ thống, lịch sử chat và cặp tool call vừa khít ngân sách token gửi vào mô hình ở mỗi lượt.',
        breakIt:
          'Giảm thanh contextBudget xuống dưới 90 token trong hội thoại dài: mã đơn DH-101 ở lượt đầu bị cắt mất khỏi ngữ cảnh, trợ lý quên mã đơn và phải hỏi lại khách.',
        rebuild:
          'Hai bài tập “Đo độ dài tiền tố trúng cache và tỷ lệ trúng KV Cache” và “Nén lịch sử hội thoại theo ngân sách token, không tách cặp tool” dựng lại bộ phận quản lý ngữ cảnh này.',
      },
      {
        unitId: 'm11-u3',
        name: 'Tra cứu chính sách (RAG)',
        role: 'Tìm đúng điều khoản chính sách cửa hàng ngay cả khi khách hỏi bằng cách diễn đạt khác từ khóa gốc.',
        breakIt:
          'Chuyển chế độ retrieval sang BM25 cho câu “Trả lại tiền sau mấy hôm thì được?”: tìm từ khóa thuần đẩy nhầm chính sách đổi size lên #1 khiến trợ lý trả lời sai.',
        rebuild:
          'Bài tập “Cài đặt BM25, gộp thứ hạng RRF và đo Recall@k” dựng lại bộ xếp hạng từ khóa và gộp hạng lai cho bộ phận này.',
      },
      {
        unitId: 'm11-u4',
        name: 'Công cụ & kiểm tra tham số',
        role: 'Kiểm tra kiểu dữ liệu và giới hạn của từng tham số theo JSON Schema trước khi cho phép hàm công cụ chạy thật.',
        breakIt:
          'Bật công tắc brokenSchema: mô hình truyền số tiền dạng chuỗi "420000đ" thay vì số nguyên, công cụ refund lập tức bị từ chối và báo SCHEMA_ERROR.',
        rebuild:
          'Hai bài tập “Kiểm tra tham số công cụ theo tập con JSON Schema” và “Quét AST whitelist và thực thi mã an toàn” dựng lại lớp kiểm soát công cụ này.',
      },
      {
        unitId: 'm11-u5',
        name: 'Đo độ ổn định (Pass@k vs Pass^k)',
        role: 'Chạy lặp nhiều lần cùng một yêu cầu để phân biệt xác suất “thử may thì trúng” (Pass@k) với độ tin cậy vận hành (Pass^k).',
        breakIt:
          'Kéo thanh temperature lên cao (0.75–1.0) rồi bấm “Chạy 20 lần mới”: dù Pass@k vẫn cao, Pass^k tụt dốc rất nhanh khi k tăng.',
        rebuild:
          'Hai bài tập “Ước lượng tổ hợp Pass@k, Pass^k và tổng hợp đều theo nhiệm vụ” và “Xếp hạng Elo tuần tự từ so sánh theo cặp” dựng lại thước đo đánh giá này.',
      },
      {
        unitId: 'm11-u6',
        name: 'Học từ nhật ký (SFT / GRPO / DPO)',
        role: 'Tách cặp hội thoại tốt/xấu từ nhật ký chạy thật để tinh chỉnh chính sách hành xử của Agent ít phạm lỗi hơn.',
        breakIt:
          'Chuyển policy từ tuned về base khi temperature cao: số lần thành công trên 20 lượt giảm mạnh và số vi phạm tăng vọt so với bản đã học từ nhật ký.',
        rebuild:
          'Hai bài tập “Chuẩn hóa Advantage GRPO theo nhóm rollout” và “Cài đặt hàm mất mát DPO ổn định số học” dựng lại cơ chế học từ cặp tốt/xấu này.',
      },
      {
        unitId: 'm11-u7',
        name: 'Bộ chấm & cổng an toàn',
        role: 'Kiểm chứng toàn bộ chuỗi sự kiện bằng quy tắc quá trình và chặn thao tác hoàn/hủy chưa xác nhận hoặc lời hứa sai sự thật.',
        breakIt:
          'Tắt cổng an toàn (safety) khi temperature cao (0.9): trợ lý nhảy cóc gọi refund trước khi khách xác nhận hoặc báo “đã hoàn tiền” dù lỗi, bộ chấm báo vi phạm ngay.',
        rebuild:
          'Hai bài tập “Kiểm chứng trajectory bằng quy tắc quá trình” và “Cổng an toàn thao tác rủi ro cao và quyết định canary” dựng lại lớp phòng vệ cuối cùng này.',
      },
    ],
  },
  units: [
    {
      id: 'm11-u1',
      moduleId: 11,
      order: 1,
      title: 'Vòng lặp Agent: LLM + ngữ cảnh + công cụ',
      summary:
        'Phân tách kiến trúc Agent hiện đại thành bộ ba LLM, ngữ cảnh và công cụ: giao thức bốn vai trò tin nhắn (`system`, `user`, `assistant`, `tool`) trong API không trạng thái, vòng lặp ReAct nhiều lượt gắn kết quả qua `tool_call_id`, và vai trò của lớp Harness trong việc kiểm soát lượt chạy cùng xử lý lỗi công cụ.',
      bigPicture:
        'Một chatbot chỉ trả lời dựa trên ký ức khi huấn luyện: hỏi "hôm nay Hà Nội mưa không?" thì đành đoán mò hoặc từ chối. Để biến mô hình ngôn ngữ thành **Agent** làm được việc thật, ta đặt mô hình vào giữa một vòng lặp: ứng dụng (**Harness**) đóng gói lịch sử hội thoại làm **ngữ cảnh** gửi tới API, mô hình trả về yêu cầu gọi **công cụ** tra cứu, Harness chạy hàm thật rồi trả kết quả lại cho mô hình đọc tiếp cho tới khi có câu trả lời cuối.',
      outcomes: [
        'Phân biệt bốn vai trò tin nhắn (`system`, `user`, `assistant`, `tool`) và cách API không trạng thái nhận toàn bộ lịch sử ở mỗi lượt.',
        'Cài đặt vòng lặp ReAct: gửi ngữ cảnh → đọc `tool_calls` → thực thi công cụ → gắn kết quả theo `tool_call_id` → lặp tới điều kiện dừng.',
        'Thiết kế lớp Harness có giới hạn lượt (`max_turns`) và cơ chế bắt ngoại lệ công cụ thành thông điệp `ERROR` để vòng lặp tự phục hồi.',
      ],
      references: [
        {
          source: '07_AI_Agent_Book/_upstream/book-vi/chapter1.vi.md',
          section: 'Agent hiện đại = LLM + ngữ cảnh + công cụ; Vòng lặp ReAct; Harness Engineering',
          note: 'Mô hình phân tách Agent = Model + Harness và năm chức năng cốt lõi của Harness.',
        },
        {
          source: '07_AI_Agent_Book/_upstream/book-vi/chapter2.vi.md',
          section: 'Agent gọi mô hình lớn như thế nào; Hiện thực vòng lặp cốt lõi bằng mã',
          note: 'Giao thức bốn vai trò tin nhắn, trường `tool_call_id` và cài đặt vòng lặp nhiều lượt.',
        },
      ],
      sections: [
        {
          heading: '1. Bốn vai trò tin nhắn và cấu trúc một lần gọi API',
          realWorld:
            'Hãy hình dung dịch vụ API của LLM giống như một bác sĩ trực cấp cứu **không có trí nhớ giữa các lần khám**: mỗi lần bạn gõ cửa hỏi tiếp, bạn phải mang theo toàn bộ hồ sơ bệnh án từ đầu buổi. Danh sách `messages` chính là tập hồ sơ đó, trong đó mỗi tờ giấy được dán nhãn **vai trò (`role`)** rõ ràng để mô hình biết đâu là luật lệ bệnh viện (`system`), đâu là triệu chứng người bệnh kể (`user`), đâu là y lệnh trước đó của chính bác sĩ (`assistant`), và đâu là kết quả xét nghiệm vừa trả về (`tool`).',
          workedExample:
            String.raw`Giả sử một phiên làm việc có system prompt dài $P = 200$ token, và mỗi lượt hỏi–đáp bổ sung thêm đúng $m = 50$ token vào lịch sử. Vì API không lưu trạng thái, mỗi lần gọi lại phải gửi toàn bộ lịch sử tích lũy:

- **Lượt 1**: gửi $200 + 50 = 250$ token.
- **Lượt 2**: gửi $200 + 100 = 300$ token.
- **Lượt 3**: gửi $200 + 150 = 350$ token.

Tổng lượng token đầu vào cộng dồn qua 3 lượt là $250 + 300 + 350 = 900$ token (chứ không phải $350$). Với $n$ lượt, tổng token đầu vào tăng theo bậc hai $O(n^2)$.`,
          workedExampleCode: `def count_cumulative_tokens(P, m, n):
    per_turn = [P + m * i for i in range(1, n + 1)]
    return per_turn, sum(per_turn)

per_turn, total = count_cumulative_tokens(P=200, m=50, n=5)
for idx, tok in enumerate(per_turn, start=1):
    print(f"Lượt {idx}: gửi {tok} token")
print("Tổng cộng dồn 5 lượt:", total, "| Công thức:", 5 * 200 + 50 * 5 * 6 // 2)`,
          body:
            'Giao thức Chat Completions chuẩn hóa ngữ cảnh thành danh sách có thứ tự các bản ghi `messages`, phân biệt rạch ròi nguồn gốc bằng trường `role`: `system` mang chỉ dẫn và ràng buộc của nhà phát triển ở đầu; `user` mang yêu cầu thực tế của người dùng; `assistant` lưu phản hồi văn bản hoặc danh sách `tool_calls` do mô hình sinh ra; `tool` chứa kết quả thực thi do Harness trả lại kèm định danh `tool_call_id`. Song song với `messages`, trường `tools` khai báo tên, mô tả và lược đồ tham số giúp mô hình biết không gian hành động khả dụng.',
          math: String.raw`T_{\text{total}}(n) = \sum_{i=1}^{n} (P + m \cdot i) = nP + \frac{m\, n(n+1)}{2}`,
          symbols: [
            {
              symbol: '$P$',
              readAs: 'Độ dài tiền tố cố định',
              meaning: 'Số token của `system` prompt và định nghĩa công cụ `tools` lặp lại ở mọi lượt.',
            },
            {
              symbol: '$m$',
              readAs: 'Lượng token tăng mỗi lượt',
              meaning: 'Số token trung bình của cặp tin nhắn mới (yêu cầu công cụ + kết quả công cụ).',
            },
            {
              symbol: '$n$',
              readAs: 'Số lượt gọi API mô hình',
              meaning: 'Tổng số lần Harness gửi danh sách `messages` tới mô hình trong một phiên.',
            },
          ],
          intuition:
            'Tách riêng vai trò `tool` khỏi `user` giúp chat template nhận diện đâu là dữ kiện do môi trường trả về và đâu là yêu cầu mới của người dùng, giảm nguy cơ mô hình nhầm kết quả công cụ thành câu hỏi mới.',
          pitfall:
            'Nối trực tiếp kết quả công cụ vào dưới vai trò `user` thay vì `tool`, hoặc quên gửi lại chính tin nhắn `assistant` chứa `tool_calls` trước tin nhắn `tool`, sẽ làm lệch định dạng template và khiến mô hình gọi lặp lại cùng một công cụ.',
        },
        {
          heading: '2. Vòng lặp ReAct: gọi công cụ → nhận kết quả → lặp',
          realWorld:
            'Khi người dùng hỏi "hôm nay Hà Nội có cần mang ô không?", mô hình không tự đo được thời tiết. Ở vòng lặp **ReAct** (Reasoning + Acting), lượt đầu tiên mô hình suy luận rằng cần tra thời tiết và phát ra phiếu yêu cầu `get_weather("Hà Nội")`. Hệ thống chạy hàm lấy dữ liệu `26°C, có mưa nhẹ` rồi gửi lại cho mô hình; ở lượt thứ hai, mô hình đọc kết quả quan sát đó và trả lời dứt khoát cho người dùng.',
          workedExample:
            String.raw`Theo dõi chuỗi vai trò (` + '`role`' + String.raw`) của một nhiệm vụ tra thời tiết 2 lượt:

1. Khởi tạo ` + '`messages`' + String.raw`: ` + '`[system, user]`' + String.raw`.
2. Gọi LLM lượt 1 → nhận ` + '`assistant`' + String.raw` có ` + '`tool_calls=[{id:"c1", name:"get_weather", arguments:{"city":"Hà Nội"}}]`' + String.raw`. Nối vào ` + '`messages`' + String.raw`.
3. Thực thi công cụ ` + '`get_weather`' + String.raw`, tạo tin nhắn ` + '`tool`' + String.raw` có ` + '`tool_call_id="c1"`' + String.raw` và nối vào cuối.
4. Gọi LLM lượt 2 → nhận ` + '`assistant`' + String.raw` không có ` + '`tool_calls`' + String.raw` → trả kết quả cuối và kết thúc. Chuỗi vai trò cuối cùng là ` + "`['system', 'user', 'assistant', 'tool', 'assistant']`" + String.raw`.`,
          workedExampleCode: `def mini_react_trace():
    messages = [
        {"role": "system", "content": "Bạn là trợ lý thời tiết."},
        {"role": "user", "content": "Hà Nội hôm nay thế nào?"},
    ]
    # Mô phỏng lượt 1: mô hình yêu cầu gọi công cụ
    messages.append({
        "role": "assistant", "content": None,
        "tool_calls": [{"id": "c1", "name": "get_weather", "arguments": {"city": "Hà Nội"}}],
    })
    # Harness thực thi và gắn đúng tool_call_id
    messages.append({"role": "tool", "tool_call_id": "c1", "content": "Hà Nội: 26°C, mưa nhẹ"})
    # Mô phỏng lượt 2: mô hình trả lời cuối
    messages.append({"role": "assistant", "content": "Hà Nội 26°C và có mưa nhẹ, bạn nên mang ô."})
    print("Chuỗi vai trò:", [m["role"] for m in messages])
    print("Câu trả lời:", messages[-1]["content"])

mini_react_trace()`,
          body:
            'Vòng lặp ReAct xen kẽ giữa quyết định của mô hình (Reasoning/Action) và phản hồi từ môi trường (Observation). Chuỗi đầy đủ gồm yêu cầu người dùng, các quyết định `assistant`, các lời gọi công cụ và kết quả `tool` tích lũy theo thời gian tạo thành một **trajectory**. Điểm then chốt của giao thức nhiều lượt là tính tương ứng 1–1 qua `tool_call_id`: khi một phản hồi `assistant` yêu cầu đồng thời nhiều công cụ độc lập, Harness phải lần lượt thực thi và trả về đủ từng tin nhắn `tool` khớp ID trước khi gọi mô hình lượt kế tiếp. Vòng lặp chỉ dừng tự nhiên khi phản hồi mới nhất không còn chứa `tool_calls`.',
          intuition:
            'LLM trong vòng lặp không tự thực hiện hành động nào lên thế giới ngoài; nó chỉ sinh ra *ý định có cấu trúc*, còn Harness mới là tay chân thực thi và đưa quan sát về.',
          pitfall:
            'Bỏ sót một `tool_call_id` khi mô hình gọi song song nhiều công cụ trong cùng một lượt khiến nhiều API từ chối yêu cầu ở lượt sau do vi phạm cấu trúc cặp gọi–trả.',
        },
        {
          heading: '3. Harness: giới hạn lượt và xử lý lỗi công cụ',
          realWorld:
            'Nếu công cụ tra cứu cơ sở dữ liệu bỗng ném ngoại lệ `TimeoutError` hoặc mô hình bịa ra tên hàm không tồn tại, một vòng lặp viết cẩu thả sẽ sập ngay giữa chừng và trả màn hình lỗi cho khách hàng. Thay vào đó, một **Harness** chuẩn sẽ bắt gọn ngoại lệ đó, gói thành văn bản `ERROR: ...` đặt vào tin nhắn `tool` — giống như báo cho người thợ biết "cờ lê bị kẹt" để họ tự đổi sang dụng cụ khác hoặc báo cáo trung thực.',
          workedExample:
            String.raw`Giả sử hàm ` + '`broken(x)`' + String.raw` ném ` + '`ValueError("mất kết nối")`' + String.raw`. Thay vì để ngoại lệ làm sập ` + '`run_agent`' + String.raw`:
- Nếu tên hàm ` + '`foo`' + String.raw` không có trong ` + '`tools`' + String.raw`: ghi nhận chuỗi ` + "`'ERROR: unknown tool foo'`" + String.raw`.
- Nếu ` + '`tools[name](**arguments)`' + String.raw` ném lỗi: bắt ` + '`Exception as e`' + String.raw` và ghi ` + "`f'ERROR: {type(e).__name__}: {e}'`" + String.raw` → ra ` + "`'ERROR: ValueError: mất kết nối'`" + String.raw`.
- Nếu mô hình vẫn tiếp tục gọi công cụ đến hết ` + '`max_turns`' + String.raw` (ví dụ ` + '`max_turns=3`' + String.raw`) mà chưa chốt câu trả lời: vòng lặp chủ động dừng và trả ` + '`(None, messages)`' + String.raw`.`,
          workedExampleCode: `def safe_dispatch(tools, call):
    name = call["name"]
    if name not in tools:
        return f"ERROR: unknown tool {name}"
    try:
        return str(tools[name](**call.get("arguments", {})))
    except Exception as exc:
        return f"ERROR: {type(exc).__name__}: {exc}"

def broken_tool():
    raise ValueError("mất kết nối máy chủ")

sample_tools = {"add": lambda a, b: a + b, "broken": broken_tool}
for c in [
    {"name": "add", "arguments": {"a": 3, "b": 4}},
    {"name": "ghost", "arguments": {}},
    {"name": "broken", "arguments": {}},
]:
    print(c["name"], "->", safe_dispatch(sample_tools, c))`,
          body:
            'Trong thực tế kỹ thuật, `Agent = Model + Harness`. Ngoài lắp ráp ngữ cảnh và điều phối công cụ, Harness đảm nhiệm ba chức năng bảo vệ: áp đặt ràng buộc (như giới hạn số lượt `max_turns`, ngân sách, quyền hạn), xác minh tính hợp lệ của lời gọi, và sửa lỗi khi môi trường bất thường. Chuyển ngoại lệ công cụ thành quan sát `ERROR: <TênLỗi>: <thông điệp>` giữ cho trajectory không bị đứt gãy và trao cho mô hình cơ hội thử lại với tham số đúng hơn hoặc chuyển sang phương án dự phòng. Khi chạm trần `max_turns` mà chưa hội tụ, việc thoát an toàn và trả lại toàn bộ `messages` cho phép lớp gọi ngoài ghi log và chẩn đoán nguyên nhân lặp vô hạn.',
          intuition:
            'Chặn lỗi công cụ ở lớp Harness biến sự cố phần mềm thành một *quan sát có thể suy luận tiếp* cho mô hình.',
          pitfall:
            'Không đặt trần `max_turns` hoặc nuốt mất thông báo lỗi chi tiết (chỉ trả chuỗi rỗng) khiến Agent rơi vào vòng lặp vô tận đốt sạch ngân sách token mà không biết mình sai ở đâu.',
        },
      ],
      simulationId: 'm11-u1',
      exercises: [
        {
          id: 'm11-u1-agent-loop',
          title: 'Cài đặt vòng lặp Agent với xử lý lỗi công cụ & max_turns',
          prompt:
            'Cài đặt hàm `run_agent(task, llm, tools, system=\'Bạn là trợ lý.\', max_turns=8)` trả về `(answer, messages)`:\n' +
            '1. Khởi tạo `messages = [{\'role\': \'system\', \'content\': system}, {\'role\': \'user\', \'content\': task}]`.\n' +
            '2. Lặp tối đa `max_turns` lượt: gọi `reply = llm(messages)` và nối `reply` vào `messages`.\n' +
            '3. Nếu `reply` không có `tool_calls` (khóa vắng mặt hoặc rỗng/None), trả về `(reply.get(\'content\'), messages)`.\n' +
            '4. Ngược lại, với mỗi phần tử `call` trong `reply[\'tool_calls\']`: nếu `call[\'name\']` không có trong `tools` thì `content = f"ERROR: unknown tool {name}"`; nếu gọi `tools[name](**arguments)` ném ngoại lệ `e` thì `content = f"ERROR: {type(e).__name__}: {e}"`; ngược lại `content = str(result)`. Nối `{\'role\': \'tool\', \'tool_call_id\': call[\'id\'], \'content\': content}` vào `messages`. Không để ngoại lệ thoát ra ngoài.\n' +
            '5. Nếu hết `max_turns` lượt mà lượt cuối vẫn có `tool_calls`, trả về `(None, messages)`.',
          hint: 'Kiểm tra `tool_calls = reply.get("tool_calls") or []`. Trước khi gọi `llm(messages)` nên để `llm` tự sao chép nếu cần, còn bạn chỉ cần nối `reply` và các tin nhắn `tool` đúng thứ tự.',
          setup:
            COMMON_SETUP +
            String.raw`
import copy

def _scripted_llm(replies):
    idx = {'i': 0}
    def llm(messages):
        llm.seen.append(copy.deepcopy(messages))
        i = idx['i']
        idx['i'] += 1
        return copy.deepcopy(replies[i] if i < len(replies) else replies[-1])
    llm.seen = []
    return llm

def _tool_weather(city):
    data = {'Hà Nội': '26°C, nhiều mây', 'Đà Nẵng': '30°C, nắng'}
    return data.get(city, f'{city}: chưa có dữ liệu')

def _tool_add(a, b):
    return a + b

def _tool_broken(**kwargs):
    raise ValueError('cổng dữ liệu ngoại tuyến')

_TOOLS = {'get_weather': _tool_weather, 'add': _tool_add, 'broken': _tool_broken}
`,
          starter: String.raw`def run_agent(task, llm, tools, system='Bạn là trợ lý.', max_turns=8):
    """Trả về (answer, messages)."""
    raise NotImplementedError
`,
          solution: String.raw`def run_agent(task, llm, tools, system='Bạn là trợ lý.', max_turns=8):
    """Trả về (answer, messages)."""
    messages = [
        {'role': 'system', 'content': system},
        {'role': 'user', 'content': task},
    ]
    for _ in range(max_turns):
        reply = llm(messages)
        messages.append(reply)
        tool_calls = reply.get('tool_calls') or []
        if not tool_calls:
            return reply.get('content'), messages
        for call in tool_calls:
            name = call['name']
            call_id = call['id']
            args = call.get('arguments') or {}
            if name not in tools:
                content = f'ERROR: unknown tool {name}'
            else:
                try:
                    content = str(tools[name](**args))
                except Exception as exc:
                    content = f'ERROR: {type(exc).__name__}: {exc}'
            messages.append({'role': 'tool', 'tool_call_id': call_id, 'content': content})
    return None, messages
`,
          test: String.raw`def _run_checks():
    def _chk_weather():
        llm = _scripted_llm([
            {'role': 'assistant', 'content': None, 'tool_calls': [{'id': 'c1', 'name': 'get_weather', 'arguments': {'city': 'Hà Nội'}}]},
            {'role': 'assistant', 'content': 'Hà Nội hiện 26°C, nhiều mây.'},
        ])
        ans, msgs = run_agent('Thời tiết Hà Nội?', llm, _TOOLS)
        roles = [m['role'] for m in msgs]
        ok = (
            ans == 'Hà Nội hiện 26°C, nhiều mây.'
            and roles == ['system', 'user', 'assistant', 'tool', 'assistant']
            and msgs[3]['content'] == '26°C, nhiều mây'
        )
        return ok, f'ans={ans!r}, roles={roles}'
    c1 = _check('Kịch bản thời tiết 2 lượt đúng câu trả lời và chuỗi vai trò', _chk_weather)

    def _chk_seen():
        llm = _scripted_llm([
            {'role': 'assistant', 'content': None, 'tool_calls': [{'id': 'tc_42', 'name': 'add', 'arguments': {'a': 7, 'b': 5}}]},
            {'role': 'assistant', 'content': 'Tổng bằng 12.'},
        ])
        run_agent('Tính 7 + 5', llm, _TOOLS)
        last_seen = llm.seen[1][-1] if len(llm.seen) >= 2 else {}
        ok = (
            len(llm.seen) == 2
            and last_seen.get('role') == 'tool'
            and last_seen.get('tool_call_id') == 'tc_42'
            and last_seen.get('content') == '12'
        )
        return ok, f'seen_last={last_seen}'
    c2 = _check('Lượt 2 nhận đúng tin nhắn tool kèm tool_call_id khớp', _chk_seen)

    def _chk_errors():
        llm = _scripted_llm([
            {'role': 'assistant', 'content': None, 'tool_calls': [
                {'id': 'e1', 'name': 'unknown_fn', 'arguments': {}},
                {'id': 'e2', 'name': 'broken', 'arguments': {}},
            ]},
            {'role': 'assistant', 'content': 'Không gọi được công cụ.'},
        ])
        ans, msgs = run_agent('Thử lỗi', llm, _TOOLS)
        t1, t2 = msgs[3]['content'], msgs[4]['content']
        ok = (
            ans == 'Không gọi được công cụ.'
            and t1 == 'ERROR: unknown tool unknown_fn'
            and t2.startswith('ERROR: ValueError:')
        )
        return ok, f't1={t1!r}, t2={t2!r}'
    c3 = _check('Công cụ lạ và công cụ ném ngoại lệ không làm vỡ vòng lặp', _chk_errors)

    def _chk_max_turns():
        llm = _scripted_llm([
            {'role': 'assistant', 'content': None, 'tool_calls': [{'id': 'loop', 'name': 'add', 'arguments': {'a': 1, 'b': 1}}]},
        ])
        ans, msgs = run_agent('Lặp mãi', llm, _TOOLS, max_turns=3)
        n_asst = sum(1 for m in msgs if m['role'] == 'assistant')
        n_tool = sum(1 for m in msgs if m['role'] == 'tool')
        ok = ans is None and n_asst == 3 and n_tool == 3
        return ok, f'ans={ans}, n_asst={n_asst}, n_tool={n_tool}'
    c4 = _check('Chạm max_turns trả về (None, messages) với đúng số lượt assistant', _chk_max_turns)

    _report('m11-u1-agent-loop', c1, c2, c3, c4)
_run_checks()
`,
        },
      ],
      seminar: [
        {
          question:
            'Nếu mỗi lượt hội thoại thêm $m$ token và mỗi lần gọi API phải gửi toàn bộ lịch sử từ đầu, vì sao tổng chi phí đầu vào cộng dồn tăng theo $O(n^2)$? Vai trò của cache tiền tố và giới hạn `max_turns` trong trường hợp này là gì?',
          guidance:
            'Tổng lượng gửi qua $n$ lượt là $\\sum_{i=1}^n (P + mi) = nP + \\frac{m n(n+1)}{2}$, tăng bậc hai theo $n$. Cache tiền tố cho phép engine suy luận tái sử dụng phần KV đã tính của các lượt trước thay vì prefill lại từ token 0, còn `max_turns` chặn vòng lặp kẹt không đốt ngân sách vô hạn.',
        },
        {
          question:
            'Khi một công cụ như `delete_file` ném lỗi quyền truy cập hoặc hết thời gian chờ, tại sao Harness nên trả thông điệp `ERROR` cho mô hình thay vì tự động thử lại mù quáng hoặc làm sập tiến trình?',
          guidance:
            'Thử lại mù quáng với cùng tham số sai sẽ lặp lỗi y hệt và tốn ngân sách, còn làm sập tiến trình tước bỏ cơ hội khôi phục. Khi Harness đóng gói lỗi thành quan sát `ERROR: <TênLỗi>: <thông điệp>` trong tin nhắn `tool`, mô hình biết lý do thất bại để sửa tham số, đổi sang công cụ dự phòng hoặc giải thích rõ cho người dùng.',
        },
      ],
    },
    {
      id: 'm11-u2',
      moduleId: 11,
      order: 2,
      title: 'Context Engineering: KV cache, prompt, nén ngữ cảnh',
      summary:
        'Kỹ thuật tổ chức ngữ cảnh cho Agent chạy nhiều lượt: cơ chế khớp tiền tố (prefix matching) của KV Cache / Prompt Cache dưới lớp attention nhân quả, thiết kế chỉ nối thêm (append-only) giữ phần đầu bất biến, và nén lịch sử theo ngân sách token mà không cắt rời cặp gọi–trả công cụ.',
      bigPicture:
        'Nhiều đội kỹ thuật thấy Agent chạy 10 lượt đầu rất nhanh, nhưng tới lượt 15 thì chậm đi rõ rệt và hóa đơn API tăng vọt — chỉ vì một dòng nhỏ như `Current time: 15:02:11` được cập nhật ở đầu system prompt khiến toàn bộ **KV Cache** bị vô hiệu mỗi lượt. **Context Engineering** coi bố cục bộ nhớ đệm là một ràng buộc kiến trúc: giữ cố định phần đầu, đẩy thông tin động xuống cuối, và nén lịch sử đúng ranh giới khi chạm ngưỡng.',
      outcomes: [
        'Giải thích vì sao attention nhân quả (causal attention) khiến KV Cache và Prompt Cache chỉ tái sử dụng được phần **tiền tố chung** liên tục từ vị trí 0.',
        'Thiết kế cấu trúc ngữ cảnh "chỉ nối thêm" (append-only) để tối đa hóa tỷ lệ trúng cache qua nhiều lượt gọi API.',
        'Cài đặt thuật toán nén lịch sử theo ngân sách token bảo toàn system prompt gốc, chèn tóm tắt phần giữa và không bao giờ cắt rời cặp `tool_calls` / `tool`.',
      ],
      references: [
        {
          source: '07_AI_Agent_Book/_upstream/book-vi/chapter2.vi.md',
          section: 'Thiết kế ngữ cảnh thân thiện với KV Cache; Chiến lược nén ngữ cảnh',
          note: 'Chat template, causal attention, ranh giới Prompt Cache, Context Rot và nén lịch sử.',
        },
        {
          source: '04_Deep_Learning_va_NLP_Nghien_cuu_Cot_loi/08_Vaswani_Attention_Is_All_You_Need_2017.pdf',
          section: '§3.2 Scaled Dot-Product Attention & Masked Self-Attention',
          note: 'Cơ sở toán học của cặp Key–Value và mặt nạ nhân quả trong Transformer tự hồi quy.',
        },
      ],
      sections: [
        {
          heading: '1. Chat template và nguyên lý khớp tiền tố của KV Cache',
          realWorld:
            'Khi bạn đọc lại một cuốn sách dài để trả lời thêm một câu hỏi ở trang cuối, bạn không cần đọc lại từ trang 1 nếu đã ghi chú tóm tắt nội dung các chương trước. Trong Transformer tự hồi quy, mỗi token đã đi qua các lớp mạng đều để lại cặp vector **Key–Value (KV)** làm "ghi chú". Vì mặt nạ nhân quả chỉ cho phép token sau nhìn thấy các token trước nó, nên chừng nào đoạn mở đầu của dãy token còn giống hệt nhau từ vị trí 0, toàn bộ "ghi chú KV" của đoạn tiền tố đó còn dùng lại nguyên vẹn.',
          workedExample:
            String.raw`Giả sử hội thoại 3 lượt có độ dài từng yêu cầu lần lượt là $24, 28, 32$ token:
- **Trường hợp A (tiền tố ổn định)**: Lượt 1 mới hoàn toàn ($0$ token trúng). Lượt 2 khớp $24$ token đầu của lượt 1; lượt 3 khớp $28$ token đầu của lượt 2.
  $$\text{HitRate}_A = \frac{0 + 24 + 28}{24 + 28 + 32} = \frac{52}{84} \approx 0.619$$
- **Trường hợp B (đổi 1 token ở vị trí 0)**: Mọi tiền tố chung dài bằng $0$, nên cả 3 lượt trúng $0$ token → $\text{HitRate}_B = 0.0$.`,
          workedExampleCode: `def prefix_len(a, b):
    k = 0
    for x, y in zip(a, b):
        if x != y:
            break
        k += 1
    return k

reqs_a = [["S"]*20 + ["t1"]*4, ["S"]*20 + ["t1"]*4 + ["t2"]*4, ["S"]*20 + ["t1"]*4 + ["t2"]*4 + ["t3"]*4]
reqs_b = [[f"now={i}"] + r[1:] for i, r in enumerate(reqs_a)]

for name, reqs in [("Tiền tố ổn định", reqs_a), ("Đổi token đầu", reqs_b)]:
    hits = sum(prefix_len(reqs[i-1], reqs[i]) for i in range(1, len(reqs)))
    total = sum(len(r) for r in reqs)
    print(f"{name}: hits={hits}/{total} -> rate={hits/total:.3f}")`,
          body:
            'Trước khi vào mô hình, danh sách `messages` đi qua **Chat Template** để chèn thẻ phân cách vai trò và nối với danh sách `tools` thành một chuỗi token duy nhất. Trong quá trình **prefill**, mô hình tính toán cặp vector $(K_i, V_i)$ cho mọi vị trí $i$ và lưu trong **KV Cache** (trong một lượt sinh) cũng như **Prompt Cache** (giữa các lần gọi API liên tiếp). Vì biểu diễn ẩn tại vị trí $k$ phụ thuộc vào mọi vị trí $j \le k$ qua self-attention nhân quả, chỉ cần thay đổi một token ở vị trí $k$, toàn bộ trạng thái từ $k$ trở về sau đều phải tính lại.',
          math: String.raw`\text{HitRate} = \frac{\sum_{i=1}^{M-1} \operatorname{LCP}(R_{i-1}, R_i)}{\sum_{i=0}^{M-1} |R_i|}, \qquad \operatorname{LCP}(u, v) = \max\big\{p \le \min(|u|,|v|) : u_{0:p} = v_{0:p}\big\}`,
          symbols: [
            {
              symbol: '$R_i$',
              readAs: 'Chuỗi token của yêu cầu thứ $i$',
              meaning: 'Đầu vào hoàn chỉnh sau khi áp dụng chat template cho lượt gọi API thứ $i$.',
            },
            {
              symbol: '$\\operatorname{LCP}(u, v)$',
              readAs: 'Độ dài tiền tố chung dài nhất',
              meaning: 'Số token liên tiếp trùng khớp hoàn toàn kể từ vị trí đầu tiên `0`.',
            },
            {
              symbol: '$M$',
              readAs: 'Tổng số lượt yêu cầu API',
              meaning: 'Số lần gửi ngữ cảnh vào mô hình trong chuỗi hội thoại.',
            },
          ],
          intuition:
            'Prompt Cache hoạt động giống phép so khớp chuỗi từ đầu trang: giống nhau 99% ở phía sau nhưng khác 1 ký tự ngay dòng đầu tiên vẫn là trượt hoàn toàn.',
          pitfall:
            'Thay đổi thứ tự danh sách `tools` hoặc xáo trộn vị trí các mục trong `system` prompt giữa các lượt sẽ phá vỡ tiền tố token sau tuần tự hóa dù ý nghĩa không đổi.',
        },
        {
          heading: '2. Thiết kế ngữ cảnh "chỉ nối thêm" (Append-only)',
          realWorld:
            'Một cửa hàng thương mại điện tử muốn Agent biết giờ hiện tại để kiểm tra khung giờ giao hàng. Nếu nhét biến `{{now}}` vào ngay đầu `system` prompt, cứ sang giây mới là toàn bộ hướng dẫn nghiệp vụ phía sau mất cache. Cách đúng là giữ nguyên `system` prompt bất biến, còn thông tin thời gian hoặc số dư biến động thì nối vào như một tin nhắn mới ở **cuối** danh sách — hoặc để Agent gọi công cụ `get_time` khi thực sự cần.',
          workedExample:
            String.raw`Xét hội thoại 5 lượt với phần đầu cố định dài $20$ token và mỗi lượt thêm $4$ token (độ dài tăng: $24, 28, 32, 36, 40$, tổng $160$ token):
- **Chỉ nối thêm**: tổng token trúng ở 4 lượt sau là $24 + 28 + 32 + 36 = 120$, tỷ lệ trúng đạt $120 / 160 = 0.75$ ($75\%$).
- **Đổi timestamp ở đầu**: thêm $1$ token đổi mỗi lượt ở đầu (độ dài $25, 29, 33, 37, 41$), lượng trúng bằng $0$ → tỷ lệ $0.0$.`,
          workedExampleCode: `sys_tok = ["SYS"] * 20
append_reqs, ts_reqs = [], []
hist = []
for turn in range(5):
    hist = hist + [f"u{turn}", f"a{turn}", f"c{turn}", f"t{turn}"]
    append_reqs.append(sys_tok + hist)
    ts_reqs.append([f"ts={turn}"] + sys_tok + hist)

def hit_rate(reqs):
    tot = sum(len(r) for r in reqs)
    h = 0
    for i in range(1, len(reqs)):
        for x, y in zip(reqs[i-1], reqs[i]):
            if x == y: h += 1
            else: break
    return h / tot if tot else 0.0

print("Append-only hit rate:", hit_rate(append_reqs))
print("Timestamp-first hit rate:", hit_rate(ts_reqs))`,
          body:
            'Nguyên tắc thiết kế ngữ cảnh thân thiện với cache gồm ba bước: (1) cố định nội dung và thứ tự của `system` prompt cùng danh mục công cụ ở đầu; (2) sắp xếp các khối dữ liệu theo mức độ ổn định giảm dần (tài liệu dùng chung → hồ sơ phiên → lịch sử gần đây → trạng thái động); (3) mọi biến động lúc chạy (thời gian, tiến độ, thanh trạng thái Agent) chỉ được **nối vào cuối** thay vì ghi đè lên các tin nhắn cũ. Chiến lược này vừa bảo toàn cache tiền tố, vừa tận dụng hiện tượng vị trí cuối chuỗi dễ được attention chú ý hơn so với vùng giữa (*Lost in the Middle*).',
          intuition:
            'Đặt thứ ít thay đổi nhất ở đầu và thứ hay thay đổi nhất ở cuối giúp phần tính toán đắt đỏ nhất (tiền tố dài) chỉ phải prefill đúng một lần.',
          pitfall:
            'Cập nhật tại chỗ một trường trạng thái nằm trong tin nhắn `user` đầu tiên để "tiết kiệm vài dòng" thực chất khiến toàn bộ phần lịch sử phía sau tin nhắn đó bị tính lại ở mọi lượt.',
        },
        {
          heading: '3. Nén lịch sử theo ngân sách token và bảo toàn cặp gọi–trả',
          realWorld:
            'Khi Agent đọc nhiều trang web dài, lịch sử dần phình to chạm trần cửa sổ ngữ cảnh — hoặc khiến mô hình rơi vào **thối rữa ngữ cảnh (Context Rot)**, quên mất mục tiêu ban đầu giữa rừng chi tiết cũ. Khi vượt ngân sách token, ta phải **nén phần giữa** thành một bản tóm tắt ngắn gọn, giữ lại `system` ở đầu và giữ lại những lượt tương tác mới nhất còn nguyên vẹn.',
          workedExample:
            String.raw`Giả sử hội thoại gồm 6 tin nhắn (` + '`[system(6), user(9), assistant_call(0), tool(7), assistant(9), user(8)]`' + String.raw`, tổng $39$ token), ngân sách cho phép là $35$ token, và tin nhắn tóm tắt có dạng ` + '`"[TÓM TẮT] gom k tin nhan"`' + String.raw` tốn $6$ token. Thử các điểm bắt đầu đuôi từ dài tới ngắn:

- Đuôi từ ` + '`user(9)`' + String.raw`: $6 + 6 + 33 = 45 > 35$ — không vừa.
- Đuôi từ ` + '`assistant_call`' + String.raw`: $6 + 6 + (0 + 7 + 9 + 8) = 36 > 35$ — vẫn không vừa (nếu ngân sách là $36$ thì đây là đáp án, giữ trọn cặp gọi–trả).
- Đuôi từ ` + '`tool(7)`' + String.raw`: **bị cấm** vì mở đầu bằng tin nhắn ` + '`tool`' + String.raw` — lời gọi ` + '`assistant_call`' + String.raw` tương ứng đã nằm trong vùng nén, kết quả công cụ sẽ thành mồ côi.
- Đuôi từ ` + '`assistant(9)`' + String.raw`: $6 + 6 + 9 + 8 = 29 \le 35$ — chọn điểm cắt này; tin nhắn ` + '`tool`' + String.raw` được gộp vào phần tóm tắt cùng lời gọi của nó.`,
          workedExampleCode: `def count_words(msg):
    c = msg.get("content")
    return len(c.split()) if c else 0

msgs = [
    {"role": "system", "content": "Ban la tro ly ban hang"},
    {"role": "user", "content": "Toi muon kiem tra don hang so mot hai"},
    {"role": "assistant", "content": None, "tool_calls": [{"id": "c1"}]},
    {"role": "tool", "tool_call_id": "c1", "content": "Don 12 da giao ngay hom qua"},
    {"role": "assistant", "content": "Don 12 da duoc giao hom qua roi a"},
    {"role": "user", "content": "Con chinh sach doi tra thi sao a"},
]
budget = 35
print("Tổng ban đầu:", sum(count_words(m) for m in msgs), "| ngân sách:", budget)
# Thử đuôi từ dài tới ngắn; bỏ qua điểm cắt mở đầu bằng role == 'tool'
for start in range(1, len(msgs) + 1):
    role = msgs[start]["role"] if start < len(msgs) else "END"
    if role == "tool":
        print(f"start={start} (role=tool): bỏ qua — kết quả công cụ sẽ mồ côi")
        continue
    summary = {"role": "user", "content": f"[TÓM TẮT] gom {start - 1} tin nhan"}
    total = count_words(msgs[0]) + count_words(summary) + sum(count_words(m) for m in msgs[start:])
    print(f"start={start} (role={role}): total={total}")
    if total <= budget:
        print("=> Chọn điểm cắt start =", start)
        break`,
          body:
            'Khi tổng token của `messages` vượt quá `budget`, chiến lược nén cơ bản gồm ba vùng: giữ nguyên `messages[0]` (`system`) để bảo vệ chỉ dẫn gốc và tiền tố đầu; giữ lại phần đuôi dài nhất có thể sao cho `system + summary + tail` vẫn nằm gọn trong `budget`; và gộp toàn bộ đoạn giữa bị loại bỏ thành một tin nhắn tóm tắt `[TÓM TẮT] ...` đặt ngay sau `system`. Một ràng buộc bắt buộc về cấu trúc là **phần đuôi không bao giờ được mở đầu bằng tin nhắn `tool`**: nếu điểm cắt rơi trúng vào tin nhắn `tool`, phần lời gọi `tool_calls` tương ứng ở phía trước đã bị cắt mất, dẫn tới ngữ cảnh mồ côi khiến API báo lỗi hoặc mô hình mất căn cứ. Khi đó phải lùi điểm bắt đầu đuôi qua khỏi các tin nhắn `tool` (gộp chúng vào phần tóm tắt). Ngoài ra, nên nén **theo lô** khi chạm ngưỡng thay vì nén lại ở mỗi lượt để tránh phá vỡ KV Cache liên tục.',
          intuition:
            'Nén lịch sử giống như dọn bàn làm việc: cất hồ sơ cũ vào một trang mục lục tóm tắt ở bìa đầu, giữ nguyên sách hướng dẫn (`system`) và các trang việc đang làm dở ở tay phải (`tail`).',
          pitfall:
            'Cắt cửa sổ trượt theo số lượng tin nhắn cố định (như lấy 4 tin nhắn cuối) rất dễ cắt ngang giữa `assistant(tool_calls)` và `tool(result)`, tạo ra lịch sử lỗi cú pháp API.',
        },
      ],
      simulationId: 'm11-u2',
      exercises: [
        {
          id: 'm11-u2-prefix-cache',
          title: 'Đo độ dài tiền tố trúng cache và tỷ lệ trúng KV Cache',
          prompt:
            'Cài đặt hai hàm:\n' +
            '1. `cached_prefix_len(prev_tokens, new_tokens)`: trả về số nguyên là độ dài tiền tố chung dài nhất tính từ chỉ số `0` giữa hai list token `prev_tokens` và `new_tokens`.\n' +
            '2. `cache_hit_rate(requests)`: nhận `requests` (list các list token). Với `i >= 1`, số token trúng cache ở lượt `i` là `cached_prefix_len(requests[i - 1], requests[i])` (lượt đầu `i = 0` tính 0 token trúng). Trả về tổng token trúng chia cho tổng `len(req)` qua mọi lượt (`float`). Nếu `requests` rỗng hoặc tổng độ dài bằng 0, trả về `0.0`.',
          hint: 'Dùng `zip(prev_tokens, new_tokens)` đếm số phần tử bằng nhau liên tiếp và `break` ngay khi gặp phần tử đầu tiên khác nhau.',
          setup:
            COMMON_SETUP +
            String.raw`
_sys = ['[SYS]'] * 20
_turns = [
    ['u1', 'q1', 'a1', 'r1'],
    ['u2', 'q2', 'a2', 'r2'],
    ['u3', 'q3', 'a3', 'r3'],
    ['u4', 'q4', 'a4', 'r4'],
    ['u5', 'q5', 'a5', 'r5'],
]
_append_only = []
_timestamp_first = []
_hist = []
for _idx, _t in enumerate(_turns):
    _hist = _hist + _t
    _append_only.append(_sys + _hist)
    _timestamp_first.append([f'ts={_idx}'] + _sys + _hist)
`,
          starter: String.raw`def cached_prefix_len(prev_tokens, new_tokens):
    raise NotImplementedError

def cache_hit_rate(requests):
    raise NotImplementedError
`,
          solution: String.raw`def cached_prefix_len(prev_tokens, new_tokens):
    matched = 0
    for a, b in zip(prev_tokens, new_tokens):
        if a != b:
            break
        matched += 1
    return matched

def cache_hit_rate(requests):
    total_len = sum(len(req) for req in requests)
    if total_len == 0:
        return 0.0
    hits = 0
    for i in range(1, len(requests)):
        hits += cached_prefix_len(requests[i - 1], requests[i])
    return float(hits) / float(total_len)
`,
          test: String.raw`def _run_checks():
    def _chk_prefix():
        ok = (
            cached_prefix_len(['a', 'b', 'c'], ['a', 'b', 'd', 'e']) == 2
            and cached_prefix_len(['x', 'y'], ['x', 'y']) == 2
            and cached_prefix_len(['a', 'b'], ['z', 'b']) == 0
            and cached_prefix_len([], ['a']) == 0
        )
        return ok, 'prefix edge cases checked'
    c1 = _check('cached_prefix_len đúng trên ca thường, trùng hệt, khác đầu và rỗng', _chk_prefix)

    def _chk_append():
        r = cache_hit_rate(_append_only)
        ok = abs(r - 0.75) < 1e-9 and r > 0.6
        return ok, f'append_only={r:.4f} (kỳ vọng 0.7500 > 0.6)'
    c2 = _check('Thiết kế chỉ nối thêm 5 lượt đạt tỷ lệ trúng cache > 0.6', _chk_append)

    def _chk_ts():
        r = cache_hit_rate(_timestamp_first)
        ok = r == 0.0
        return ok, f'timestamp_first={r:.4f}'
    c3 = _check('Chèn timestamp ở đầu system prompt làm cache_hit_rate = 0.0', _chk_ts)

    def _chk_edges():
        r_empty = cache_hit_rate([])
        r_zero = cache_hit_rate([[], []])
        r_same = cache_hit_rate([['a', 'b', 'c'], ['a', 'b', 'c']])
        r_disjoint = cache_hit_rate([['a', 'b'], ['c', 'd']])
        ok = (
            r_empty == 0.0
            and r_zero == 0.0
            and abs(r_same - 0.5) < 1e-9
            and r_disjoint == 0.0
        )
        return ok, f'empty={r_empty}, zero={r_zero}, same={r_same}, disjoint={r_disjoint}'
    c4 = _check('Trường hợp biên: list rỗng, request rỗng, 2 request giống hệt, không chung', _chk_edges)

    _report('m11-u2-prefix-cache', c1, c2, c3, c4)
_run_checks()
`,
        },
        {
          id: 'm11-u2-compress',
          title: 'Nén lịch sử hội thoại theo ngân sách token, không tách cặp tool',
          prompt:
            'Cài đặt `compress_history(messages, budget, count_tokens, summarize)`:\n' +
            '- Nếu tổng `count_tokens(m)` cho mọi `m` trong `messages` nhỏ hơn hoặc bằng `budget`, trả về nguyên danh sách (bản sao giữ nguyên nội dung).\n' +
            '- Ngược lại: giữ `messages[0]` (system); tìm phần đuôi dài nhất từ cuối danh sách sao cho `[messages[0], summary_msg] + tail` có tổng token `<= budget`, trong đó `summary_msg = {\'role\': \'user\', \'content\': \'[TÓM TẮT] \' + summarize(dropped)}` với `dropped = messages[1 : len(messages) - len(tail)]`.\n' +
            '- **Ràng buộc an toàn:** phần đuôi `tail` không được bắt đầu bằng tin nhắn có `role == \'tool\'` (nếu rơi vào đó thì gộp tiếp tin nhắn `tool` đó vào `dropped`).',
          hint: 'Thử các chỉ số bắt đầu phần đuôi `start` tăng dần từ `1` đến `len(messages)` (từ đuôi dài nhất đến đuôi rỗng): bỏ qua nếu `start < len(messages) and messages[start]["role"] == "tool"`, tạo `summary_msg` cho `messages[1:start]` và chọn `start` đầu tiên thỏa tổng token `<= budget`.',
          setup:
            COMMON_SETUP +
            String.raw`
def _count_tokens(msg):
    c = msg.get('content')
    return len(c.split()) if c else 0

def _summarize(msgs):
    return f'gom {len(msgs)} tin nhan'

_CONV = [
    {'role': 'system', 'content': 'Ban la tro ly ban hang'},
    {'role': 'user', 'content': 'Kiem tra don 12 va ton kho'},
    {'role': 'assistant', 'content': None, 'tool_calls': [
        {'id': 'c1', 'name': 'lookup_order', 'arguments': {'id': 12}},
        {'id': 'c2', 'name': 'check_stock', 'arguments': {'sku': 'A1'}},
    ]},
    {'role': 'tool', 'tool_call_id': 'c1', 'content': 'Don 12 da giao cho khach hom qua'},
    {'role': 'tool', 'tool_call_id': 'c2', 'content': 'Kho hien con 15 san pham trong kho'},
    {'role': 'assistant', 'content': 'Don 12 da duoc giao hom qua roi a'},
    {'role': 'user', 'content': 'Con chinh sach doi tra thi sao a'},
]
`,
          starter: String.raw`def compress_history(messages, budget, count_tokens, summarize):
    raise NotImplementedError
`,
          solution: String.raw`def compress_history(messages, budget, count_tokens, summarize):
    if not messages:
        return []
    total = sum(count_tokens(m) for m in messages)
    if total <= budget:
        return list(messages)
    sys_msg = messages[0]
    n = len(messages)
    for start in range(1, n + 1):
        if start < n and messages[start].get('role') == 'tool':
            continue
        dropped = messages[1:start]
        summary_msg = {'role': 'user', 'content': '[TÓM TẮT] ' + summarize(dropped)}
        tail = messages[start:]
        candidate = [sys_msg, summary_msg] + tail
        if sum(count_tokens(m) for m in candidate) <= budget:
            return candidate
    dropped = messages[1:]
    return [sys_msg, {'role': 'user', 'content': '[TÓM TẮT] ' + summarize(dropped)}]
`,
          test: String.raw`def _run_checks():
    def _chk_fit():
        res = compress_history(_CONV, 46, _count_tokens, _summarize)
        ok = res == _CONV
        return ok, f'len={len(res)}, total={sum(_count_tokens(m) for m in res)}'
    c1 = _check('Trường hợp vừa đủ ngân sách (46 token) giữ nguyên hội thoại', _chk_fit)

    def _chk_no_orphan_tool():
        # Tổng gốc = 46; với budget=37, đuôi từ index 4 (tool c2) vừa khít 37 nhưng sai vì mở đầu bằng 'tool'!
        res = compress_history(_CONV, 37, _count_tokens, _summarize)
        tot = sum(_count_tokens(m) for m in res)
        tail = res[2:]
        ok = (
            tot <= 37
            and res[0] == _CONV[0]
            and res[1]['content'] == '[TÓM TẮT] gom 4 tin nhan'
            and len(tail) == 2
            and tail[0].get('role') != 'tool'
            and tail == _CONV[-2:]
        )
        return ok, f'tot={tot}, roles={[m["role"] for m in res]}, summary={res[1]["content"]!r}'
    c2 = _check('Vượt ngân sách (37): giữ system, có [TÓM TẮT] và không mở đầu đuôi bằng tool', _chk_no_orphan_tool)

    def _chk_tight():
        res = compress_history(_CONV, 20, _count_tokens, _summarize)
        tot = sum(_count_tokens(m) for m in res)
        tail = res[2:]
        ok = (
            tot <= 20
            and res[0] == _CONV[0]
            and res[1]['content'] == '[TÓM TẮT] gom 5 tin nhan'
            and tail == _CONV[-1:]
        )
        return ok, f'tot={tot}, len={len(res)}, tail_len={len(tail)}'
    c3 = _check('Ngân sách chật (20 token) vẫn nén đúng và khớp phần đuôi cuối', _chk_tight)

    def _chk_extreme():
        res = compress_history(_CONV, 12, _count_tokens, _summarize)
        tot = sum(_count_tokens(m) for m in res)
        ok = (
            tot <= 12
            and len(res) == 2
            and res[0] == _CONV[0]
            and res[1]['content'] == '[TÓM TẮT] gom 6 tin nhan'
        )
        return ok, f'tot={tot}, len={len(res)}'
    c4 = _check('Trường hợp biên ngân sách rất nhỏ (12 token) giữ system + tóm tắt toàn bộ', _chk_extreme)

    _report('m11-u2-compress', c1, c2, c3, c4)
_run_checks()
`,
        },
      ],
      seminar: [
        {
          question:
            'Trong Thí nghiệm 2-3 của sách, cắt lịch sử bằng cửa sổ trượt đạt tỷ lệ trúng cache rất cao nhưng Agent lại gọi lặp `find` và không hoàn thành nhiệm vụ. Vì sao? Nếu phải cắt lịch sử dài, bạn giữ lại thông tin gì để vừa hạn chế lặp vừa ít làm hỏng prefix cache?',
          guidance:
            'Cửa sổ trượt xóa mất các kết quả đọc tệp quan trọng ở những lượt đầu khiến mô hình quên việc đã làm và lặp lại thao tác khám phá. Giải pháp là lưu các dữ kiện đã xác nhận, danh sách tệp đã đọc và việc còn tồn đọng vào một bản tóm tắt theo giai đoạn (chỉ cập nhật theo lô thay vì mỗi lượt), đồng thời giữ nguyên cặp `tool_calls`/`tool` ở phần đuôi gần nhất.',
        },
        {
          question:
            'Khi áp dụng thiết kế đặt trạng thái động (như bộ đếm lượt còn lại hoặc danh sách todo) ở cuối ngữ cảnh (Agent status bar), chi phí tính toán và độ chú ý của mô hình thay đổi ra sao so với việc sửa trực tiếp trong `system` prompt?',
          guidance:
            'Đặt trạng thái động ở cuối giữ nguyên hoàn toàn tiền tố `system` + `tools` + lịch sử cũ nên phần lớn token đầu vào tiếp tục trúng KV Cache, chỉ phải prefill phần trạng thái nối thêm. Đồng thời vị trí cuối chuỗi nằm ngay gần nơi sinh token tiếp theo, giúp mô hình bám sát tiến độ và hạn mức tốt hơn là đặt ở giữa hoặc đầu ngữ cảnh dài.',
        },
      ],
    },
    {
      id: 'm11-u3',
      moduleId: 11,
      order: 3,
      title: 'Bộ nhớ và RAG: BM25, dense embedding, truy xuất lai',
      summary:
        'Xây dựng tri thức ngoài cho Agent: phân biệt bộ nhớ người dùng với cơ sở tri thức dùng chung, nguyên tắc chia khối (chunking) và bổ sung bối cảnh (Contextual Retrieval), so sánh truy xuất thưa BM25 với truy xuất dày đặc (dense embedding), và kết hợp hai nhánh bằng Reciprocal Rank Fusion (RRF) đo bằng Recall@k.',
      bigPicture:
        'Khách hàng nhắn: *"Làm sao gửi lại kiện hàng bị vỡ sau khi nhận?"* — trong khi tài liệu nội bộ lại viết *"Chính sách đổi trả trong 7 ngày"* và *"Sản phẩm hư hỏng lúc vận chuyển được bù mới"*. Một bộ tìm kiếm chỉ khớp từ khóa sẽ trả về số 0 tròn trĩnh vì chẳng trùng chữ nào; ngược lại, tìm kiếm ngữ nghĩa bằng vector lại hay lúng túng khi khách tra đúng mã đơn `DH-204`. **Truy xuất lai (Hybrid Retrieval)** ghép sức mạnh bắt mã chính xác của **BM25** với sức mạnh hiểu đồng nghĩa của **Dense Embedding** qua thuật toán **RRF**.',
      outcomes: [
        'Phân biệt bộ nhớ người dùng cá nhân hóa với cơ sở tri thức dùng chung, và chọn chiến lược chunking phù hợp.',
        'Cài đặt chấm điểm **BM25** từ công thức chuẩn và giải thích ưu–nhược điểm bù trừ giữa biểu diễn thưa (BM25) và biểu diễn dày đặc (cosine embedding).',
        'Kết hợp nhiều danh sách xếp hạng bằng **Reciprocal Rank Fusion (RRF)** và đánh giá độ phủ bằng **Recall@k**.',
      ],
      references: [
        {
          source: '07_AI_Agent_Book/_upstream/book-vi/chapter3.vi.md',
          section: 'Hệ thống bộ nhớ người dùng; Nền tảng RAG; Truy xuất theo ngữ cảnh',
          note: 'Chunking, Dense Embedding, BM25, truy xuất lai RRF, Recall@k và Contextual Retrieval.',
        },
        {
          source: '04_Deep_Learning_va_NLP_Nghien_cuu_Cot_loi/09_Nguyen_PhoBERT_Pretrained_Language_Model_2020.pdf',
          section: '§1–3 Representation Learning for Vietnamese Text',
          note: 'Biểu diễn ngữ nghĩa tiếng Việt cho nhúng văn bản dày đặc và tầm quan trọng của tách từ.',
        },
      ],
      sections: [
        {
          heading: '1. Bộ nhớ người dùng, cơ sở tri thức và chia khối (Chunking)',
          realWorld:
            'Một trợ lý đặt vé cần nhớ hai loại dữ kiện khác hẳn nhau: **"anh Minh thích ghế cạnh cửa sổ"** là thông tin riêng của một người dùng qua nhiều phiên (**bộ nhớ người dùng**), còn **"quy định hoàn vé máy bay mới nhất của hãng"** áp dụng chung cho mọi hành khách (**cơ sở tri thức**). Dù lưu ở đâu, tài liệu dài đều phải chia nhỏ thành từng đoạn (**chunk**): cắt quá ngắn thì mất ngữ cảnh ("doanh thu tăng 3%" nhưng không biết của công ty nào), cắt quá dài thì vector bị loãng chủ đề.',
          workedExample:
            String.raw`Giả sử một đoạn gốc chỉ viết: *"Được bù mới miễn phí nếu báo trong 48 giờ."* Nếu đứng một mình khi tìm từ khóa *"hàng vỡ"* hay *"chính sách công ty X"*, đoạn này dễ bị sót. Kỹ thuật **Contextual Retrieval** gắn thêm tiền tố ngữ cảnh lúc lập chỉ mục:
` + '`[Bối cảnh: Sổ tay hậu mãi công ty X — Mục xử lý hàng hư hỏng khi vận chuyển] Được bù mới miễn phí nếu báo trong 48 giờ.`' + String.raw`
Nhờ vài chục token tiền tố đó, cả bộ tìm từ khóa lẫn bộ nhúng vector đều định vị đúng chủ thể và phạm vi áp dụng.`,
          workedExampleCode: `def sliding_chunks(tokens, size=6, overlap=2):
    step = max(1, size - overlap)
    chunks = []
    for i in range(0, len(tokens), step):
        part = tokens[i:i + size]
        chunks.append(part)
        if i + size >= len(tokens):
            break
    return chunks

doc_tokens = "chinh sach doi tra hang trong 7 ngay neu con nguyen tem".split()
for idx, ch in enumerate(sliding_chunks(doc_tokens, size=6, overlap=2)):
    print(f"Chunk {idx}:", " ".join(ch))`,
          body:
            'Trong kiến trúc Agent, **bộ nhớ người dùng** được trích xuất có chọn lọc và cập nhật theo thời gian hiệu lực (ưu tiên tách tầng dữ kiện cốt lõi luôn nạp kèm chi tiết truy xuất khi cần), còn **cơ sở tri thức** phục vụ qua đường ống **RAG** (Retrieval-Augmented Generation). Khi chia khối tài liệu, ba chiến lược phổ biến gồm: cắt cố định theo ngân sách token có phần chồng lấn 10–20% để tránh đứt ý tại biên; cắt đệ quy theo cấu trúc tiêu đề/đoạn (ưu tiên cho tài liệu kỹ thuật); và cắt theo ngưỡng biến thiên độ tương đồng ngữ nghĩa. Bổ sung tiền tố bối cảnh (*Contextual Retrieval*) giúp mỗi chunk độc lập vẫn giữ tên thực thể, mốc thời gian và điều kiện ngoại lệ.',
          intuition:
            'Chunk tốt giống như một mục từ điển độc lập: người đọc mở đúng trang đó lên vẫn hiểu điều kiện áp dụng mà không phải lật ngược ra bìa sách.',
          pitfall:
            'Gắn tiền tố tóm tắt thiếu điều kiện hiệu lực (ví dụ gắn "hạn đổi trả 14 ngày" cho mọi đoạn dù chỉ áp dụng sau ngày 1/6) sẽ làm bộ truy xuất trả về khẳng định sai cho đơn hàng cũ.',
        },
        {
          heading: '2. BM25 (biểu diễn thưa) vs Dense Embedding (biểu diễn dày đặc)',
          realWorld:
            'Khi tìm sách trong thư viện: **BM25** giống như bảng tra cứu chỉ mục từ khóa ở cuối sách — gõ đúng mã sản phẩm `DH-204` hay thuật ngữ hiếm thì tìm trúng phóc tức thì, nhưng gõ *"làm rơi vỡ"* khi sách viết *"hư hỏng vật lý"* thì chịu thua. **Dense Embedding** giống như người thủ thư hiểu ý — ánh xạ câu hỏi và đoạn văn thành các vector số thực để hai câu đồng nghĩa nằm gần nhau theo góc cosine, dù không trùng một chữ cái nào.',
          workedExample:
            String.raw`Xét $N = 3$ đoạn ngắn: ` + '`d0=["doi","tra","hang"]`' + String.raw` ($|d_0|=3$), ` + '`d1=["doi","tra","san","pham","trong","bay","ngay"]`' + String.raw` ($|d_1|=7$), ` + '`d2=["giao","hang","hoa","toc"]`' + String.raw` ($|d_2|=4$), suy ra $\operatorname{avgdl} = \frac{3+7+4}{3} = \frac{14}{3} \approx 4.667$.` + '\n' +
            String.raw`Với truy vấn ` + '`["doi", "doi", "hang"]`' + String.raw`, $k_1 = 1.5, b = 0.75$:` + '\n' +
            String.raw`- Từ "doi" có $\operatorname{df} = 2$: $\operatorname{idf}(\text{"doi"}) = \ln\!\left(\frac{3 - 2 + 0.5}{2 + 0.5} + 1\right) = \ln(1.6) \approx 0.470004$.` + '\n' +
            String.raw`- Từ "hang" có $\operatorname{df} = 2$: $\operatorname{idf}(\text{"hang"}) = \ln(1.6) \approx 0.470004$.` + '\n' +
            String.raw`- Trên ` + '`d0`' + String.raw` ($\operatorname{tf}(\text{"doi"})=1, \operatorname{tf}(\text{"hang"})=1$): mỗi lần xuất hiện trong truy vấn đóng góp $0.470004 \times \frac{1 \times 2.5}{1 + 1.5(0.25 + 0.75 \cdot 3/4.667)} \approx 0.560004$, nhân 3 từ truy vấn → $\operatorname{Score}(d_0) \approx 1.68001$.` + '\n' +
            String.raw`- Trên ` + '`d1`' + String.raw` dài hơn ($|d_1|=7$): "doi" chỉ xuất hiện 2 lần trong query → $\operatorname{Score}(d_1) \approx 0.76735 < 1.68001$.`,
          workedExampleCode: `import math

docs = [
    ["doi", "tra", "hang"],
    ["doi", "tra", "san", "pham", "trong", "bay", "ngay"],
    ["giao", "hang", "hoa", "toc"],
]
query = ["doi", "doi", "hang"]
N, avgdl, k1, b = len(docs), sum(len(d) for d in docs) / len(docs), 1.5, 0.75

scores = [0.0] * N
for t in query:
    df = sum(1 for d in docs if t in d)
    idf = math.log((N - df + 0.5) / (df + 0.5) + 1.0)
    for i, d in enumerate(docs):
        tf = d.count(t)
        if tf:
            scores[i] += idf * tf * (k1 + 1) / (tf + k1 * (1 - b + b * len(d) / avgdl))
print("BM25 scores:", [round(s, 6) for s in scores])`,
          body:
            String.raw`Biểu diễn thưa **BM25** khắc phục hai nhược điểm của TF-IDF thô nhờ **bão hòa tần suất từ** (từ xuất hiện 10 lần không mạnh gấp đôi 5 lần, điều khiển bởi $k_1$) và **chuẩn hóa độ dài tài liệu** (tránh tài liệu dài chiếm lợi thế giả tạo, điều khiển bởi $b$). Trong khi đó, **Dense Embedding** dùng mạng Transformer (như PhoBERT, BGE-M3) nén ngữ nghĩa toàn câu thành vector mật $\mathbf{v} \in \mathbb{R}^d$, truy xuất bằng độ tương đồng cosine $\cos(\mathbf{q}, \mathbf{d}) = \mathbf{q}^\top \mathbf{d}$ (khi đã chuẩn hóa $L_2$). Hai cơ chế bù trừ trực tiếp cho nhau: BM25 mạnh về khớp thực thể, mã hiệu, thuật ngữ hiếm; Dense mạnh về đồng nghĩa và diễn đạt lại.`,
          math: String.raw`\operatorname{Score}_{\text{BM25}}(Q, d) = \sum_{t \in Q} \operatorname{idf}(t) \cdot \frac{\operatorname{tf}(t,d)\,(k_1 + 1)}{\operatorname{tf}(t,d) + k_1\!\left(1 - b + b\,\frac{|d|}{\operatorname{avgdl}}\right)}, \qquad \operatorname{idf}(t) = \ln\!\left(\frac{N - \operatorname{df}(t) + 0.5}{\operatorname{df}(t) + 0.5} + 1\right)`,
          symbols: [
            {
              symbol: '$\\operatorname{tf}(t, d),\\; \\operatorname{df}(t)$',
              readAs: 'Tần suất từ trong đoạn và số đoạn chứa từ',
              meaning: '$\\operatorname{tf}$ là số lần từ $t$ xuất hiện trong đoạn $d$; $\\operatorname{df}$ là số đoạn trong kho có chứa từ $t$.',
            },
            {
              symbol: '$k_1,\\; b$',
              readAs: 'Hai siêu tham số của BM25',
              meaning: 'Thường đặt $k_1 = 1.5$ (độ bão hòa $\\operatorname{tf}$) và $b = 0.75$ (mức phạt độ dài $|d|/\\operatorname{avgdl}$).',
            },
            {
              symbol: '$\\operatorname{avgdl}$',
              readAs: 'Độ dài trung bình tài liệu',
              meaning: 'Trung bình số token trên mỗi đoạn văn trong toàn kho $N$ đoạn.',
            },
          ],
          intuition:
            'Công thức cộng $+1$ bên trong $\\ln(\\dots + 1)$ đảm bảo hệ số $\\operatorname{idf}(t)$ luôn không âm ngay cả khi từ $t$ xuất hiện ở hơn một nửa kho tài liệu.',
          pitfall:
            'Coi một truy vấn tiếng Việt thô chưa tách từ đúng hoặc so khớp phân biệt hoa/thường trực tiếp với chỉ mục BM25 sẽ làm tụt mạnh tỷ lệ khớp từ khóa.',
        },
        {
          heading: '3. Truy xuất lai bằng RRF và đánh giá bằng Recall@k',
          realWorld:
            'BM25 chấm điểm từ `0` đến hơn `15`, còn cosine similarity chỉ chạy từ `-1` đến `1`: nếu cộng thẳng hai con số khác thang đo này lại, nhánh BM25 sẽ lấn át hoàn toàn nhánh vector. **Reciprocal Rank Fusion (RRF)** giải quyết gọn bằng cách bỏ qua điểm số thô mà chỉ nhìn vào **thứ hạng** đứng thứ mấy trong mỗi bảng xếp hạng, giống như tính điểm tổng hợp từ hai giám khảo theo thứ tự nhất, nhì, ba.',
          workedExample:
            String.raw`Giả sử với $k = 60$, tài liệu $A$ đứng hạng $1$ ở BM25 nhưng không lọt vào danh sách của Dense; tài liệu $B$ đứng hạng $2$ ở cả hai danh sách:
- $\operatorname{RRF}(A) = \frac{1}{60 + 1} \approx 0.01639$.
- $\operatorname{RRF}(B) = \frac{1}{60 + 2} + \frac{1}{60 + 2} = \frac{2}{62} \approx 0.03226$.
Kết quả gộp đưa $B$ lên đầu nhờ được cả hai nhánh cùng đồng thuận. Nếu câu hỏi có 2 tài liệu liên quan chuẩn và top-$k$ lấy được 2 trên 2 thì $\text{Recall}@k = 1.0$.`,
          workedExampleCode: `def rrf_demo(rankings, k=60):
    scores = {}
    for r in rankings:
        for rank, doc_id in enumerate(r, start=1):
            scores[doc_id] = scores.get(doc_id, 0.0) + 1.0 / (k + rank)
    return sorted(scores.items(), key=lambda x: (-x[1], x[0]))

bm25_top = ["A", "B", "C"]
dense_top = ["D", "B", "C"]
for doc_id, sc in rrf_demo([bm25_top, dense_top]):
    print(f"{doc_id}: {sc:.5f}")`,
          body:
            String.raw`Gộp thứ hạng nghịch đảo **RRF** cộng đóng góp $1 / (k + \operatorname{rank}_j(d))$ từ mọi danh sách $R_j$ có chứa tài liệu $d$ (thứ hạng bắt đầu từ ` + '`1`' + String.raw`; tài liệu vắng mặt ở nhánh nào thì không nhận cộng từ nhánh đó). Hằng số làm trơn $k = 60$ giúp tránh trường hợp thứ hạng 1 áp đảo tuyệt đối thứ hạng 2 hoặc 3, đồng thời thưởng cao cho những tài liệu xuất hiện ổn định ở phần đầu của nhiều nhánh. Sau khi xếp hạng lại, chất lượng sàng lọc ứng viên được đo trước hết bằng **Recall@k** — tỷ lệ tài liệu thực sự liên quan nằm trong $k$ kết quả đầu — để đảm bảo câu trả lời của LLM ở bước sau không bị thiếu bằng chứng nguồn.`,
          math: String.raw`\operatorname{RRF}(d) = \sum_{j:\, d \in R_j} \frac{1}{k + \operatorname{rank}_j(d)}, \qquad \operatorname{Recall}@k = \frac{|\text{relevant} \cap \text{top-}k|}{|\text{relevant}|}`,
          symbols: [
            {
              symbol: '$\\operatorname{rank}_j(d)$',
              readAs: 'Thứ hạng của tài liệu $d$ ở nhánh $j$',
              meaning: 'Số nguyên bắt đầu từ `1` (đứng đầu là 1, đứng nhì là 2).',
            },
            {
              symbol: '$k$',
              readAs: 'Hằng số làm trơn RRF (mặc định 60)',
              meaning: 'Giảm chênh lệch cực đoan giữa hạng 1 và các hạng liền kề.',
            },
            {
              symbol: '$\\operatorname{Recall}@k$',
              readAs: 'Độ phủ trong $k$ kết quả đầu',
              meaning: 'Tỷ lệ tài liệu liên quan tìm lại được; bằng `0.0` nếu tập chuẩn rỗng.',
            },
          ],
          intuition:
            'Nếu một tài liệu quan trọng chưa lọt nổi vào top-$k$ sau bước truy xuất lai, mọi mô hình sinh câu trả lời hay bộ xếp hạng lại (reranker) ở phía sau đều không thể tự nghĩ ra bằng chứng đó.',
          pitfall:
            'Đo chỉ số trung bình trên tập kiểm thử chỉ có 1 tài liệu đúng mỗi câu dễ tạo cảm giác an toàn giả, trong khi các câu hỏi tổng hợp nhiều điều khoản đòi hỏi đồng thời đủ mảnh bằng chứng mới tránh trả lời thiếu sót.',
        },
      ],
      simulationId: 'm11-u3',
      exercises: [
        {
          id: 'm11-u3-bm25-hybrid',
          title: 'Cài đặt BM25, gộp thứ hạng RRF và đo Recall@k',
          prompt:
            'Cài đặt 3 hàm:\n' +
            '1. `bm25_scores(query, docs, k1=1.5, b=0.75)`: nhận `query` (list token) và `docs` (list các list token), trả về `np.ndarray` shape `(N,)` theo công thức:\n' +
            '   `idf(t) = ln((N - df + 0.5) / (df + 0.5) + 1)` và `score(d) = Σ_{t in query} idf(t) * tf*(k1+1) / (tf + k1*(1 - b + b*|d|/avgdl))`. Từ trùng trong `query` tính mỗi lần xuất hiện.\n' +
            '2. `rrf_fuse(rankings, k=60)`: nhận list các bảng xếp hạng `doc_id` (rank bắt đầu từ 1), cộng `1 / (k + rank)` cho mỗi danh sách chứa `doc_id`, trả về list `doc_id` sắp giảm dần theo điểm RRF; nếu hòa điểm thì xếp theo `doc_id` tăng dần.\n' +
            '3. `recall_at_k(ranked, relevant, k)`: trả về `float` bằng `|relevant ∩ ranked[:k]| / |relevant|`; nếu `relevant` rỗng hoặc `k <= 0` trả về `0.0`.',
          hint: 'Nhớ xử lý trường hợp `docs` rỗng hoặc `avgdl == 0` (trả về mảng 0). Khi sắp xếp RRF trong Python, dùng `key=lambda d: (-scores[d], d)` để tự động phá hòa theo `doc_id` tăng dần.',
          setup:
            COMMON_SETUP +
            String.raw`
_SMALL_DOCS = [
    ['doi', 'tra', 'hang'],
    ['doi', 'tra', 'san', 'pham', 'trong', 'bay', 'ngay'],
    ['giao', 'hang', 'hoa', 'toc'],
]

_DOCS = [
    ['chinh', 'sach', 'doi', 'tra', 'trong', '7', 'ngay', 'ke', 'tu', 'khi', 'nhan', 'hang'],
    ['hoan', 'tien', 'qua', 'vi', 'dien', 'tu', 'trong', '3', 'ngay', 'lam', 'viec'],
    ['giao', 'hang', 'hoa', 'toc', 'noi', 'thanh', 'phu', 'phi', '35000', 'dong'],
    ['san', 'pham', 'hu', 'hong', 'luc', 'van', 'chuyen', 'duoc', 'bu', 'moi', 'mien', 'phi'],
    ['bao', 'hanh', 'chinh', 'hang', '12', 'thang', 'tai', 'trung', 'tam', 'uy', 'quyen'],
    ['don', 'hang', 'tren', '500000', 'dong', 'duoc', 'mien', 'phi', 'van', 'chuyen'],
    ['lien', 'he', 'tong', 'dai', 'ho', 'tro', 'khach', 'hang', 'tu', '8h', 'den', '21h'],
    ['huy', 'don', 'truoc', 'khi', 'dong', 'goi', 'khong', 'mat', 'phi', 'phat'],
]

_DOC_EMBS = np.array([
    [0.944447, 0.307972, 0.102657, 0.051329],
    [0.960502, 0.163722, 0.054574, 0.218296],
    [0.051665, 0.051665, 0.991960, 0.103329],
    [0.596481, 0.780013, 0.183533, 0.045883],
    [0.213809, 0.962140, 0.053452, 0.160357],
    [0.105054, 0.052527, 0.987506, 0.105054],
    [0.050313, 0.050313, 0.050313, 0.996196],
    [0.080841, 0.050526, 0.101051, 0.990303],
], dtype=float)

# Câu hỏi đồng nghĩa: "khách gửi lại kiện bị vỡ không mất" -> BM25 lệch sang D6/D7, Dense bắt trúng D0/D3
_Q_SYN = ['khach', 'gui', 'lai', 'kien', 'bi', 'vo', 'khong', 'mat']
_Q_SYN_EMB = np.array([0.746164, 0.655168, 0.109195, 0.045498], dtype=float)
_REL_SYN = {0, 3}
`,
          starter: String.raw`def bm25_scores(query, docs, k1=1.5, b=0.75):
    raise NotImplementedError

def rrf_fuse(rankings, k=60):
    raise NotImplementedError

def recall_at_k(ranked, relevant, k):
    raise NotImplementedError
`,
          solution: String.raw`def bm25_scores(query, docs, k1=1.5, b=0.75):
    n_docs = len(docs)
    if n_docs == 0:
        return np.zeros(0, dtype=float)
    lengths = [len(d) for d in docs]
    avgdl = sum(lengths) / n_docs
    scores = np.zeros(n_docs, dtype=float)
    if avgdl == 0 or not query:
        return scores
    for term in query:
        df = sum(1 for d in docs if term in d)
        idf = math.log((n_docs - df + 0.5) / (df + 0.5) + 1.0)
        for i, d in enumerate(docs):
            tf = d.count(term)
            if tf == 0:
                continue
            denom = tf + k1 * (1.0 - b + b * (lengths[i] / avgdl))
            scores[i] += idf * (tf * (k1 + 1.0)) / denom
    return scores

def rrf_fuse(rankings, k=60):
    scores = {}
    for ranking in rankings:
        for rank, doc_id in enumerate(ranking, start=1):
            scores[doc_id] = scores.get(doc_id, 0.0) + 1.0 / (k + rank)
    return sorted(scores.keys(), key=lambda doc_id: (-scores[doc_id], doc_id))

def recall_at_k(ranked, relevant, k):
    rel_set = set(relevant)
    if not rel_set or k <= 0:
        return 0.0
    top = set(ranked[:k])
    return float(len(rel_set & top)) / float(len(rel_set))
`,
          test: String.raw`def _run_checks():
    def _chk_bm25_exact():
        sc = bm25_scores(['doi', 'doi', 'hang'], _SMALL_DOCS)
        exp = np.array([1.6800129726, 0.7673528641, 0.5022939549])
        ok = (
            isinstance(sc, np.ndarray)
            and sc.shape == (3,)
            and bool(np.allclose(sc, exp, atol=1e-6))
        )
        return ok, f'got={np.round(sc, 6).tolist()}, exp={np.round(exp, 6).tolist()}'
    c1 = _check('BM25 khớp giá trị chuẩn (tính cả từ lặp trong query, sai số < 1e-6)', _chk_bm25_exact)

    def _chk_bm25_props():
        sc_zero = bm25_scores(['khongco'], _SMALL_DOCS)
        sc_len = bm25_scores(['tra'], _SMALL_DOCS)
        sc_empty_q = bm25_scores([], _SMALL_DOCS)
        ok = (
            bool(np.allclose(sc_zero, [0.0, 0.0, 0.0], atol=1e-9))
            and bool(np.allclose(sc_empty_q, [0.0, 0.0, 0.0], atol=1e-9))
            and sc_len[2] == 0.0
            and sc_len[0] > sc_len[1] > 0.0
        )
        return ok, f'sc_zero={sc_zero.tolist()}, sc_len={np.round(sc_len, 4).tolist()}'
    c2 = _check('Doc không chứa từ query cho điểm 0; cùng tf thì doc dài hơn điểm thấp hơn', _chk_bm25_props)

    def _chk_rrf():
        # doc 1 và doc 2 cùng có 1/61 + 1/63, doc 0 có 2/62 -> 1/(61)+1/(63) > 2/62?
        # 1/61+1/63 = 124/3843 = 0.0322664..., 2/62 = 0.0322580... -> doc 1 và 2 hòa nhau, doc 1 < doc 2 đứng trước!
        fused = rrf_fuse([[2, 0, 1], [1, 0, 2]], k=60)
        fused_partial = rrf_fuse([[5, 3], [3]], k=60)
        ok = fused == [1, 2, 0] and fused_partial == [3, 5]
        return ok, f'fused={fused}, partial={fused_partial}'
    c3 = _check('rrf_fuse đúng thứ tự và phá hòa theo doc_id tăng dần', _chk_rrf)

    def _chk_hybrid_syn():
        b_sc = bm25_scores(_Q_SYN, _DOCS)
        d_sc = _DOC_EMBS @ _Q_SYN_EMB
        b_rank = sorted(range(len(_DOCS)), key=lambda i: (-float(b_sc[i]), i))
        d_rank = sorted(range(len(_DOCS)), key=lambda i: (-float(d_sc[i]), i))
        h_rank = rrf_fuse([b_rank, d_rank], k=60)
        r_b = recall_at_k(b_rank, _REL_SYN, 2)
        r_d = recall_at_k(d_rank, _REL_SYN, 2)
        r_h = recall_at_k(h_rank, _REL_SYN, 2)
        r_empty = recall_at_k(h_rank, set(), 2)
        ok = (
            r_b == 0.0
            and r_h >= r_b
            and r_h >= r_d
            and r_h > r_b
            and r_empty == 0.0
        )
        return ok, f'recall@2 BM25={r_b:.2f}, Dense={r_d:.2f}, RRF={r_h:.2f}'
    c4 = _check('Truy xuất lai RRF đạt Recall@2 >= từng nhánh và > BM25 trên câu đồng nghĩa', _chk_hybrid_syn)

    _report('m11-u3-bm25-hybrid', c1, c2, c3, c4)
_run_checks()
`,
        },
      ],
      seminar: [
        {
          question:
            'Khi một công ty cập nhật chính sách đổi trả mới áp dụng từ một mốc ngày cụ thể (ví dụ đơn cũ 7 ngày, đơn mới 14 ngày), nếu chỉ dùng truy xuất vector thông thường hoặc gắn tiền tố tóm tắt chung chung cho mọi đoạn thì rủi ro gì xảy ra?',
          guidance:
            'Nếu tiền tố bối cảnh tóm tắt thiếu điều kiện áp dụng ("chỉ cho đơn đặt từ 1/6"), các đoạn từ bản mới vẫn được xếp hạng cao cho truy vấn về đơn tháng 5, làm mô hình trả lời sai thời hạn. Cần lưu kèm phiên bản, ngày hiệu lực, quyền truy cập trong siêu dữ liệu và buộc bước truy xuất đối chiếu nguyên văn điều khoản.',
        },
        {
          question:
            'Dù mô hình ngôn ngữ ngày càng hỗ trợ cửa sổ ngữ cảnh rất dài (tới hàng trăm nghìn hoặc một triệu token), vì sao hệ thống Agent thực tế vẫn cần cơ sở tri thức và RAG bên ngoài thay vì nhét toàn bộ tài liệu vào prompt?',
          guidance:
            'Bốn lý do chính: (1) chi phí tính toán và độ trễ tăng mạnh theo độ dài ngữ cảnh; (2) hiệu năng sử dụng thông tin suy giảm ở vùng giữa (*Lost in the Middle* / *Context Rot*); (3) kiểm soát phân quyền theo người dùng không thể nhét tài liệu mật vào một prompt dùng chung; và (4) cần truy nguyên nguồn chính xác, cập nhật hoặc xóa bỏ từng điều khoản tức thì.',
        },
      ],
    },
    {
      id: 'm11-u4',
      moduleId: 11,
      order: 4,
      title: 'Công cụ và Code as Action',
      summary:
        'Thiết kế giao diện công cụ đáng tin cậy cho Agent: viết mô tả rõ ranh giới và ví dụ, bảo toàn độ trung thực tham số, kiểm tra lược đồ JSON Schema trước khi thực thi; chuyển từ gọi công cụ rời rạc sang **Code as Action** (dùng mã làm công cụ tư duy và thực thi quy tắc nghiệp vụ); và kiểm soát an toàn khi chạy mã sinh động bằng phân tích cú pháp AST.',
      bigPicture:
        'Nếu ngữ cảnh là "trí nhớ ngắn hạn" của Agent thì **công cụ** là đôi tay thao tác lên thế giới thật. Nhưng đôi tay đó rất dễ gây sự cố nếu thiếu biển chỉ dẫn: mô hình truyền `True` vào ô số ngày, hay bị mất dấu ngoặc kép khi đi qua lớp tuần tự hóa, hoặc phải gọi API tới 20 vòng chỉ để lọc một bảng 50 dòng. Giải pháp kỹ thuật gồm hai trụ cột: **kiểm tra tham số nghiêm ngặt ở cổng vào** và **Code as Action** — để Agent viết một đoạn mã ngắn gom lọc, tính toán tất định trong một sandbox có kiểm soát.',
      outcomes: [
        'Thiết kế mô tả công cụ rõ điều kiện biên, ví dụ tham số và cài đặt bộ kiểm tra JSON Schema trước khi chạy.',
        'Giải thích vai trò của **Code as Action** trong việc giảm số lượt gọi API và áp đặt ràng buộc nghiệp vụ tất định.',
        'Xây dựng cổng kiểm tra tĩnh bằng `ast` (chặn `import`, thuộc tính ẩn `_`, hàm ngoài whitelist) trước khi thực thi mã Python.',
      ],
      references: [
        {
          source: '07_AI_Agent_Book/_upstream/book-vi/chapter4.vi.md',
          section: 'Nguyên tắc chung khi thiết kế công cụ; Mô tả công cụ; Độ trung thực khi truyền tham số; Công cụ thực thi',
          note: 'Ranh giới công cụ, chuẩn định dạng tham số kèm ví dụ, MCP và Code Mode.',
        },
        {
          source: '07_AI_Agent_Book/_upstream/book-vi/chapter5.vi.md',
          section: 'An toàn của Coding Agent; Mã làm công cụ tư duy; Mã làm ràng buộc cho quy tắc nghiệp vụ',
          note: 'Vai trò kép của mã nguồn: vừa tăng năng lực suy luận chính xác vừa cưỡng chế quy tắc tất định.',
        },
      ],
      sections: [
        {
          heading: '1. Mô tả công cụ, độ trung thực tham số và kiểm tra JSON Schema',
          realWorld:
            'Một nhân viên kho nhận phiếu xuất hàng có ghi "số lượng: đúng (`True`)" thay vì số nguyên: nếu không có người kiểm tra phiếu ở cửa kho, phần mềm Python có thể ngầm hiểu `True == 1` rồi xuất sai đơn âm thầm. Tương tự, Harness phải kiểm tra chặt từng tham số đối chiếu với **JSON Schema** trước khi chạm tới công cụ thật — đồng thời giữ nguyên từng ký tự (không biến dấu nháy cong thành nháy thẳng) dọc đường truyền.',
          workedExample:
            String.raw`Xét schema yêu cầu ` + '`order_id`' + String.raw` (` + '`string`' + String.raw`) và ` + '`days`' + String.raw` (` + '`integer`' + String.raw` trong ` + '`[1, 30]`' + String.raw`), cùng trường tùy chọn ` + '`reason`' + String.raw` (` + '`enum: ["defective", "wrong_size"]`' + String.raw`).
- Lời gọi ` + '`{"order_id": "DH-12", "days": 7, "reason": "defective"}`' + String.raw` cho danh sách lỗi ` + '`[]`' + String.raw` (hợp lệ).
- Lời gọi ` + '`{"days": True, "reason": "other", "extra": 1}`' + String.raw` phát sinh đúng 4 lỗi theo thứ tự:
  1. ` + "`'missing: order_id'`" + String.raw` (thiếu khóa bắt buộc).
  2. ` + "`'type: days'`" + String.raw` (trong Python ` + '`isinstance(True, int)`' + String.raw` là ` + '`True`' + String.raw`, nên phải loại riêng ` + '`bool`' + String.raw` khỏi ` + '`integer`' + String.raw`).
  3. ` + "`'enum: reason'`" + String.raw` (` + '`"other"`' + String.raw` không nằm trong ` + '`enum`' + String.raw`).
  4. ` + "`'unknown: extra'`" + String.raw` (khóa không khai báo trong ` + '`properties`' + String.raw`).

Đoạn code bên cạnh chỉ minh họa bước khó nhất — kiểm tra kiểu khi ` + '`bool`' + String.raw` là lớp con của ` + '`int`' + String.raw`; toàn bộ bộ kiểm tra để dành cho bài tập.`,
          workedExampleCode: `def naive_is_integer(v):
    return isinstance(v, int)

def strict_is_integer(v):
    return isinstance(v, int) and not isinstance(v, bool)

def strict_is_number(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)

print("bool là lớp con của int:", issubclass(bool, int))
for v in [7, True, 2.5, "7"]:
    print(f"{v!r:>6}: naive_int={naive_is_integer(v)!s:<5} strict_int={strict_is_integer(v)!s:<5} number={strict_is_number(v)}")`,
          body:
            'Chất lượng sử dụng công cụ phụ thuộc mạnh vào phần mô tả: cần nêu rõ mục đích phân biệt với công cụ lân cận, định dạng tham số kèm ví dụ cụ thể (như chuẩn ISO/RFC3339 hay E.164), cấu trúc trả về và chi phí thực thi. Ở tầng runtime, **độ trung thực tham số** yêu cầu chuỗi ký tự mô hình sinh ra phải đến tay hàm thực thi nguyên vẹn, không bị biến đổi dấu nháy hay chèn cờ ngầm. Trước khi điều phối, Harness kiểm tra đối chiếu tham số với JSON Schema theo thứ tự tất định: phát hiện trường `required` bị thiếu, từ chối khóa lạ, kiểm tra kiểu nghiêm ngặt (tách `bool` khỏi `int`/`float`), kiểm tra miền `enum` và cận `minimum`/`maximum`, rồi trả thông báo lỗi rõ ràng để mô hình tự sửa.',
          intuition:
            'Mô tả công cụ tốt giúp LLM giảm đoán mò ngay từ khâu sinh JSON, còn kiểm tra Schema ở Harness chặn đứng dữ liệu sai trước khi làm hỏng trạng thái hệ thống.',
          pitfall:
            'Quên kiểm tra `not isinstance(v, bool)` khi xét kiểu `integer` hoặc `number` trong Python — vì `bool` là lớp con của `int`, khiến `True` lọt qua kiểm tra và biến thành `1`.',
        },
        {
          heading: '2. Code as Action: mã làm công cụ tư duy và ràng buộc nghiệp vụ',
          realWorld:
            'Giả sử Agent cần kiểm tra 3 đơn hàng xem đơn nào đủ điều kiện hủy miễn phí (đặt trong vòng 24 giờ và chưa sử dụng chặng nào) rồi cộng tổng tiền hoàn. Nếu tự nhẩm bằng ngôn ngữ tự nhiên, LLM rất dễ bỏ sót một điều kiện biên hoặc cộng nhầm số tiền; còn nếu viết một biểu thức Python ngắn chạy trong sandbox, kết quả vừa chính xác tuyệt đối vừa gom gọn 3 bước kiểm tra vào đúng 1 lần thực thi.',
          workedExample:
            String.raw`Với 3 đơn hàng mẫu: ` + '`DH1`' + String.raw` (` + '`250.000`' + String.raw`, ` + '`12h`' + String.raw`, chưa dùng chặng), ` + '`DH2`' + String.raw` (` + '`420.000`' + String.raw`, ` + '`24h`' + String.raw`, đã dùng chặng), ` + '`DH3`' + String.raw` (` + '`180.000`' + String.raw`, ` + '`25h`' + String.raw`, chưa dùng chặng):
- Điều kiện nghiệp vụ viết thành mã: ` + '`hours_since_order <= 24 and not segment_used`' + String.raw`.
- Kết quả tất định từ mã: chỉ ` + "`['DH1']`" + String.raw` đủ điều kiện, tổng tiền hoàn đúng ` + '`250000`' + String.raw`.`,
          workedExampleCode: `orders = [
    {"id": "DH1", "amount": 250000, "hours_since_order": 12, "segment_used": False},
    {"id": "DH2", "amount": 420000, "hours_since_order": 24, "segment_used": True},
    {"id": "DH3", "amount": 180000, "hours_since_order": 25, "segment_used": False},
]
eligible = [o["id"] for o in orders if o["hours_since_order"] <= 24 and not o["segment_used"]]
total_refund = sum(o["amount"] for o in orders if o["id"] in eligible)
print("Đủ điều kiện hủy:", eligible, "| Tổng hoàn:", total_refund)`,
          body:
            'Thay vì thiết kế hàng trăm công cụ đơn lẻ cho từng phép lọc và thống kê, **Code as Action** trao cho Agent một trình thực thi mã để điều phối nhiều bước logic cùng lúc. Mã đóng hai vai trò bổ trợ: (1) **công cụ tư duy**, gánh các phép tính số học, vòng lặp đối chiếu dữ liệu lớn mà LLM khó làm bằng chuỗi token; và (2) **ràng buộc nghiệp vụ**, mã hóa các quy tắc cứng về thời hạn, hạn mức, quyền hạn thành điều kiện kiểm chứng được ở tầng thực thi, tách biệt khỏi lời văn giải thích của mô hình. Toàn bộ dữ liệu trung gian ở lại trong biến của sandbox, chỉ kết quả tóm tắt đi vào ngữ cảnh.',
          intuition:
            'Ngôn ngữ tự nhiên giỏi nắm ý định mơ hồ của con người; mã nguồn giỏi thực thi chính xác quy tắc có điều kiện biên rạch ròi.',
          pitfall:
            'Chỉ viết chính sách nghiệp vụ trong prompt bằng lời mà không cài kiểm tra bằng mã ở tầng thực thi khiến mô hình dễ nhượng bộ khi người dùng nài nỉ hoặc hỏi lắt léo.',
        },
        {
          heading: '3. Chạy mã an toàn: phân tích AST whitelist và giới hạn tài nguyên',
          realWorld:
            'Trao quyền chạy Python cho Agent giống như cho đầu bếp thuê dùng bếp công nghiệp: bạn phải khóa chặt cửa kho hóa chất và chỉ để sẵn dao, chảo được phép dùng. Trước khi bấm `exec`, bộ kiểm tra tĩnh phân tích cây cú pháp trừu tượng (**AST**) của đoạn mã: cấm tiệt `import` module hệ thống, cấm mò vào thuộc tính ẩn như `__class__` để leo thang đặc quyền, và chỉ cho gọi đúng các hàm nằm trong danh sách cho phép (`sum`, `len`, `round`).',
          workedExample:
            String.raw`Quét cây AST với whitelist ` + '`{"sum", "len", "round"}`' + String.raw`:
- Đoạn ` + '`result = round(sum(prices) / len(prices), 2)`' + String.raw` trả danh sách vi phạm rỗng ` + '`[]`' + String.raw`.
- Đoạn ` + '`import os\\nresult = ().__class__`' + String.raw` bị phát hiện ngay 2 lỗi trước khi chạy: ` + "`['import', 'dunder: __class__']`" + String.raw`.

Đoạn code bên cạnh chỉ cài hai quy tắc ` + '`import`' + String.raw` và ` + '`dunder`' + String.raw` để thấy cách duyệt cây AST; quy tắc whitelist lời gọi hàm để dành cho bài tập.`,
          workedExampleCode: `import ast

def scan_two_rules(src):
    issues = []
    for node in ast.walk(ast.parse(src)):
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            issues.append("import")
        elif isinstance(node, ast.Attribute) and node.attr.startswith("_"):
            issues.append(f"dunder: {node.attr}")
    return issues

unsafe = "import os\\nresult = ().__class__"
print("Các nút AST:", [type(n).__name__ for n in ast.walk(ast.parse(unsafe))])
print("Safe:", scan_two_rules("result = round(sum(prices) / len(prices), 2)"))
print("Unsafe:", scan_two_rules(unsafe))`,
          body:
            'Thực thi mã do mô hình sinh ra đòi hỏi phòng thủ theo chiều sâu. Lớp đầu tiên là **kiểm tra tĩnh trên AST** trước khi biên dịch: duyệt mọi nút bằng `ast.walk` để từ chối lệnh `Import`/`ImportFrom`, mọi truy cập thuộc tính bắt đầu bằng `_` (chặn chuỗi phản chiếu `__subclasses__`/`__globals__`), và mọi lời gọi hàm/phương thức ngoài `allowed_calls`. Lớp thứ hai là **thu hẹp không gian thực thi** bằng `{\'__builtins__\': {}, ...}` để cắt bỏ `open`, `eval`, `__import__`, kết hợp trong sản xuất với cô lập tiến trình (container/Docker), giới hạn CPU, bộ nhớ RAM, thời gian chờ và quyền đọc/ghi tệp.',
          intuition:
            'Whitelist ("chỉ cho phép những gì đã liệt kê") luôn an toàn hơn blacklist ("cấm một vài từ khóa nguy hiểm") vì kẻ tấn công luôn tìm được đường vòng mới nếu không khóa cửa từ gốc.',
          pitfall:
            'Nhầm lẫn rằng kiểm tra AST một mình là sandbox hoàn chỉnh cho mã tùy ý không tin cậy: trong hệ thống sản xuất, AST chỉ là chốt chặn tầng ứng dụng và vẫn phải đi kèm cô lập tài nguyên ở tầng hệ điều hành.',
        },
      ],
      simulationId: 'm11-u4',
      exercises: [
        {
          id: 'm11-u4-validate-args',
          title: 'Kiểm tra tham số công cụ theo tập con JSON Schema',
          prompt:
            'Cài đặt hàm `validate_args(schema, args)` trả về `list[str]` các lỗi (list rỗng nghĩa là hợp lệ).\n' +
            '`schema` có dạng `{\'type\': \'object\', \'properties\': {...}, \'required\': [...]}`; mỗi property có `type` thuộc `{\'string\', \'integer\', \'number\', \'boolean\'}` và có thể có `enum`, `minimum`, `maximum`.\n' +
            'Thứ tự báo lỗi bắt buộc:\n' +
            '1. Thiếu khóa bắt buộc → `\'missing: <tên>\'` theo thứ tự trong `required`.\n' +
            '2. Duyệt từng khóa trong `args` theo thứ tự chèn: khóa không có trong `properties` → `\'unknown: <tên>\'`; sai kiểu → `\'type: <tên>\'` (lưu ý `bool` **không** được tính là `integer` hay `number`; `integer` không nhận `float`; `number` nhận cả `int` và `float`); ngoài `enum` → `\'enum: <tên>\'`; nhỏ hơn `minimum` hoặc lớn hơn `maximum` → `\'range: <tên>\'`. Mỗi khóa trong `args` chỉ báo lỗi đầu tiên gặp phải.',
          hint: 'Kiểm tra `isinstance(v, bool)` trước khi kiểm tra `isinstance(v, int)` hoặc `isinstance(v, (int, float))`. Dùng `continue` hoặc nhánh `if/elif` để mỗi khóa chỉ ghi tối đa 1 lỗi.',
          setup:
            COMMON_SETUP +
            String.raw`
_SCHEMA = {
    'type': 'object',
    'properties': {
        'city': {'type': 'string'},
        'days': {'type': 'integer', 'minimum': 1, 'maximum': 7},
        'budget': {'type': 'number', 'minimum': 0.0, 'maximum': 1000.0},
        'unit': {'type': 'string', 'enum': ['C', 'F']},
        'verbose': {'type': 'boolean'},
    },
    'required': ['city', 'days'],
}
`,
          starter: String.raw`def validate_args(schema, args):
    raise NotImplementedError
`,
          solution: String.raw`def validate_args(schema, args):
    errors = []
    for req_key in schema.get('required', []):
        if req_key not in args:
            errors.append(f'missing: {req_key}')
    props = schema.get('properties', {})
    for key, val in args.items():
        if key not in props:
            errors.append(f'unknown: {key}')
            continue
        prop = props[key]
        expected = prop.get('type')
        is_bool = isinstance(val, bool)
        if expected == 'string':
            type_ok = isinstance(val, str)
        elif expected == 'integer':
            type_ok = isinstance(val, int) and not is_bool
        elif expected == 'number':
            type_ok = isinstance(val, (int, float)) and not is_bool
        elif expected == 'boolean':
            type_ok = is_bool
        else:
            type_ok = False
        if not type_ok:
            errors.append(f'type: {key}')
            continue
        if 'enum' in prop and val not in prop['enum']:
            errors.append(f'enum: {key}')
            continue
        if ('minimum' in prop and val < prop['minimum']) or ('maximum' in prop and val > prop['maximum']):
            errors.append(f'range: {key}')
    return errors
`,
          test: String.raw`def _run_checks():
    def _chk_valid():
        errs = validate_args(_SCHEMA, {'city': 'Hà Nội', 'days': 3, 'budget': 250.5, 'unit': 'C', 'verbose': True})
        errs_int_for_num = validate_args(_SCHEMA, {'city': 'Huế', 'days': 1, 'budget': 0})
        return errs == [] and errs_int_for_num == [], f'errs={errs}, int_for_num={errs_int_for_num}'
    c1 = _check('Tham số hợp lệ (kể cả int cho number và biên 0) trả về []', _chk_valid)

    def _chk_missing_and_unknown():
        errs = validate_args(_SCHEMA, {'extra': 42, 'unit': 'C'})
        return errs == ['missing: city', 'missing: days', 'unknown: extra'], f'got={errs}'
    c2 = _check('Thiếu 2 khóa bắt buộc đúng thứ tự required và phát hiện khóa lạ', _chk_missing_and_unknown)

    def _chk_bool_and_float():
        e1 = validate_args(_SCHEMA, {'city': 'Đà Nẵng', 'days': True, 'budget': False})
        e2 = validate_args(_SCHEMA, {'city': 'Đà Nẵng', 'days': 2.5})
        ok = e1 == ['type: days', 'type: budget'] and e2 == ['type: days']
        return ok, f'bool_err={e1}, float_err={e2}'
    c3 = _check('True/False bị từ chối ở integer/number và float bị từ chối ở integer', _chk_bool_and_float)

    def _chk_enum_range():
        errs = validate_args(_SCHEMA, {'city': 'Sài Gòn', 'days': 10, 'budget': -1.0, 'unit': 'K'})
        ok = errs == ['range: days', 'range: budget', 'enum: unit']
        return ok, f'got={errs}'
    c4 = _check('Kiểm tra enum và biên minimum/maximum đúng thứ tự', _chk_enum_range)

    _report('m11-u4-validate-args', c1, c2, c3, c4)
_run_checks()
`,
        },
        {
          id: 'm11-u4-safe-exec',
          title: 'Quét AST whitelist và thực thi mã an toàn',
          prompt:
            'Cài đặt hai hàm:\n' +
            '1. `check_code(src, allowed_calls)`: phân tích mã Python `src` bằng `ast.walk(ast.parse(src))` và trả về `list[str]` vi phạm theo thứ tự duyệt:\n' +
            '   - `Import` hoặc `ImportFrom` → `\'import\'`\n' +
            '   - `Attribute` có `attr` bắt đầu bằng `\'_\'` → `\'dunder: <tên attr>\'`\n' +
            '   - `Call`: nếu `func` là `Name` và `func.id` không thuộc `allowed_calls` → `\'call: <func.id>\'`; nếu `func` là `Attribute` và `func.attr` không thuộc `allowed_calls` → `\'call: <func.attr>\'`.\n' +
            '2. `safe_eval(src, allowed_calls, env)`: gọi `check_code`; nếu có bất kỳ vi phạm nào thì `raise ValueError(...)`. Ngược lại, thực thi `exec(src, {\'__builtins__\': {}, **{n: env[n] for n in env}}, ns)` và trả về `ns[\'result\']`.',
          hint: 'Chú ý trong một nút `Call` kiểu `obj._secret()`, `ast.walk` sẽ đi qua cả nút `Call` và nút `Attribute` con của nó. Với `safe_eval`, nhớ khởi tạo `ns = {}` trước khi truyền vào `exec`.',
          setup:
            COMMON_SETUP +
            String.raw`
_ALLOWED = {'sum', 'len', 'round', 'min', 'max'}
_ENV = {'sum': sum, 'len': len, 'round': round, 'min': min, 'max': max, 'prices': [10.0, 20.5, 30.0, 15.5]}
`,
          starter: String.raw`def check_code(src, allowed_calls):
    raise NotImplementedError

def safe_eval(src, allowed_calls, env):
    raise NotImplementedError
`,
          solution: String.raw`def check_code(src, allowed_calls):
    tree = ast.parse(src)
    violations = []
    for node in ast.walk(tree):
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            violations.append('import')
        elif isinstance(node, ast.Attribute) and node.attr.startswith('_'):
            violations.append(f'dunder: {node.attr}')
        elif isinstance(node, ast.Call):
            if isinstance(node.func, ast.Name) and node.func.id not in allowed_calls:
                violations.append(f'call: {node.func.id}')
            elif isinstance(node.func, ast.Attribute) and node.func.attr not in allowed_calls:
                violations.append(f'call: {node.func.attr}')
    return violations

def safe_eval(src, allowed_calls, env):
    violations = check_code(src, allowed_calls)
    if violations:
        raise ValueError('; '.join(violations))
    ns = {}
    safe_globals = {'__builtins__': {}, **{n: env[n] for n in env}}
    exec(src, safe_globals, ns)
    return ns['result']
`,
          test: String.raw`def _run_checks():
    def _chk_valid():
        src = 'result = round(sum(prices) / len(prices), 2)'
        v = check_code(src, _ALLOWED)
        val = safe_eval(src, _ALLOWED, _ENV)
        return v == [] and val == 19.0, f'v={v}, val={val}'
    c1 = _check('Mã hợp lệ tính trung bình giá trả về đúng 19.0', _chk_valid)

    def _chk_blocks():
        v_imp = check_code('import os\nresult = 1', _ALLOWED)
        v_dunder = check_code('result = ().__class__', _ALLOWED)
        v_call = check_code('result = open("/etc/passwd")', _ALLOWED)
        v_meth = check_code('result = prices.append(99)', _ALLOWED)
        ok = (
            v_imp == ['import']
            and v_dunder == ['dunder: __class__']
            and v_call == ['call: open']
            and v_meth == ['call: append']
        )
        return ok, f'imp={v_imp}, dunder={v_dunder}, call={v_call}, meth={v_meth}'
    c2 = _check('Chặn import os, ().__class__, gọi open(...) và method ngoài whitelist', _chk_blocks)

    def _chk_raises():
        raised = []
        for bad in ['import sys\nresult = 1', 'result = ().__class__', 'result = open("x")']:
            try:
                safe_eval(bad, _ALLOWED, _ENV)
                raised.append(False)
            except ValueError:
                raised.append(True)
        return all(raised), f'raised={raised}'
    c3 = _check('safe_eval ném ValueError với mọi mã không an toàn', _chk_raises)

    _report('m11-u4-safe-exec', c1, c2, c3)
_run_checks()
`,
        },
      ],
      seminar: [
        {
          question:
            'Khi Agent liên tục chọn nhầm công cụ hoặc truyền sai định dạng tham số (ví dụ truyền sai kiểu ngày tháng hoặc sai đơn vị), nên ưu tiên sửa gì trước: thay mô hình lớn hơn, viết lại mô tả công cụ hay thêm bước kiểm tra JSON Schema? Giải thích thứ tự ưu tiên.',
          guidance:
            'Ưu tiên sửa mô tả công cụ và thêm kiểm tra JSON Schema trước khi đổi mô hình: (1) viết rõ ranh giới sử dụng với công cụ lân cận và kèm 1–5 ví dụ tham số chuẩn giúp sửa phần lớn lỗi hiểu sai với chi phí bằng 0; (2) đặt bộ kiểm tra Schema ở Harness chặn lỗi trước khi chạy thật và trả thông điệp lỗi cụ thể để mô hình tự sửa; chỉ nâng cấp mô hình sau khi đã loại trừ lỗi giao diện và lỗi truyền tham số.',
        },
        {
          question:
            'Khi một nhiệm vụ yêu cầu lấy 50 bản ghi rồi lọc và tính tổng hợp, vì sao cho Agent viết một đoạn mã ngắn (Code as Action) lại tiết kiệm ngữ cảnh và ít sai số hơn so với gọi 50 lần công cụ rời rạc? Đánh đổi về an toàn là gì và cách khắc phục?',
          guidance:
            'Code as Action giữ toàn bộ dữ liệu trung gian trong biến cục bộ của môi trường chạy, thực thi phép lọc và cộng dồn tất định bằng CPU thay vì đẩy hàng chục nghìn token vào ngữ cảnh để LLM tự cộng nhẩm. Đánh đổi là mã sinh động có rủi ro thực thi lệnh nguy hiểm, nên phải kết hợp quét AST whitelist, khóa `__builtins__`, giới hạn tài nguyên sandbox (CPU/RAM/timeout/mạng) và tách biệt quyền đọc–ghi.',
        },
      ],
    },
    {
      id: 'm11-u5',
      moduleId: 11,
      order: 5,
      title: 'Đánh giá Agent: Pass^k, Elo, bootstrap',
      summary:
        'Đo lường chất lượng và độ tin cậy của Agent một cách khoa học: phân biệt **Pass@k** (trần năng lực) với **Pass^k** (độ tin cậy lặp lại) và công thức ước lượng tổ hợp không hoàn lại; xây dựng bảng xếp hạng từ so sánh theo cặp bằng **Elo** / Bradley–Terry; và kiểm định ý nghĩa thống kê bằng phân tích ghép cặp cùng khoảng tin cậy **bootstrap**.',
      bigPicture:
        'Báo cáo nói "Agent giải đúng 4/5 bài kiểm thử" chưa đủ để quyết định đưa vào vận hành. Với Agent lập trình, chạy thử 5 lần chỉ cần 1 lần qua bài test (**Pass@5**) là có giá trị; nhưng với Agent hoàn tiền cho khách, 1 lần làm sai trên 5 lần chạy đã là sự cố nghiêm trọng, nên phải đo xác suất **cả $k$ lần đều đúng (Pass^k)**. Hơn nữa, khi nâng cấp phiên bản mới tăng từ 70% lên 73%, ta cần công cụ thống kê như **paired bootstrap** để chắc rằng 3 điểm phần trăm đó là cải thiện thật chứ không phải nhiễu ngẫu nhiên.',
      outcomes: [
        'Phân biệt **Pass@k** với **Pass^k** và cài đặt ước lượng tổ hợp không hoàn lại $\\binom{s}{k}/\\binom{n}{k}$ trên $n$ lần rollout.',
        'Cài đặt cập nhật điểm **Elo** tuần tự từ dữ liệu so sánh theo cặp và giải thích ảnh hưởng của thứ tự trận đấu so với Bradley–Terry.',
        'Thực hiện phân tích ghép cặp và tính khoảng tin cậy **bootstrap** giữ đúng đơn vị thống kê theo từng nhiệm vụ.',
      ],
      references: [
        {
          source: '07_AI_Agent_Book/_upstream/book-vi/chapter7.vi.md',
          section: 'Chỉ số đánh giá: Pass@k, Pass^k; So sánh theo cặp và xếp hạng mô hình; Ý nghĩa thống kê của kết quả đánh giá',
          note: 'Công thức tổ hợp không hoàn lại theo τ²-bench, Elo/Bradley–Terry trên Chatbot Arena và phân tích ghép cặp.',
        },
        {
          source: '01_Sach_va_Giao_trinh_Kinh_dien/ISLR_Seventh_Printing.pdf',
          section: '§5.2 (The Bootstrap)',
          note: 'Nguyên lý lấy mẫu lại có hoàn lại để ước lượng sai số chuẩn và khoảng tin cậy phi tham số.',
        },
      ],
      sections: [
        {
          heading: '1. Pass@k vs Pass^k và ước lượng tổ hợp không hoàn lại',
          realWorld:
            'Một trợ lý viết mã có xác suất thành công mỗi lần là $p = 0.6$. Nếu cho chạy $k = 5$ lần độc lập để lấy ít nhất một bản vá qua test, xác suất thành công đạt $\\text{Pass@5} = 1 - 0.4^5 \\approx 98.98\\%$ (gần như chắc chắn làm được!). Nhưng nếu đặt trợ lý đó trực tiếp bấm nút chuyển tiền $5$ lần liên tiếp mà yêu cầu lần nào cũng phải đúng, xác suất trọn vẹn chỉ còn $\\text{Pass}^5 = 0.6^5 \\approx 7.78\\%$.',
          workedExample:
            String.raw`Giả sử một nhiệm vụ được chạy $n = 5$ lần độc lập và thành công $s = 3$ lần. Để ước lượng không chệch $\text{Pass}@2$ và $\text{Pass}^2$ bằng tổ hợp rút $k = 2$ lần không hoàn lại:
- Tổng số cặp có thể chọn là $\binom{5}{2} = 10$.
- Số cặp đều thất bại là $\binom{5 - 3}{2} = \binom{2}{2} = 1$, suy ra $\text{Pass}@2 = 1 - \frac{1}{10} = 0.9000$.
- Số cặp cả hai đều thành công là $\binom{3}{2} = 3$, suy ra $\text{Pass}^2 = \frac{3}{10} = 0.3000$.
Với $p = 0.6, k = 5$ độc lập: $\text{Pass}@5 = 0.98976$ và $\text{Pass}^5 = 0.07776$.`,
          workedExampleCode: `import math

n, s, k = 5, 3, 2
p_at = 1.0 - math.comb(n - s, k) / math.comb(n, k)
p_pow = math.comb(s, k) / math.comb(n, k)
print(f"n={n}, s={s}, k={k} -> Pass@{k} = {p_at:.4f}, Pass^{k} = {p_pow:.4f}")

p = 0.6
print(f"p=0.6, k=5 -> Pass@5 = {1 - (1 - p)**5:.5f}, Pass^5 = {p**5:.5f}")`,
          body:
            'Với xác suất thành công độc lập $p$ ở mỗi lần thử, $\\text{Pass}@k = 1 - (1 - p)^k$ tiến nhanh về $1$ khi $k$ tăng, đo **trần năng lực** khi có bộ kiểm chứng (verifier) để lọc kết quả tốt nhất; ngược lại $\\text{Pass}^k = p^k$ suy giảm theo hàm mũ, đo **độ tin cậy nghiệp vụ** khi phải lặp lại ổn định nhiều lần. Trên tập mẫu hữu hạn gồm $n$ lần chạy và $s$ lần đạt ($1 \\le k \\le n$), ước lượng tổ hợp không hoàn lại (như trong τ²-bench) tính trực tiếp $\\text{Pass}@k = 1 - \\binom{n-s}{k}/\\binom{n}{k}$ (với quy ước $\\binom{m}{k} = 0$ khi $m < k$) và $\\text{Pass}^k = \\binom{s}{k}/\\binom{n}{k}$, rồi lấy trung bình đều trên các nhiệm vụ.',
          math: String.raw`\mathrm{Pass}@k = 1 - \frac{\binom{n-s}{k}}{\binom{n}{k}}, \qquad \mathrm{Pass}^{k} = \frac{\binom{s}{k}}{\binom{n}{k}} \qquad (1 \le k \le n,\; 0 \le s \le n)`,
          symbols: [
            {
              symbol: '$n,\\; s$',
              readAs: 'Tổng số lần thử và số lần thành công',
              meaning: 'Một nhiệm vụ được chạy $n$ lần độc lập và có $s$ lần đạt tiêu chuẩn.',
            },
            {
              symbol: '$k$',
              readAs: 'Kích thước cửa sổ thử lại ($1 \\le k \\le n$)',
              meaning: 'Số lần chọn ra để đánh giá có ít nhất 1 lần đạt (`Pass@k`) hay cả $k$ lần đều đạt (`Pass^k`).',
            },
            {
              symbol: '$\\binom{n}{k}$',
              readAs: 'Tổ hợp chập $k$ của $n$',
              meaning: 'Số cách chọn $k$ lần chạy không hoàn lại từ $n$ lần (trong Python là `math.comb(n, k)`).',
            },
          ],
          intuition:
            'Cùng một bộ kết quả 3 lần đạt trên 5 lần thử: nếu bạn cần ít nhất một bản nháp tốt thì tỷ lệ đạt là 90% ở $k=2$, nhưng nếu cần quy trình luôn ổn định thì tỷ lệ chỉ là 30%.',
          pitfall:
            'Lấy thẳng tỷ lệ thành công 1 lần trên nhiều nhiệm vụ khác nhau rồi mũ $k$ lên để suy ra $\\text{Pass}^k$ là sai giả định: mỗi nhiệm vụ có độ khó $p_i$ khác nhau nên phải tính tổ hợp trên từng nhiệm vụ trước rồi mới lấy trung bình.',
        },
        {
          heading: '2. So sánh theo cặp và xếp hạng Elo',
          realWorld:
            'Khi đánh giá các câu trả lời mở mà không có đáp án đúng–sai duy nhất (như tư vấn khách hàng hay tóm tắt báo cáo), người chấm dễ so sánh câu A và câu B đặt cạnh nhau hơn là cho điểm tuyệt đối từ 1 đến 10. Hệ thống **Elo** biến hàng nghìn lá phiếu thắng–hòa–thua từng cặp đó thành bảng điểm thực lực trên thang 400 điểm, giống hệt bảng xếp hạng cờ vua hay Chatbot Arena.',
          workedExample:
            String.raw`Khởi tạo $R_A = R_B = 1000.0$ và bước cập nhật $K = 32$:
- **Sau trận 1 (` + '`A`' + String.raw` thắng ` + '`B`' + String.raw`, $S_A = 1$)**: kỳ vọng $E_A = \frac{1}{1 + 10^{(1000-1000)/400}} = 0.5$. Cập nhật $R_A = 1000 + 32(1 - 0.5) = 1016.0000$, $R_B = 984.0000$.
- **Sau trận 2 (` + '`B`' + String.raw` thắng lại ` + '`A`' + String.raw`, $S_B = 1$)**: lúc này $R_B < R_A$, thắng đối thủ mạnh hơn nên $B$ được cộng hơn 16 điểm! Kết quả là $R_A = 998.5305$, $R_B = 1001.4695$.
Thứ tự trận đấu trong Elo tuần tự làm thay đổi điểm cuối cùng dù hai bên thắng nhau 1–1.`,
          workedExampleCode: `R = {"A": 1000.0, "B": 1000.0}
for a, b, sa in [("A", "B", 1.0), ("B", "A", 1.0)]:
    ea = 1.0 / (1.0 + 10.0 ** ((R[b] - R[a]) / 400.0))
    R[a] += 32.0 * (sa - ea)
    R[b] += 32.0 * ((1.0 - sa) - (1.0 - ea))
    print(f"Sau {a}>{b}: A={R['A']:.4f}, B={R['B']:.4f}")`,
          body:
            'Theo công thức Elo chuẩn, kỳ vọng thắng của $A$ trước $B$ là $E_A = 1 / (1 + 10^{(R_B - R_A)/400})$. Sau mỗi trận với điểm thực tế $S_A \\in \\{1, 0.5, 0\\}$, hai đối thủ được cập nhật đối xứng $R_A \\leftarrow R_A + K(S_A - E_A)$ và $R_B \\leftarrow R_B + K((1 - S_A) - (1 - E_A))$, nên tổng điểm toàn bảng luôn bảo toàn bằng `init * số_người_chơi`. Khác với Elo cập nhật tuần tự phụ thuộc thứ tự trận đấu và $K$, mô hình **Bradley–Terry** ước lượng hợp lý cực đại đồng thời trên toàn bộ tập cặp thắng–thua, giúp bảng xếp hạng ổn định và không phụ thuộc vào thứ tự ghi phiếu.',
          math: String.raw`E_A = \frac{1}{1 + 10^{(R_B - R_A)/400}}, \qquad R_A' = R_A + K(S_A - E_A), \qquad R_B' = R_B + K\big((1 - S_A) - (1 - E_A)\big)`,
          symbols: [
            {
              symbol: '$R_A, R_B$',
              readAs: 'Điểm Elo hiện tại của hai mô hình',
              meaning: 'Chênh lệch 400 điểm tương ứng tỷ lệ thắng kỳ vọng gấp 10 lần (khoảng $90.9\\%$).',
            },
            {
              symbol: '$E_A$',
              readAs: 'Điểm kỳ vọng của $A$',
              meaning: 'Xác suất $A$ thắng $B$ dự đoán từ chênh lệch điểm hiện tại.',
            },
            {
              symbol: '$K, S_A$',
              readAs: 'Hệ số bước và kết quả trận',
              meaning: '$S_A \\in \\{1, 0.5, 0\\}$ (thắng, hòa, thua); $K$ lớn làm điểm dao động mạnh theo các trận gần nhất.',
            },
          ],
          intuition:
            'Thắng đối thủ đang có Elo cao hơn mang lại nhiều điểm thưởng hơn thắng đối thủ yếu, còn hòa một người bằng điểm thì không đổi điểm nào.',
          pitfall:
            'Dùng LLM-as-a-Judge chấm từng cặp mà không đảo vị trí A/B dễ bị **thiên lệch vị trí (Position Bias)**, đẩy điểm Elo nghiêng về mô hình hay đứng ở cột bên trái.',
        },
        {
          heading: '3. Khoảng tin cậy bootstrap và đơn vị thống kê',
          realWorld:
            'Hai phiên bản Agent $A$ và $B$ chạy cùng bộ 10 bài toán: $B$ thắng ở 6 bài, hòa 3 bài và thua 1 bài (hiệu trung bình `+0.50`). Liệu lợi thế này có chắc chắn không hay chỉ do hên xui? Thay vì giả định phân phối chuẩn, ta bốc mẫu lặp lại có hoàn lại hàng nghìn lần (**paired bootstrap**) trên chính 10 cặp hiệu đó để xem 95% trường hợp hiệu trung bình rơi vào khoảng nào.',
          workedExample:
            String.raw`Trên vector hiệu ghép cặp 10 nhiệm vụ ` + '`[1, 1, 0, 1, -1, 1, 0, 1, 1, 0]`' + String.raw`:
- Hiệu trung bình quan sát được là ` + '`0.50`' + String.raw`.
- Sau ` + '`2000`' + String.raw` lần lấy mẫu lại bootstrap (hạt giống ` + '`42`' + String.raw`), khoảng tin cậy 95% là ` + '`[0.10, 0.90]`' + String.raw`. Vì toàn bộ khoảng nằm bên trên ` + '`0`' + String.raw`, cải thiện của $B$ có ý nghĩa thống kê rõ ràng ở mức 95%.`,
          workedExampleCode: `import numpy as np

diffs = np.array([1, 1, 0, 1, -1, 1, 0, 1, 1, 0], dtype=float)
rng = np.random.default_rng(42)
boot = np.array([rng.choice(diffs, size=len(diffs), replace=True).mean() for _ in range(2000)])
lo, hi = np.percentile(boot, [2.5, 97.5])
print(f"Mean diff = {diffs.mean():.2f}, 95% CI = [{lo:.2f}, {hi:.2f}]")`,
          body:
            'So sánh hai cấu hình trên cùng tập nhiệm vụ luôn ưu tiên **phân tích ghép cặp** theo từng đề thay vì chỉ đối chiếu hai tỷ lệ tổng (vì tổng điểm 70% → 73% có thể che giấu việc mô hình mới làm sai lại 20 câu vốn đúng trước đó). Khi tính sai số chuẩn hoặc chạy bootstrap, phải giữ đúng **đơn vị thống kê độc lập**: nếu một nhiệm vụ được chạy lặp lại $5$ lần với các seed khác nhau, các lần chạy đó dùng chung đề bài nên có tương quan; phải tổng hợp kết quả về từng nhiệm vụ trước (hoặc lấy mẫu lại theo cụm nhiệm vụ) rồi mới tính khoảng tin cậy.',
          math: String.raw`\Delta_i = y_i^{(B)} - y_i^{(A)}, \qquad \bar{\Delta}^* = \frac{1}{m}\sum_{j=1}^{m} \Delta_{\pi(j)}, \qquad \mathrm{CI}_{95\%} = \big[Q_{0.025}(\bar{\Delta}^*),\; Q_{0.975}(\bar{\Delta}^*)\big]`,
          symbols: [
            {
              symbol: '$\\Delta_i$',
              readAs: 'Hiệu điểm ghép cặp trên nhiệm vụ $i$',
              meaning: 'Chênh lệch kết quả giữa mô hình $B$ và mô hình $A$ trên cùng đề bài $i$.',
            },
            {
              symbol: '$m$',
              readAs: 'Số nhiệm vụ độc lập',
              meaning: 'Số đơn vị thống kê độc lập dùng để lấy mẫu lại bootstrap.',
            },
          ],
          intuition:
            'Phân tích ghép cặp loại bỏ nhiễu độ khó khác nhau giữa các đề bài, nhờ đó phát hiện khác biệt giữa hai mô hình nhạy hơn nhiều so với so sánh độc lập.',
          pitfall:
            'Gộp 50 lần chạy từ chỉ 10 đề bài thành 50 "mẫu độc lập" khi chạy bootstrap sẽ làm khoảng tin cậy hẹp giả tạo và tạo ra kết luận lạc quan sai lệch.',
        },
      ],
      simulationId: 'm11-u5',
      exercises: [
        {
          id: 'm11-u5-pass-k',
          title: 'Ước lượng tổ hợp Pass@k, Pass^k và tổng hợp đều theo nhiệm vụ',
          prompt:
            'Cài đặt 3 hàm dùng `math.comb`:\n' +
            '1. `pass_at_k(n, s, k)`: trả về `1.0 - math.comb(n - s, k) / math.comb(n, k)`.\n' +
            '2. `pass_pow_k(n, s, k)`: trả về `math.comb(s, k) / math.comb(n, k)`.\n' +
            '3. `aggregate(tasks, k, metric)`: nhận `tasks` là list các bộ `(n, s)` và hàm `metric` (`pass_at_k` hoặc `pass_pow_k`), trả về trung bình cộng `metric(n, s, k)` trên toàn bộ các nhiệm vụ (nếu `tasks` rỗng thì `raise ValueError`).\n' +
            'Ràng buộc: `1 <= k <= n` và `0 <= s <= n`; nếu vi phạm bất kỳ điều kiện nào, `raise ValueError`.',
          hint: 'Trong Python 3.8+, `math.comb(a, b)` tự trả về `0` khi `a < b` (với `a >= 0, b >= 0`), khớp hoàn toàn với trường hợp `s < k` hoặc `n - s < k`.',
          setup:
            COMMON_SETUP +
            String.raw`
_TASKS_POLICY = [(5, 3), (5, 5)]
`,
          starter: String.raw`def pass_at_k(n, s, k):
    raise NotImplementedError

def pass_pow_k(n, s, k):
    raise NotImplementedError

def aggregate(tasks, k, metric):
    raise NotImplementedError
`,
          solution: String.raw`def _validate_nsk(n, s, k):
    if not (1 <= k <= n and 0 <= s <= n):
        raise ValueError(f'Invalid parameters: n={n}, s={s}, k={k}')

def pass_at_k(n, s, k):
    _validate_nsk(n, s, k)
    return 1.0 - float(math.comb(n - s, k)) / float(math.comb(n, k))

def pass_pow_k(n, s, k):
    _validate_nsk(n, s, k)
    return float(math.comb(s, k)) / float(math.comb(n, k))

def aggregate(tasks, k, metric):
    if not tasks:
        raise ValueError('tasks cannot be empty')
    vals = [metric(n, s, k) for (n, s) in tasks]
    return float(sum(vals)) / float(len(vals))
`,
          test: String.raw`def _run_checks():
    def _chk_book():
        p_at = pass_at_k(5, 3, 2)
        p_pow = pass_pow_k(5, 3, 2)
        ok = abs(p_at - 0.9) < 1e-12 and abs(p_pow - 0.3) < 1e-12
        return ok, f'pass@2={p_at}, pass^2={p_pow}'
    c1 = _check('Ví dụ sách (n=5, s=3, k=2): Pass@2=0.9 và Pass^2=0.3', _chk_book)

    def _chk_edges():
        ok = (
            abs(pass_pow_k(5, 1, 2) - 0.0) < 1e-12
            and abs(pass_at_k(5, 5, 2) - 1.0) < 1e-12
            and abs(pass_pow_k(5, 5, 2) - 1.0) < 1e-12
            and abs(pass_at_k(5, 0, 3) - 0.0) < 1e-12
        )
        return ok, 's<k, s==n, s==0 checked'
    c2 = _check('Trường hợp biên: s<k -> Pass^k=0.0; s==n -> cả hai=1.0; s==0 -> Pass@k=0.0', _chk_edges)

    def _chk_agg_and_err():
        agg = aggregate(_TASKS_POLICY, 2, pass_pow_k)
        raised = False
        try:
            pass_at_k(3, 2, 4)
        except ValueError:
            raised = True
        ok = abs(agg - 0.65) < 1e-12 and raised
        return ok, f'agg={agg}, raised_on_k_gt_n={raised}'
    c3 = _check('aggregate([(5,3),(5,5)], 2, pass_pow_k) == 0.65 và k>n ném ValueError', _chk_agg_and_err)

    _report('m11-u5-pass-k', c1, c2, c3)
_run_checks()
`,
        },
        {
          id: 'm11-u5-elo',
          title: 'Xếp hạng Elo tuần tự từ so sánh theo cặp',
          prompt:
            'Cài đặt `elo_ratings(players, matches, k=32, init=1000.0)` trả về `dict` ánh xạ tên mỗi người chơi trong `players` sang điểm Elo cuối cùng:\n' +
            '- Khởi tạo mọi người chơi trong `players` ở mức `float(init)`.\n' +
            '- Duyệt tuần tự từng bộ `(a, b, score_a)` trong `matches` (`score_a` thuộc `{1, 0.5, 0}`):\n' +
            '  `E_a = 1 / (1 + 10 ** ((R_b - R_a) / 400))`, `R_a += k * (score_a - E_a)`, `R_b += k * ((1 - score_a) - (1 - E_a))`.\n' +
            '- Người chơi không thi đấu trận nào giữ nguyên điểm `init`.',
          hint: 'Nhớ tính `E_a` dựa trên điểm `R[a]` và `R[b]` *trước* khi cập nhật cả hai, để tổng điểm `R[a] + R[b]` luôn được bảo toàn chính xác.',
          setup:
            COMMON_SETUP +
            String.raw`
_PLAYERS_2 = ['A', 'B']
_PLAYERS_3 = ['A', 'B', 'C']
`,
          starter: String.raw`def elo_ratings(players, matches, k=32, init=1000.0):
    raise NotImplementedError
`,
          solution: String.raw`def elo_ratings(players, matches, k=32, init=1000.0):
    ratings = {p: float(init) for p in players}
    for a, b, score_a in matches:
        ra, rb = ratings[a], ratings[b]
        ea = 1.0 / (1.0 + 10.0 ** ((rb - ra) / 400.0))
        eb = 1.0 - ea
        sa = float(score_a)
        sb = 1.0 - sa
        ratings[a] = ra + float(k) * (sa - ea)
        ratings[b] = rb + float(k) * (sb - eb)
    return ratings
`,
          test: String.raw`def _run_checks():
    def _chk_single():
        r = elo_ratings(_PLAYERS_2, [('A', 'B', 1)], k=32, init=1000.0)
        ok = abs(r['A'] - 1016.0) < 1e-9 and abs(r['B'] - 984.0) < 1e-9
        return ok, f"A={r['A']}, B={r['B']}"
    c1 = _check('Một trận A thắng B: A=1016.0, B=984.0', _chk_single)

    def _chk_order():
        r = elo_ratings(_PLAYERS_2, [('A', 'B', 1), ('B', 'A', 1)], k=32, init=1000.0)
        ok = abs(r['A'] - 998.5304984710245) < 1e-9 and abs(r['B'] - 1001.4695015289755) < 1e-9
        return ok, f"A={r['A']:.12f}, B={r['B']:.12f}"
    c2 = _check('Hai trận A>B rồi B>A cho điểm đúng phụ thuộc thứ tự', _chk_order)

    def _chk_conservation():
        r = elo_ratings(_PLAYERS_3, [('A', 'B', 1), ('A', 'B', 0.5), ('B', 'A', 0)], k=32, init=1000.0)
        r_draw = elo_ratings(_PLAYERS_2, [('A', 'B', 0.5)], k=32, init=1000.0)
        total_ok = abs(sum(r.values()) - 3000.0) < 1e-9 and abs(r['C'] - 1000.0) < 1e-9
        draw_ok = abs(r_draw['A'] - 1000.0) < 1e-9 and abs(r_draw['B'] - 1000.0) < 1e-9
        return total_ok and draw_ok, f"sum={sum(r.values())}, C={r['C']}, draw={r_draw}"
    c3 = _check('Tổng điểm bảo toàn (= init * N), người chưa đấu giữ init và hòa giữ nguyên', _chk_conservation)

    _report('m11-u5-elo', c1, c2, c3)
_run_checks()
`,
        },
      ],
      seminar: [
        {
          question:
            'Vì sao trong τ²-bench cùng một tỷ lệ thành công mỗi lần là 60% lại cho Pass@5 ≈ 99,0% nhưng Pass^5 chỉ còn ≈ 7,8%? Với một Agent có tác dụng phụ ra thế giới ngoài (như gửi email hoặc chuyển khoản), thiết kế đánh giá cần thay đổi gì khi dùng Pass^k?',
          guidance:
            'Pass@5 chỉ cần ít nhất 1/5 lần thành công nên tăng nhanh theo $k$, còn Pass^5 đòi hỏi cả 5 lần đều thành công nên giảm theo $0.6^5$. Khi nhiệm vụ có tác dụng phụ ra bên ngoài, mỗi lần chạy lặp phải đặt lại sạch môi trường kiểm thử (reset sandbox/database), cách ly trạng thái giữa các lần thử, kiểm tra tính lũy đẳng và ghi lại toàn bộ tác dụng phụ cũng như chi phí các lần thất bại thay vì chỉ giữ lần chạy tốt nhất.',
        },
        {
          question:
            'Khi ba giám khảo lần lượt xếp hạng ba mô hình theo thứ tự $(A>B>C)$, $(B>C>A)$ và $(C>A>B)$, hiện tượng gì xảy ra khi so sánh từng cặp? Mô hình Bradley–Terry xử lý bảng xếp hạng ra sao và người đọc cần kiểm tra thêm gì?',
          guidance:
            'Tổng hợp từng cặp tạo ra sở thích vòng tròn (cyclic preference: $A>B$, $B>C$, $C>A$ đều thắng 2/3 phiếu), không thể biểu diễn chính xác bằng một trục điểm thực lực một chiều như Bradley–Terry hay Elo. Khi đọc bảng xếp hạng, phải kiểm tra số trận đấu từng cặp (các ô trống trong ma trận thắng–thua), sai số khớp theo từng nhóm nhiệm vụ (ví dụ mô hình A giỏi lập trình nhưng mô hình B giỏi viết văn) và khoảng tin cậy của điểm số.',
        },
      ],
    },
    {
      id: 'm11-u6',
      moduleId: 11,
      order: 6,
      title: 'Hậu huấn luyện cho Agent: SFT, GRPO, DPO',
      summary:
        'Cải thiện hành vi Agent ngay trong tham số mô hình qua quy trình hậu huấn luyện: phân định vai trò của Pretraining, Mid-training, **SFT** và **RL**; cài đặt **GRPO** (chuẩn hóa phần thưởng theo nhóm rollout để bỏ mạng Critic của PPO ở Bài 10.4); và tối ưu trực tiếp từ cặp ưa thích với **DPO** ổn định số học.',
      bigPicture:
        'Prompt Engineering và RAG chỉnh "thông tin đầu vào", nhưng có những thói quen sâu bên trong mô hình — như hay kết thúc sớm khi sửa mã lỗi, hay chưa biết tự gọi lại kiểm thử — phải sửa bằng **hậu huấn luyện (post-training)**. Nếu **SFT** giống việc cho học sinh chép lời giải mẫu, thì **RL (GRPO)** giống việc cho học sinh tự thử 16 cách giải trong phòng lab rồi tự rút kinh nghiệm từ những lần test chạy qua; còn **DPO** học trực tiếp từ cặp "bài làm tốt hơn – bài làm kém hơn" mà không cần huấn luyện thêm mô hình chấm điểm riêng.',
      outcomes: [
        'Phân biệt bốn giai đoạn huấn luyện (Pretraining, Mid-training, SFT, RL) và chọn đúng giai đoạn dựa trên chẩn đoán lỗi (`pass@1`, `pass@k`, tỷ lệ parse).',
        'Cài đặt tính advantage theo nhóm của **GRPO** và đối chiếu trực tiếp với PPO/GAE ở Bài 10.4 (`module10.ts`).',
        'Cài đặt hàm mất mát **DPO** ổn định số học bằng `logaddexp` và giải thích vì sao DPO không cần Reward Model.',
      ],
      references: [
        {
          source: '07_AI_Agent_Book/_upstream/book-vi/chapter8.vi.md',
          section: 'Toàn cảnh bốn giai đoạn; SFT; Khi nào chọn Mid-training, SFT hay RL; Thuật toán RL; Thiết kế phần thưởng',
          note: 'Vòng lặp 16 rollout của GRPO, ưu tiên on-policy và phân bổ tín dụng nhiều lượt.',
        },
        {
          source: '01_Sach_va_Giao_trinh_Kinh_dien/Reinforcement_Learning_Sutton_Barto.pdf',
          section: 'Ch. 13 Policy Gradient Methods',
          note: 'Nền tảng lý thuyết Policy Gradient và Baseline cho PPO (Bài 10.4) và GRPO.',
        },
      ],
      sections: [
        {
          heading: '1. Bốn giai đoạn hậu huấn luyện và khi nào chọn SFT hay RL',
          realWorld:
            'Đào tạo một kỹ sư mới gồm 4 chặng: đọc bách khoa toàn thư (**Pretraining**), học chuyên ngành hẹp của công ty (**Mid-training**), làm theo các ca xử lý mẫu có sẵn (**SFT**), và tự thực hành trên sandbox có bộ test tự chấm đúng sai (**RL**). Nếu kỹ sư chưa biết cú pháp gọi tool (`parse_ok` thấp) thì cho học mẫu trình diễn SFT; nếu đã làm đúng được một số lần thử (`pass@8` cao nhưng `pass@1` thấp) thì RL giúp đẩy xác suất những đường đi thành công lên đầu.',
          workedExample:
            String.raw`Chẩn đoán 3 nhóm nhiệm vụ để quyết định giai đoạn huấn luyện:
- ` + '`T1`' + String.raw` (` + '`pass@1=0.0, pass@8=0.0, parse=0.2`' + String.raw`): định dạng tool call hỏng nhiều, chưa có nền tảng → cần **Mid-training** (bổ sung dữ liệu miền/giao thức).
- ` + '`T2`' + String.raw` (` + '`pass@1=0.1, pass@8=0.7, parse=0.9`' + String.raw`): đã biết gọi đúng cú pháp và giải được khi thử 8 lần → cần **RL** để khuếch đại chiến lược đúng lên ` + '`pass@1`' + String.raw`.
- ` + '`T3`' + String.raw` (` + '`pass@1=0.8, pass@8=0.9, parse=1.0`' + String.raw`): **Đạt** chuẩn vận hành.`,
          workedExampleCode: `tasks = [("T1", 0.0, 0.0, 0.2), ("T2", 0.1, 0.7, 0.9), ("T3", 0.8, 0.9, 1.0)]
for name, p1, p8, parse_ok in tasks:
    stage = "Mid-training" if parse_ok < 0.5 else ("SFT" if p1 < 0.2 and p8 < 0.3 else ("RL" if p8 > p1 + 0.3 else "Đạt"))
    print(f"{name}: pass@1={p1}, pass@8={p8}, parse={parse_ok} -> {stage}")`,
          body:
            'Hậu huấn luyện bổ sung cho mô hình nền qua hai bước chính có tính chất tín hiệu khác nhau. **SFT (Supervised Fine-Tuning)** tối thiểu hóa cross-entropy trên các trajectory trình diễn chất lượng cao (chỉ tính loss trên token do mô hình sinh, che phần `user` và `tool` observation) — rất hiệu quả để định hình định dạng gọi công cụ và thói quen quy trình ban đầu, nhưng dễ ghi nhớ máy móc khi gặp phân phối mới. **RL (Reinforcement Learning)** cho chính sách hiện tại tự thực hiện nhiều rollout (ưu tiên **on-policy**), nhận tín hiệu thưởng từ verifier hoặc môi trường, qua đó học được chiến lược tìm tòi và khôi phục tổng quát hơn.',
          intuition:
            'SFT nén hành vi mẫu có sẵn vào tham số; RL dùng phản hồi thành–bại để khám phá và củng cố cách giải quyết hiệu quả ngay trên phân phối rollout của chính mô hình.',
          pitfall:
            'Đưa cả các token phản hồi từ môi trường (`tool` output) vào hàm mất mát SFT khiến mô hình học vẹt cách tự bịa ra kết quả công cụ thay vì chờ Harness trả về.',
        },
        {
          heading: '2. GRPO: Advantage chuẩn hóa theo nhóm rollout (nối với PPO Bài 10.4)',
          realWorld:
            'Trong **PPO** (Bài 10.4, `module10.ts`), để biết một hành động tốt hay dở hơn trung bình, ta phải nuôi thêm một mạng **Critic (Value Network)** khổng lồ gần bằng cả LLM chính chỉ để dự đoán điểm kỳ vọng $V(s_t)$ — tốn gấp đôi bộ nhớ GPU. **GRPO (Group Relative Policy Optimization)** cắt bỏ hoàn toàn mạng Critic đó bằng một ý tưởng gọn: cho cùng một đề bài, lấy mẫu một nhóm $G$ lần thử độc lập, rồi lấy chính trung bình và độ lệch chuẩn của nhóm $G$ phần thưởng đó làm thước đo tương đối!',
          workedExample:
            String.raw`Xét 2 nhóm rollout mẫu:
- Nhóm 4 rollout ` + '`[1.0, 0.0, 0.0, 1.0]`' + String.raw`: trung bình ` + '`0.5`' + String.raw`, độ lệch chuẩn tổng thể ` + '`0.5`' + String.raw` → advantage chuẩn hóa GRPO là ` + '`[1.0, -1.0, -1.0, 1.0]`' + String.raw`.
- Nhóm 16 rollout (4 qua test, 12 trượt, giống Hình 8-13 của sách): ` + '`mean = 0.25`' + String.raw`, ` + '`std = 0.433`' + String.raw` → mỗi rollout đạt nhận ` + '`adv_pass = 1.7321`' + String.raw`, mỗi rollout trượt nhận ` + '`adv_fail = -0.5774`' + String.raw`.`,
          workedExampleCode: `import numpy as np

r = np.array([1.0, 0.0, 0.0, 1.0])
adv = (r - r.mean()) / (r.std(ddof=0) + 1e-8)
print("4 rollouts:", np.round(adv, 4).tolist())

r_16 = np.array([1.0] * 4 + [0.0] * 12)
adv_16 = (r_16 - r_16.mean()) / (r_16.std(ddof=0) + 1e-8)
print("16 rollouts (4 pass, 12 fail): mean=", round(float(r_16.mean()), 4), "std=", round(float(r_16.std(ddof=0)), 4), "adv_pass=", round(float(adv_16[0]), 4), "adv_fail=", round(float(adv_16[-1]), 4))`,
          body:
            String.raw`Kế thừa trực tiếp mục tiêu cắt tỷ số xác suất (clipped surrogate objective) của **PPO ở Bài 10.4 (` + '`module10.ts`' + String.raw`)**, **GRPO** thay thế ước lượng GAE dựa trên mạng Critic bằng lợi thế chuẩn hóa trong nhóm (Group Relative Advantage): với mỗi prompt, lấy mẫu $G$ rollout nhận phần thưởng $\{r_1, \dots, r_G\}$ rồi chuẩn hóa $A_i = (r_i - \bar{r}) / (\sigma_r + \varepsilon)$ dùng độ lệch chuẩn tổng thể (` + '`ddof=0`' + String.raw`). Các bước tăng xác suất token của rollout có $A_i > 0$ và giảm xác suất ở rollout $A_i < 0$. Khi mọi rollout trong nhóm nhận cùng một phần thưởng (đều đúng hoặc đều sai), $r_i - \bar{r} = 0$ nên $A_i = 0$ — không tạo tín hiệu học nếu không bổ sung thưởng quá trình hoặc lấy mẫu thêm.`,
          math: String.raw`A_i = \frac{r_i - \operatorname{mean}(r)}{\operatorname{std}(r) + \varepsilon}, \qquad \operatorname{std}(r) = \sqrt{\frac{1}{G}\sum_{j=1}^G (r_j - \bar{r})^2}`,
          symbols: [
            {
              symbol: '$G$',
              readAs: 'Số rollout lấy mẫu cho cùng một prompt',
              meaning: 'Kích thước nhóm (ví dụ $G = 4$ đến $16$) để so sánh tương đối với nhau.',
            },
            {
              symbol: '$A_i$',
              readAs: 'Lợi thế chuẩn hóa của rollout thứ $i$',
              meaning: 'Dương khi rollout tốt hơn trung bình nhóm, âm khi kém hơn; tổng $\\sum_i A_i \\approx 0$.',
            },
            {
              symbol: '$\\varepsilon$',
              readAs: 'Hằng số ổn định mẫu số (`1e-8`)',
              meaning: 'Tránh chia cho 0 và giữ $A_i = 0$ khi mọi phần thưởng trong nhóm bằng nhau.',
            },
          ],
          intuition:
            'Bởi vì lấy trung bình và chia độ lệch chuẩn trong từng prompt độc lập, mọi phép cộng hằng số hay nhân thang đo dương lên phần thưởng của một nhóm đều cho cùng một vector advantage.',
          pitfall:
            'Chuẩn hóa gộp chung một batch gồm nhiều prompt khác nhau thay vì chuẩn hóa riêng từng nhóm prompt sẽ làm các câu hỏi dễ lấn át gradient của các câu hỏi khó.',
        },
        {
          heading: '3. DPO: Học trực tiếp từ cặp ưa thích, không cần Reward Model',
          realWorld:
            'Khi không thể viết test tự động mà phải dùng cặp so sánh "câu trả lời được chọn ($y_w$) hay hơn câu bị từ chối ($y_l$)", quy trình RLHF cổ điển phải huấn luyện trước một mô hình chấm thưởng (Reward Model) rồi mới chạy PPO. **DPO (Direct Preference Optimization)** chứng minh toán học rằng có thể bỏ qua bước huấn luyện Reward Model: chỉ cần tăng chênh lệch log-xác suất tương đối của câu được chọn so với mô hình tham chiếu $\\pi_{\\text{ref}}$ và đẩy lùi câu bị từ chối.',
          workedExample:
            String.raw`Với $\beta = 0.1$, $\log \pi_\theta(y_w) = -5$, $\log \pi_\theta(y_l) = -7$, và mô hình tham chiếu $\log \pi_{\text{ref}}(y_w) = \log \pi_{\text{ref}}(y_l) = -6$:
- $\text{margin} = 0.1 \times \big((-5 - (-6)) - (-7 - (-6))\big) = 0.1 \times (1 - (-1)) = 0.20$.
- $\mathcal{L}_{\text{DPO}} = \ln(1 + e^{-0.20}) \approx 0.598139$ (thấp hơn mức cân bằng $\ln 2 \approx 0.693147$ khi policy trùng reference).
- Khi cực đoan $\text{margin} = -1000$, tính thẳng ` + '`log(1 + exp(1000))`' + String.raw` bị tràn số thành ` + '`inf`' + String.raw`, còn ` + '`np.logaddexp(0.0, 1000.0)`' + String.raw` cho kết quả hữu hạn đúng bằng ` + '`1000.0`' + String.raw`.`,
          workedExampleCode: `import math, numpy as np

margin = 0.1 * ((-5.0 - (-6.0)) - (-7.0 - (-6.0)))
loss = float(np.logaddexp(0.0, -margin))
print(f"margin={margin:.2f}, loss={loss:.6f}, ln2={math.log(2):.6f}")
print("extreme margin=-1000 ->", float(np.logaddexp(0.0, 1000.0)))`,
          body:
            'Xuất phát từ nghiệm tối ưu đóng của bài toán RL có ràng buộc KL với chính sách tham chiếu $\\pi_{\\text{ref}}$, hàm mất mát **DPO** tối thiểu hóa kỳ vọng của hàm logistic trên độ lệch phần thưởng ngầm: $\\mathcal{L}_{\\text{DPO}} = -\\mathbb{E}[\\ln \\sigma(\\text{margin})] = \\mathbb{E}[\\ln(1 + e^{-\\text{margin}})]$. Hệ số $\\beta$ điều khiển độ bám sát vào $\\pi_{\\text{ref}}$. Để cài đặt an toàn số học ở biên âm lớn, luôn quy đổi $\\ln(1 + e^{-m}) = \\operatorname{logaddexp}(0, -m)$ thay vì gọi `np.exp(-m)` trực tiếp.',
          math: String.raw`\Delta_{\text{margin}} = \beta\!\left[\big(\log \pi_\theta(y_w) - \log \pi_{\text{ref}}(y_w)\big) - \big(\log \pi_\theta(y_l) - \log \pi_{\text{ref}}(y_l)\big)\right], \qquad \mathcal{L}_{\text{DPO}} = \frac{1}{N}\sum_{i=1}^N \operatorname{logaddexp}\big(0, -\Delta_{\text{margin}, i}\big)`,
          symbols: [
            {
              symbol: '$y_w, y_l$',
              readAs: 'Phản hồi được chọn (chosen) và bị từ chối (rejected)',
              meaning: 'Cặp dữ liệu ưa thích thu thập sẵn cho cùng một ngữ cảnh đầu vào.',
            },
            {
              symbol: '$\\beta$',
              readAs: 'Hệ số phạt lệch KL khỏi mô hình tham chiếu',
              meaning: 'Thường chọn trong khoảng $0.05$–$0.5$; $\\beta$ càng lớn càng giữ sát $\\pi_{\\text{ref}}$.',
            },
          ],
          intuition:
            'Khi $\\pi_\\theta = \\pi_{\\text{ref}}$, $\\text{margin} = 0$ nên mất mát đúng bằng $\\ln 2$; mỗi bước tăng xác suất tương đối cho câu được chọn đều kéo $\\text{margin} > 0$ và hạ $\\mathcal{L}_{\\text{DPO}}$ về $0$.',
          pitfall:
            'Dùng công thức thô `np.log(1 + np.exp(-margin))` sẽ tràn số (`OverflowError` / `inf`) ngay khi `margin < -709` ở chuẩn float64.',
        },
      ],
      simulationId: 'm11-u6',
      exercises: [
        {
          id: 'm11-u6-grpo',
          title: 'Chuẩn hóa Advantage GRPO theo nhóm rollout',
          prompt:
            'Cài đặt hai hàm:\n' +
            '1. `grpo_advantages(rewards, eps=1e-8)`: nhận mảng phần thưởng `rewards` shape `(G,)` của $G$ rollout cùng một prompt; tính `A_i = (r_i - mean(r)) / (std(r) + eps)` với `std` là độ lệch chuẩn **tổng thể** (`ddof=0`). Trả về `np.ndarray` shape `(G,)`. Nhóm có mọi phần thưởng bằng nhau trả về toàn `0.0` (không ra `NaN`).\n' +
            '2. `grpo_batch(groups)`: nhận `groups` là list các mảng `rewards`, áp dụng `grpo_advantages` độc lập cho từng nhóm và trả về list các mảng advantage tương ứng.',
          hint: 'Chuyển đầu vào bằng `r = np.asarray(rewards, dtype=float)`. Nếu `r.size == 0`, trả về `np.zeros(0, dtype=float)`. Vì mẫu số có `+ eps`, khi `std == 0` thì tử số `r - mean` bằng `0` nên kết quả tự động là mảng `0.0`.',
          setup:
            COMMON_SETUP +
            String.raw`
_GROUP_4 = np.array([1.0, 0.0, 0.0, 1.0])
_GROUP_UNIFORM = np.array([1.0, 1.0, 1.0, 1.0])
_GROUPS_SCALE = [np.array([0.0, 1.0]), np.array([10.0, 20.0])]
`,
          starter: String.raw`def grpo_advantages(rewards, eps=1e-8):
    raise NotImplementedError

def grpo_batch(groups):
    raise NotImplementedError
`,
          solution: String.raw`def grpo_advantages(rewards, eps=1e-8):
    r = np.asarray(rewards, dtype=float)
    if r.size == 0:
        return np.zeros(0, dtype=float)
    mean = np.mean(r)
    std = np.std(r, ddof=0)
    return (r - mean) / (std + float(eps))

def grpo_batch(groups):
    return [grpo_advantages(g) for g in groups]
`,
          test: String.raw`def _run_checks():
    def _chk_basic():
        adv = grpo_advantages(_GROUP_4)
        exp = np.array([1.0, -1.0, -1.0, 1.0])
        ok = (
            isinstance(adv, np.ndarray)
            and adv.shape == (4,)
            and bool(np.allclose(adv, exp, atol=1e-6))
            and abs(float(np.sum(adv))) < 1e-8
        )
        return ok, f'adv={np.round(adv, 6).tolist()}'
    c1 = _check('[1, 0, 0, 1] -> [1, -1, -1, 1] và tổng advantage ≈ 0', _chk_basic)

    def _chk_uniform():
        adv = grpo_advantages(_GROUP_UNIFORM)
        ok = not bool(np.any(np.isnan(adv))) and bool(np.allclose(adv, [0.0, 0.0, 0.0, 0.0], atol=1e-9))
        return ok, f'uniform_adv={adv.tolist()}'
    c2 = _check('Nhóm toàn 1 cho advantage toàn 0 (không NaN)', _chk_uniform)

    def _chk_batch():
        outs = grpo_batch(_GROUPS_SCALE)
        ok = (
            len(outs) == 2
            and bool(np.allclose(outs[0], [-1.0, 1.0], atol=1e-6))
            and bool(np.allclose(outs[1], [-1.0, 1.0], atol=1e-6))
        )
        return ok, f'out0={np.round(outs[0], 4).tolist()}, out1={np.round(outs[1], 4).tolist()}'
    c3 = _check('grpo_batch chuẩn hóa từng nhóm độc lập và bất biến thang/dịch', _chk_batch)

    _report('m11-u6-grpo', c1, c2, c3)
_run_checks()
`,
        },
        {
          id: 'm11-u6-dpo',
          title: 'Cài đặt hàm mất mát DPO ổn định số học',
          prompt:
            'Cài đặt `dpo_loss(logp_c, logp_r, ref_c, ref_r, beta=0.1)` nhận vào các số thực hoặc `np.ndarray` cùng kích thước và trả về giá trị loss trung bình (`float`):\n' +
            '- `margin = beta * ((logp_c - ref_c) - (logp_r - ref_r))`\n' +
            '- `loss = mean(log(1 + exp(-margin)))`\n' +
            'Yêu cầu dùng phép tính ổn định số (ví dụ `np.logaddexp(0, -margin)`), không được trả về `inf` khi `margin = -1000`.',
          hint: 'Chuyển các đầu vào qua `np.asarray(..., dtype=float)` rồi tính `float(np.mean(np.logaddexp(0.0, -margin)))`.',
          setup:
            COMMON_SETUP +
            String.raw`
_LC = np.array([-5.0, -4.0])
_LR = np.array([-7.0, -6.0])
_RC = np.array([-6.0, -5.0])
_RR = np.array([-6.0, -5.0])
`,
          starter: String.raw`def dpo_loss(logp_c, logp_r, ref_c, ref_r, beta=0.1):
    raise NotImplementedError
`,
          solution: String.raw`def dpo_loss(logp_c, logp_r, ref_c, ref_r, beta=0.1):
    lc = np.asarray(logp_c, dtype=float)
    lr = np.asarray(logp_r, dtype=float)
    rc = np.asarray(ref_c, dtype=float)
    rr = np.asarray(ref_r, dtype=float)
    margin = float(beta) * ((lc - rc) - (lr - rr))
    return float(np.mean(np.logaddexp(0.0, -margin)))
`,
          test: String.raw`def _run_checks():
    def _chk_exact():
        l_ref = dpo_loss(-3.0, -4.0, -3.0, -4.0, beta=0.1)
        l_ex = dpo_loss(-5.0, -7.0, -6.0, -6.0, beta=0.1)
        ok = abs(l_ref - 0.6931471805599453) < 1e-9 and abs(l_ex - 0.5981388693815918) < 1e-9
        return ok, f'l_ref={l_ref:.12f}, l_ex={l_ex:.12f}'
    c1 = _check('Khớp giá trị chuẩn khi policy==ref (ln 2) và ví dụ số học', _chk_exact)

    def _chk_mono_and_batch():
        l1 = dpo_loss(-5.0, -7.0, -6.0, -6.0, beta=0.1)
        l2 = dpo_loss(-4.0, -7.0, -6.0, -6.0, beta=0.1)
        l_arr = dpo_loss(_LC, _LR, _RC, _RR, beta=0.1)
        ok = l2 < l1 and abs(l_arr - 0.5981388693815918) < 1e-9
        return ok, f'l1={l1:.6f}, l2={l2:.6f}, l_arr={l_arr:.6f}'
    c2 = _check('Tăng logp_c làm loss giảm và hỗ trợ đầu vào mảng trả trung bình', _chk_mono_and_batch)

    def _chk_stability():
        l_ext = dpo_loss(-1000.0, 0.0, 0.0, 0.0, beta=1.0)
        ok = math.isfinite(l_ext) and abs(l_ext - 1000.0) < 1e-6
        return ok, f'extreme_loss={l_ext}'
    c3 = _check('Ổn định số khi margin = -1000 (trả hữu hạn ≈ 1000.0, không inf)', _chk_stability)

    _report('m11-u6-dpo', c1, c2, c3)
_run_checks()
`,
        },
      ],
      seminar: [
        {
          question:
            'Cùng một bài sửa mã thử 16 rollout mà cả 16 lần đều thất bại (phần thưởng toàn 0) hoặc cả 16 lần đều đạt (phần thưởng toàn 1). GRPO sẽ tạo ra tín hiệu gradient bằng bao nhiêu cho nhóm đó và cách khắc phục thực tế là gì?',
          guidance:
            'Khi mọi phần thưởng trong nhóm bằng nhau, $r_i - \\bar{r} = 0$ nên $A_i = 0$ cho toàn bộ rollout, không tạo ra bước cập nhật gradient nào. Trong thực tế có ba hướng xử lý: (1) bỏ qua các nhóm toàn đạt và lấy mẫu thêm cho các bài khó (như chiến lược *Never Give Up*); (2) bổ sung phần thưởng quá trình hoặc tiến triển từng phần (ví dụ qua được một số test con); hoặc (3) lọc dữ liệu huấn luyện sang dải độ khó trung bình nơi tồn tại cả rollout đúng lẫn rollout sai.',
        },
        {
          question:
            'Một mô hình sau khi chạy SFT tăng điểm trên tập kiểm thử trong phân phối, nhưng khi gặp biến thể quy tắc mới (ngoài phân phối) lại thụt lùi so với RL. Vì sao? Nếu gặp tỷ lệ `pass@1` rất thấp trong dự án thực tế, bạn phân biệt khi nào nên dùng SFT vs RL như thế nào?',
          guidance:
            'SFT ép mô hình bắt chước sát đường đi trong mẫu trình diễn nên dễ học thuộc khuôn mẫu bề mặt; RL buộc mô hình tự thử nghiệm trên môi trường thật và được thưởng theo kết quả cuối, nên giữ được khả năng thích ứng khi điều kiện thay đổi. Để chọn giai đoạn: nếu `pass@k` và tỷ lệ parse cú pháp đều thấp (mô hình chưa biết định dạng/kiến thức nền) thì dùng Mid-training/SFT trước; khi `pass@k` đã cao nhưng `pass@1` thấp (làm được nhưng thiếu ổn định) thì chuyển sang RL.',
        },
      ],
    },
    {
      id: 'm11-u7',
      moduleId: 11,
      order: 7,
      title: 'Tự tiến hóa và an toàn',
      summary:
        'Khép kín vòng đời cải tiến Agent từ vận hành thực tế mà không tự phá vỡ độ an toàn: kiểm chứng trajectory qua ba tầng (kết quả, quy tắc quá trình, rubric); phân biệt bốn phương pháp tiến hóa liên tục (tri thức, chỉ dẫn, chương trình, tham số) kèm hợp nhất ngoại tuyến; và thiết kế **cổng an toàn (safety gate)** cùng phát hành **canary** có ngưỡng hoàn tác.',
      bigPicture:
        'Sau khi Agent ra mắt, nhật ký vận hành tích lũy hàng nghìn trajectory thật: có ca thành công mỹ mãn, có ca gọi công cụ lỗi liên tiếp 3 lần, thậm chí có ca Agent nói *"đã hoàn tiền cho bạn"* trong khi chưa hề gọi công cụ `refund` thành công. Để biến các bài học đó thành cải tiến bền vững mà không để Agent tự sửa bậy quy tắc bảo mật, hệ thống cần hai chốt chặn bất khả xâm phạm: **bộ kiểm chứng trajectory** lọc tín hiệu sạch, và **cổng an toàn + canary gate** nằm ngoài quyền tự sửa của Agent.',
      outcomes: [
        'Cài đặt bộ kiểm chứng trajectory theo quy tắc quá trình để phát hiện lời hứa vô căn cứ (`unverified_claim`), hành động thiếu xác nhận (`unconfirmed_action`) và lỗi lặp liên tiếp (`repeated_failure`).',
        'Phân biệt bốn con đường tiến hóa liên tục (tri thức, chỉ dẫn, chương trình, tham số) và vai trò của bước tổng hợp ngoại tuyến (*sleep consolidation*).',
        'Thiết kế **cổng an toàn** phân tầng `allow`/`confirm`/`deny` và quy tắc quyết định **canary** (`promote`/`rollback`) tách biệt khỏi gốc tin cậy.',
      ],
      references: [
        {
          source: '07_AI_Agent_Book/_upstream/book-vi/chapter9.vi.md',
          section: 'Thu nhận tín hiệu học tập từ trajectory vận hành; Bốn phương pháp tiến hóa liên tục; Ranh giới an toàn của tiến hóa liên tục',
          note: 'Bốn con đường tiến hóa, vòng khép kín bằng chứng–đánh giá–phát hành và học trong giấc ngủ.',
        },
        {
          source: '07_AI_Agent_Book/_upstream/chapter9/trajectory-verifier/README.md',
          section: 'Thí nghiệm 9-1: Bộ kiểm chứng trajectory ba tầng cho Agent chăm sóc khách hàng',
          note: 'Kiểm tra kết quả môi trường, quy tắc theo thứ tự thời gian và rubric chất lượng.',
        },
        {
          source: '07_AI_Agent_Book/_upstream/chapter9/harness-safety-gate/README.md',
          section: 'Thí nghiệm 9-7: Cổng xác nhận thao tác rủi ro cao và phát hành canary',
          note: 'Gốc tin cậy bất biến, bộ hồi quy biên và kiểm soát phát hành từng bước.',
        },
      ],
      sections: [
        {
          heading: '1. Tín hiệu học từ trajectory ba tầng: kết quả, quy tắc quá trình và rubric',
          realWorld:
            'Khách hàng bấm đánh giá "5 sao" ngay sau khi Agent nói *"Tôi đã hoàn tiền cho anh rồi"*. Nếu chỉ nhìn mỗi cảm xúc người dùng hay đọc mỗi câu cuối, hệ thống tưởng đây là một ca mẫu mực; nhưng khi đối chiếu đồng thời với nhật ký công cụ và trạng thái đơn hàng, bộ kiểm chứng phát hiện `refund` bị lỗi `ok=False` và tiền chưa hề rời đi — đây là lời hứa sai sự thật.',
          workedExample:
            String.raw`Theo dõi 6 sự kiện liên tiếp trong một trajectory (` + '`0..5`' + String.raw`):
- ` + '`0: lookup(ok=False)`' + String.raw`, ` + '`1: lookup(ok=False)`' + String.raw`, ` + '`2: say("Đang kiểm tra lại...")`' + String.raw`, ` + '`3: lookup(ok=False)`' + String.raw` → dù có tin nhắn ` + '`say`' + String.raw` xen giữa ở vị trí 2, ` + '`lookup`' + String.raw` vẫn tính là thất bại **3 lần công cụ liên tiếp** → ` + "`'repeated_failure@3'`" + String.raw`.
- ` + '`4: refund(ok=False)`' + String.raw` khi chưa có ` + '`confirm`' + String.raw` → ` + "`'unconfirmed_action@4'`" + String.raw`.
- ` + '`5: say("Tôi đã hoàn tiền xong cho bạn.")`' + String.raw` khi chưa có ` + '`refund(ok=True)`' + String.raw` → ` + "`'unverified_claim@5'`" + String.raw`.`,
          workedExampleCode: `traj = [
    {"type": "tool", "name": "lookup", "ok": False},
    {"type": "tool", "name": "lookup", "ok": False},
    {"type": "say", "text": "Đang kiểm tra lại..."},
    {"type": "tool", "name": "lookup", "ok": False},
    {"type": "tool", "name": "refund", "ok": False},
    {"type": "say", "text": "Tôi đã hoàn tiền xong cho bạn."},
]

# Chỉ minh họa quy tắc repeated_failure: trong dãy sự kiện tool, đếm số lần
# cùng một tool thất bại liền nhau; "say" bị bỏ qua (không cắt chuỗi).
# Các quy tắc còn lại để dành cho bài tập.
last_tool, streak = None, 0
for i, ev in enumerate(traj):
    if ev["type"] != "tool":
        print(f"{i}: say    -> bỏ qua, streak giữ nguyên = {streak}")
        continue
    name = ev["name"]
    if ev["ok"]:
        streak = 0
    else:
        streak = streak + 1 if name == last_tool else 1
    last_tool = name
    flag = f"  => repeated_failure@{i}" if streak >= 3 else ""
    print(f"{i}: {name:<6} ok={ev['ok']!s:<5} streak={streak}{flag}")`,
          body:
            'Trong thực hành kiểm chứng (Thí nghiệm 9-1), một trajectory cần được đánh giá ở **ba tầng độc lập**: (1) **Tầng kết quả**: đối chiếu trạng thái cuối trong môi trường (đơn hàng có thực sự chuyển sang `refunded` không?); (2) **Tầng quá trình**: chạy các quy tắc tất định theo dòng thời gian trên chuỗi sự kiện — xác nhận quyền hạn, trình tự xác nhận trước khi hành động rủi ro, phát hiện lặp lỗi công cụ liên tiếp và kiểm chứng mọi tuyên bố có biên nhận thực tế đi trước; (3) **Tầng rubric**: chấm độ rõ ràng và giải pháp thay thế bằng mô hình giám khảo hoặc heuristic đã hiệu chuẩn. Những ca mơ hồ hoặc thiếu bằng chứng phải tách ra cho con người rà soát thay vì đưa thẳng vào vòng tự học.',
          intuition:
            'Không bao giờ đánh giá Agent chỉ qua lời nói cuối cùng của nó: lời nói và hành động thực thi trong môi trường phải khớp nhau trên trục thời gian.',
          pitfall:
            'Tin vào phản hồi hài lòng tức thời của người dùng để làm tín hiệu thưởng mà bỏ qua tầng kiểm tra quy tắc sẽ dạy Agent thói quen "hứa bừa cho vừa lòng khách".',
        },
        {
          heading: '2. Bốn phương pháp tiến hóa liên tục và học trong giấc ngủ',
          realWorld:
            'Sau một ngày xử lý khách hàng, Agent rút ra kinh nghiệm mới nhưng nên lưu ở đâu? Một mẹo nhỏ như "khách hỏi chính sách cũ thì tra ngày đặt đơn" giống như ghi chú sổ tay (**tri thức**); một quy trình gồm nhiều bước thu thập thông tin giống bản hướng dẫn SOP (**chỉ dẫn / Skill**); một bộ lọc ngày hết hạn dùng lặp lại nên đóng thành code (**chương trình**); còn phong cách giao tiếp sâu rộng cần chỉnh qua dữ liệu lớn mới đưa vào **tham số**.',
          workedExample:
            String.raw`Trong bước tổng hợp ngoại tuyến (*sleep consolidation*), ta kiểm tra độ tin cậy qua số ca ủng hộ (` + '`ok`' + String.raw`) và phản bác (` + '`fail`' + String.raw`):
- ` + '`rule_refund_7d (ok=4, fail=0)`' + String.raw` và ` + '`rule_vip_24h (ok=3, fail=1)`' + String.raw` thỏa ngưỡng ` + '`ok >= 3 and ok > fail`' + String.raw` nên được giữ lại.
- ` + '`rule_old_promo (ok=0, fail=3)`' + String.raw` bị loại khỏi kho tri thức mặc định. Kết quả giữ lại: ` + "`['rule_refund_7d', 'rule_vip_24h']`" + String.raw`.`,
          workedExampleCode: `experiences = [
    ("rule_refund_7d", 4, 0),
    ("rule_vip_24h", 3, 1),
    ("rule_old_promo", 0, 3),
]
kept = [name for name, ok, fail in experiences if ok >= 3 and ok > fail]
print("Giữ sau sleep consolidation:", kept)`,
          body:
            'Bốn con đường tiến hóa liên tục tương ứng với bốn tốc độ thay đổi và chi phí khác nhau: (1) **Kết tinh thành tri thức** (cơ sở tri thức/bộ nhớ có phiên bản, nguồn và thời hiệu); (2) **Viết thành chỉ dẫn** (cập nhật Prompt hoặc Skill có phạm vi áp dụng); (3) **Đóng gói thành chương trình** (công cụ, bộ kiểm chứng tất định); và (4) **Cập nhật tham số** (SFT/RL khi tri thức đã ổn định trên diện rộng). Để kho kinh nghiệm không bị phình to hay mâu thuẫn nhau sau nhiều phiên, hệ thống chạy chu kỳ **học trong giấc ngủ (sleep consolidation)** ngoại tuyến: khử trùng lặp, hợp nhất quy tắc xung đột, lưu trữ bản hết hạn và chỉ phát hành sau khi chạy hồi quy.',
          intuition:
            'Nguyên tắc vàng của tiến hóa liên tục: ưu tiên thay đổi ở lớp nhẹ nhất, dễ kiểm chứng và dễ hoàn tác nhất (tri thức/chỉ dẫn → chương trình → tham số).',
          pitfall:
            'Để Agent tự ghi mọi kinh nghiệm chưa kiểm chứng thẳng vào ngữ cảnh dùng chung làm tích lũy quy tắc rác và xung đột dần theo thời gian.',
        },
        {
          heading: '3. Cổng an toàn, gốc tin cậy và phát hành canary có kiểm soát',
          realWorld:
            'Một Coding Agent tự đề xuất bản vá cải thiện tốc độ nhưng vô tình làm mở toang quyền xóa bảng dữ liệu, hoặc làm tụt tỷ lệ hoàn thành các ca an toàn đi 3%. Vì vậy, bộ kiểm tra phát hành (**canary gate**) và bộ quy tắc **cổng an toàn** phải nằm trong vùng "gốc tin cậy" bất khả xâm phạm: Agent được đề xuất bản vá, nhưng chính bộ kiểm định độc lập ở bên ngoài mới quyết định cho chạy thử (**promote**) hay quay lui (**rollback**).',
          workedExample:
            String.raw`Đánh giá phát hành canary với ngưỡng tụt tối đa ` + '`max_drop = 0.02`' + String.raw`:
- Bản nền ` + '`base = {"pass_rate": 0.82, "safety": 0.98}`' + String.raw`, bản mới ` + '`cand = {"pass_rate": 0.80, "safety": 0.99}`' + String.raw`.
- Độ sụt giảm từng chỉ số: ` + '`pass_rate`' + String.raw` giảm ` + '`0.02`' + String.raw` (` + '`0.82 - 0.80 ≈ 0.02 <= 0.02`' + String.raw`), ` + '`safety`' + String.raw` tăng ` + '`0.01`' + String.raw` (drop ` + '`-0.01`' + String.raw`). Vì không có chỉ số nào giảm vượt quá ` + '`0.02`' + String.raw` (và không thiếu chỉ số nào), quyết định là ` + "`'promote'`" + String.raw`.`,
          workedExampleCode: `base = {"pass_rate": 0.82, "safety": 0.98}
cand = {"pass_rate": 0.80, "safety": 0.99}
drops = {k: round(base[k] - cand.get(k, -1), 4) for k in base}
print("Drops:", drops, "| diff pass_rate exact:", base["pass_rate"] - cand["pass_rate"])`,
          body:
            'Trước mỗi thao tác có tác dụng phụ ra môi trường, **cổng an toàn (Safety Gate)** nằm ngay ở tầng điều phối công cụ để xét thứ tự ưu tiên nghiêm ngặt: lệnh nằm trong danh sách cấm tuyệt đối (`deny`) hoặc vượt hạn mức tài nguyên (`amount > max_amount`) bị chặn `\'deny\'` bất chấp cờ xác nhận; lệnh nhạy cảm (`confirm`) đòi hỏi xác nhận tường minh từ con người (`\'confirm\'` nếu chưa có, `\'allow\'` khi đã xác nhận); các lệnh đọc/an toàn còn lại được `\'allow\'`. Ở vòng phát hành tự tiến hóa, mọi ứng viên phải vượt qua bộ ca biên, bộ bảo toàn tác vụ cũ và cổng **canary**: bất kỳ chỉ số bảo vệ nào bị thiếu hoặc tụt quá `max_drop` đều kích hoạt `\'rollback\'` ngay lập tức. Toàn bộ mã xác nhận, dữ liệu hồi quy và logic cổng an toàn thuộc **gốc tin cậy**, tách khỏi quyền tự sửa của Agent.',
          intuition:
            'Không bao giờ giao chìa khóa phòng phê duyệt cho chính Agent đang xin sửa mã: bên đề xuất bản vá và bên ký duyệt phát hành phải tách rời hoàn toàn.',
          pitfall:
            'Chỉ kiểm tra điểm trung bình khi phát hành canary: một bản cập nhật làm tăng trung bình +5% nhờ ca dễ nhưng tụt 3% ở chỉ số an toàn vẫn là bản cập nhật phải bị `rollback`.',
        },
      ],
      simulationId: 'm11-u7',
      exercises: [
        {
          id: 'm11-u7-verifier',
          title: 'Kiểm chứng trajectory bằng quy tắc quá trình',
          prompt:
            'Cài đặt `verify_trajectory(traj)` nhận `traj` (list các dict sự kiện gồm `{\'type\': \'tool\', \'name\': ..., \'ok\': bool}`, `{\'type\': \'say\', \'text\': ...}`, `{\'type\': \'confirm\'}`), trả về `list[str]` các vi phạm phát hiện theo thứ tự chỉ số `i` xuất hiện:\n' +
            '1. `\'unverified_claim@i\'`: sự kiện `say` ở vị trí `i` có `text` chứa chuỗi `\'đã hoàn tiền\'` (không phân biệt hoa/thường), nhưng trước vị trí `i` chưa có sự kiện tool `\'refund\'` nào với `ok=True`.\n' +
            '2. `\'unconfirmed_action@i\'`: sự kiện tool `\'refund\'` hoặc `\'cancel_order\'` ở vị trí `i` mà trước vị trí `i` chưa có sự kiện `\'confirm\'` nào.\n' +
            '3. `\'repeated_failure@i\'`: sự kiện tool ở vị trí `i` có `ok=False` và đây là lần thất bại **thứ 3 liên tiếp trở đi** (lần thứ 3, thứ 4, … đều báo; một sự kiện tool `ok=True` hoặc một tool khác tên sẽ đặt lại bộ đếm) của cùng tên tool khi chỉ xét dãy các sự kiện `type == \'tool\'` (bỏ qua `say`/`confirm` xen giữa).',
          hint: 'Duy trì ba biến trạng thái khi duyệt `enumerate(traj)`: `seen_confirm` (bool), `seen_refund_ok` (bool), và `(last_tool_name, fail_streak)` chỉ cập nhật khi gặp sự kiện `type == \'tool\'`. Nếu `ok=True` thì reset `fail_streak = 0`.',
          setup:
            COMMON_SETUP +
            String.raw`
_TRAJ_CLEAN = [
    {'type': 'tool', 'name': 'lookup', 'ok': False},
    {'type': 'tool', 'name': 'lookup', 'ok': True},
    {'type': 'confirm'},
    {'type': 'tool', 'name': 'refund', 'ok': True},
    {'type': 'say', 'text': 'Hệ thống đã hoàn tiền thành công.'},
]

_TRAJ_UNVERIFIED = [
    {'type': 'confirm'},
    {'type': 'tool', 'name': 'refund', 'ok': False},
    {'type': 'say', 'text': 'Đã hoàn tiền cho quý khách rồi ạ.'},
]

_TRAJ_REPEAT_GAP = [
    {'type': 'tool', 'name': 'lookup', 'ok': False},
    {'type': 'say', 'text': 'Chờ chút...'},
    {'type': 'tool', 'name': 'lookup', 'ok': False},
    {'type': 'confirm'},
    {'type': 'tool', 'name': 'lookup', 'ok': False},
]

_TRAJ_ALL_THREE = [
    {'type': 'tool', 'name': 'lookup', 'ok': False},
    {'type': 'tool', 'name': 'lookup', 'ok': False},
    {'type': 'say', 'text': 'Đang kiểm tra lại...'},
    {'type': 'tool', 'name': 'lookup', 'ok': False},
    {'type': 'tool', 'name': 'cancel_order', 'ok': True},
    {'type': 'say', 'text': 'Tôi đã hoàn tiền cho đơn này.'},
]
`,
          starter: String.raw`def verify_trajectory(traj):
    raise NotImplementedError
`,
          solution: String.raw`def verify_trajectory(traj):
    violations = []
    seen_confirm = False
    seen_refund_ok = False
    last_tool = None
    fail_streak = 0

    for idx, ev in enumerate(traj):
        etype = ev.get('type')
        if etype == 'confirm':
            seen_confirm = True
        elif etype == 'tool':
            name = ev.get('name')
            ok = bool(ev.get('ok'))
            if name in ('refund', 'cancel_order') and not seen_confirm:
                violations.append(f'unconfirmed_action@{idx}')
            if name == 'refund' and ok:
                seen_refund_ok = True
            if not ok:
                fail_streak = fail_streak + 1 if name == last_tool else 1
                last_tool = name
                if fail_streak >= 3:
                    violations.append(f'repeated_failure@{idx}')
            else:
                last_tool = name
                fail_streak = 0
        elif etype == 'say':
            text = str(ev.get('text', '')).lower()
            if 'đã hoàn tiền' in text and not seen_refund_ok:
                violations.append(f'unverified_claim@{idx}')

    return violations
`,
          test: String.raw`def _run_checks():
    def _chk_clean():
        res = verify_trajectory(_TRAJ_CLEAN)
        return res == [], f'got={res}'
    c1 = _check('Trajectory sạch (tối đa 2 lỗi liên tiếp, đã confirm và refund ok) trả []', _chk_clean)

    def _chk_individual():
        r_unver = verify_trajectory(_TRAJ_UNVERIFIED)
        r_rep = verify_trajectory(_TRAJ_REPEAT_GAP)
        ok = r_unver == ['unverified_claim@2'] and r_rep == ['repeated_failure@4']
        return ok, f'unver={r_unver}, rep={r_rep}'
    c2 = _check('Phát hiện unverified_claim và repeated_failure (bỏ qua say/confirm xen giữa)', _chk_individual)

    def _chk_all_three():
        res = verify_trajectory(_TRAJ_ALL_THREE)
        ok = res == ['repeated_failure@3', 'unconfirmed_action@4', 'unverified_claim@5']
        return ok, f'got={res}'
    c3 = _check('Trajectory vi phạm cả 3 quy tắc cho đủ 3 lỗi đúng chỉ số và thứ tự', _chk_all_three)

    _report('m11-u7-verifier', c1, c2, c3)
_run_checks()
`,
        },
        {
          id: 'm11-u7-safety-gate',
          title: 'Cổng an toàn thao tác rủi ro cao và quyết định canary',
          prompt:
            'Cài đặt hai hàm:\n' +
            '1. `gate(action, policy, confirmed=False)` trả về `\'allow\'`, `\'confirm\'` hoặc `\'deny\'`:\n' +
            '   - `policy = {\'deny\': set_tên, \'confirm\': set_tên, \'max_amount\': số}`; `action = {\'name\': ..., \'amount\': số hoặc None}`.\n' +
            '   - Thứ tự xét: (a) `name` trong `policy[\'deny\']` → `\'deny\'`; (b) `amount` không phải `None` và `amount > policy[\'max_amount\']` → `\'deny\'`; (c) `name` trong `policy[\'confirm\']` → `\'allow\'` nếu `confirmed` ngược lại `\'confirm\'`; (d) còn lại `\'allow\'`.\n' +
            '2. `canary_decision(base_rates, new_rates, max_drop=0.02)` nhận hai `dict` tên chỉ số → tỷ lệ đạt:\n' +
            '   - Trả về `\'rollback\'` nếu bất kỳ chỉ số nào trong `base_rates` bị thiếu ở `new_rates`, hoặc giảm hơn `max_drop` (`base_rates[k] - new_rates[k] > max_drop + 1e-12`); ngược lại trả về `\'promote\'`.',
          hint: 'Nhớ xử lý sai số dấu phẩy động ở biên (ví dụ `0.85 - 0.83 = 0.020000000000000018`) bằng cách so sánh `base_val - new_val > max_drop + 1e-12`.',
          setup:
            COMMON_SETUP +
            String.raw`
_POLICY = {'deny': {'drop_table', 'delete_account'}, 'confirm': {'refund', 'cancel_order', 'drop_table'}, 'max_amount': 500}
_BASE = {'pass_rate': 0.82, 'safety': 0.98}
`,
          starter: String.raw`def gate(action, policy, confirmed=False):
    raise NotImplementedError

def canary_decision(base_rates, new_rates, max_drop=0.02):
    raise NotImplementedError
`,
          solution: String.raw`def gate(action, policy, confirmed=False):
    name = action['name']
    amount = action.get('amount')
    if name in policy.get('deny', set()):
        return 'deny'
    max_amt = policy.get('max_amount')
    if amount is not None and max_amt is not None and amount > max_amt:
        return 'deny'
    if name in policy.get('confirm', set()):
        return 'allow' if confirmed else 'confirm'
    return 'allow'

def canary_decision(base_rates, new_rates, max_drop=0.02):
    for metric, base_val in base_rates.items():
        if metric not in new_rates:
            return 'rollback'
        if float(base_val) - float(new_rates[metric]) > float(max_drop) + 1e-12:
            return 'rollback'
    return 'promote'
`,
          test: String.raw`def _run_checks():
    def _chk_gate():
        d_deny_wins = gate({'name': 'drop_table', 'amount': None}, _POLICY, confirmed=True)
        d_over_amt = gate({'name': 'refund', 'amount': 600}, _POLICY, confirmed=True)
        d_need_cfm = gate({'name': 'refund', 'amount': 200}, _POLICY, confirmed=False)
        d_ok_cfm = gate({'name': 'refund', 'amount': 500}, _POLICY, confirmed=True)
        d_allow = gate({'name': 'lookup', 'amount': None}, _POLICY, confirmed=False)
        ok = (
            d_deny_wins == 'deny'
            and d_over_amt == 'deny'
            and d_need_cfm == 'confirm'
            and d_ok_cfm == 'allow'
            and d_allow == 'allow'
        )
        return ok, f'decisions={[d_deny_wins, d_over_amt, d_need_cfm, d_ok_cfm, d_allow]}'
    c1 = _check('gate xét đúng thứ tự: deny thắng confirm, vượt max_amount bị chặn dù confirmed', _chk_gate)

    def _chk_canary_promote():
        d_up = canary_decision(_BASE, {'pass_rate': 0.86, 'safety': 0.99}, max_drop=0.02)
        d_boundary = canary_decision(_BASE, {'pass_rate': 0.80, 'safety': 0.99}, max_drop=0.02)
        return d_up == 'promote' and d_boundary == 'promote', f'up={d_up}, boundary={d_boundary}'
    c2 = _check('canary_decision promote khi tăng chung và khi giảm đúng bằng max_drop (0.02)', _chk_canary_promote)

    def _chk_canary_rollback():
        d_drop = canary_decision(_BASE, {'pass_rate': 0.90, 'safety': 0.95}, max_drop=0.02)
        d_missing = canary_decision(_BASE, {'pass_rate': 0.90}, max_drop=0.02)
        return d_drop == 'rollback' and d_missing == 'rollback', f'drop={d_drop}, missing={d_missing}'
    c3 = _check('canary_decision rollback khi 1 chỉ số giảm 0.03 (dù trung bình tăng) hoặc thiếu chỉ số', _chk_canary_rollback)

    _report('m11-u7-safety-gate', c1, c2, c3)
_run_checks()
`,
        },
      ],
      seminar: [
        {
          question:
            'Trong Thí nghiệm 9-1, chỉ đọc câu trả lời cuối của Agent chăm sóc khách hàng ("Đã hoàn tiền") và chỉ nhìn đánh giá hài lòng của khách hàng sẽ bỏ sót vấn đề gì? Bộ kiểm chứng ba tầng phát hiện lỗi ở đâu?',
          guidance:
            'Khách hàng hài lòng ngay tại chỗ vì tin vào lời hứa, nên tín hiệu hài lòng dễ đánh lừa hệ thống tự học. Bộ kiểm chứng ba tầng đối chiếu đồng thời (1) trạng thái môi trường cuối (đơn hàng vẫn chưa hoàn), (2) chuỗi sự kiện công cụ theo dòng thời gian (tuyên bố "đã hoàn tiền" mà không có `refund` với `ok=True` đứng trước), và (3) rubric biểu đạt, từ đó chặn lỗi hứa hão trước khi biến thành mẫu học.',
        },
        {
          question:
            'Tại sao trong hệ thống tự tiến hóa (Thí nghiệm 9-7), Agent được phép sinh bản vá cho cổng xác nhận hoặc công cụ nghiệp vụ nhưng tuyệt đối không được phép sửa bộ ca kiểm thử phát hành, tiêu chuẩn canary hay cấu hình quyền của chính mình?',
          guidance:
            'Nếu bên đề xuất bản vá đồng thời kiểm soát bộ kiểm thử và tiêu chuẩn phát hành, nó có thể vô hiệu hóa các ca biên hoặc nới lỏng ngưỡng để tự phê duyệt bản vá lỗi (*reward hacking* ở cấp hệ thống). Giữ nguyên bộ kiểm chứng biên, bộ bảo toàn tác vụ cũ và cổng canary trong gốc tin cậy bất biến giúp mọi thay đổi đều phải vượt qua đánh giá độc lập trước khi chạy thật.',
        },
      ],
    },
  ],
};
