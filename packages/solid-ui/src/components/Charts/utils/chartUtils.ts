// Small pure helpers shared by the hand-written SVG charts: colors, nice ticks, number
// formatting and path builders (linear / natural / step curves with gaps for null values).

export type Pt = { x: number; y: number };
export type CurveType = "linear" | "natural" | "step";

export const chartColor = (i: number): string => `var(--openui-chart-${(i % 8) + 1})`;

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const plain = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });
// Below 1 a fixed number of decimals rounds rates and ratios away (0.0042 -> "0").
const small = new Intl.NumberFormat("en", { maximumSignificantDigits: 3 });
const fixed = new Map<number, Intl.NumberFormat>();

export function formatValue(n: number): string {
  const a = Math.abs(n);
  if (a >= 10000) return compact.format(n);
  return a > 0 && a < 1 ? small.format(n) : plain.format(n);
}

/** An axis tick label: as many decimals as the tick step needs, so neighbouring ticks differ. */
export function formatTick(n: number, step: number): string {
  if (!(step > 0) || step >= 1 || Math.abs(n) >= 10000) return formatValue(n);
  const digits = Math.min(20, -Math.floor(Math.log10(step)) + 1);
  let fmt = fixed.get(digits);
  if (!fmt)
    fixed.set(digits, (fmt = new Intl.NumberFormat("en", { maximumFractionDigits: digits })));
  return fmt.format(n);
}

export function truncate(s: string, max: number): string {
  return s.length > max ? `${s.slice(0, Math.max(1, max - 1))}…` : s;
}

/** Series names of chart rows: every key except the category, in order of first appearance. */
export function seriesKeys(rows: Record<string, unknown>[], categoryKey = "category"): string[] {
  const keys: string[] = [];
  for (const row of rows) {
    for (const k of Object.keys(row)) if (k !== categoryKey && !keys.includes(k)) keys.push(k);
  }
  return keys;
}

/** Round, human-friendly ticks covering [min, max]. */
export function niceTicks(min: number, max: number, count = 5) {
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    min = 0;
    max = 1;
  }
  if (min === max) {
    if (min === 0) max = 1;
    else if (min > 0) min = 0;
    else max = 0;
  }
  const raw = (max - min) / Math.max(1, count - 1);
  const pow = 10 ** Math.floor(Math.log10(raw));
  const m = raw / pow;
  const step = (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * pow;
  const lo = Math.floor(min / step + 1e-9) * step;
  const hi = Math.ceil(max / step - 1e-9) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Number(v.toPrecision(12)));
  return { ticks, step, min: ticks[0]!, max: ticks[ticks.length - 1]! };
}

/** Show every k-th label so that labels of `labelWidth` px fit into `available` px. */
export function thinStep(count: number, available: number, labelWidth: number): number {
  if (count <= 1) return 1;
  return Math.max(1, Math.ceil((count * labelWidth) / Math.max(available, 1)));
}

const f = (n: number) => (Math.round(n * 100) / 100).toString();

// d3's natural cubic spline control points for one axis.
function controlPoints(x: number[]): [number[], number[]] {
  const n = x.length - 1;
  const a = new Array<number>(n);
  const b = new Array<number>(n);
  const r = new Array<number>(n);
  a[0] = 0;
  b[0] = 2;
  r[0] = x[0]! + 2 * x[1]!;
  for (let i = 1; i < n - 1; i++) {
    a[i] = 1;
    b[i] = 4;
    r[i] = 4 * x[i]! + 2 * x[i + 1]!;
  }
  a[n - 1] = 2;
  b[n - 1] = 7;
  r[n - 1] = 8 * x[n - 1]! + x[n]!;
  for (let i = 1; i < n; i++) {
    const m = a[i]! / b[i - 1]!;
    b[i] = b[i]! - m;
    r[i] = r[i]! - m * r[i - 1]!;
  }
  a[n - 1] = r[n - 1]! / b[n - 1]!;
  for (let i = n - 2; i >= 0; i--) a[i] = (r[i]! - a[i + 1]!) / b[i]!;
  b[n - 1] = (x[n]! + a[n - 1]!) / 2;
  for (let i = 0; i < n - 1; i++) b[i] = 2 * x[i + 1]! - a[i + 1]!;
  return [a, b];
}

