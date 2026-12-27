import { stations } from './network';

export type LatLon = [number, number];
const rad = (d: number) => (d * Math.PI) / 180;

/** Straight-line distance in km. */
function distance([aLat, aLon]: LatLon, [bLat, bLon]: LatLon): number {
  const h = Math.sin(rad(bLat - aLat) / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(rad(bLon - aLon) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export interface Near { i: number; km: number }
export const nearest = (at: LatLon, count = 5): Near[] =>
  stations.map((s, i) => ({ i, km: distance(at, s.at) })).sort((a, b) => a.km - b.km).slice(0, count);

export const formatKm = (km: number): string =>
  km < 0.975 ? `${Math.max(50, Math.round(km * 20) * 50)} m` : `${km < 9.95 ? km.toFixed(1) : Math.round(km).toLocaleString('en-IN')} km`;

const why = (e: GeolocationPositionError) => (e.code === e.PERMISSION_DENIED
  ? 'Location is blocked for this app. Allow it in your browser or phone settings, then try again.'
  : 'Couldn’t find where you are. Check that location is on, then try again.');
const NONE = 'This browser can’t share your location.';
const OPTIONS: PositionOptions = { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 };

/** Ask the phone where it is, once. The position is used here and never sent anywhere. */
export const locate = (): Promise<LatLon> => new Promise((done, fail) => {
  if (!navigator.geolocation) return fail(new Error(NONE));
  navigator.geolocation.getCurrentPosition((p) => done([p.coords.latitude, p.coords.longitude]), (e) => fail(new Error(why(e))), OPTIONS);
});

export interface Fix { at: LatLon; /** In metres. */ accuracy: number }
/** Keep asking as the phone moves. Returns a way to stop. */
export function follow(onMove: (f: Fix) => void, onFail: (why: string, blocked: boolean) => void): () => void {
  if (!navigator.geolocation) { onFail(NONE, true); return () => {}; }
  const id = navigator.geolocation.watchPosition((p) => onMove({ at: [p.coords.latitude, p.coords.longitude], accuracy: p.coords.accuracy }), (e) => onFail(why(e), e.code === e.PERMISSION_DENIED), { ...OPTIONS, maximumAge: 5_000 });
  return () => navigator.geolocation.clearWatch(id);
}
