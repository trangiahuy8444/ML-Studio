export const DEFAULT_M5_SEED = 2025;
export const M5_TRAIN_SIZE = 400;
export const M5_TOTAL_SIZE = 600;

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

export const gauss = (r: () => number): number =>
  Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());

export interface LoanRecord {
  id: number;
  /** Thu nhập (đồng/tháng) — để thấy chênh lệch thang đo khi KNN không chuẩn hóa */
  income: number;
  /** Tỷ lệ nợ / thu nhập (%) */
  dti: number;
  /** Số năm đi làm */
  yrs: number;
  /** Số lần trễ hạn trong 12 tháng qua */
  late: number;
  /** Số tiền vay (đồng) */
  loan: number;
  /** Tuổi người vay */
  age: number;
  /** 1 = vỡ nợ, 0 = trả đúng hạn */
  defaulted: 0 | 1;
}

export interface LoanFeatureMeta {
  key: 'income' | 'dti' | 'yrs' | 'late' | 'loan' | 'age';
  label: string;
  unit: string;
  displayScale: number;
  min: number;
  max: number;
  step: number;
  decimals: number;
}

export const LOAN_FEATURES: readonly LoanFeatureMeta[] = [
  { key: 'income', label: 'Thu nhập', unit: 'tr đ/tháng', displayScale: 1e-6, min: 4, max: 120, step: 1, decimals: 1 },
  { key: 'dti', label: 'Nợ / thu nhập (DTI)', unit: '%', displayScale: 1, min: 0, max: 90, step: 1, decimals: 1 },
  { key: 'yrs', label: 'Số năm đi làm', unit: 'năm', displayScale: 1, min: 0, max: 19, step: 1, decimals: 0 },
  { key: 'late', label: 'Trễ hạn (12 tháng)', unit: 'lần', displayScale: 1, min: 0, max: 8, step: 1, decimals: 0 },
  { key: 'loan', label: 'Số tiền vay', unit: 'tr đ', displayScale: 1e-6, min: 15, max: 1500, step: 5, decimals: 0 },
  { key: 'age', label: 'Tuổi', unit: 'tuổi', displayScale: 1, min: 22, max: 61, step: 1, decimals: 0 },
];

export const DEFAULT_APPLICANT: Omit<LoanRecord, 'id' | 'defaulted'> = {
  income: 18e6,
  dti: 48,
  yrs: 3,
  late: 2,
  loan: 220e6,
  age: 31,
};

export function loanToVector(row: Omit<LoanRecord, 'id' | 'defaulted'>): number[] {
  return [row.income, row.dti, row.yrs, row.late, row.loan, row.age];
}

export function generateLoanDataset(
  n = M5_TOTAL_SIZE,
  seed = DEFAULT_M5_SEED,
  trainSize = M5_TRAIN_SIZE,
): {
  rows: LoanRecord[];
  train: LoanRecord[];
  test: LoanRecord[];
  defaultRate: number;
} {
  const r = rng(seed);
  const rows: LoanRecord[] = [];
  let defaults = 0;

  for (let i = 0; i < n; i++) {
    const inc = Math.min(120, Math.max(4, Math.exp(Math.log(15) + 0.5 * gauss(r))));
    const dti = Math.min(90, Math.max(0, 10 + 40 * r() + 5 * gauss(r)));
    const yrs = Math.floor(r() * 20);
    const late = Math.min(8, Math.floor(-Math.log(r() || 1e-9) * 1.2));
    const loan = inc * (3 + 12 * r());
    const age = 22 + Math.floor(r() * 40);
    let z =
      2.2 *
      (-0.6 +
        0.06 * (dti - 30) +
        0.5 * late -
        0.08 * yrs -
        1.0 * Math.log(inc / 15) +
        0.15 * (loan / inc - 9));
    if (dti > 45 && late >= 2) z += 3.0;
    const p = 1 / (1 + Math.exp(-z));
    const defaulted: 0 | 1 = r() < p ? 1 : 0;
    defaults += defaulted;
    rows.push({
      id: i + 1,
      income: inc * 1e6,
      dti,
      yrs,
      late,
      loan: loan * 1e6,
      age,
      defaulted,
    });
  }

  return {
    rows,
    train: rows.slice(0, trainSize),
    test: rows.slice(trainSize),
    defaultRate: n > 0 ? defaults / n : 0,
  };
}
