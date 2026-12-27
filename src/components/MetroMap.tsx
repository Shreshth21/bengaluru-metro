import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { boxOf, FULL_BOX, linePath, stationPoint, stopAt } from '../lib/geometry';
import { placeOnMap } from '../lib/here';
import { formatKm, type Fix } from '../lib/near';
import { lines, linesAt, stationIndex, stations, type Side } from '../lib/network';
import type { Route } from '../lib/route';
import { Icon, RoundButton } from './ui';
import { useMapView, type Pad } from './useMapView';

type LabelSide = Side | 'above' | 'over';
const at = (id: string) => stationIndex.get(id)!;
/** The overview names only line ends and hubs, some moved to where there is room. */
const OVERVIEW: [number, LabelSide][] = [['biet', 'r'], ['whtm', 'above'], ['clga', 'r'], ['apts', 'r'], ['bmsd', 'l'], ['gtgr', 'r'], ['kgwa', 'm'], ['rvr', 'l'], ['magr', 'over']].map(([id, s]) => [at(id), s as LabelSide]);
const SKIP_WHEN_TINY = ['rvr', 'gtgr', 'clga', 'magr'].map(at);
/** Halfway in, the better-known stations join them. */
const MIDDLE: [number, LabelSide][] = ['biet', 'jlhl', 'ypm', 'rjnr', 'kgwa', 'krmt', 'jyn', 'rvr', 'bsnk', 'puth', 'apts', 'clga', 'mlsd', 'myrd', 'vjn', 'cbpk', 'magr', 'idn', 'byph', 'kram', 'dkia', 'kdnh', 'sshp', 'whtm', 'sgrc', 'jdhp', 'iimb', 'gtgr', 'btml', 'hsrl', 'bsrd', 'etct', 'bmsd'].map((id) => [at(id), stations[at(id)].side]);
const ALL: [number, LabelSide][] = stations.map((s, i) => [i, s.side]);
/** The full height of the map, around its middle. */
const TALL_BOX = { ...FULL_BOX, x0: (FULL_BOX.x0 + FULL_BOX.x1) / 2, x1: (FULL_BOX.x0 + FULL_BOX.x1) / 2 };
const HUBS = linesAt.map((l, i) => (l.length > 1 ? i : -1)).filter((i) => i >= 0);

/** Past 100%, lines thicken more slowly than the map grows, so close-ups stay light. */
const slim = (k: number) => 1 / Math.sqrt(Math.max(1, k));

const Lines = memo(({ dots, thin }: { dots: boolean; thin: number }) => (
  <>
    {[...lines].reverse().map((l) => <path key={l.id} d={linePath(l)} stroke={`var(--${l.id})`} strokeWidth={(dots ? 9 : 15) * thin} />)}
    {dots && lines.map((l) => l.stops.map((s, i) => { const [x, y] = stopAt(l, i); return <circle key={l.id + s} cx={x} cy={y} r={2.5 * thin} fill="var(--ground)" />; }))}
  </>
));

function Label({ i, side, size, gap, bold }: { i: number; side: LabelSide; size: number; gap: number; bold: boolean }) {
  const [x, y] = stationPoint(i);
  const at = { r: [gap, 0, 'start'], l: [-gap, 0, 'end'], u: [gap * 0.1, -gap, 'start', -45], d: [-gap * 0.1, gap, 'end', -45], m: [gap * 0.85, gap * 1.15, 'start'], above: [size, -gap, 'end'], over: [0, -gap * 1.1, 'middle'] }[side] as [number, number, 'start', number?];
  return (
    <text transform={`translate(${x + at[0]} ${y + at[1]})${at[3] ? ` rotate(${at[3]})` : ''}`} dy="0.34em" textAnchor={at[2]} fontSize={size} strokeWidth={size * 0.28} className={bold ? 'map-label font-bold' : 'map-label font-medium'}>
      {stations[i].name}
    </text>
  );
}

