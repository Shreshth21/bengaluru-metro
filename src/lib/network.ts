import raw from '../data/network.json';

export type LineId = 'purple' | 'green' | 'yellow' | 'pink';
export type Side = 'l' | 'r' | 'u' | 'd' | 'm';
export interface Station {
  id: string; name: string; official: string; kn: string; side: Side;
  /** Latitude and longitude. */
  at: [number, number];
}
export interface Line {
  id: LineId; name: string;
  /** Station indexes in order. */
  stops: number[];
  /** Seconds from each direction's starting terminus. off[0] runs forwards through stops, off[1] backwards. */
  off: [number[], number[]];
  /** Map corners as [stop index, x, y]. */
  nodes: [number, number, number][];
}
/** For each direction, "startStop-endStop" mapped to departure times in seconds, as if from the terminus. */
type Trips = [Record<string, number[]>, Record<string, number[]>];

const data = raw as unknown as {
  updated: string; stations: Station[]; lines: Line[]; fares: number[];
  week: string[]; special: Record<string, string>;
  trips: Record<string, Record<LineId, Trips>>;
};

export const { stations, lines, fares, updated } = data;
export const lineById = Object.fromEntries(lines.map((l) => [l.id, l])) as Record<LineId, Line>;
export const stationIndex = new Map(stations.map((s, i) => [s.id, i]));
export const linesAt = stations.map((_, i) => lines.filter((l) => l.stops.includes(i)));

/** "Today" in Bengaluru. Trains run past midnight, so the day changes at 3 am. */
export function serviceFor(now: Date): string {
  const d = new Date(now.getTime() + (5.5 - 3) * 3600_000);
  const key = d.toISOString().slice(0, 10).replace(/-/g, '');
  return data.special[key] ?? data.week[(d.getUTCDay() + 6) % 7];
}

/** Departure times from stop i of every train that also reaches stop j. */
export function departures(service: string, line: Line, i: number, j: number): number[] {
  const d = j > i ? 0 : 1;
  const out: number[] = [];
  const groups = data.trips[service][line.id][d];
  for (const key of Object.keys(groups)) {
    const [a, b] = key.split('-').map(Number);
    if (d === 0 ? a <= i && b >= j : a >= i && b <= j) for (const t of groups[key]) out.push(t + line.off[d][i]);
  }
  return out.sort((x, y) => x - y);
}

export function rideSeconds(line: Line, i: number, j: number): number {
  const d = j > i ? 0 : 1;
  return line.off[d][j] - line.off[d][i];
}

export function formatTime(s: number): string {
  const m = Math.floor(s / 60) % 1440;
  const h = Math.floor(m / 60);
  return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}
