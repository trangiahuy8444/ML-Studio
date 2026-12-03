import { useMemo, useState } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import {
  COURSE_DOCS,
  COURSE_SAMPLE_QUESTIONS,
  tokenizeVi,
} from './courseDocs';
import {
  DEFAULT_M8_SEED,
  analyzeEncoderInfluence,
  benchmarkInfluenceByLength,
  buildTfIdfIndex,
  compareWordOrderSensitivity,
  computeBahdanauAlignment,
  evaluateRagRecall,
  generateDemoSequence,
  nearestWords,
  retrieveAndAnswer,
  runQuestionTransformer,
  runScaleCollapseDemo,
  trainSgns,
} from './assistantEngine';

function fmtNum(v: number, digits = 3): string {
  return Number.isFinite(v) ? v.toFixed(digits) : 'NaN';
}

function SgnsScatterSVG({
  vocab,
  pca2D,
  selectedWord,
  neighborWords,
}: {
  vocab: readonly string[];
  pca2D: readonly [number, number][];
  selectedWord: string;
  neighborWords: Set<string>;
}) {
  const W = 440;
  const H = 260;
  const pad = { l: 30, r: 24, t: 18, b: 26 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;

  // Show selected + neighbors + up to 24 frequent domain words so labels stay legible at 800px
  const pickedIndices: number[] = [];
  const seen = new Set<number>();
  for (let i = 0; i < vocab.length; i++) {
    if (vocab[i] === selectedWord || neighborWords.has(vocab[i])) {
      pickedIndices.push(i);
      seen.add(i);
    }
  }
  for (let i = 0; i < vocab.length && pickedIndices.length < 28; i++) {
    if (!seen.has(i) && vocab[i].length >= 4) {
      pickedIndices.push(i);
      seen.add(i);
    }
  }

  let xMin = Infinity;
  let xMax = -Infinity;
  let yMin = Infinity;
  let yMax = -Infinity;
  for (const i of pickedIndices) {
    const [x, y] = pca2D[i] ?? [0, 0];
    if (x < xMin) xMin = x;
    if (x > xMax) xMax = x;
    if (y < yMin) yMin = y;
    if (y > yMax) yMax = y;
  }
  const dx = (xMax - xMin || 1) * 0.14;
  const dy = (yMax - yMin || 1) * 0.14;
  xMin -= dx;
  xMax += dx;
  yMin -= dy;
  yMax += dy;

  const toX = (x: number) => pad.l + ((x - xMin) / (xMax - xMin || 1)) * plotW;
  const toY = (y: number) => pad.t + (1 - (y - yMin) / (yMax - yMin || 1)) * plotH;

  return (
    <div className="product-chart-wrap">
      <div className="product-card-head" style={{ padding: '4px 6px' }}>
        <span className="product-stat-label">
          Bản đồ PCA 2D các từ nhúng (vàng: từ đang chọn · xanh: 5 từ gần nhất)
        </span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="product-m8-svg"
        role="img"
        aria-label="Bản đồ 2D PCA các từ nhúng SGNS"
      >
        <rect
          x={pad.l}
          y={pad.t}
          width={plotW}
          height={plotH}
          fill="rgba(15,23,42,0.45)"
          stroke="rgba(255,255,255,0.08)"
        />
        {pickedIndices.map((idx) => {
          const w = vocab[idx];
          const [px, py] = pca2D[idx] ?? [0, 0];
          const x = toX(px);
          const y = toY(py);
          const isSel = w === selectedWord;
          const isNb = neighborWords.has(w);
          const fill = isSel ? '#ffd173' : isNb ? '#42d3e5' : '#94a3b8';
          return (
            <g key={w}>
              <circle
                cx={x}
                cy={y}
                r={isSel ? 5.2 : isNb ? 4.2 : 2.8}
                fill={fill}
                fillOpacity={isSel || isNb ? 0.95 : 0.65}
              />
              <text
                x={x + 6}
                y={y + 3}
                fontSize={isSel || isNb ? '10' : '8.5'}
                fontWeight={isSel || isNb ? '700' : '400'}
                fill={fill}
              >
                {w.replace(/_/g, ' ')}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function HighlightedSentence({
  text,
  queryTokens,
  docTokens,
  weights,
}: {
  text: string;
  queryTokens: readonly string[];
  docTokens: readonly string[];
  weights: readonly number[];
}) {
  const qSet = new Set(queryTokens);
  const weightMap = new Map<string, number>();
  const maxW = Math.max(1e-6, ...weights);
  for (let i = 0; i < docTokens.length; i++) {
    const tok = docTokens[i];
    const w = weights[i] / maxW;
    if (w > (weightMap.get(tok) ?? 0)) weightMap.set(tok, w);
  }

  const words = text.split(/\s+/);
  return (
    <p className="product-m8-answer-text">
      {words.map((word, idx) => {
        const toks = tokenizeVi(word);
        let score = 0;
        for (const t of toks) {
          score = Math.max(score, weightMap.get(t) ?? 0);
          if (qSet.has(t)) score = Math.max(score, 0.85);
        }
        const highlight = score >= 0.45;
        return (
          <span
            key={idx}
            className={highlight ? 'product-m8-hl' : undefined}
            style={
              highlight
                ? { background: `rgba(66, 211, 229, ${Math.min(0.45, 0.14 + score * 0.32)})` }
                : undefined
            }
          >
            {word}{' '}
          </span>
        );
      })}
    </p>
  );
}

const LONG_QUESTION_FOR_U2 =
  'LSTM giải quyết tình trạng mất thông tin ở đầu câu dài như thế nào khi câu hỏi có rất nhiều từ ngữ cảnh phụ kéo dài đến hai mươi sáu bước liên tiếp?';

export function ProductM8({ focus }: { focus?: string }) {
  const index = useMemo(() => buildTfIdfIndex(COURSE_DOCS), []);

  // Overview + shared query state
  const [query, setQuery] = useState(COURSE_SAMPLE_QUESTIONS[11].question);
  const [submittedQuery, setSubmittedQuery] = useState(COURSE_SAMPLE_QUESTIONS[11].question);

  // u1 state
  const [u1NegK, setU1NegK] = useState(5);
  const [u1Dim, setU1Dim] = useState(16);
  const [u1SelectedWord, setU1SelectedWord] = useState('mạng');

  // u2 state
  const [u2Text, setU2Text] = useState('LSTM giúp nhớ từ khóa quan trọng ở câu ngắn');

  // u3 state
  const [u3Uniform, setU3Uniform] = useState(false);

  // u4 state
  const [u4ScaleSqrtD, setU4ScaleSqrtD] = useState(true);
  const [u4UsePE, setU4UsePE] = useState(true);
  const [u4CausalMask, setU4CausalMask] = useState(true);

  // u5 state
  const [u5TopK, setU5TopK] = useState(3);
  const [u5Temp, setU5Temp] = useState(0.7);
  const [u5DecodeTopK, setU5DecodeTopK] = useState(8);
  const [u5UseExpansion, setU5UseExpansion] = useState(true);

  const sgnsDefault = useMemo(
    () => trainSgns(COURSE_DOCS, { negK: 5, dim: 16, seed: DEFAULT_M8_SEED }),
    [],
  );

  const u1Sgns = useMemo(() => {
    if (focus !== 'm8-u1') return sgnsDefault;
    if (u1NegK === 5 && u1Dim === 16) return sgnsDefault;
    return trainSgns(COURSE_DOCS, { negK: u1NegK, dim: u1Dim, seed: DEFAULT_M8_SEED });
  }, [focus, sgnsDefault, u1NegK, u1Dim]);

  const u1Recall = useMemo(() => {
    if (focus !== 'm8-u1') return null;
    const raw = evaluateRagRecall(index, COURSE_SAMPLE_QUESTIONS, [1, 3]);
    const exp = evaluateRagRecall(index, COURSE_SAMPLE_QUESTIONS, [1, 3], {
      useExpansion: true,
      sgnsModel: u1Sgns,
    });
    let sumCos = 0;
    for (const q of COURSE_SAMPLE_QUESTIONS) {
      const res = retrieveAndAnswer(q.question, index, {
        topK: COURSE_DOCS.length,
        minScore: 0,
        useExpansion: true,
        sgnsModel: u1Sgns,
      });
      const hit = res.topDocs.find((d) => d.doc.id === q.targetDocId);
      sumCos += hit ? hit.score : 0;
    }
    const meanTargetCos = sumCos / COURSE_SAMPLE_QUESTIONS.length;
    return { raw, exp, meanTargetCos };
  }, [focus, index, u1Sgns]);

  const u2Bench = useMemo(() => {
    if (focus !== 'm8-u2') return null;
    return benchmarkInfluenceByLength([5, 10, 20, 40], DEFAULT_M8_SEED);
  }, [focus]);

  const u4ScaleDemo = useMemo(() => {
    if (focus !== 'm8-u4') return null;
    return runScaleCollapseDemo(256, 8, DEFAULT_M8_SEED);
  }, [focus]);

  const u5Recall = useMemo(() => {
    if (focus !== 'm8-u5') return null;
    return evaluateRagRecall(index, COURSE_SAMPLE_QUESTIONS, [1, 3, 5], {
      useExpansion: u5UseExpansion,
      sgnsModel: sgnsDefault,
    });
  }, [focus, index, u5UseExpansion, sgnsDefault]);

  const limitationBanner = (
    <p className="product-alert warn">
      <b>Giới hạn thật:</b> Đây là mô hình thu nhỏ chạy hoàn toàn trong trình duyệt (không phải LLM
      thật), chỉ biết nội dung trong {COURSE_DOCS.length} đoạn tài liệu khóa học và từ chối trả lời
      khi không đủ căn cứ.
    </p>
  );

  const queryControls = (
    <div className="product-subbox">
      <form
        className="product-chat-form"
        onSubmit={(e) => {
          e.preventDefault();
          setSubmittedQuery(query.trim() || COURSE_SAMPLE_QUESTIONS[0].question);
        }}
      >
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Nhập câu hỏi tiếng Việt về khóa học..."
          aria-label="Câu hỏi tiếng Việt về khóa học"
        />
        <button type="submit" className="btn-primary product-btn-sm">
          <Search size={13} /> Hỏi
        </button>
      </form>
      <div className="product-prompt-pills">
        {[0, 2, 7, 10, 11, 13].map((qi) => {
          const item = COURSE_SAMPLE_QUESTIONS[qi];
          return (
            <button
              key={item.id}
              type="button"
              className="product-pill-btn"
              onClick={() => {
                setQuery(item.question);
                setSubmittedQuery(item.question);
              }}
            >
              {item.question}
            </button>
          );
        })}
        <button
          type="button"
          className="product-pill-btn"
          onClick={() => {
            const ood = 'Công thức nấu phở bò Hà Nội chuẩn vị như thế nào?';
            setQuery(ood);
            setSubmittedQuery(ood);
          }}
        >
          Thử hỏi ngoài tài liệu (Phở bò)
        </button>
      </div>
    </div>
  );

  /* ==================== FOCUS: m8-u1 (SGNS) ==================== */
  if (focus === 'm8-u1' && u1Recall) {
    const candidateWords = [
      'mạng',
      'mô_hình',
      'dữ_liệu',
      'hàm',
      'vector',
      'học',
      'trọng',
      'từ',
      'đặc_trưng',
      'chuẩn_hóa',
    ].filter((w) => u1Sgns.wordToIdx.has(w));
    const activeWord = u1Sgns.wordToIdx.has(u1SelectedWord)
      ? u1SelectedWord
      : (candidateWords[0] ?? u1Sgns.vocab[0]);

    const neighbors = nearestWords(u1Sgns, activeWord, 5);
    const nbSet = new Set(neighbors.map((n) => n.word));
    const ragWithExp = retrieveAndAnswer(submittedQuery, index, {
      topK: 3,
      useExpansion: true,
      sgnsModel: u1Sgns,
    });

    return (
      <div className="product-shell">
        {limitationBanner}
        <div className="product-grid">
          <div className="product-card">
            <div className="product-card-head">
              <div>
                <span className="eyebrow">Mở nắp Lớp 1 · Word2Vec SGNS</span>
                <h3>Không gian từ nhúng học từ kho tài liệu</h3>
              </div>
              <button
                type="button"
                className="btn-outline product-btn-sm"
                onClick={() => {
                  setU1NegK(5);
                  setU1Dim(16);
                }}
              >
                <RotateCcw size={13} /> Khôi phục k = 5
              </button>
            </div>

            <div className="product-controls">
              <label className="product-control">
                <span>
                  <span>Số mẫu âm (k)</span>
                  <b>{u1NegK}</b>
                </span>
                <input
                  type="range"
                  min={0}
                  max={10}
                  step={1}
                  value={u1NegK}
                  onChange={(e) => setU1NegK(Number(e.target.value))}
                />
              </label>
              <label className="product-control">
                <span>
                  <span>Số chiều vector (d)</span>
                  <b>{u1Dim}</b>
                </span>
                <input
                  type="range"
                  min={8}
                  max={24}
                  step={4}
                  value={u1Dim}
                  onChange={(e) => setU1Dim(Number(e.target.value))}
                />
              </label>
            </div>

            <div className="product-toggle-row">
              <button
                type="button"
                className="btn-outline product-btn-sm"
                onClick={() => setU1NegK(0)}
              >
                Thử làm hỏng: Đặt số mẫu âm k = 0
              </button>
            </div>

            <SgnsScatterSVG
              vocab={u1Sgns.vocab}
              pca2D={u1Sgns.pca2D}
              selectedWord={activeWord}
              neighborWords={nbSet}
            />

            <div className="product-stats-grid">
              <div className="product-stat">
                <span className="product-stat-label">Cosine TB mọi cặp từ</span>
                <strong className="product-stat-value">{fmtNum(u1Sgns.avgPairwiseCosine)}</strong>
              </div>
              <div className="product-stat">
                <span className="product-stat-label">Cosine TB tới đoạn đúng</span>
                <strong className="product-stat-value">{fmtNum(u1Recall.meanTargetCos)}</strong>
              </div>
              <div className="product-stat">
                <span className="product-stat-label">Recall@3 (mở rộng)</span>
                <strong className="product-stat-value">
                  {(u1Recall.exp.recalls[3] * 100).toFixed(1)}%
                </strong>
              </div>
            </div>
          </div>

          <div className="product-card">
            <div className="product-card-head">
              <div>
                <span className="eyebrow">5 từ gần nghĩa &amp; Mở rộng truy vấn</span>
                <h3>Tra cứu lân cận cosine</h3>
              </div>
            </div>

            <div className="product-prompt-pills">
              {candidateWords.map((w) => (
                <button
                  key={w}
                  type="button"
                  className={`product-pill-btn ${w === activeWord ? 'active' : ''}`}
                  onClick={() => setU1SelectedWord(w)}
                >
                  {w.replace(/_/g, ' ')}
                </button>
              ))}
            </div>

            <div className="product-table-wrap">
              <table className="grad-table">
                <thead>
                  <tr>
                    <th>Hạng</th>
                    <th>Từ gần nhất của “{activeWord.replace(/_/g, ' ')}”</th>
                    <th>Cosine</th>
                  </tr>
                </thead>
                <tbody>
                  {neighbors.map((nb, idx) => (
                    <tr key={nb.word}>
                      <td>#{idx + 1}</td>
                      <td>{nb.word.replace(/_/g, ' ')}</td>
                      <td>{fmtNum(nb.similarity, 3)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {queryControls}

            <div className="product-subbox">
              <span className="product-stat-label">
                Từ thêm vào truy vấn từ SGNS ({ragWithExp.expandedTokens.length} từ):
              </span>
              <div className="product-chip-list">
                {ragWithExp.expandedTokens.map((t) => (
                  <span key={t} className="product-chip kept">
                    +{t.replace(/_/g, ' ')}
                  </span>
                ))}
              </div>
              <span className="product-stat-sub">
                Top-1 tìm được: <b>{ragWithExp.sourceDoc?.title ?? 'Không tìm thấy'}</b>
              </span>
            </div>

            {u1NegK === 0 ? (
              <p className="product-alert fail">
                Cảnh báo sụp biểu diễn (k = 0): không có mẫu âm kéo đẩy ra xa, mọi vector từ đều
                dồn về cùng một hướng với cosine trung bình vọt lên{' '}
                {fmtNum(u1Sgns.avgPairwiseCosine)} (so với 0.314 khi k = 5). Danh sách “từ gần nghĩa”
                thành nhiễu ngẫu nhiên, khiến mở rộng truy vấn bơm các từ sai chủ đề và kéo điểm
                cosine trung bình tới đoạn đúng giảm xuống {fmtNum(u1Recall.meanTargetCos)} (so với
                0.455 khi k = 5).
              </p>
            ) : (
              <p className="product-alert ok">
                Với k = {u1NegK} mẫu âm, các từ không liên quan bị đẩy xa nhau (cosine trung bình{' '}
                {fmtNum(u1Sgns.avgPairwiseCosine)}), điểm cosine tới đoạn đúng đạt{' '}
                {fmtNum(u1Recall.meanTargetCos)} và Recall@3 mở rộng đạt{' '}
                {(u1Recall.exp.recalls[3] * 100).toFixed(1)}%.
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  /* ==================== FOCUS: m8-u2 (RNN vs LSTM) ==================== */
  if (focus === 'm8-u2' && u2Bench) {
    const tokens = tokenizeVi(u2Text);
    const showTokens = tokens.length > 0 ? tokens : ['lstm', 'nhớ', 'từ_khóa'];
    const influences = analyzeEncoderInfluence(showTokens, { seed: DEFAULT_M8_SEED });
    const firstInf = influences[0];
    const row20 = u2Bench.find((b) => b.length === 20);
    const row40 = u2Bench.find((b) => b.length === 40);

    return (
      <div className="product-shell">
        {limitationBanner}
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Mở nắp Lớp 2 · Bộ mã hóa câu hỏi</span>
              <h3>Mức ảnh hưởng của từng từ lên trạng thái cuối: RNN tanh vs LSTM</h3>
            </div>
            <div className="product-toggle-row">
              <button
                type="button"
                className="btn-outline product-btn-sm"
                onClick={() => setU2Text('LSTM giúp nhớ từ khóa quan trọng ở câu ngắn')}
              >
                Câu ngắn ({tokenizeVi('LSTM giúp nhớ từ khóa quan trọng ở câu ngắn').length} từ)
              </button>
              <button
                type="button"
                className="btn-outline product-btn-sm"
                onClick={() => setU2Text(LONG_QUESTION_FOR_U2)}
              >
                Thử làm hỏng: Câu dài từ khóa ở đầu (
                {tokenizeVi(LONG_QUESTION_FOR_U2).length} từ)
              </button>
            </div>
          </div>

          <form
            className="product-chat-form"
            onSubmit={(e) => {
              e.preventDefault();
            }}
          >
            <input
              type="text"
              value={u2Text}
              onChange={(e) => setU2Text(e.target.value)}
              aria-label="Câu nhập cho bộ mã hóa RNN và LSTM"
            />
          </form>

          <div className="product-stats-grid">
            <div className="product-stat">
              <span className="product-stat-label">Độ dài câu hiện tại</span>
              <strong className="product-stat-value">{showTokens.length} từ</strong>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">RNN giữ từ đầu tiên</span>
              <strong className="product-stat-value">
                {(firstInf?.rnnInfluence ?? 0).toExponential(2)}
              </strong>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">LSTM (cổng quên ≈ 0,97)</span>
              <strong className="product-stat-value">
                {fmtNum(firstInf?.lstmInfluence ?? 0, 3)}
              </strong>
            </div>
          </div>

          <div className="product-table-wrap">
            <table className="grad-table">
              <thead>
                <tr>
                  <th>Vị trí</th>
                  <th>Token</th>
                  <th>RNN ||∂h_T/∂x_t|| (chuẩn hóa)</th>
                  <th>LSTM ||∂h_T/∂x_t|| (chuẩn hóa)</th>
                </tr>
              </thead>
              <tbody>
                {influences.map((item) => (
                  <tr key={`${item.index}-${item.token}`}>
                    <td>t = {item.index + 1}</td>
                    <td>{item.token.replace(/_/g, ' ')}</td>
                    <td>
                      <div className="product-m8-bar-cell">
                        <div
                          className="product-m8-bar-fill rnn"
                          style={{ width: `${Math.min(100, item.rnnInfluence * 100)}%` }}
                        />
                        <span>{item.rnnInfluence.toExponential(2)}</span>
                      </div>
                    </td>
                    <td>
                      <div className="product-m8-bar-cell">
                        <div
                          className="product-m8-bar-fill lstm"
                          style={{ width: `${Math.min(100, item.lstmInfluence * 100)}%` }}
                        />
                        <span>{fmtNum(item.lstmInfluence, 3)}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="product-table-wrap">
            <table className="grad-table">
              <thead>
                <tr>
                  <th>Độ dài câu (bước)</th>
                  <th>5 bước</th>
                  <th>10 bước</th>
                  <th>20 bước</th>
                  <th>40 bước</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Vanilla RNN (tanh)</td>
                  {u2Bench.map((b) => (
                    <td key={b.length}>{b.rnnFirstInfluence.toExponential(2)}</td>
                  ))}
                </tr>
                <tr>
                  <td>LSTM (cổng quên ≈ 0,97)</td>
                  {u2Bench.map((b) => (
                    <td key={b.length}>{fmtNum(b.lstmFirstInfluence, 3)}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>

          {showTokens.length >= 15 ? (
            <p className="product-alert fail">
              Cảnh báo quên phụ thuộc xa: ở câu dài {showTokens.length} từ, chuẩn Jacobian của từ
              đầu tiên trong RNN suy giảm còn {(firstInf?.rnnInfluence ?? 0).toExponential(2)} (ở 20
              bước chỉ còn {row20?.rnnFirstInfluence.toExponential(2)}, 40 bước còn{' '}
              {row40?.rnnFirstInfluence.toExponential(2)}), trong khi LSTM giữ được{' '}
              {fmtNum(firstInf?.lstmInfluence ?? 0, 3)}.
            </p>
          ) : (
            <p className="product-alert ok">
              Ở câu ngắn {showTokens.length} từ, RNN chỉ còn giữ{' '}
              {(firstInf?.rnnInfluence ?? 0).toExponential(2)} ảnh hưởng từ đầu; hãy bấm thử câu dài
              để thấy RNN sụp xuống dưới 10⁻⁶ ở 20 bước.
            </p>
          )}
        </div>
      </div>
    );
  }

  /* ==================== FOCUS: m8-u3 (Bahdanau Attention) ==================== */
  if (focus === 'm8-u3') {
    const ragRes = retrieveAndAnswer(submittedQuery, index, {
      topK: 3,
      sgnsModel: sgnsDefault,
    });
    const doc = ragRes.sourceDoc ?? COURSE_DOCS[27];
    const bah = computeBahdanauAlignment(submittedQuery, doc.content, sgnsDefault, {
      uniform: u3Uniform,
    });
    const showQ = bah.queryTokens.slice(0, 7);
    const showD = bah.docTokens.slice(0, 12);

    return (
      <div className="product-shell">
        {limitationBanner}
        {queryControls}
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Mở nắp Lớp 3 · Bahdanau Additive Attention</span>
              <h3>Căn chỉnh câu hỏi ↔ đoạn tài liệu: {doc.title}</h3>
            </div>
            <button
              type="button"
              className="btn-outline product-btn-sm"
              onClick={() => setU3Uniform((v) => !v)}
            >
              {u3Uniform
                ? 'Khôi phục: Attention cộng tính Bahdanau'
                : 'Thử làm hỏng: Thay bằng trọng số đều'}
            </button>
          </div>

          <div className="product-stats-grid">
            <div className="product-stat">
              <span className="product-stat-label">Entropy phân phối chú ý</span>
              <strong className="product-stat-value">{fmtNum(bah.entropy, 3)}</strong>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Entropy cực đại log(n)</span>
              <strong className="product-stat-value">{fmtNum(bah.maxEntropy, 3)}</strong>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Tổng trọng số</span>
              <strong className="product-stat-value">
                {fmtNum(bah.weights.reduce((a, b) => a + b, 0), 4)}
              </strong>
            </div>
          </div>

          <div className="product-subbox">
            <span className="product-stat-label">
              Đoạn tài liệu tô sáng theo trọng số Attention (câu trả lời chọn theo điểm cao nhất):
            </span>
            <HighlightedSentence
              text={doc.content}
              queryTokens={bah.queryTokens}
              docTokens={bah.docTokens}
              weights={bah.weights}
            />
            <div className="product-hero-box">
              <span className="product-stat-label">Câu được chọn làm câu trả lời</span>
              <span>{bah.bestSentence}</span>
            </div>
          </div>

          <div className="product-table-wrap">
            <table className="grad-table product-m8-heatmap">
              <thead>
                <tr>
                  <th>Từ hỏi \ Từ đoạn</th>
                  {showD.map((dt, j) => (
                    <th key={`${dt}-${j}`}>{dt.replace(/_/g, ' ')}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {showQ.map((qt, i) => (
                  <tr key={`${qt}-${i}`}>
                    <th>{qt.replace(/_/g, ' ')}</th>
                    {showD.map((_, j) => {
                      const val = bah.matrix[i]?.[j] ?? 0;
                      const alpha = Math.min(0.85, val * 4.5);
                      return (
                        <td
                          key={j}
                          style={{ background: `rgba(66, 211, 229, ${alpha.toFixed(2)})` }}
                        >
                          {val.toFixed(2)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {u3Uniform ? (
            <p className="product-alert warn">
              Cảnh báo mất trọng tâm (trọng số đều): mọi từ trong đoạn đều nhận trọng số bằng{' '}
              {(1 / bah.docTokens.length).toFixed(4)}, entropy đạt đúng cực đại log(n) ={' '}
              {fmtNum(bah.maxEntropy, 3)}. Tô sáng trải đều khắp đoạn và bộ chọn câu không còn phân
              biệt được từ khóa trả lời.
            </p>
          ) : (
            <p className="product-alert ok">
              Attention cộng tính dồn trọng số vào các từ khóa liên quan (entropy{' '}
              {fmtNum(bah.entropy, 3)} &lt; cực đại {fmtNum(bah.maxEntropy, 3)}), giúp trích đúng câu
              trả lời trọng tâm.
            </p>
          )}
        </div>
      </div>
    );
  }

  /* ==================== FOCUS: m8-u4 (Transformer Block) ==================== */
  if (focus === 'm8-u4' && u4ScaleDemo) {
    const qTx = runQuestionTransformer(submittedQuery, {
      scaleSqrtD: u4ScaleSqrtD,
      causalMask: u4CausalMask,
      usePositionalEncoding: u4UsePE,
      dModel: 256,
    });
    const orderCmp = compareWordOrderSensitivity('chó cắn người', 'người cắn chó', {
      usePositionalEncoding: u4UsePE,
    });
    const activeScale = u4ScaleSqrtD ? u4ScaleDemo.scaled : u4ScaleDemo.unscaled;

    return (
      <div className="product-shell">
        {limitationBanner}
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Mở nắp Lớp 4 · Khối Transformer</span>
              <h3>Scaled Dot-Product Attention, Mặt nạ nhân quả &amp; Mã hóa vị trí</h3>
            </div>
            <button
              type="button"
              className="btn-outline product-btn-sm"
              onClick={() => {
                setU4ScaleSqrtD(true);
                setU4UsePE(true);
                setU4CausalMask(true);
              }}
            >
              <RotateCcw size={13} /> Khôi phục chuẩn Transformer
            </button>
          </div>

          <div className="product-toggle-row">
            <button
              type="button"
              className={`product-pill-btn ${!u4ScaleSqrtD ? 'active' : ''}`}
              onClick={() => setU4ScaleSqrtD((v) => !v)}
            >
              {u4ScaleSqrtD ? 'Thử làm hỏng: Bỏ chia √d (d=256)' : 'Bật lại: Chia √d'}
            </button>
            <button
              type="button"
              className={`product-pill-btn ${!u4UsePE ? 'active' : ''}`}
              onClick={() => setU4UsePE((v) => !v)}
            >
              {u4UsePE ? 'Thử làm hỏng: Bỏ mã hóa vị trí' : 'Bật lại: Mã hóa vị trí hình sin'}
            </button>
            <button
              type="button"
              className={`product-pill-btn ${!u4CausalMask ? 'active' : ''}`}
              onClick={() => setU4CausalMask((v) => !v)}
            >
              {u4CausalMask ? 'Thử làm hỏng: Bỏ mặt nạ nhân quả' : 'Bật lại: Mặt nạ nhân quả'}
            </button>
          </div>

          <div className="product-stats-grid">
            <div className="product-stat">
              <span className="product-stat-label">Trọng số max (d = 256)</span>
              <strong className="product-stat-value">{fmtNum(activeScale.maxWeight, 3)}</strong>
              <span className="product-stat-sub">
                Entropy TB: {fmtNum(activeScale.meanEntropy, 3)}
              </span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">“chó cắn người” vs “người cắn chó”</span>
              <strong className="product-stat-value">L2 = {fmtNum(orderCmp.l2Diff, 4)}</strong>
              <span className="product-stat-sub">Cosine: {fmtNum(orderCmp.cosine, 4)}</span>
            </div>
            <div className="product-stat">
              <span className="product-stat-label">Tổng chú ý vào từ tương lai (j &gt; i)</span>
              <strong className="product-stat-value">{fmtNum(qTx.attn.futureWeightSum, 4)}</strong>
            </div>
          </div>

          <div className="product-table-wrap">
            <table className="grad-table product-m8-heatmap">
              <thead>
                <tr>
                  <th>Query \ Key</th>
                  {qTx.tokens.map((tok, j) => (
                    <th key={`${tok}-${j}`}>{tok.replace(/_/g, ' ')}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {qTx.tokens.map((tok, i) => (
                  <tr key={`${tok}-${i}`}>
                    <th>{tok.replace(/_/g, ' ')}</th>
                    {qTx.tokens.map((_, j) => {
                      const w = qTx.attn.weights[i]?.[j] ?? 0;
                      const isFuture = j > i;
                      return (
                        <td
                          key={j}
                          style={{
                            background: isFuture && u4CausalMask
                              ? 'rgba(15, 23, 42, 0.9)'
                              : `rgba(192, 132, 252, ${Math.min(0.85, w * 1.4).toFixed(2)})`,
                            color: isFuture && !u4CausalMask && w > 0.01 ? '#fb7185' : undefined,
                          }}
                        >
                          {w.toFixed(2)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {!u4ScaleSqrtD && (
            <p className="product-alert fail">
              Cảnh báo bỏ √d (d = 256): phương sai tích vô hướng vọt lên 256 nên softmax bão hòa
              thành một-nóng — trọng số lớn nhất đạt {fmtNum(activeScale.maxWeight, 3)} và entropy
              tụt từ {fmtNum(u4ScaleDemo.scaled.meanEntropy, 3)} xuống{' '}
              {fmtNum(activeScale.meanEntropy, 3)}.
            </p>
          )}
          {!u4UsePE && (
            <p className="product-alert fail">
              Cảnh báo bỏ mã hóa vị trí: self-attention trở thành bất biến hoán vị, nên hai câu đảo
              thứ tự “chó cắn người” và “người cắn chó” cho cùng một biểu diễn gộp trung bình (sai
              khác L2 = {fmtNum(orderCmp.l2Diff, 6)}).
            </p>
          )}
          {!u4CausalMask && (
            <p className="product-alert warn">
              Cảnh báo bỏ mặt nạ nhân quả: các từ đứng trước (như vị trí 1) đang nhìn trộm thấy các
              từ tương lai phía sau (tổng trọng số phần tam giác trên j &gt; i là{' '}
              {fmtNum(qTx.attn.futureWeightSum, 3)} thay vì 0.000).
            </p>
          )}
          {u4ScaleSqrtD && u4UsePE && u4CausalMask && (
            <p className="product-alert ok">
              Khối Transformer chuẩn hoạt động ổn định: chia √d giữ trọng số max ở{' '}
              {fmtNum(activeScale.maxWeight, 3)} (entropy {fmtNum(activeScale.meanEntropy, 3)}),
              mã hóa vị trí phân biệt được thứ tự từ (L2 = {fmtNum(orderCmp.l2Diff, 4)}), và mặt nạ
              nhân quả khóa phần tương lai bằng {fmtNum(qTx.attn.futureWeightSum, 4)}.
            </p>
          )}
        </div>
      </div>
    );
  }

  /* ==================== FOCUS: m8-u5 (RAG & Temperature) ==================== */
  if (focus === 'm8-u5' && u5Recall) {
    const ragRes = retrieveAndAnswer(submittedQuery, index, {
      topK: u5TopK,
      useExpansion: u5UseExpansion,
      sgnsModel: sgnsDefault,
    });
    const seq = generateDemoSequence(
      ragRes.sourceDoc?.content ?? COURSE_DOCS[0].content,
      {
        temperature: u5Temp,
        topK: u5DecodeTopK,
        seed: DEFAULT_M8_SEED,
        available: ragRes.found,
      },
    );

    return (
      <div className="product-shell">
        {limitationBanner}
        {queryControls}

        <div className="product-grid">
          <div className="product-card">
            <div className="product-card-head">
              <div>
                <span className="eyebrow">Mở nắp Lớp 5 · Truy hồi &amp; Sinh câu trả lời</span>
                <h3>Điều khiển vòng RAG &amp; Nhiệt độ</h3>
              </div>
              <button
                type="button"
                className="btn-outline product-btn-sm"
                onClick={() => {
                  setU5TopK(3);
                  setU5Temp(0.7);
                  setU5DecodeTopK(8);
                  setU5UseExpansion(true);
                }}
              >
                <RotateCcw size={13} /> Mặc định
              </button>
            </div>

            <div className="product-controls">
              <label className="product-control">
                <span>
                  <span>Số đoạn truy hồi (top-k)</span>
                  <b>{u5TopK}</b>
                </span>
                <input
                  type="range"
                  min={0}
                  max={5}
                  step={1}
                  value={u5TopK}
                  onChange={(e) => setU5TopK(Number(e.target.value))}
                />
              </label>
              <label className="product-control">
                <span>
                  <span>Nhiệt độ sinh từ (T)</span>
                  <b>{u5Temp.toFixed(2)}</b>
                </span>
                <input
                  type="range"
                  min={0.05}
                  max={5.0}
                  step={0.05}
                  value={u5Temp}
                  onChange={(e) => setU5Temp(Number(e.target.value))}
                />
              </label>
              <label className="product-control">
                <span>
                  <span>Giới hạn từ giải mã (top-k)</span>
                  <b>{u5DecodeTopK}</b>
                </span>
                <input
                  type="range"
                  min={1}
                  max={25}
                  step={1}
                  value={u5DecodeTopK}
                  onChange={(e) => setU5DecodeTopK(Number(e.target.value))}
                />
              </label>
            </div>

            <div className="product-toggle-row">
              <label className="product-toggle">
                <input
                  type="checkbox"
                  checked={u5UseExpansion}
                  onChange={(e) => setU5UseExpansion(e.target.checked)}
                />
                <span>Mở rộng truy vấn bằng SGNS (u1)</span>
              </label>
              <button
                type="button"
                className="btn-outline product-btn-sm"
                onClick={() => setU5TopK(0)}
              >
                Thử làm hỏng: Đặt k = 0
              </button>
              <button
                type="button"
                className="btn-outline product-btn-sm"
                onClick={() => {
                  setU5TopK(3);
                  setU5Temp(5.0);
                  setU5DecodeTopK(25);
                }}
              >
                Thử làm hỏng: Nhiệt độ rất cao (T = 5,0)
              </button>
              <button
                type="button"
                className="btn-outline product-btn-sm"
                onClick={() => {
                  setU5TopK(3);
                  setU5Temp(0.05);
                }}
              >
                Thử làm hỏng: Nhiệt độ rất thấp (T = 0,05)
              </button>
            </div>

            <div className="product-table-wrap">
              <table className="grad-table">
                <thead>
                  <tr>
                    <th>Đánh giá trên 15 câu hỏi mẫu</th>
                    <th>Recall@1</th>
                    <th>Recall@3</th>
                    <th>Recall@5</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>TF-IDF {u5UseExpansion ? '+ mở rộng SGNS' : 'thuần'}</td>
                    <td>{(u5Recall.recalls[1] * 100).toFixed(1)}%</td>
                    <td>{(u5Recall.recalls[3] * 100).toFixed(1)}%</td>
                    <td>{(u5Recall.recalls[5] * 100).toFixed(1)}%</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="product-card">
            <div className="product-card-head">
              <div>
                <span className="eyebrow">Kết quả RAG &amp; Giải mã mẫu nhỏ</span>
                <h3>Câu trả lời trích xuất &amp; Top-{u5TopK} đoạn</h3>
              </div>
            </div>

            <div className="product-hero-box">
              <span className="product-stat-label">
                {ragRes.found
                  ? `Nguồn: ${ragRes.sourceDoc?.title} (${ragRes.sourceDoc?.moduleLabel})`
                  : 'Không tìm thấy nguồn phù hợp'}
              </span>
              {ragRes.found ? (
                <HighlightedSentence
                  text={ragRes.answer}
                  queryTokens={ragRes.queryTokens}
                  docTokens={ragRes.docTokens}
                  weights={ragRes.attentionWeights}
                />
              ) : (
                <p style={{ margin: 0 }}>{ragRes.answer}</p>
              )}
            </div>

            <div className="product-subbox">
              <span className="product-stat-label">
                Bộ giải mã nhỏ (T = {u5Temp.toFixed(2)}, top-k = {u5DecodeTopK}, xác suất đỉnh{' '}
                {(seq.topProbMax * 100).toFixed(1)}%):
              </span>
              <code className="product-m8-gen">{seq.text}</code>
            </div>

            {ragRes.topDocs.length > 0 && (
              <div className="product-table-wrap">
                <table className="grad-table">
                  <thead>
                    <tr>
                      <th>Hạng</th>
                      <th>Đoạn tài liệu</th>
                      <th>Học phần</th>
                      <th>Cosine</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ragRes.topDocs.map((item, idx) => (
                      <tr key={item.doc.id}>
                        <td>#{idx + 1}</td>
                        <td>{item.doc.title}</td>
                        <td>{item.doc.moduleLabel}</td>
                        <td>{fmtNum(item.score, 3)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {u5TopK === 0 ? (
              <p className="product-alert fail">
                Cảnh báo tắt truy hồi (k = 0): hệ thống không có đoạn tài liệu làm căn cứ, buộc phải
                trả lời “không tìm thấy trong tài liệu” thay vì tự bịa câu trả lời.
              </p>
            ) : u5Temp >= 3.0 ? (
              <p className="product-alert warn">
                Cảnh báo nhiệt độ quá cao (T = {u5Temp.toFixed(2)}): phân phối softmax bị làm phẳng
                (xác suất từ cao nhất chỉ {(seq.topProbMax * 100).toFixed(1)}%), khiến bộ sinh bốc
                lẫn các từ lạc đề vô nghĩa vào chuỗi đầu ra.
              </p>
            ) : u5Temp <= 0.1 ? (
              <p className="product-alert warn">
                Cảnh báo nhiệt độ quá thấp (T = {u5Temp.toFixed(2)}): xác suất tập trung{' '}
                {(seq.topProbMax * 100).toFixed(1)}% vào một từ có điểm cao nhất, khiến bộ giải mã
                lặp đi lặp lại đúng một từ đó.
              </p>
            ) : (
              <p className="product-alert ok">
                Vòng RAG hoạt động cân bằng: Recall@3 trên 15 câu hỏi mẫu đạt{' '}
                {(u5Recall.recalls[3] * 100).toFixed(1)}%, trích nguồn rõ ràng và giải mã ở T ={' '}
                {u5Temp.toFixed(2)}.
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  /* ==================== OVERVIEW (NO FOCUS) ==================== */
  const overviewRag = retrieveAndAnswer(submittedQuery, index, {
    topK: 3,
    useExpansion: true,
    sgnsModel: sgnsDefault,
  });

  return (
    <div className="product-shell">
      {limitationBanner}
      {queryControls}

      <div className="product-grid">
        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Câu trả lời trích từ tài liệu</span>
              <h3>
                {overviewRag.found
                  ? overviewRag.sourceDoc?.title
                  : 'Không tìm thấy trong tài liệu'}
              </h3>
            </div>
            {overviewRag.sourceDoc && (
              <span className="product-status-tag">{overviewRag.sourceDoc.moduleLabel}</span>
            )}
          </div>

          <div className="product-hero-box">
            {overviewRag.found ? (
              <HighlightedSentence
                text={overviewRag.answer}
                queryTokens={overviewRag.queryTokens}
                docTokens={overviewRag.docTokens}
                weights={overviewRag.attentionWeights}
              />
            ) : (
              <p style={{ margin: 0 }}>{overviewRag.answer}</p>
            )}
          </div>

          {overviewRag.found && overviewRag.sourceDoc && (
            <div className="product-subbox">
              <span className="product-stat-label">
                Đoạn nguồn đầy đủ (tô sáng phần được attention chú ý):
              </span>
              <HighlightedSentence
                text={overviewRag.sourceDoc.content}
                queryTokens={overviewRag.queryTokens}
                docTokens={overviewRag.docTokens}
                weights={overviewRag.attentionWeights}
              />
            </div>
          )}
        </div>

        <div className="product-card">
          <div className="product-card-head">
            <div>
              <span className="eyebrow">Truy hồi Top-3 đoạn</span>
              <h3>Điểm tương đồng Cosine</h3>
            </div>
          </div>
          <div className="product-step-list">
            {overviewRag.topDocs.map((item, idx) => (
              <div key={item.doc.id} className="product-step-item">
                <div className="product-step-meta">
                  <b>
                    #{idx + 1} · {item.doc.title}
                  </b>
                  <span>Cosine: {fmtNum(item.score, 3)}</span>
                </div>
                <span className="product-stat-sub">{item.doc.moduleLabel}</span>
                <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--text-2)' }}>
                  {item.doc.content}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
