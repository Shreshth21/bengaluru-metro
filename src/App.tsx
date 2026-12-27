import { useCallback, useEffect, useMemo, useState } from 'react';
import { AddToHome } from './components/AddToHome';
import { MetroMap } from './components/MetroMap';
import { RouteDetails } from './components/RouteDetails';
import { Sources } from './components/Sources';
import { StationCard } from './components/StationCard';
import { StationPicker } from './components/StationPicker';
import { Icon, RoundButton } from './components/ui';
import { lines, serviceFor, stationIndex, stations, updated } from './lib/network';
import { findRoute } from './lib/route';
import { useInstall } from './lib/install';
import { follow, type Fix } from './lib/near';
import { read, write } from './lib/store';

type Which = 'from' | 'to';
const parse = () => {
  const q = new URLSearchParams(window.location.search);
  const get = (k: string) => stationIndex.get((q.get(k) ?? '').toLowerCase()) ?? null;
  const from = get('from'), to = get('to');
  return { from, to: to === from ? null : to };
};
const isFull = () => !!window.history.state?.full;
const setUrl = (from: number | null, to: number | null, push: boolean) => {
  const url = from !== null && to !== null ? `?from=${stations[from].id}&to=${stations[to].id}` : window.location.pathname;
  try { window.history[push ? 'pushState' : 'replaceState']({ inside: push, full: !push && isFull() }, '', url); } catch { /* embedded previews may refuse */ }
};

function useMedia(query: string) {
  const q = useMemo(() => window.matchMedia(query), [query]);
  const [yes, set] = useState(q.matches);
  useEffect(() => { const f = () => set(q.matches); q.addEventListener('change', f); return () => q.removeEventListener('change', f); }, [q]);
  return yes;
}
function useTheme() {
  const [dark, set] = useState(() => document.documentElement.dataset.theme === 'dark');
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#101216' : '#FBFBFC');
  }, [dark]);
  useEffect(() => {
    const q = window.matchMedia('(prefers-color-scheme: dark)'), f = () => { if (!read('theme')) set(q.matches); };
    q.addEventListener('change', f); return () => q.removeEventListener('change', f);
  }, []);
  return { dark, toggle: () => { write('theme', dark ? 'light' : 'dark'); set(!dark); } };
}
/** Re-check the date now and then, so an app left open overnight shows the right timetable. */
function useService() {
  const [s, set] = useState(() => serviceFor(new Date()));
  useEffect(() => {
    const f = () => set(serviceFor(new Date())), t = setInterval(f, 60_000);
    document.addEventListener('visibilitychange', f);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', f); };
  }, []);
  return s;
}

/** Only the map on screen, for phones either way up. It has its own step in the history, so the phone's back button leaves it. */
function useFull() {
  const roomy = useMedia('(min-width: 760px) and (min-height: 500px)');
  const [on, setOn] = useState(isFull);
  const leave = useCallback(() => { if (isFull()) window.history.back(); else setOn(false); }, []);
  const enter = () => { try { window.history.pushState({ ...window.history.state, full: true }, ''); } catch { /* embedded previews may refuse */ } setOn(true); };
  const full = on && !roomy;
  return { full, setOn, leave, onFull: roomy ? undefined : full ? leave : enter };
}

/** Your position, kept up to date while it is switched on and the app is on screen. */
function useHere() {
  const [tracking, setTracking] = useState(false), [fix, setFix] = useState<Fix | null>(null), [notice, setNotice] = useState('');
  useEffect(() => {
    if (!tracking) return;
    let stop = () => {}, seen = false;
    const run = () => {
      stop(); stop = () => {};
      if (!document.hidden) stop = follow((f) => { seen = true; setFix(f); }, (why, blocked) => {
        if (seen && !blocked) return; // lost for a moment, such as underground: keep the last place
        setTracking(false); setNotice(why);
      });
    };
    run();
    document.addEventListener('visibilitychange', run);
    return () => { stop(); setFix(null); document.removeEventListener('visibilitychange', run); };
  }, [tracking]);
  useEffect(() => { if (!notice) return; const t = setTimeout(() => setNotice(''), 8000); return () => clearTimeout(t); }, [notice]);
  return { tracking, fix, notice, onTrack: () => { setNotice(''); setTracking((on) => !on); } };
}