const Labels = memo(({ k, route, from, to }: { k: number; route: Route | null; from: number | null; to: number | null }) => {
  const all = k >= 0.63;
  // Very small phones have no room for every overview name.
  let set = all ? ALL : k >= 0.45 ? MIDDLE : k >= 0.27 ? OVERVIEW : OVERVIEW.filter(([i]) => !SKIP_WHEN_TINY.includes(i));
  let size = all ? Math.min(17.5, 16 / k) : (k >= 0.45 || k < 0.27 ? 12 : 12.5) / k;
  if (route && !all) {
    const on = new Set([...HUBS.filter((h) => route.legs.slice(1).some((g) => g.stops[0] === h)), from!, to!]);
    set = [...on].map((i): [number, LabelSide] => [i, i === at('etct') ? 'l' : stations[i].side]);
    size = 14 / k;
  }
  const missing = [from, to].filter((i): i is number => i !== null && !set.some((s) => s[0] === i));
  if (!route) set = [...set, ...missing.map((i): [number, LabelSide] => [i, stations[i].side])];
  const ringed = new Set([from, to, ...(route ? route.legs.map((g) => g.stops[0]) : [])]);
  const gap = (all ? 4.5 * slim(k) : 7.5) + size * 0.55;
  return <>{set.map(([i, side]) => <Label key={i} i={i} side={side} size={size} gap={gap + (all && ringed.has(i) ? 5 * slim(k) : 0)} bold={i === from || i === to || (!route && HUBS.includes(i))} />)}</>;
});

interface Props { route: Route | null; from: number | null; to: number | null; pad: Pad; topInset: boolean; wide: boolean; full: boolean; onFull?: () => void; tip: ReactNode; onStation: (i: number | null) => void; tracking: boolean; fix: Fix | null; notice: string; onTrack: () => void }

