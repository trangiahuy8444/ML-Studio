// Môi trường nhà kho 5x8 và 4 tuyến giao ngoài phố (HP 10)
// Chép nguyên văn rng và gauss từ src/projects/ui.tsx để thuần TS (không JSX).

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

export function sampleGamma(shape: number, r: () => number): number {
  if (shape < 1) {
    return sampleGamma(shape + 1, r) * Math.pow(r() || 1e-12, 1 / shape);
  }
  const d = shape - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  for (let guard = 0; guard < 1000; guard++) {
    let x = 0;
    let v = 0;
    let inner = 0;
    do {
      x = gauss(r);
      v = 1 + c * x;
      inner++;
    } while (v <= 0 && inner < 100);
    if (v <= 0) continue;
    v = v * v * v;
    const u = r() || 1e-12;
    if (u < 1 - 0.0331 * x * x * x * x) return d * v;
    if (Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
  }
  return d;
}

export function sampleBeta(alpha: number, beta: number, r: () => number): number {
  const x = sampleGamma(alpha, r);
  const y = sampleGamma(beta, r);
  return x + y > 0 ? x / (x + y) : 0.5;
}

// Lưới nhà kho 5 hàng x 8 cột, hàng 0 ở trên
export const WAREHOUSE_ROWS = 5;
export const WAREHOUSE_COLS = 8;
export const NUM_STATES = WAREHOUSE_ROWS * WAREHOUSE_COLS;

export const DEPOT: readonly [number, number] = [4, 0];
export const COUNTER: readonly [number, number] = [4, 7];

// Kệ hàng (tường): (1,2), (1,3), (1,5), (0,5)
export const WALL_CELLS: readonly [number, number][] = [
  [1, 2],
  [1, 3],
  [1, 5],
  [0, 5],
];

const WALL_SET = new Set(WALL_CELLS.map(([r, c]) => `${r},${c}`));

// 4 hành động: 0 = ↑, 1 = →, 2 = ↓, 3 = ←
export const ACTION_DIRS: readonly [number, number][] = [
  [-1, 0],
  [0, 1],
  [1, 0],
  [0, -1],
];
export const ACTION_ARROWS = ['↑', '→', '↓', '←'] as const;
export const ACTION_NAMES = ['Lên ↑', 'Phải →', 'Xuống ↓', 'Trái ←'] as const;

export const STEP_PENALTY = -1;
export const GOAL_REWARD = 20;
export const FORKLIFT_PENALTY = -100;

export function stateIndex(row: number, col: number): number {
  return row * WAREHOUSE_COLS + col;
}

export function stateCoords(idx: number): [number, number] {
  return [Math.floor(idx / WAREHOUSE_COLS), idx % WAREHOUSE_COLS];
}

export function isWall(row: number, col: number): boolean {
  return WALL_SET.has(`${row},${col}`);
}

export function isForklift(row: number, col: number): boolean {
  return row === 4 && col >= 1 && col <= 6;
}

export function isCounter(row: number, col: number): boolean {
  return row === COUNTER[0] && col === COUNTER[1];
}

export function isDepot(row: number, col: number): boolean {
  return row === DEPOT[0] && col === DEPOT[1];
}

export function isTerminal(row: number, col: number): boolean {
  return isForklift(row, col) || isCounter(row, col);
}

export interface StepOutcome {
  row: number;
  col: number;
  state: number;
  reward: number;
  done: boolean;
  fellForklift: boolean;
  reachedCounter: boolean;
  actualAction: number;
}

export function stepWarehouse(
  row: number,
  col: number,
  action: number,
  slip = 0,
  rand?: () => number,
): StepOutcome {
  let actualAction = action;
  if (slip > 0 && rand && rand() < slip) {
    actualAction = Math.floor(rand() * 4);
  }
  const [dr, dc] = ACTION_DIRS[actualAction];
  const nr = row + dr;
  const nc = col + dc;
  let tr = row;
  let tc = col;
  if (
    nr >= 0 &&
    nr < WAREHOUSE_ROWS &&
    nc >= 0 &&
    nc < WAREHOUSE_COLS &&
    !isWall(nr, nc)
  ) {
    tr = nr;
    tc = nc;
  }
  if (isCounter(tr, tc)) {
    return {
      row: tr,
      col: tc,
      state: stateIndex(tr, tc),
      reward: GOAL_REWARD,
      done: true,
      fellForklift: false,
      reachedCounter: true,
      actualAction,
    };
  }
  if (isForklift(tr, tc)) {
    return {
      row: tr,
      col: tc,
      state: stateIndex(tr, tc),
      reward: FORKLIFT_PENALTY,
      done: true,
      fellForklift: true,
      reachedCounter: false,
      actualAction,
    };
  }
  return {
    row: tr,
    col: tc,
    state: stateIndex(tr, tc),
    reward: STEP_PENALTY,
    done: false,
    fellForklift: false,
    reachedCounter: false,
    actualAction,
  };
}

// Tuyến giao ngoài phố (Multi-Armed Bandit)
export const STREET_ROUTES = ['Tuyến A', 'Tuyến B', 'Tuyến C', 'Tuyến D'] as const;
export const ROUTE_TRUE_PROBS = [0.25, 0.45, 0.62, 0.38] as const;
export const BEST_ROUTE_IDX = 2; // Tuyến C (0.62)
export const BANDIT_DAYS = 300;
