export interface CourseDoc {
  id: string;
  title: string;
  moduleId: number;
  moduleLabel: string;
  content: string;
}

export interface CourseQuestion {
  id: string;
  question: string;
  targetDocId: string;
}

/**
 * Danh sách từ ghép ML/NLP thường gặp được nối bằng gạch dưới thành một token duy nhất,
 * giữ nguyên toàn bộ dấu tiếng Việt.
 */
const COMPOUND_TERMS: readonly string[] = [
  'học máy',
  'học sâu',
  'học tăng cường',
  'học không giám sát',
  'học có giám sát',
  'mô hình',
  'dữ liệu',
  'đặc trưng',
  'nhãn dữ liệu',
  'tập huấn luyện',
  'tập kiểm tra',
  'tập xác thực',
  'quá khớp',
  'học vẹt',
  'thiên kiến',
  'phương sai',
  'đại số tuyến tính',
  'hồi quy tuyến tính',
  'hồi quy logistic',
  'hàm mất mát',
  'hàm mục tiêu',
  'tối ưu hóa',
  'đạo hàm',
  'độ dốc',
  'bước nhảy',
  'mạng nơ-ron',
  'nơ-ron ẩn',
  'lan truyền ngược',
  'tích chập',
  'bộ lọc',
  'vùng tiếp nhận',
  'từ nhúng',
  'mã hóa vị trí',
  'mặt nạ nhân quả',
  'cổng quên',
  'trạng thái ẩn',
  'ô nhớ',
  'truy hồi',
  'tương đồng cosine',
  'nhiệt độ',
  'chuẩn hóa',
  'khởi tạo',
  'xác suất',
  'phân cụm',
  'giảm chiều',
  'thành phần chính',
  'bất thường',
  'cây quyết định',
  'rừng ngẫu nhiên',
  'lề an toàn',
  'đồ thị',
  'truyền thông điệp',
  'ngữ cảnh',
  'công cụ',
  'ảo giác',
  'mẫu âm',
  'phần thưởng',
  'chính sách',
  'hàm giá trị',
];

const SORTED_COMPOUNDS = [...COMPOUND_TERMS].sort((a, b) => b.length - a.length);

export function tokenizeVi(text: string): string[] {
  let clean = text
    .toLowerCase()
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!clean) return [];

  for (const term of SORTED_COMPOUNDS) {
    if (clean.includes(term)) {
      const joined = term.replace(/[\s-]+/g, '_');
      clean = clean.split(term).join(joined);
    }
  }

  return clean
    .split(/\s+/)
    .map((tok) => tok.replace(/^-+|-+$/g, ''))
    .filter((tok) => tok.length > 0);
}