export function MetroMap({ route, from, to, pad, topInset, wide, full, onFull, tip, onStation, tracking, fix, notice, onTrack }: Props) {
  const here = useMemo(() => (fix ? placeOnMap(fix.at) : null), [fix]);
  const me = here?.point ?? null;
  const tagBelow = !!me && me[1] > stationPoint(here!.near.i)[1] - 8; // away from the nearest station's name
  // The whole map is as wide as a phone, so full screen starts closer in, filling the height, unless you had already moved the map.
  const [tall, setTall] = useState(false), filling = tall && full && !wide && !route;
  const target = useMemo(() => (route ? boxOf(route.legs.flatMap((g) => g.stops.map(stationPoint))) : filling ? TALL_BOX : FULL_BOX), [route, filling]);
  const tap = useCallback((x: number, y: number) => {
    const k = Number(document.getElementById('map-root')?.dataset.k ?? 1);
    let best = -1, near = 26 / k;
    stations.forEach((_, i) => { const p = stationPoint(i), d = Math.hypot(p[0] - x, p[1] - y); if (d < near) { near = d; best = i; } });
    onStation(best < 0 ? null : best);
    return best >= 0;
  }, [onStation]);
  const content = useMemo(() => (me ? boxOf([[FULL_BOX.x0, FULL_BOX.y0], [FULL_BOX.x1, FULL_BOX.y1], me]) : FULL_BOX), [me]);
  const { ref, view, moved, zoomBy, reset, focus } = useMapView(target, content, pad, tap);
  // Go to the dot when it first appears, then leave the map alone as it moves.
  const found = useRef(false);
  useEffect(() => {
    if (me && here && !found.current) focus(boxOf([me, stationPoint(here.near.i)]));
    found.current = !!me;
  }, [me, here, focus]);
  const k = view?.k ?? 1;
  const dots = k >= 0.45 || !!route;
  const step = Math.round(k * 200) / 200; // labels re-render in small steps, not on every pixel of a pan

  const thin = slim(step);
  const fullButton = onFull && (
    <RoundButton label={full ? 'Leave full screen' : 'Full screen map'} onClick={() => { if (!full) setTall(!moved); onFull(); }} className="pointer-events-auto ml-auto lg:order-4"><Icon name={full ? 'shrink' : 'expand'} /></RoundButton>
  );

  return (
    <div ref={ref} id="map-root" data-k={k} className="map relative h-full w-full touch-none select-none overflow-hidden">
      {view && (
        <svg className="block h-full w-full" fill="none" role="img" aria-label="Bengaluru metro map with the Purple, Green, Yellow and Pink lines">
          <g transform={`translate(${view.x} ${view.y}) scale(${k})`} strokeLinecap="round" strokeLinejoin="round">
            <g opacity={route ? 0.2 : 1}><Lines dots={dots} thin={thin} /></g>
            {route?.legs.map((g) => (
              <g key={g.line.id}>
                <path d={linePath(g.line, g.from, g.to)} stroke={`var(--${g.line.id})`} strokeWidth={15 * thin} />
                {g.stops.map((s) => <circle key={s} cx={stationPoint(s)[0]} cy={stationPoint(s)[1]} r={3.4 * thin} fill="var(--ground)" />)}
              </g>
            ))}
            {(route ? [from!, ...route.legs.slice(1).map((g) => g.stops[0]), to!] : [...HUBS, from, to].filter((i): i is number => i !== null)).map((i) => (
              <circle key={i} cx={stationPoint(i)[0]} cy={stationPoint(i)[1]} r={(dots ? 9 : 14) * thin} fill="var(--ground)" stroke="var(--ink)" strokeWidth={(dots ? 5 : 7.5) * thin} />
            ))}
            <Labels k={step} route={route} from={from} to={to} />
            {me && (
              <g transform={`translate(${me[0]} ${me[1]}) scale(${1 / k})`}>
                <circle className="here-pulse" r={20} fill="var(--here)" opacity={0.22} />
                <circle r={8} fill="var(--here)" stroke="#fff" strokeWidth={3} />
                <g transform={`translate(0 ${tagBelow ? 30 : -30})`}>
                  <rect x={-49} y={-13} width={98} height={26} rx={13} fill="var(--here)" />
                  <text dy="0.34em" textAnchor="middle" fontSize={14} fill="#fff" className="font-bold">You are here</text>
                </g>
              </g>
            )}
          </g>
        </svg>
      )}
      <div className={`absolute right-3 flex gap-2 ${topInset ? 'pointer-events-none left-3 top-[calc(4.25rem+env(safe-area-inset-top))] flex-row-reverse justify-between [&>*]:pointer-events-auto' : `flex-col ${full ? 'top-[calc(0.75rem+env(safe-area-inset-top))]' : 'top-3'}`} lg:bottom-4 lg:right-4 lg:top-auto`}>
        <RoundButton label={tracking ? 'Hide where I am' : 'Show where I am'} aria-pressed={tracking} onClick={onTrack} className={`lg:order-2 ${tracking ? '!bg-here !text-white' : ''}`}><span className={tracking && !fix ? 'motion-safe:animate-pulse' : ''}><Icon name="near" /></span></RoundButton>
        {(moved || filling) && <RoundButton label="Show the whole map" onClick={() => { setTall(false); reset(); }} className="lg:order-1"><Icon name="fit" /></RoundButton>}
        <div className="hidden flex-col gap-2 lg:order-3 lg:flex">
          <RoundButton label="Zoom in" onClick={() => zoomBy(1.6)}><Icon name="plus" /></RoundButton>
          <RoundButton label="Zoom out" onClick={() => zoomBy(1 / 1.6)}><Icon name="minus" /></RoundButton>
        </div>
        {wide && fullButton}
      </div>
      <div className={`pointer-events-none absolute inset-x-3 flex items-end gap-2 ${full ? 'bottom-[calc(0.75rem+env(safe-area-inset-bottom))]' : 'bottom-3'} lg:bottom-4 lg:left-4 lg:right-20`}>
        <p role="status" className={notice || (tracking && !fix) ? 'rounded-2xl bg-sheet px-4 py-2.5 text-[15px] leading-5 shadow-line' : 'sr-only'}>{notice || (tracking && !fix ? 'Finding you…' : '')}</p>
        {here && !notice && (
          <button type="button" onClick={() => onStation(here.near.i)} className="pointer-events-auto min-h-[44px] rounded-3xl bg-sheet px-4 py-1 text-left text-[15px] leading-5 shadow-line active:bg-field">
            {fix!.accuracy > 500 ? 'Rough location, near' : 'Nearest:'} <span className="font-semibold">{stations[here.near.i].name}</span>{fix!.accuracy > 500 ? '' : `, ${formatKm(here.near.km)}`}
          </button>
        )}
        {!here && !notice && !tracking && tip}
        {!wide && fullButton}
      </div>
    </div>
  );
}
