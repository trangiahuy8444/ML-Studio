// Bộ sinh dữ liệu đồ thị trích dẫn 60 bài báo (HP 9)
// Chép nguyên văn rng, gauss, shuffled từ src/projects/ui.tsx để thuần TS (không JSX),
// đảm bảo node --test chạy trực tiếp và khớp từng bit với Python.

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffled<T>(items: readonly T[], seed: number): T[] {
  const r = rng(seed);
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const gauss = (r: () => number): number =>
  Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());

const clamp = (v: number, lo: number, hi: number): number =>
  v < lo ? lo : v > hi ? hi : v;

export const PAPER_COUNT = 60;
export const FEATURE_DIM = 8;
export const TOPIC_NAMES = ['Thị giác', 'Ngôn ngữ', 'Học tăng cường'] as const;
export const TOPIC_COLORS = ['#42d3e5', '#f28db9', '#ffd173'] as const;
export const KEYWORD_NAMES = [
  'ảnh',
  'điểm ảnh',
  'câu',
  'từ vựng',
  'phần thưởng',
  'tác tử',
  'mạng',
  'dữ liệu',
] as const;

// 60 tên bài báo tiếng Việt (20 mỗi chủ đề).
// Tái sử dụng 7 tên Thị giác & 7 tên Ngôn ngữ từ src/projects/GnnProject.tsx.
// 15 bài i % 20 >= 15 là bài "gây hiểu nhầm" (dùng nhiều từ khóa của chủ đề kế tiếp).
const PAPER_TITLES: readonly string[] = [
  // 0..19: Thị giác máy tính (0, 1 đã biết nhãn; 15..19 gây hiểu nhầm sang Ngôn ngữ)
  'CNN nhận diện ảnh',
  'Ước lượng độ sâu',
  'Phát hiện vật thể',
  'Phân đoạn ảnh y tế',
  'Tăng cường dữ liệu ảnh',
  'Nhận diện khuôn mặt',
  'Mạng ResNet phân loại ảnh',
  'U-Net tách nền ảnh X-quang',
  'Siêu phân giải ảnh vệ tinh',
  'Theo dõi đối tượng trong video',
  'Nhận dạng cử chỉ bàn tay',
  'Khôi phục ảnh thiếu sáng',
  'Ước lượng tư thế người 3D',
  'Tái tạo bề mặt từ ảnh đa góc',
  'Phát hiện lỗi bề mặt sản phẩm',
  'Chú thích ảnh tự động', // 15 - gây hiểu nhầm -> Ngôn ngữ
  'Hỏi đáp trực quan trên ảnh (VQA)', // 16
  'Truy vấn ảnh bằng câu mô tả', // 17
  'Đọc chữ trong ảnh cảnh (OCR)', // 18
  'Tạo văn bản tóm tắt nội dung video', // 19

  // 20..39: Xử lý ngôn ngữ tự nhiên (20, 21 đã biết nhãn; 35..39 gây hiểu nhầm sang Học tăng cường)
  'Dịch máy Attention',
  'Tóm tắt văn bản',
  'Word2Vec tiếng Việt',
  'Hỏi đáp trên văn bản',
  'Phân tích cảm xúc',
  'Nhận dạng tiếng nói',
  'Mô hình ngôn ngữ lớn',
  'Gán nhãn từ loại PhoBERT',
  'Trích xuất thực thể có tên',
  'Phân tích cú pháp phụ thuộc',
  'Kiểm tra lỗi chính tả tiếng Việt',
  'Phân loại văn bản đa nhãn',
  'Truy hồi đoạn văn bằng BM25 & Dense',
  'Khử nhập nhằng ngữ nghĩa từ',
  'Nén mô hình Transformer văn bản',
  'Tinh chỉnh LLM bằng phản hồi (RLHF)', // 35 - gây hiểu nhầm -> Học tăng cường
  'Tác tử hội thoại tối ưu phần thưởng', // 36
  'Tìm kiếm câu trả lời theo chính sách', // 37
  'Sinh văn bản điều khiển theo điểm thưởng', // 38
  'Tác tử đọc hiểu và lập kế hoạch chuỗi', // 39

  // 40..59: Học tăng cường (40, 41 đã biết nhãn; 55..59 gây hiểu nhầm sang Thị giác)
  'Q-learning tìm đường trong lưới',
  'Cập nhật On-Policy SARSA an toàn',
  'Chiến lược UCB1 cho bài toán Bandit',
  'Thompson Sampling hậu nghiệm Beta',
  'Quy hoạch động Value Iteration',
  'Mạng Deep Q-Network (DQN)',
  'Double DQN giảm ước lượng quá mức',
  'Actor-Critic giảm phương sai gradient',
  'Tối ưu chính sách gần PPO-Clip',
  'Ước lượng lợi thế tổng quát GAE',
  'Học tăng cường nghịch đảo từ chuyên gia',
  'Lập kế hoạch Monte Carlo Tree Search',
  'Điều phối hàng đợi bằng Bandit theo ngữ cảnh',
  'Tối ưu phân bổ tài nguyên đám mây',
  'Học tăng cường ngoại tuyến bảo thủ',
  'Học tăng cường từ điểm ảnh Atari', // 55 - gây hiểu nhầm -> Thị giác
  'Điều khiển cánh tay robot bằng ảnh RGB', // 56
  'Định vị thị giác trong mê cung 3D', // 57
  'Lái xe tự hành từ khung hình camera', // 58
  'Nhận diện vật cản qua ảnh để tránh né', // 59
];

