import { stationPoint, stopAt, type Pt } from './geometry';
import { nearest, type LatLon, type Near } from './near';
import { lines, stations } from './network';

/** Flat km around Bengaluru, with y pointing down like the map. */
const flat = ([lat, lon]: LatLon): Pt => [lon * 111.32 * Math.cos((12.97 * Math.PI) / 180), -lat * 110.57];
const tracks = lines.flatMap((l) => l.stops.slice(1).map((s, k) => ({ a: flat(stations[l.stops[k]].at), b: flat(stations[s].at), from: stopAt(l, k), to: stopAt(l, k + 1) })));

/** Closer than this to a track counts as on it, so the dot stays on the line while riding. */
const ON_TRACK_KM = 0.25;
/** Further than this from every station, a dot on this map would mean nothing. */
const TOO_FAR_KM = 10;

export interface Here { point: Pt | null; near: Near }

/**
 * Where a real position belongs on the drawn map. The map is not to scale, so this finds the closest bit of track,
 * goes the same share of the way along it on the map, then steps off to the same side, turned and scaled to match.
 */
export function placeOnMap(at: LatLon): Here {
  const near = nearest(at, 1)[0], v = flat(at);
  if (near.km > TOO_FAR_KM) return { point: null, near };
  let best = Infinity, point: Pt = stationPoint(near.i);
  for (const { a, b, from, to } of tracks) {
    const x = b[0] - a[0], y = b[1] - a[1], m = x * x + y * y;
    const t = Math.max(0, Math.min(1, ((v[0] - a[0]) * x + (v[1] - a[1]) * y) / m));
    const ox = v[0] - a[0] - t * x, oy = v[1] - a[1] - t * y, d = Math.hypot(ox, oy);
    if (d >= best) continue;
    best = d;
    const X = to[0] - from[0], Y = to[1] - from[1], off = d < ON_TRACK_KM ? 0 : 1;
    const turn = ((X * x + Y * y) / m) * off, spin = ((Y * x - X * y) / m) * off;
    point = [from[0] + t * X + turn * ox - spin * oy, from[1] + t * Y + spin * ox + turn * oy];
  }
  return { point, near };
}
