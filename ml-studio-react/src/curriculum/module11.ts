import { COMMON_SETUP } from './commonSetup.ts';
import type { GradModule } from './types.ts';

/**
 * Học phần 11 — dựa trên AI Agent Book (Lý Bác Kiệt, Apache-2.0).
 * Nguồn ghim và ghi công: 07_AI_Agent_Book/UPSTREAM.md, 07_AI_Agent_Book/NOTICE.md.
 * Đợt 2: hoàn thiện 3 bài m11-u1 … m11-u3; m11-u4 … m11-u7 giữ ở plannedTopics.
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
  plannedTopics: [
    'Bài 11.4 · Công cụ và Code as Action (Chương 4–5)',
    'Bài 11.5 · Đánh giá Agent: pass^k, Elo, bootstrap (Chương 7)',
    'Bài 11.6 · Hậu huấn luyện cho Agent: SFT, GRPO, DPO (Chương 8)',
    'Bài 11.7 · Tự tiến hóa và an toàn: trajectory verifier, cổng xác nhận (Chương 9)',
  ],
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
  ],
};
