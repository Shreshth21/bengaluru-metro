import { departures, formatTime, linesAt, stations } from '../lib/network';
import { Icon, RoundButton } from './ui';

interface Props { i: number; service: string; onUse: (which: 'from' | 'to') => void; onClose: () => void }

export function StationCard({ i, service, onUse, onClose }: Props) {
  const s = stations[i];
  const rows = linesAt[i].flatMap((l) => {
    const at = l.stops.indexOf(i), last = l.stops.length - 1;
    return [last, 0].filter((end) => end !== at).map((end) => ({ line: l, end: l.stops[end], times: departures(service, l, at, at + Math.sign(end - at)) }));
  });
  return (
    <section aria-label={s.name} className="card fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-20 mx-auto max-w-[440px] rounded-[28px] bg-sheet p-5 shadow-float lg:left-[424px] lg:right-auto lg:mx-0 lg:w-[380px]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0"><h2 className="text-[22px] font-bold leading-7 tracking-[-0.02em]">{s.name}</h2><p lang="kn" className="text-[15px] leading-6 text-mute">{s.kn}</p></div>
        <RoundButton label="Close" onClick={onClose} className="-mr-2 -mt-2 !bg-field !shadow-none"><Icon name="close" /></RoundButton>
      </div>
      <table className="mt-4 w-full text-[15px]">
        <thead><tr className="text-left text-mute"><th className="pb-1 font-normal">Today, towards</th><th className="pb-1 text-right font-normal">First</th><th className="pb-1 text-right font-normal">Last</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.line.id + r.end}>
            <td className="py-1"><span className="flex items-center gap-2.5"><span className="h-3 w-3 shrink-0 rounded-full" style={{ background: `var(--${r.line.id})` }} /><span className="sr-only">{r.line.name} Line, </span><span className="font-medium">{stations[r.end].name}</span></span></td>
            <td className="whitespace-nowrap py-1 pl-2 text-right tabular-nums">{formatTime(r.times[0])}</td>
            <td className="whitespace-nowrap py-1 pl-3 text-right tabular-nums">{formatTime(r.times[r.times.length - 1])}</td>
          </tr>
        ))}</tbody>
      </table>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" onClick={() => onUse('from')} className="h-12 rounded-2xl bg-field text-[17px] font-semibold active:opacity-80">From here</button>
        <button type="button" onClick={() => onUse('to')} className="h-12 rounded-2xl bg-ink text-[17px] font-semibold text-sheet active:opacity-80">To here</button>
      </div>
    </section>
  );
}
