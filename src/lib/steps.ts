import { useCallback, useEffect, useRef } from 'react';

/** What each step in the browser's history stands for. `inside`: a route opened from the home screen. `over`: a page, list or card on top. */
export interface Step { inside?: boolean; full?: boolean; over?: boolean }
export const step = (): Step => window.history.state ?? {};
export const depth = (s: Step) => Number(!!s.full) + Number(!!s.over);

interface Now { full: boolean; over: boolean; onBack: () => void; onSettled: () => void }
/**
 * Full screen, and anything open on top, each get their own step in the history. So the phone's back button closes one thing
 * at a time instead of leaving the app, and closing something by hand takes its step away again.
 * `onBack`: the person went back or forward. `onSettled`: we stepped back ourselves, and the address may need putting right.
 */
export function useSteps(now: Now) {
  const latest = useRef(now), waiting = useRef(false);
  latest.current = now;
  const stepBack = (by: number) => { waiting.current = true; window.history.go(by); };
  const match = useCallback(() => {
    const { full, over } = latest.current, have = step(), by = depth({ full, over }) - depth(have);
    if (waiting.current || (!!have.full === full && !!have.over === over)) return;
    if (by < 0) return stepBack(by);
    try { window.history[by ? 'pushState' : 'replaceState']({ ...have, full, over }, ''); } catch { /* embedded previews may refuse */ }
  }, []);
  useEffect(match, [match, now.full, now.over]);
  useEffect(() => {
    const f = () => {
      if (waiting.current) { waiting.current = false; latest.current.onSettled(); return match(); }
      latest.current.onBack();
      if (step().over) stepBack(-1); // went forward to something that is closed now
    };
    window.addEventListener('popstate', f); return () => window.removeEventListener('popstate', f);
  }, [match]);
}
