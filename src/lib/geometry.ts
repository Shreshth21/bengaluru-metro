import { lines, type Line } from './network';

export type Pt = [number, number];
export interface Box { x0: number; y0: number; x1: number; y1: number }

/** Where stop i of a line sits on the drawn map. */
export function stopAt(line: Line, i: number): Pt {
  const n = line.nodes;
  for (let k = 1; k < n.length; k++) if (i <= n[k][0]) {
    const [ai, ax, ay] = n[k - 1], [bi, bx, by] = n[k], f = (i - ai) / (bi - ai);
    return [ax + f * (bx - ax), ay + f * (by - ay)];
  }
  throw new Error(`No stop ${i} on ${line.id}`);
}

/** Polyline with rounded corners. */
function roundedPath(q: Pt[], r = 14): string {
  let d = `M${q[0]}`;
  for (let i = 1; i < q.length - 1; i++) {
    const c = q[i];
    const towards = (o: Pt): Pt => { const x = o[0] - c[0], y = o[1] - c[1], m = Math.hypot(x, y) || 1, g = Math.min(r, m / 2); return [c[0] + (x / m) * g, c[1] + (y / m) * g]; };
    d += `L${towards(q[i - 1])}Q${c} ${towards(q[i + 1])}`;
  }
  return `${d}L${q[q.length - 1]}`;
}

export function linePath(line: Line, from = 0, to = line.stops.length - 1): string {
  const a = Math.min(from, to), b = Math.max(from, to);
  const corners = line.nodes.filter((n) => n[0] > a && n[0] < b).map((n): Pt => [n[1], n[2]]);
  return roundedPath([stopAt(line, a), ...corners, stopAt(line, b)]);
}

const byStation = new Map<number, Pt>();
lines.forEach((l) => l.stops.forEach((s, i) => { if (!byStation.has(s)) byStation.set(s, stopAt(l, i)); }));
export const stationPoint = (s: number): Pt => byStation.get(s)!;

export function boxOf(points: Pt[]): Box {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}
export const FULL_BOX = boxOf([...byStation.values()]);
