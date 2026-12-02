export const DEFAULT_M6_SEED = 21;
export const DEFAULT_MOONS_SEED = 42;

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

export const CUSTOMER_FEATURES = [
  'Lượt mua / tháng',
  'Chi tiêu TB (nghìn đ)',
  'Tuổi',
  'Phút xem web / lượt',
] as const;

export const CUSTOMER_SEGMENTS: readonly [number, number, number, number][] = [
  [8, 90, 21, 45],
  [4, 650, 38, 10],
  [10, 950, 46, 25],
  [1.5, 160, 31, 6],
];

export const CUSTOMER_SPREAD: readonly [number, number, number, number] = [1.4, 70, 4, 8];

export interface CustomerRecord {
  id: number;
  features: [number, number, number, number];
  trueSegment: 0 | 1 | 2 | 3;
}

export interface AnomalyCustomer {
  code: 'A1' | 'A2' | 'A3';
  label: string;
  description: string;
  features: [number, number, number, number];
}

export interface CustomerDataset {
  customers: CustomerRecord[];
  anomalies: AnomalyCustomer[];
  featureMeans: [number, number, number, number];
  featureStds: [number, number, number, number];
}

export function getCustomerDataset(): CustomerDataset {
  const r = rng(DEFAULT_M6_SEED);
  const customers: CustomerRecord[] = [];
  for (let i = 0; i < 90; i++) {
    const segIdx = (i % 4) as 0 | 1 | 2 | 3;
    const s = CUSTOMER_SEGMENTS[segIdx];
    const feats = s.map((m, j) =>
      Math.max(j === 0 ? 0.2 : j === 2 ? 16 : 1, m + gauss(r) * CUSTOMER_SPREAD[j]),
    ) as [number, number, number, number];
    customers.push({
      id: i + 1,
      features: feats,
      trueSegment: segIdx,
    });
  }

  const means = [0, 0, 0, 0] as [number, number, number, number];
  for (let i = 0; i < customers.length; i++) {
    for (let j = 0; j < 4; j++) means[j] += customers[i].features[j];
  }
  for (let j = 0; j < 4; j++) means[j] /= customers.length;

  const stds = [0, 0, 0, 0] as [number, number, number, number];
  for (let i = 0; i < customers.length; i++) {
    for (let j = 0; j < 4; j++) stds[j] += (customers[i].features[j] - means[j]) ** 2;
  }
  for (let j = 0; j < 4; j++) stds[j] = Math.sqrt(stds[j] / customers.length);

  const anomalies: AnomalyCustomer[] = [
    {
      code: 'A1',
      label: 'Khách A1 (Mua dày bất thường)',
      description: '25 lượt mua/tháng, chi 80k, 20 tuổi, xem web 50 phút — tần suất mua vọt hẳn khỏi cả 4 nhóm.',
      features: [25, 80, 20, 50],
    },
    {
      code: 'A2',
      label: 'Khách A2 (Chi cực lớn, ít xem web)',
      description: '0,5 lượt mua/tháng, chi 1.800k, 60 tuổi, xem web 2 phút — đơn hàng lớn bất thường.',
      features: [0.5, 1800, 60, 2],
    },
    {
      code: 'A3',
      label: 'Khách A3 ("Khách trung bình")',
      description: 'Đứng đúng trung bình 4 cột của 90 khách — nằm giữa khoảng trống giữa 4 cụm, không giống nhóm nào.',
      features: [means[0], means[1], means[2], means[3]],
    },
  ];

  return {
    customers,
    anomalies,
    featureMeans: means,
    featureStds: stds,
  };
}

export interface MoonPoint {
  x: number;
  y: number;
  label: 0 | 1;
}

export function generateTwoMoons(
  n = 200,
  noise = 0.06,
  seed = DEFAULT_MOONS_SEED,
): MoonPoint[] {
  const r = rng(seed);
  const nTop = Math.floor(n / 2);
  const nBot = n - nTop;
  const pts: MoonPoint[] = [];

  for (let i = 0; i < nTop; i++) {
    const theta = (Math.PI * i) / Math.max(1, nTop - 1);
    pts.push({
      x: Math.cos(theta) + noise * gauss(r),
      y: Math.sin(theta) + noise * gauss(r),
      label: 0,
    });
  }
  for (let i = 0; i < nBot; i++) {
    const theta = (Math.PI * i) / Math.max(1, nBot - 1);
    pts.push({
      x: 1 - Math.cos(theta) + noise * gauss(r),
      y: 0.5 - Math.sin(theta) + noise * gauss(r),
      label: 1,
    });
  }
  return pts;
}