export interface PaperNode {
  id: number;
  title: string;
  topic: 0 | 1 | 2;
  misleading: boolean;
  labeled: boolean;
  degree: number;
}

export interface PaperGraphData {
  nodes: PaperNode[];
  X: number[][];
  topics: (0 | 1 | 2)[];
  labeledMask: boolean[];
  edges: [number, number][];
  noiseEdges: [number, number][];
  degrees: number[];
  edgeCount: number;
  crossEdgeCount: number;
  homophily: number;
  meanDegree: number;
  maxDegree: number;
  isolatedNodes: number[];
}

export function buildPaperGraph(): PaperGraphData {
  const r = rng(9);
  const N = PAPER_COUNT;
  const topicOf = (i: number): 0 | 1 | 2 => Math.floor(i / 20) as 0 | 1 | 2;
  const misleadingOf = (i: number): boolean => i % 20 >= 15;
  const labeledOf = (i: number): boolean => i % 20 <= 1;

  const X: number[][] = Array.from({ length: N }, () => new Array(FEATURE_DIM).fill(0));
  for (let i = 0; i < N; i++) {
    const t = misleadingOf(i) ? (topicOf(i) + 1) % 3 : topicOf(i);
    const mean = [0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.35, 0.35];
    mean[2 * t] = 0.6;
    mean[2 * t + 1] = 0.6;
    for (let d = 0; d < FEATURE_DIM; d++) {
      X[i][d] = clamp(mean[d] + 0.15 * gauss(r), 0, 1);
    }
  }

  const edges: [number, number][] = [];
  for (let i = 0; i < N; i++) {
    for (let j = i + 1; j < N; j++) {
      if (r() < (topicOf(i) === topicOf(j) ? 0.18 : 0.012)) {
        edges.push([i, j]);
      }
    }
  }

  // 80 cạnh nhiễu chéo chủ đề (chỉ dùng cho "thử làm hỏng")
  const existingKeys = new Set(edges.map(([u, v]) => `${u},${v}`));
  const rn = rng(99);
  const noiseEdges: [number, number][] = [];
  let guard = 0;
  while (noiseEdges.length < 80 && guard < 10000) {
    guard++;
    const i = Math.floor(rn() * N);
    const j = Math.floor(rn() * N);
    if (i === j || topicOf(i) === topicOf(j)) continue;
    const u = Math.min(i, j);
    const v = Math.max(i, j);
    const key = `${u},${v}`;
    if (existingKeys.has(key)) continue;
    existingKeys.add(key);
    noiseEdges.push([u, v]);
  }

  const degrees = new Array(N).fill(0);
  let crossEdgeCount = 0;
  for (const [u, v] of edges) {
    degrees[u]++;
    degrees[v]++;
    if (topicOf(u) !== topicOf(v)) crossEdgeCount++;
  }

  const isolatedNodes: number[] = [];
  let maxDegree = 0;
  let sumDeg = 0;
  for (let i = 0; i < N; i++) {
    sumDeg += degrees[i];
    if (degrees[i] > maxDegree) maxDegree = degrees[i];
    if (degrees[i] === 0) isolatedNodes.push(i);
  }

  const nodes: PaperNode[] = Array.from({ length: N }, (_, i) => ({
    id: i,
    title: PAPER_TITLES[i],
    topic: topicOf(i),
    misleading: misleadingOf(i),
    labeled: labeledOf(i),
    degree: degrees[i],
  }));

  return {
    nodes,
    X,
    topics: nodes.map((n) => n.topic),
    labeledMask: nodes.map((n) => n.labeled),
    edges,
    noiseEdges,
    degrees,
    edgeCount: edges.length,
    crossEdgeCount,
    homophily: edges.length > 0 ? 1 - crossEdgeCount / edges.length : 1,
    meanDegree: sumDeg / N,
    maxDegree,
    isolatedNodes,
  };
}
