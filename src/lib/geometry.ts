import { lines, type Line } from './network';

export type Pt = [number, number];
export interface Box { x0: number; y0: number; x1: number; y1: number }

/** Radius of the rounded corners. */
const BEND = 14;
const halfway = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/** The rounded corner at node k: where it starts, its sharp corner, where it ends, and the middle of the curve. */
function bendAt(line: Line, k: number) {
  const [a, c, b] = [k - 1, k, k + 1].map((j): Pt => [line.nodes[j][1], line.nodes[j][2]]);
  const towards = (o: Pt): Pt => { const x = o[0] - c[0], y = o[1] - c[1], m = Math.hypot(x, y) || 1, g = Math.min(BEND, m / 2); return [c[0] + (x / m) * g, c[1] + (y / m) * g]; };
  const start = towards(a), end = towards(b);
  return { start, corner: c, end, middle: halfway(halfway(start, c), halfway(c, end)) };
}

/** Where stop i of a line sits on the drawn map. A stop on a bend sits on the curve, not on the sharp corner. */
export function stopAt(line: Line, i: number): Pt {
  const n = line.nodes;
  for (let k = 1; k < n.length; k++) if (i <= n[k][0]) {
    if (i === n[k][0] && k < n.length - 1) return bendAt(line, k).middle;
    const [ai, ax, ay] = n[k - 1], [bi, bx, by] = n[k], f = (i - ai) / (bi - ai);
    return [ax + f * (bx - ax), ay + f * (by - ay)];
  }
  throw new Error(`No stop ${i} on ${line.id}`);
}

/** The drawn line between two stops, with rounded corners. It can start or end halfway round a bend. */
export function linePath(line: Line, from = 0, to = line.stops.length - 1): string {
  const a = Math.min(from, to), b = Math.max(from, to);
  let d = `M${stopAt(line, a)}`;
  for (let k = 1; k < line.nodes.length - 1; k++) {
    const i = line.nodes[k][0], { start, corner, end, middle } = bendAt(line, k);
    if (i === a) d += `Q${halfway(corner, end)} ${end}`;
    else if (i === b) d += `L${start}Q${halfway(start, corner)} ${middle}`;
    else if (i > a && i < b) d += `L${start}Q${corner} ${end}`;
  }
  return `${d}L${stopAt(line, b)}`;
}

const byStation = new Map<number, Pt>();
lines.forEach((l) => l.stops.forEach((s, i) => { if (!byStation.has(s)) byStation.set(s, stopAt(l, i)); }));
export const stationPoint = (s: number): Pt => byStation.get(s)!;

export function boxOf(points: Pt[]): Box {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}
export const FULL_BOX = boxOf([...byStation.values()]);
