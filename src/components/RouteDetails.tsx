import { useState } from 'react';
import { formatTime, stations } from '../lib/network';
import { firstAndLast, type Route } from '../lib/route';
import { Icon } from './ui';

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
const rupees = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));

export function RouteDetails({ route, service }: { route: Route; service: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const times = firstAndLast(route, service);
  const end = route.legs[route.legs.length - 1].stops.slice(-1)[0];
  return (
    <div className="flex flex-col gap-[18px]">
      <div className="flex items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-[44px] font-bold leading-[44px] tracking-[-0.035em]"><span className="sr-only">About </span>{route.minutes} min</h2>
          <p className="text-[15px] text-mute">{plural(route.stopCount, 'stop')}, {route.changes ? plural(route.changes, 'change') : 'no changes'}</p>
        </div>
        <div className="flex flex-col gap-1 text-right">
          <p className="text-[26px] font-semibold leading-8 tracking-[-0.02em]">₹{route.fare}</p>
          <p className="text-[15px] text-mute">₹{rupees(route.cardOffPeak)}–{rupees(route.cardPeak)} with card</p>
        </div>
      </div>
      <div aria-hidden="true" className="flex h-2.5 gap-1">
        {route.legs.map((g) => <div key={g.line.id} className="rounded-full" style={{ flex: g.seconds, background: `var(--${g.line.id})` }} />)}
      </div>
      <ol className="flex flex-col">
        {route.legs.map((g, k) => {
          const mid = g.stops.slice(1, -1), stops = plural(g.stops.length - 1, 'stop');
          return (
            <li key={g.line.id} className="relative pb-[18px] pl-7">
              <span aria-hidden="true" className="absolute bottom-0 left-[3px] top-1.5 w-2 rounded-full" style={{ background: `var(--${g.line.id})` }} />
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[17px] font-semibold leading-6">{k ? `Change at ${stations[g.stops[0]].name}` : stations[g.stops[0]].name}</span>
                <span className="shrink-0 text-[15px] text-mute">{Math.round(g.seconds / 60)} min</span>
              </div>
              <p className="text-[15px] leading-[21px] text-mute">
                {g.line.name} Line towards {stations[g.towards].name}
                {mid.length ? null : `, ${stops}`}
              </p>
              {mid.length > 0 && (
                <button type="button" aria-expanded={open === k} onClick={() => setOpen(open === k ? null : k)} className="-mb-2 -ml-2 flex h-9 items-center gap-1 rounded-lg px-2 text-[15px] font-medium">
                  {stops}<span className={`transition-transform ${open === k ? 'rotate-180' : ''}`}><Icon name="chevron" size={16} /></span>
                </button>
              )}
              {open === k && <ul className="mt-2 flex flex-col gap-1.5 text-[15px]">{mid.map((s) => <li key={s} className="relative"><span aria-hidden="true" className="absolute -left-[23px] top-[9px] h-1 w-1 rounded-full bg-sheet" />{stations[s].name}</li>)}</ul>}
            </li>
          );
        })}
        <li className="flex items-center gap-3.5"><span aria-hidden="true" className="h-3.5 w-3.5 shrink-0 rounded-full border-[3px] border-ink" /><span className="text-[17px] font-semibold leading-6">{stations[end].name}</span></li>
      </ol>
      {times && (
        <p className="rounded-2xl bg-field px-4 py-3.5 text-[15px] leading-[21px]">
          Today, first train {formatTime(times.first)}, last {formatTime(times.last)}{route.changes ? ` to make ${route.changes === 1 ? 'the change' : 'every change'}` : ''}. Timings are approximate.
        </p>
      )}
    </div>
  );
}
