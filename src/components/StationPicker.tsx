import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { lines, linesAt, stations } from '../lib/network';
import { formatKm, locate, nearest, type Near } from '../lib/near';
import { searchStations } from '../lib/search';
import { Icon, RoundButton } from './ui';

interface Props { which: 'from' | 'to'; recent: number[]; onPick: (i: number) => void; onClose: () => void }

export function StationPicker({ which, recent, onPick, onClose }: Props) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [near, setNear] = useState<Near[]>([]);
  const [finding, setFinding] = useState(false);
  const [problem, setProblem] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const groups = useMemo(() => {
    if (query.trim()) return [{ title: '', items: searchStations(query) }];
    return [...(near.length ? [{ title: 'Nearest to you, in a straight line', items: near.map((x) => x.i) }] : []), ...(recent.length ? [{ title: 'Recent', items: recent }] : []), ...lines.map((l) => ({ title: `${l.name} Line`, items: l.stops }))];
  }, [query, recent, near]);
  const flat = groups.flatMap((g) => g.items);
  const findNear = () => {
    setFinding(true); setProblem('');
    locate().then((at) => { setNear(nearest(at)); setActive(0); list.current?.scrollTo({ top: 0 }); }, (e: Error) => { setNear([]); setProblem(e.message); }).finally(() => setFinding(false));
  };

  // Focus in the same tap that opened this, or iOS will not show the keyboard.
  useLayoutEffect(() => { const before = document.activeElement as HTMLElement | null; input.current?.focus(); return () => before?.focus?.(); }, []);
  useEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); }, [active]);

  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Escape') onClose();
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, flat.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter' && flat[active] !== undefined) { e.preventDefault(); onPick(flat[active]); }
    else if (e.key === 'Tab') {
      const stops = [...e.currentTarget.querySelectorAll<HTMLElement>('button:not([tabindex="-1"]), input')];
      const edge = e.shiftKey ? stops[0] : stops[stops.length - 1];
      if (document.activeElement === edge) { e.preventDefault(); (e.shiftKey ? stops[stops.length - 1] : stops[0]).focus(); }
    }
  };
  let n = -1;
  return (
    <div role="dialog" aria-modal="true" aria-label={which === 'from' ? 'Choose where you start' : 'Choose where you are going'} onKeyDown={keys} className="picker fixed inset-0 z-30 flex flex-col bg-sheet lg:right-auto lg:w-[400px] lg:border-r lg:border-rule">
      <div className="flex items-center gap-2 px-3 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))]">
        <RoundButton label="Close" onClick={onClose} className="!bg-transparent !shadow-none"><Icon name="back" /></RoundButton>
        <input ref={input} value={query} onChange={(e) => { setQuery(e.target.value); setActive(0); }} placeholder={which === 'from' ? 'From which station?' : 'To which station?'} aria-label="Search stations" role="combobox" aria-expanded="true" aria-controls="stations" aria-activedescendant={flat.length ? `opt-${active}` : undefined} autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="go" className="h-12 min-w-0 flex-1 rounded-2xl bg-field px-4 text-lg font-medium outline-none placeholder:font-normal placeholder:text-mute" />
      </div>
      {!query.trim() && (
        <div className="px-3">
          <button type="button" onClick={findNear} disabled={finding} className="flex min-h-[48px] w-full items-center gap-3 rounded-2xl bg-field px-4 text-left text-[17px] font-semibold active:opacity-80">
            <Icon name="near" />{finding ? 'Finding you…' : near.length ? 'Update my location' : 'Stations near me'}
          </button>
          <p role="status" className={problem ? 'px-1 pt-2 text-sm text-mute' : 'sr-only'}>{problem || (near.length ? `Nearest station: ${stations[near[0].i].name}, ${formatKm(near[0].km)}` : '')}</p>
        </div>
      )}
      <div ref={list} id="stations" role="listbox" aria-label="Stations" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        {groups.map((g, k) => (
          <div key={g.title} role="group" aria-label={g.title || 'Results'}>
            {g.title && <div aria-hidden="true" className="px-3 pb-1 pt-4 text-sm text-mute">{g.title}</div>}
            {g.items.map((i) => {
              const me = ++n, s = stations[i];
              return (
                <button key={i} id={`opt-${me}`} type="button" role="option" tabIndex={-1} aria-selected={me === active} onClick={() => onPick(i)} className={`flex min-h-[56px] w-full items-center gap-3 rounded-2xl px-3 py-2 text-left active:bg-field ${me === active && query ? 'bg-field' : 'hover:bg-field'}`}>
                  <span className="flex w-7 shrink-0 gap-1">{linesAt[i].map((l) => <span key={l.id} className="h-3 w-3 rounded-full" style={{ background: `var(--${l.id})` }} />)}</span>
                  <span className="min-w-0 flex-1"><span className="block text-[17px] font-semibold leading-6">{s.name}</span><span lang="kn" className="block truncate text-sm leading-5 text-mute">{s.kn}</span></span>
                  {k === 0 && !query.trim() && near.length > 0 && <span className="shrink-0 text-[15px] tabular-nums text-mute">{formatKm(near.find((x) => x.i === i)!.km)}</span>}
                  <span className="sr-only">{linesAt[i].map((l) => `${l.name} Line`).join(' and ')}</span>
                </button>
              );
            })}
          </div>
        ))}
        {!flat.length && <p className="px-3 py-8 text-mute">No station matches “{query}”. Try a shorter name.</p>}
      </div>
    </div>
  );
}
