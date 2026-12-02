export const DEFAULT_M2_SEED = 42;

export const CATEGORY_NAMES = ['Thời trang', 'Phụ kiện', 'Gia dụng'] as const;

export interface SalesDay {
  dayIndex: number;
  adSpend: number;
  discount: number;
  isWeekend: number;
  isRainy: number;
  isSpecialHoliday: boolean;
  revenue: number;
  visitors: number;
  orders: number;
}

export interface VisitorEvent {
  dayIndex: number;
  adSpend: number;
  discount: number;
  isWeekend: number;
  isRainy: number;
  purchased: number;
  category: 0 | 1 | 2;
}

export interface SalesDataset {
  seed: number;
  days: SalesDay[];
  visitorEvents: VisitorEvent[];
}

export function makeRng(seed: number): () => number {
  let s = (Math.floor(seed) >>> 0) || 1;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function randn(rng: () => number): number {
  const u1 = Math.max(1e-12, rng());
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function poissonSample(lambda: number, rng: () => number): number {
  const safeLambda = Math.max(0.05, Math.min(80, lambda));
  const L = Math.exp(-safeLambda);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= rng();
  } while (p > L && k < 500);
  return k - 1;
}

function stableSoftmax3(z0: number, z1: number, z2: number): [number, number, number] {
  const m = Math.max(z0, z1, z2);
  const e0 = Math.exp(z0 - m);
  const e1 = Math.exp(z1 - m);
  const e2 = Math.exp(z2 - m);
  const s = e0 + e1 + e2;
  return [e0 / s, e1 / s, e2 / s];
}

export function generateSalesDataset(seed = DEFAULT_M2_SEED): SalesDataset {
  const rng = makeRng(seed);
  const days: SalesDay[] = [];
  const visitorEvents: VisitorEvent[] = [];
  const holidayIndex = 89; // Ngày thứ 90 trong 180 ngày

  for (let i = 0; i < 180; i++) {
    const isWeekend = i % 7 === 5 || i % 7 === 6 ? 1 : 0;
    const isRainy = rng() < 0.28 ? 1 : 0;
    const isSpecialHoliday = i === holidayIndex;

    let adSpend = isSpecialHoliday ? 46.0 : +(1.0 + rng() * 11.0).toFixed(2);
    let discount = isSpecialHoliday
      ? 20
      : [0, 5, 10, 15, 20, 25][Math.floor(rng() * 6)];

    // Ngày vắng trời mưa trong tuần: chi quảng cáo thấp, không giảm giá
    if (!isSpecialHoliday && isRainy === 1 && isWeekend === 0 && rng() < 0.65) {
      adSpend = +(0.4 + rng() * 1.8).toFixed(2);
      discount = 0;
    }

    const baseRev =
      18 +
      3.4 * adSpend +
      0.55 * discount +
      9.5 * isWeekend -
      6.0 * isRainy +
      randn(rng) * 3.8;
    // Ngày lễ chi rất mạnh cho quảng cáo nhưng bão hòa nhu cầu -> leverage cao và kéo đổi độ dốc OLS
    const revenue = isSpecialHoliday ? 98.5 : Math.max(5, +baseRev.toFixed(2));

    const etaOrders =
      0.2 +
      0.14 * Math.min(adSpend, 14) +
      0.045 * discount +
      0.65 * isWeekend -
      1.35 * isRainy;
    const orders = poissonSample(Math.exp(etaOrders), rng);

    const buyLogit =
      -1.35 +
      0.12 * Math.min(adSpend, 14) +
      0.055 * discount +
      0.55 * isWeekend -
      0.75 * isRainy;
    const buyProb = 1 / (1 + Math.exp(-buyLogit));
    const expectedVisitors = Math.max(orders + 4, Math.round((orders + 2) / Math.max(0.18, buyProb)));
    const visitors = Math.min(120, Math.max(orders, expectedVisitors));

    const day: SalesDay = {
      dayIndex: i + 1,
      adSpend,
      discount,
      isWeekend,
      isRainy,
      isSpecialHoliday,
      revenue,
      visitors,
      orders,
    };
    days.push(day);

    // Sinh danh sách lượt khách theo ngày (tất định)
    const catProbs = stableSoftmax3(
      0.25 + 0.08 * discount - 0.35 * isRainy,
      -0.1 + 0.09 * Math.min(adSpend, 14) + 0.3 * isWeekend,
      0.05 + 0.55 * isRainy - 0.02 * discount,
    );

    // Chia đều số người mua cho một tập vị trí tất định trong ngày
    const sampleVis = Math.min(visitors, 24);
    const sampleBuyers = Math.round((orders / Math.max(1, visitors)) * sampleVis);
    for (let v = 0; v < sampleVis; v++) {
      const purchased = v < sampleBuyers ? 1 : 0;
      const u = rng();
      const category: 0 | 1 | 2 =
        u < catProbs[0] ? 0 : u < catProbs[0] + catProbs[1] ? 1 : 2;
      visitorEvents.push({
        dayIndex: i + 1,
        adSpend,
        discount,
        isWeekend,
        isRainy,
        purchased,
        category,
      });
    }
  }

  return { seed, days, visitorEvents };
}