/** Path data (without the leading move) continuing from the first point of a run. */
function runSegments(run: Pt[], type: CurveType): string {
  if (run.length < 2) return "";
  if (type === "step") {
    let d = "";
    for (let i = 1; i < run.length; i++) {
      const mid = (run[i - 1]!.x + run[i]!.x) / 2;
      d += `L${f(mid)},${f(run[i - 1]!.y)}L${f(mid)},${f(run[i]!.y)}L${f(run[i]!.x)},${f(run[i]!.y)}`;
    }
    return d;
  }
  if (type === "natural" && run.length > 2) {
    const [ax, bx] = controlPoints(run.map((p) => p.x));
    const [ay, by] = controlPoints(run.map((p) => p.y));
    let d = "";
    for (let i = 0; i < run.length - 1; i++) {
      d += `C${f(ax[i]!)},${f(ay[i]!)},${f(bx[i]!)},${f(by[i]!)},${f(run[i + 1]!.x)},${f(run[i + 1]!.y)}`;
    }
    return d;
  }
  return run
    .slice(1)
    .map((p) => `L${f(p.x)},${f(p.y)}`)
    .join("");
}

/** Split a series into runs of consecutive present points; null values are gaps. */
export function runsOf<T>(points: (T | null)[]): T[][] {
  const runs: T[][] = [];
  let cur: T[] = [];
  for (const p of points) {
    if (p) cur.push(p);
    else if (cur.length) {
      runs.push(cur);
      cur = [];
    }
  }
  if (cur.length) runs.push(cur);
  return runs;
}

export function linePath(points: (Pt | null)[], type: CurveType): string {
  return runsOf(points)
    .filter((r) => r.length > 1)
    .map((r) => `M${f(r[0]!.x)},${f(r[0]!.y)}${runSegments(r, type)}`)
    .join("");
}

/**
 * A filled band between two edges with the same x positions (a stacked area: `bottom` is the
 * running total below the series, `top` the total including it). Rows missing from either edge
 * are gaps.
 */
export function bandPath(top: (Pt | null)[], bottom: (Pt | null)[], type: CurveType): string {
  const pairs = top.map((t, i) => (t && bottom[i] ? { t, b: bottom[i]! } : null));
  return runsOf(pairs)
    .filter((r) => r.length > 1)
    .map((r) => {
      const upper = r.map((p) => p.t);
      // Natural and step curves are symmetric, so the lower edge can be drawn right to left.
      const lower = r.map((p) => p.b).reverse();
      return `M${f(upper[0]!.x)},${f(upper[0]!.y)}${runSegments(upper, type)}L${f(lower[0]!.x)},${f(lower[0]!.y)}${runSegments(lower, type)}Z`;
    })
    .join("");
}

/**
 * Runs of present items around a circle (radar axes): null if every item is present, otherwise
 * index runs that may wrap from the last item to the first.
 */
export function circularRuns(present: readonly boolean[]): number[][] | null {
  const first = present.indexOf(false);
  if (first === -1) return null;
  const runs: number[][] = [];
  let run: number[] = [];
  // Start just after a missing item so no run is split across the wrap.
  for (let s = 1; s <= present.length; s++) {
    const i = (first + s) % present.length;
    if (present[i]) run.push(i);
    else if (run.length) {
      runs.push(run);
      run = [];
    }
  }
  if (run.length) runs.push(run);
  return runs;
}

export function polar(cx: number, cy: number, r: number, angle: number): Pt {
  return { x: cx + r * Math.sin(angle), y: cy - r * Math.cos(angle) };
}

/** Annular sector from angle a0 to a1 (radians, 0 = top, clockwise). inner = 0 makes a pie wedge. */
export function arcPath(
  cx: number,
  cy: number,
  inner: number,
  outer: number,
  a0: number,
  a1: number,
): string {
  const end = Math.min(a1, a0 + Math.PI * 2 - 0.0001);
  const large = end - a0 > Math.PI ? 1 : 0;
  const p0 = polar(cx, cy, outer, a0);
  const p1 = polar(cx, cy, outer, end);
  if (inner <= 0) {
    return `M${f(cx)},${f(cy)}L${f(p0.x)},${f(p0.y)}A${f(outer)},${f(outer)},0,${large},1,${f(p1.x)},${f(p1.y)}Z`;
  }
  const q1 = polar(cx, cy, inner, end);
  const q0 = polar(cx, cy, inner, a0);
  return `M${f(p0.x)},${f(p0.y)}A${f(outer)},${f(outer)},0,${large},1,${f(p1.x)},${f(p1.y)}L${f(q1.x)},${f(q1.y)}A${f(inner)},${f(inner)},0,${large},0,${f(q0.x)},${f(q0.y)}Z`;
}