export default function App() {
  const wide = useMedia('(min-width: 760px)'), { dark, toggle } = useTheme(), service = useService(), here = useHere(), { full, setOn: setFull, leave: leaveFull, onFull } = useFull();
  const [{ from, to }, setTrip] = useState(parse);
  const [open, setOpen] = useState(() => { const t = parse(); return t.from !== null && t.to !== null; });
  const [picking, setPicking] = useState<Which | null>(null);
  const [station, setStation] = useState<number | null>(null);
  const [sources, setSources] = useState(false);
  const install = useInstall(), touch = useMedia('(pointer: coarse)'), [adding, setAdding] = useState(false);
  const [recent, setRecent] = useState<number[]>(() => (read('recent') ?? '').split(',').map((id) => stationIndex.get(id)).filter((i): i is number => i !== undefined));

  const route = useMemo(() => (from !== null && to !== null ? findRoute(from, to) : null), [from, to]);
  const shown = route && (wide || open) ? route : null;
  const phoneRoute = !!shown && !wide;

  useEffect(() => {
    const f = () => {
      setPicking(null); setStation(null); setSources(false); setAdding(false); setFull(isFull());
      if (full) return; // only leaving full screen: the trip stays as it is
      const t = parse(), both = t.from !== null && t.to !== null;
      setOpen(both); if (both) setTrip(t);
    };
    window.addEventListener('popstate', f); return () => window.removeEventListener('popstate', f);
  }, [full, setFull]);
  useEffect(() => { if (wide) setUrl(from, to, false); }, [wide, from, to]);

  const choose = useCallback((which: Which, i: number) => {
    setTrip((t) => {
      const other = which === 'from' ? t.to : t.from;
      const next = { ...t, [which]: i } as typeof t;
      if (other === i) next[which === 'from' ? 'to' : 'from'] = t[which]; // same station twice: swap them
      return next;
    });
    setRecent((r) => { const next = [i, ...r.filter((x) => x !== i)].slice(0, 4); write('recent', next.map((x) => stations[x].id).join()); return next; });
    setPicking(null); setStation(null); leaveFull();
  }, [leaveFull]);
  const show = () => { setStation(null); setOpen(true); setUrl(from, to, true); };
  const back = () => { if (window.history.state?.inside) window.history.back(); else { setUrl(null, null, false); setOpen(false); } };
  // Very short screens have no room for the hint on the map. They keep the link under it.
  const hint = useMedia('(min-height: 600px)') && touch && !wide && !shown && !full && !install.installed && !install.hidden;
  const pad = useMemo(() => (wide ? { top: 32, right: shown ? 184 : 116, bottom: 32, left: shown ? 88 : 40 } : full ? { top: 72, right: shown ? 92 : 30, bottom: 80, left: shown ? 76 : 30 } : phoneRoute ? { top: 44, right: 92, bottom: 40, left: 76 } : { top: 20, right: 30, bottom: hint ? 68 : 20, left: 20 }), [wide, full, phoneRoute, !shown, hint]);

  const themeButton = <RoundButton label={dark ? 'Switch to light mode' : 'Switch to dark mode'} onClick={toggle}><Icon name={dark ? 'sun' : 'moon'} /></RoundButton>;
  const tip = hint && (
    <div className="pointer-events-auto flex items-center rounded-full bg-sheet shadow-line">
      <button type="button" onClick={() => setAdding(true)} className="flex h-12 items-center gap-2 rounded-l-full pl-4 pr-1 text-[15px] font-semibold active:opacity-70"><Icon name="add" />Add to home screen</button>
      <button type="button" aria-label="Hide this" onClick={install.hide} className="flex h-12 w-11 items-center justify-center rounded-r-full text-mute active:opacity-70"><Icon name="close" size={16} /></button>
    </div>
  );
  const field = (which: Which, value: number | null) => (
    <button type="button" onClick={() => setPicking(which)} className="flex w-full flex-col gap-0.5 rounded-[20px] py-3 pl-4 pr-[72px] text-left">
      <span className="text-[13px] leading-[18px] text-mute">{which === 'from' ? 'From' : 'To'}</span>
      <span className={`text-xl leading-7 lg:text-lg lg:leading-[26px] ${value === null ? 'text-mute' : 'font-semibold'}`}>{value === null ? 'Choose a station' : stations[value].name}</span>
    </button>
  );

  return (
    <div className="flex h-full flex-col overflow-hidden lg:flex-row">
      <aside className={full ? 'hidden' : `contents lg:flex lg:w-[400px] lg:shrink-0 lg:flex-col lg:gap-6 lg:overflow-y-auto lg:border-r lg:border-rule lg:bg-sheet lg:p-8`}>
        {!phoneRoute && (
          <header className="order-1 flex lg:order-none items-start justify-between gap-3 pl-5 pr-3 pt-[calc(1.25rem+env(safe-area-inset-top))] lg:p-0">
            <div className="flex flex-col gap-1">
              <h1 className="text-[26px] font-bold leading-[1.15] tracking-[-0.02em]">Bengaluru Metro</h1>
              <p className="text-[15px] text-mute">Unofficial. {lines.length} lines, {stations.length} stations</p>
            </div>
            {themeButton}
          </header>
        )}
        {!wide && !shown && <Credits className="order-3 mx-5 mb-2 text-center" short onSources={() => setSources(true)} onAdd={touch && !tip ? () => setAdding(true) : undefined} />}
        {!phoneRoute && (
          <section aria-label="Plan a trip" className="order-3 mx-auto lg:order-none mb-[calc(0.75rem+env(safe-area-inset-bottom))] flex w-[calc(100%-1.5rem)] max-w-[480px] flex-col gap-2 rounded-[28px] bg-sheet p-2 shadow-float lg:m-0 lg:w-full lg:max-w-none lg:rounded-[20px] lg:bg-field lg:p-0 lg:shadow-none">
            <div className="relative">
              {field('from', from)}
              <div className="ml-4 mr-[72px] h-px bg-rule" />
              {field('to', to)}
              <RoundButton label="Swap from and to" disabled={from === null && to === null} onClick={() => setTrip({ from: to, to: from })} className="absolute right-2 top-1/2 -translate-y-1/2 !bg-field !shadow-none disabled:opacity-40 lg:right-3 lg:!bg-sheet"><Icon name="swap" /></RoundButton>
            </div>
            <button type="button" disabled={!route} onClick={show} className="h-14 rounded-[20px] bg-ink text-[17px] font-semibold text-sheet active:opacity-80 disabled:bg-field disabled:text-mute lg:hidden">Show route</button>
          </section>
        )}
        {shown && (
          <section aria-label="Your route" className="route-sheet order-3 lg:order-none max-h-[66%] shrink-0 overflow-y-auto overscroll-contain rounded-t-[28px] bg-sheet px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-[22px] shadow-float lg:max-h-none lg:overflow-visible lg:rounded-none lg:p-0 lg:shadow-none">
            <RouteDetails key={`${from}-${to}`} route={shown} service={service} />
          </section>
        )}
        {wide && !shown && <p className="text-[15px] leading-6 text-mute">Choose two stations, or tap any station on the map.</p>}
        {wide && <Credits className="mt-auto" onSources={() => setSources(true)} />}
      </aside>
      <main className="relative order-2 min-h-0 flex-1">
        <MetroMap route={shown} from={shown ? from : null} to={shown ? to : null} pad={pad} topInset={phoneRoute && !full} wide={wide} full={full} onFull={onFull} tip={tip} onStation={setStation} {...here} />
        {phoneRoute && !full && (
          <div className="pointer-events-none absolute inset-x-3 top-[calc(0.75rem+env(safe-area-inset-top))] flex justify-between [&>*]:pointer-events-auto">
            <RoundButton label="Back to search" onClick={back}><Icon name="back" /></RoundButton>{themeButton}
          </div>
        )}
      </main>
      {station !== null && <StationCard i={station} service={service} onUse={(w) => choose(w, station)} onClose={() => setStation(null)} />}
      {picking && <StationPicker which={picking} recent={recent} onPick={(i) => choose(picking, i)} onClose={() => setPicking(null)} />}
      {adding && <AddToHome {...install} onClose={() => setAdding(false)} />}
      {sources && <Sources date={dataDate} onClose={() => setSources(false)} />}
    </div>
  );
}

const dataDate = new Date(`${updated.slice(0, 4)}-${updated.slice(4, 6)}-${updated.slice(6)}T12:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

function Credits({ className, short, onSources, onAdd }: { className: string; short?: boolean; onSources: () => void; onAdd?: () => void }) {
  return (
    <p className={`text-[13px] leading-[18px] text-mute ${className}`}>
      {!short && 'Not run by or linked to BMRCL. '}Data: <a className="underline underline-offset-2" href="https://github.com/Vonter/bmrcl-gtfs" target="_blank" rel="noreferrer">bmrcl-gtfs</a> and © OpenStreetMap contributors, {dataDate}. <button type="button" onClick={onSources} className="-my-2 py-2 underline underline-offset-2">Sources</button>
      {onAdd && <> <button type="button" onClick={onAdd} className="-my-2 ml-2 py-2 underline underline-offset-2">Add to home screen</button></>}
    </p>
  );
}