export function splitSentencesVi(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export const COURSE_DOCS: readonly CourseDoc[] = [
  {
    id: 'doc-01',
    title: 'Vector đặc trưng và khoảng cách Euclid',
    moduleId: 1,
    moduleLabel: 'HP 1 · Nền tảng Toán & Xác suất',
    content:
      'Mỗi mẫu dữ liệu như căn nhà hay bức ảnh được biểu diễn thành một vector số nhiều chiều. Khi các cột có đơn vị chênh lệch lớn như triệu đồng và số phòng, cần chuẩn hóa z-score để khoảng cách Euclid không bị một cột lấn át.',
  },
  {
    id: 'doc-02',
    title: 'Ước lượng MLE và MAP',
    moduleId: 1,
    moduleLabel: 'HP 1 · Nền tảng Toán & Xác suất',
    content:
      'Ước lượng hợp lý cực đại MLE chọn tham số sao cho xác suất sinh ra tập huấn luyện là cao nhất. Khi thêm niềm tin tiên nghiệm về phân phối tham số, ta thu được ước lượng hậu nghiệm cực đại MAP giúp giảm quá khớp trên dữ liệu ít.',
  },
  {
    id: 'doc-03',
    title: 'Đánh đổi thiên kiến và phương sai',
    moduleId: 1,
    moduleLabel: 'HP 1 · Nền tảng Toán & Xác suất',
    content:
      'Mô hình quá đơn giản có thiên kiến cao nên bỏ sót quy luật thật, gọi là chưa khớp. Ngược lại mô hình quá phức tạp có phương sai lớn, dễ học vẹt nhiễu trên tập huấn luyện và làm sai số kiểm tra tăng vọt.',
  },
  {
    id: 'doc-04',
    title: 'Chia tập train, validation và test không rò rỉ',
    moduleId: 1,
    moduleLabel: 'HP 1 · Nền tảng Toán & Xác suất',
    content:
      'Quy trình thực nghiệm chuẩn tách rời tập huấn luyện, tập xác thực và tập kiểm tra ngay từ đầu. Mọi tham số chuẩn hóa như trung bình hay độ lệch chuẩn chỉ được tính trên tập huấn luyện để tránh rò rỉ thông tin tương lai.',
  },
  {
    id: 'doc-05',
    title: 'Hồi quy tuyến tính OLS và phép chiếu trực giao',
    moduleId: 2,
    moduleLabel: 'HP 2 · Mô hình Tuyến tính & GLMs',
    content:
      'Hồi quy tuyến tính bình phương tối thiểu OLS tìm đường thẳng cực tiểu hóa tổng bình phương phần dư. Về mặt hình học, vector dự đoán chính là hình chiếu trực giao của nhãn thật lên không gian con sinh bởi các cột đặc trưng.',
  },
  {
    id: 'doc-06',
    title: 'Điều chuẩn Ridge L2 và Lasso L1',
    moduleId: 2,
    moduleLabel: 'HP 2 · Mô hình Tuyến tính & GLMs',
    content:
      'Điều chuẩn Ridge cộng thêm bình phương chuẩn L2 của trọng số để thu nhỏ hệ số và xử lý đa cộng tuyến. Lasso dùng chuẩn L1 giúp ép nhiều trọng số bằng đúng không để tự động chọn đặc trưng quan trọng.',
  },
  {
    id: 'doc-07',
    title: 'Hồi quy logistic và mất mát entropy chéo',
    moduleId: 2,
    moduleLabel: 'HP 2 · Mô hình Tuyến tính & GLMs',
    content:
      'Hồi quy logistic đưa tổ hợp tuyến tính qua hàm sigmoid để dự đoán xác suất rơi vào lớp dương nằm trong khoảng từ không đến một. Hàm mất mát entropy chéo nhị phân phạt nặng những dự đoán sai nhưng lại quá tự tin.',
  },
  {
    id: 'doc-08',
    title: 'Mô hình tuyến tính tổng quát GLM và Poisson',
    moduleId: 2,
    moduleLabel: 'HP 2 · Mô hình Tuyến tính & GLMs',
    content:
      'Khung GLM nối kỳ vọng của phân phối thuộc họ mũ với predictor tuyến tính qua hàm liên kết. Với bài toán đếm số đơn hàng mỗi ngày không âm, hồi quy Poisson dùng hàm mũ giúp dự đoán luôn dương.',
  },
  {
    id: 'doc-09',
    title: 'Độ lồi và hệ số điều kiện ma trận',
    moduleId: 3,
    moduleLabel: 'HP 3 · Tối ưu hóa cho Học máy',
    content:
      'Hàm mất mát lồi đảm bảo mọi cực tiểu địa phương đều là cực tiểu toàn cục duy nhất. Tuy nhiên nếu đường đồng mức bị kéo dãn thành khe hẹp có hệ số điều kiện lớn, gradient descent sẽ chạy zíc-zắc rất chậm.',
  },
  {
    id: 'doc-10',
    title: 'Gradient descent và tốc độ học',
    moduleId: 3,
    moduleLabel: 'HP 3 · Tối ưu hóa cho Học máy',
    content:
      'Gradient descent cập nhật tham số ngược hướng đạo hàm với kích thước bước gọi là tốc độ học. Tốc độ học quá nhỏ khiến hội tụ chậm chạp, còn quá lớn lại làm hàm mất mát nhảy vọt và phân kỳ.',
  },
  {
    id: 'doc-11',
    title: 'Momentum và bộ tối ưu Adam',
    moduleId: 3,
    moduleLabel: 'HP 3 · Tối ưu hóa cho Học máy',
    content:
      'Momentum tích lũy vận tốc trượt để vượt qua thung lũng hẹp và làm mượt dao động của SGD. Bộ tối ưu Adam kết hợp trung bình trượt bậc nhất và bậc hai nhằm tự điều chỉnh bước đi cho từng tham số riêng biệt.',
  },
  {
    id: 'doc-12',
    title: 'Phương pháp bậc hai Newton-Raphson',
    moduleId: 3,
    moduleLabel: 'HP 3 · Tối ưu hóa cho Học máy',
    content:
      'Phương pháp Newton dùng nghịch đảo ma trận Hessian chứa độ cong bậc hai để nhảy thẳng về đáy parabol chỉ trong vài bước. Nhược điểm là chi phí tính và đảo ma trận Hessian tăng lập phương theo số chiều.',
  },
  {
    id: 'doc-13',
    title: 'Mô hình sinh LDA và Naive Bayes',
    moduleId: 4,
    moduleLabel: 'HP 4 · Mô hình Sinh, Kernel & SVM',
    content:
      'Khác với mô hình phân biệt học trực tiếp ranh giới, mô hình sinh ước lượng phân phối từng lớp rồi dùng quy tắc Bayes suy ra hậu nghiệm. Trong Naive Bayes, làm mịn Laplace giúp tránh xác suất bằng không khi gặp từ chưa từng thấy.',
  },
  {
    id: 'doc-14',
    title: 'Lề an toàn trong SVM tuyến tính',
    moduleId: 4,
    moduleLabel: 'HP 4 · Mô hình Sinh, Kernel & SVM',
    content:
      'Máy vector hỗ trợ SVM tìm siêu phẳng phân tách có lề an toàn rộng nhất tới các điểm gần nhất gọi là vector hỗ trợ. Tham số phạt C điều chỉnh đánh đổi giữa độ rộng lề và số điểm vi phạm lề mềm.',
  },
  {
    id: 'doc-15',
    title: 'Thủ thuật Kernel RBF cho ranh giới phi tuyến',
    moduleId: 4,
    moduleLabel: 'HP 4 · Mô hình Sinh, Kernel & SVM',
    content:
      'Thủ thuật kernel tính tích vô hướng trong không gian chiều cao mà không cần biến đổi tường minh tọa độ dữ liệu. Kernel RBF tạo ranh giới cong linh hoạt, nhưng gamma quá lớn sẽ biến mô hình thành quá khớp quanh từng điểm.',
  },
  {
    id: 'doc-16',
    title: 'KNN và lời nguyền số chiều',
    moduleId: 5,
    moduleLabel: 'HP 5 · Phi tham số & Học tổ hợp',
    content:
      'Thuật toán KNN dự đoán nhãn bằng cách tìm k láng giềng gần nhất trong tập huấn luyện và bỏ phiếu. Khi thêm nhiều đặc trưng nhiễu làm số chiều tăng cao, khoảng cách tới điểm gần nhất và xa nhất dần bằng nhau khiến KNN mất tác dụng.',
  },
  {
    id: 'doc-17',
    title: 'Cây quyết định CART và cắt tỉa',
    moduleId: 5,
    moduleLabel: 'HP 5 · Phi tham số & Học tổ hợp',
    content:
      'Cây quyết định CART liên tục chia không gian dữ liệu bằng ngưỡng sao cho độ hỗn tạp Gini ở hai nhánh con giảm nhiều nhất. Cây mọc không giới hạn độ sâu sẽ học thuộc từng mẫu nhiễu, nên cần cắt tỉa để giữ độ tổng quát.',
  },
  {
    id: 'doc-18',
    title: 'Rừng ngẫu nhiên và sai số OOB',
    moduleId: 5,
    moduleLabel: 'HP 5 · Phi tham số & Học tổ hợp',
    content:
      'Rừng ngẫu nhiên huấn luyện nhiều cây trên các mẫu bootstrap và chỉ xét một tập con đặc trưng tại mỗi nút để giảm tương quan giữa các cây. Khoảng ba mươi bảy phần trăm mẫu bị bỏ lại gọi là OOB dùng để đánh giá trực tiếp không cần tập kiểm tra riêng.',
  },
  {
    id: 'doc-19',
    title: 'Boosting: AdaBoost và XGBoost',
    moduleId: 5,
    moduleLabel: 'HP 5 · Phi tham số & Học tổ hợp',
    content:
      'AdaBoost huấn luyện tuần tự các cây nông và tăng trọng số cho những mẫu bị đoán sai ở vòng trước. XGBoost dùng đạo hàm bậc nhất và bậc hai cùng hệ số phạt lambda lên trọng số lá để tránh học vẹt các lá ít mẫu.',
  },
  {
    id: 'doc-20',
    title: 'Phân cụm K-means và phân cụm phổ',
    moduleId: 6,
    moduleLabel: 'HP 6 · Học Không giám sát',
    content:
      'K-means luân phiên gán điểm vào tâm gần nhất và dời tâm về trung bình cụm nhưng dễ kẹt ở cực tiểu địa phương hoặc thất bại trên cụm cong như hai vầng trăng. Phân cụm phổ dùng vector riêng của ma trận Laplacian đồ thị để tách sạch các cụm phi lồi.',
  },
  {
    id: 'doc-21',
    title: 'KDE, mô hình hỗn hợp GMM và thuật toán EM',
    moduleId: 6,
    moduleLabel: 'HP 6 · Học Không giám sát',
    content:
      'Ước lượng mật độ KDE và mô hình hỗn hợp Gaussian GMM phát hiện điểm bất thường dựa trên vùng mật độ xác suất thấp. Thuật toán EM cập nhật luân phiên bước E và bước M giúp log-likelihood tăng đơn điệu, nhưng cần sàn phương sai để tránh sụp về không.',
  },
  {
    id: 'doc-22',
    title: 'Giảm chiều PCA qua phân rã SVD',
    moduleId: 6,
    moduleLabel: 'HP 6 · Học Không giám sát',
    content:
      'Phân tích thành phần chính PCA tìm các trục trực giao giữ lại phần lớn phương sai của dữ liệu để nén chiều và vẽ bản đồ hai chiều. Theo định lý Eckart-Young, phép chiếu PCA cho sai số tái tạo bình phương nhỏ nhất ở cùng số chiều giữ lại.',
  },
  {
    id: 'doc-23',
    title: 'Xử lý ảnh: cân bằng histogram và bộ lọc 2D',
    moduleId: 7,
    moduleLabel: 'HP 7 · Deep Learning & Thị giác Máy tính',
    content:
      'Cân bằng histogram dùng hàm phân phối tích lũy CDF để kéo giãn dải tương phản khi ảnh quá tối hoặc chụp trên nền giấy xám sáng. Bộ lọc không gian 2D trượt ma trận trọng số qua ảnh để làm mượt nhiễu hoặc phát hiện cạnh dọc và cạnh ngang.',
  },
  {
    id: 'doc-24',
    title: 'Mạng MLP và lan truyền ngược',
    moduleId: 7,
    moduleLabel: 'HP 7 · Deep Learning & Thị giác Máy tính',
    content:
      'Mạng MLP xếp chồng các lớp tuyến tính xen kẽ hàm kích hoạt phi tuyến ReLU để học ranh giới phức tạp. Thuật toán lan truyền ngược áp dụng quy tắc chuỗi từ hàm mất mát ngược về từng trọng số và luôn được kiểm tra bằng sai phân hữu hạn.',
  },
  {
    id: 'doc-25',
    title: 'Khởi tạo He, Dropout và BatchNorm',
    moduleId: 7,
    moduleLabel: 'HP 7 · Deep Learning & Thị giác Máy tính',
    content:
      'Khởi tạo Kaiming He chia phương sai theo số đầu vào giúp tín hiệu qua ReLU không bị triệt tiêu hay bùng nổ, trái ngược với khởi tạo toàn không làm mọi nơ-ron giống hệt nhau. Khi suy luận phải chuyển sang chế độ eval để tắt Dropout và dùng trung bình trượt EMA của BatchNorm.',
  },
  {
    id: 'doc-26',
    title: 'Mạng tích chập CNN và vùng tiếp nhận',
    moduleId: 7,
    moduleLabel: 'HP 7 · Deep Learning & Thị giác Máy tính',
    content:
      'Mạng tích chập CNN chia sẻ cùng một bộ lọc nhỏ trượt khắp ảnh kết hợp MaxPool nên bền vững hơn trước dịch chuyển nhỏ so với MLP. Vùng tiếp nhận đo kích thước vùng ảnh gốc tác động tới một nơ-ron ở tầng sâu khi chồng nhiều lớp tích chập và gộp.',
  },
  {
    id: 'doc-27',
    title: 'Word2Vec Skip-gram và lấy mẫu âm SGNS',
    moduleId: 8,
    moduleLabel: 'HP 8 · NLP, Transformer & LLMs',
    content:
      'Word2Vec học vector từ nhúng dày bằng cách dự đoán các từ ngữ cảnh xung quanh từ trung tâm trong một cửa sổ trượt. Thủ thuật lấy mẫu âm SGNS thay thế softmax đắt đỏ trên toàn từ điển bằng bài toán phân biệt cặp thật với k mẫu âm ngẫu nhiên; nếu k bằng không mọi vector sẽ dồn về cùng một hướng.',
  },
  {
    id: 'doc-28',
    title: 'Mạng hồi tiếp RNN và LSTM chống quên xa',
    moduleId: 8,
    moduleLabel: 'HP 8 · NLP, Transformer & LLMs',
    content:
      'Mạng hồi tiếp RNN nhân lặp ma trận trạng thái qua mỗi bước thời gian nên chuẩn Jacobian suy giảm theo hàm mũ và nhanh chóng quên mất từ khóa ở đầu câu dài. Kiến trúc LSTM giải quyết hiện tượng triệt tiêu gradient nhờ ô nhớ cộng tính và cổng quên gần bằng một tạo đường truyền ổn định.',
  },
  {
    id: 'doc-29',
    title: 'Cơ chế chú ý cộng tính Bahdanau',
    moduleId: 8,
    moduleLabel: 'HP 8 · NLP, Transformer & LLMs',
    content:
      'Thay vì nén toàn bộ câu nguồn vào một vector duy nhất, Bahdanau attention tính điểm căn chỉnh động giữa câu hỏi và từng vị trí trong đoạn văn bản. Các trọng số softmax cộng lại bằng một giúp mô hình tập trung tô sáng đúng những từ khóa trả lời quan trọng thay vì trải đều.',
  },
  {
    id: 'doc-30',
    title: 'Transformer: chia căn d, mặt nạ nhân quả và mã hóa vị trí',
    moduleId: 8,
    moduleLabel: 'HP 8 · NLP, Transformer & LLMs',
    content:
      'Self-attention trong Transformer chia tích vô hướng cho căn bậc hai của d để giữ softmax không bão hòa thành một-nóng khi số chiều lớn. Mặt nạ nhân quả chặn vị trí hiện tại nhìn trộm từ tương lai, còn mã hóa vị trí hình sin giúp phân biệt hai câu đảo thứ tự từ như chó cắn người và người cắn chó.',
  },
  {
    id: 'doc-31',
    title: 'PhoBERT tiếng Việt, RAG và giải mã nhiệt độ',
    moduleId: 8,
    moduleLabel: 'HP 8 · NLP, Transformer & LLMs',
    content:
      'PhoBERT tách từ ghép tiếng Việt trước khi học biểu diễn ngữ cảnh để không chia vụn các cụm từ như học máy. Hệ thống RAG truy hồi top-k đoạn tài liệu theo tương đồng cosine để làm căn cứ tránh ảo giác, rồi bộ giải mã dùng nhiệt độ điều chỉnh độ ngẫu nhiên khi chọn từ.',
  },
  {
    id: 'doc-32',
    title: 'Ma trận Laplacian đồ thị và truyền thông điệp',
    moduleId: 9,
    moduleLabel: 'HP 9 · Học trên Đồ thị (GNN)',
    content:
      'Mạng nơ-ron đồ thị GNN học biểu diễn của từng nút bằng cách gom và trộn thông tin từ các nút láng giềng qua cơ chế truyền thông điệp. Ma trận Laplacian chuẩn hóa đo độ trơn của tín hiệu giữa các cạnh nối và đảm bảo phép tính bất biến trước thứ tự đánh số nút.',
  },
  {
    id: 'doc-33',
    title: 'Kiến trúc GCN và Graph Attention GAT',
    moduleId: 9,
    moduleLabel: 'HP 9 · Học trên Đồ thị (GNN)',
    content:
      'Lớp GCN chuẩn hóa đóng góp của mỗi láng giềng theo bậc hai đầu cạnh để tránh nút bậc cao lấn át. Trong khi đó GAT học thêm trọng số chú ý riêng cho từng cạnh nối nhằm nhấn mạnh các láng giềng liên quan nhất.',
  },
  {
    id: 'doc-34',
    title: 'Học tăng cường: khám phá, Bellman và Q-learning',
    moduleId: 10,
    moduleLabel: 'HP 10 · Học Tăng cường',
    content:
      'Trong bài toán Bandit và MDP, tác nhân phải cân bằng giữa khai thác hành động tốt nhất đã biết và thử nghiệm lựa chọn mới. Phương trình Bellman liên hệ giá trị trạng thái hiện tại với phần thưởng tức thời cộng giá trị chiết khấu của bước tiếp theo, làm nền tảng cho Q-learning và PPO.',
  },
  {
    id: 'doc-35',
    title: 'Vòng lặp AI Agent và quản lý ngữ cảnh',
    moduleId: 11,
    moduleLabel: 'HP 11 · AI Agent: Thiết kế & Kỹ thuật',
    content:
      'Một AI Agent gồm mô hình ngôn ngữ kết hợp bộ nhớ ngữ cảnh và các công cụ thực thi lặp theo chu trình quan sát, suy luận và hành động. Kỹ thuật context engineering giúp giữ thông tin then chốt trong cửa sổ ngữ cảnh có hạn và gọi công cụ đúng lược đồ để tránh sai sót.',
  },
  {
    id: 'doc-36',
    title: 'Đánh giá Agent và cổng an toàn',
    moduleId: 11,
    moduleLabel: 'HP 11 · AI Agent: Thiết kế & Kỹ thuật',
    content:
      'Độ tin cậy của Agent được đo qua nhiều lần chạy lặp như chỉ số Pass^k thay vì chỉ thử một lần may rủi. Trước khi thực hiện hành động nhạy cảm như hoàn tiền, cổng an toàn bắt buộc kiểm tra đối chiếu bằng chứng từ công cụ và tuyệt đối không cho phép bịa kết quả.',
  },
];

export const COURSE_SAMPLE_QUESTIONS: readonly CourseQuestion[] = [
  {
    id: 'q-01',
    question: 'Khi các cột có đơn vị chênh lệch như triệu đồng và số phòng thì xử lý ra sao?',
    targetDocId: 'doc-01',
  },
  {
    id: 'q-02',
    question: 'Thế nào là đánh đổi thiên kiến và phương sai gây quá khớp?',
    targetDocId: 'doc-03',
  },
  {
    id: 'q-03',
    question: 'Điều chuẩn Ridge L2 và Lasso L1 khác nhau ra sao?',
    targetDocId: 'doc-06',
  },
  {
    id: 'q-04',
    question: 'Bộ tối ưu nào giúp vượt qua thung lũng hẹp và tự chỉnh bước đi cho từng tham số?',
    targetDocId: 'doc-11',
  },
  {
    id: 'q-05',
    question: 'Lề an toàn trong SVM và tham số C có ý nghĩa gì?',
    targetDocId: 'doc-14',
  },
  {
    id: 'q-06',
    question: 'Điều gì xảy ra với khoảng cách láng giềng gần nhất khi thêm nhiều đặc trưng nhiễu?',
    targetDocId: 'doc-16',
  },
  {
    id: 'q-07',
    question: 'Sai số OOB trong rừng ngẫu nhiên hoạt động như thế nào?',
    targetDocId: 'doc-18',
  },
  {
    id: 'q-08',
    question: 'Thuật toán nào tách được các cụm cong phi lồi như hai vầng trăng?',
    targetDocId: 'doc-20',
  },
  {
    id: 'q-09',
    question: 'Làm sao kéo giãn tương phản khi ảnh chụp bị sáng mờ trên nền giấy xám?',
    targetDocId: 'doc-23',
  },
  {
    id: 'q-10',
    question: 'Tại sao phải chuyển Dropout và BatchNorm sang chế độ eval khi suy luận?',
    targetDocId: 'doc-25',
  },
  {
    id: 'q-11',
    question: 'Trong Word2Vec SGNS, điều gì xảy ra nếu đặt số mẫu âm k bằng không?',
    targetDocId: 'doc-27',
  },
  {
    id: 'q-12',
    question: 'Vì sao mạng hồi tiếp hay quên từ khóa ở đầu câu dài và cách khắc phục?',
    targetDocId: 'doc-28',
  },
  {
    id: 'q-13',
    question: 'Tại sao Transformer cần chia cho căn d và thêm mã hóa vị trí?',
    targetDocId: 'doc-30',
  },
  {
    id: 'q-14',
    question: 'Hệ thống hỏi đáp tránh ảo giác và điều chỉnh độ ngẫu nhiên khi sinh từ ra sao?',
    targetDocId: 'doc-31',
  },
  {
    id: 'q-15',
    question: 'Trước khi AI Agent hoàn tiền cần kiểm tra đối chiếu bằng chứng thế nào?',
    targetDocId: 'doc-36',
  },
];
