import { useEffect, useState } from 'react';
import { read, write } from './store';

/** Chrome's offer to install the app with one tap. Safari has nothing like it. */
type Offer = Event & { prompt: () => Promise<unknown>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
let offer: Offer | null = null;
const watching = new Set<() => void>(), tell = () => watching.forEach((f) => f());
const hide = () => { write('install', 'hidden'); tell(); };
if (typeof window !== 'undefined') { // the tests have no window
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e as Offer; tell(); });
  window.addEventListener('appinstalled', () => { offer = null; hide(); });
}

/** Opened from its icon, not in a browser tab. iPhones have their own flag for it. */
export const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

export type Phone = 'iphone' | 'android';
export type First = 'lines' | 'dots' | 'chrome' | 'share';
export const phoneOf = (ua: string): Phone => (/Android/i.test(ua) ? 'android' : 'iphone');
/** The first button to tap on an iPhone. Safari moved Share into a menu in iOS 26 and changed that menu's icon in iOS 27. */
export const firstTap = (ua: string): First => {
  if (phoneOf(ua) === 'android') return 'lines'; // helping someone with an iPhone: most have the newest version
  if (/CriOS/.test(ua)) return 'chrome';
  const v = Number(/Version\/(\d+)/.exec(ua)?.[1] ?? 0);
  return v >= 27 ? 'lines' : v === 26 ? 'dots' : 'share';
};

export function useInstall() {
  const [, redraw] = useState(0);
  useEffect(() => { const f = () => redraw((n) => n + 1); watching.add(f); return () => { watching.delete(f); }; }, []);
  /** True once the person has said yes. The offer works only once. */
  const install = async () => {
    const o = offer; if (!o) return false;
    offer = null;
    try { await o.prompt(); return (await o.userChoice).outcome === 'accepted'; } catch { return false; } finally { tell(); }
  };
  return { installed: isInstalled(), hidden: read('install') === 'hidden', canInstall: !!offer, install, hide };
}
