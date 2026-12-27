import { departures, fares, lines, rideSeconds, type Line } from './network';

/** Allowance for walking between platforms and waiting. An estimate, not from the timetable. */
export const CHANGE_SECONDS = 240;

export interface Leg { line: Line; from: number; to: number; stops: number[]; towards: number; seconds: number }
export interface Route { legs: Leg[]; stopCount: number; changes: number; minutes: number; fare: number; cardPeak: number; cardOffPeak: number }

/** Dijkstra over (line, stop) pairs. "fewest" makes a change cost more than any ride. */
export function findRoute(from: number, to: number, prefer: 'fastest' | 'fewest' = 'fastest'): Route | null {
  if (from === to) return null;
  const change = prefer === 'fewest' ? 1e6 : CHANGE_SECONDS;
  type Node = { l: number; i: number };
  const id = (n: Node) => n.l * 100 + n.i;
  const dist = new Map<number, number>();
  const prev = new Map<number, Node>();
  const open: Node[] = [];
  const reach = (n: Node, d: number, p?: Node) => {
    if (d >= (dist.get(id(n)) ?? Infinity)) return;
    dist.set(id(n), d);
    if (p) prev.set(id(n), p); else prev.delete(id(n));
    open.push(n);
  };
  lines.forEach((line, l) => line.stops.forEach((s, i) => { if (s === from) reach({ l, i }, 0); }));
  const done = new Set<number>();
  let end: Node | undefined;
  while (open.length) {
    open.sort((a, b) => dist.get(id(a))! - dist.get(id(b))!);
    const n = open.shift()!;
    if (done.has(id(n))) continue;
    done.add(id(n));
    const line = lines[n.l], here = line.stops[n.i], d = dist.get(id(n))!;
    if (here === to) { end = n; break; }
    for (const i of [n.i - 1, n.i + 1]) if (i >= 0 && i < line.stops.length) reach({ l: n.l, i }, d + rideSeconds(line, n.i, i), n);
    lines.forEach((other, l) => { const i = other.stops.indexOf(here); if (l !== n.l && i >= 0) reach({ l, i }, d + change, n); });
  }
  if (!end) return null;

  const path: Node[] = [];
  for (let n: Node | undefined = end; n; n = prev.get(id(n))) path.unshift(n);
  const legs: Leg[] = [];
  for (let a = 0; a < path.length; ) {
    let b = a;
    while (b + 1 < path.length && path[b + 1].l === path[a].l) b++;
    if (b > a) {
      const line = lines[path[a].l], i = path[a].i, j = path[b].i;
      legs.push({ line, from: i, to: j, stops: path.slice(a, b + 1).map((n) => line.stops[n.i]), towards: j > i ? line.stops[line.stops.length - 1] : line.stops[0], seconds: rideSeconds(line, i, j) });
    }
    a = b + 1;
  }
  const stopCount = legs.reduce((n, g) => n + g.stops.length - 1, 0);
  const changes = legs.length - 1;
  const fare = fares[Math.min(stopCount, fares.length - 1)];
  return {
    legs, stopCount, changes, fare, cardPeak: fare * 0.95, cardOffPeak: fare * 0.9,
    minutes: Math.round((legs.reduce((s, g) => s + g.seconds, 0) + changes * CHANGE_SECONDS) / 60),
  };
}

/** Earliest departure, and the latest one that still makes every change. Seconds since midnight. */
export function firstAndLast(route: Route, service: string): { first: number; last: number } | null {
  const first = departures(service, route.legs[0].line, route.legs[0].from, route.legs[0].to)[0];
  let limit = Infinity;
  for (let k = route.legs.length - 1; k >= 0; k--) {
    const g = route.legs[k];
    const ok = departures(service, g.line, g.from, g.to).filter((t) => t + g.seconds <= limit);
    if (!ok.length) return null;
    limit = ok[ok.length - 1] - CHANGE_SECONDS;
  }
  return first === undefined ? null : { first, last: limit + CHANGE_SECONDS };
}
