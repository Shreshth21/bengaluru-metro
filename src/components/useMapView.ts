import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Box } from '../lib/geometry';

/** Screen = world * k + (x, y). */
export interface View { x: number; y: number; k: number }
export interface Pad { top: number; right: number; bottom: number; left: number }
const MAX_ZOOM = 3.2;
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Pan, pinch, double tap, wheel and buttons for the map. Zoom changes the drawing itself, so it never blurs. */
export function useMapView(target: Box, content: Box, pad: Pad, onTap: (x: number, y: number) => boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View | null>(null);
  const [moved, setMoved] = useState(false);
  const live = useRef({ view: null as View | null, moved: false, size: { w: 0, h: 0 }, raf: 0, paint: 0 });
  const props = useRef({ target, content, pad, onTap });
  props.current = { target, content, pad, onTap };

  const fit = useCallback((box: Box): View => {
    const { w, h } = live.current.size, p = props.current.pad;
    const bw = Math.max(box.x1 - box.x0, 1), bh = Math.max(box.y1 - box.y0, 1);
    const k = Math.min(Math.max(w - p.left - p.right, 60) / bw, Math.max(h - p.top - p.bottom, 60) / bh, 1.2);
    return { k, x: p.left + (w - p.left - p.right) / 2 - (k * (box.x0 + box.x1)) / 2, y: p.top + (h - p.top - p.bottom) / 2 - (k * (box.y0 + box.y1)) / 2 };
  }, []);

  /** Keep the middle of the screen over the map, so it can never be lost. */
  const clamp = useCallback((v: View): View => {
    const { w, h } = live.current.size, c = props.current.content;
    return { k: v.k, x: Math.min(w / 2 - c.x0 * v.k, Math.max(w / 2 - c.x1 * v.k, v.x)), y: Math.min(h / 2 - c.y0 * v.k, Math.max(h / 2 - c.y1 * v.k, v.y)) };
  }, []);

  /** At most one redraw per frame, however many pointer events arrive. */
  const show = useCallback((v: View) => {
    live.current.view = v;
    if (!live.current.paint) live.current.paint = requestAnimationFrame(() => { live.current.paint = 0; setView(live.current.view); });
  }, []);
  const mark = useCallback((m: boolean) => { if (live.current.moved !== m) { live.current.moved = m; setMoved(m); } }, []);

  const glide = useCallback((to: View) => {
    const s = live.current, from = s.view;
    cancelAnimationFrame(s.raf);
    if (!from || calm()) return show(to);
    const start = performance.now(), mid = { x: s.size.w / 2, y: s.size.h / 2 };
    const centre = (v: View) => ({ x: (mid.x - v.x) / v.k, y: (mid.y - v.y) / v.k });
    const a = centre(from), b = centre(to);
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, now - start) / 380), e = 1 - Math.pow(1 - t, 4);
      const k = from.k * Math.pow(to.k / from.k, e), cx = a.x + (b.x - a.x) * e, cy = a.y + (b.y - a.y) * e;
      show(t === 1 ? to : { k, x: mid.x - cx * k, y: mid.y - cy * k });
      if (t < 1) s.raf = requestAnimationFrame(step);
    };
    s.raf = requestAnimationFrame(step);
  }, [show]);

  const zoomed = useCallback((v: View, factor: number, px: number, py: number): View => {
    const k = Math.min(MAX_ZOOM, Math.max(fit(props.current.content).k * 0.95, v.k * factor));
    return clamp({ k, x: px - ((px - v.x) / v.k) * k, y: py - ((py - v.y) / v.k) * k });
  }, [clamp, fit]);

  const zoomBy = useCallback((factor: number) => {
    const s = live.current;
    if (!s.view) return;
    mark(true);
    glide(zoomed(s.view, factor, s.size.w / 2, s.size.h / 2));
  }, [glide, mark, zoomed]);

  /** Glide to one part of the map. */
  const focus = useCallback((box: Box) => { mark(true); glide(fit(box)); }, [fit, glide, mark]);

  const reset = useCallback(() => { mark(false); glide(fit(props.current.target)); }, [fit, glide, mark]);

  const key = [target.x0, target.y0, target.x1, target.y1].map(Math.round).join();
  const shownKey = useRef('');
  useLayoutEffect(() => {
    const el = ref.current!;
    const measure = () => {
      const s = live.current, w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      const first = !s.view, was = s.size;
      s.size = { w, h };
      if (first) { const v = fit(props.current.target); s.view = v; setView(v); }
      else if (was.w !== w || was.h !== h) {
        if (s.moved) show(clamp({ k: s.view!.k, x: s.view!.x + (w - was.w) / 2, y: s.view!.y + (h - was.h) / 2 }));
        else glide(fit(props.current.target));
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [clamp, fit, glide, show]);
  // The room around the map changed: fit it again, unless the person has moved it.
  useEffect(() => { if (live.current.view && !live.current.moved) glide(fit(props.current.target)); }, [pad, fit, glide]);
  useEffect(() => {
    if (shownKey.current && shownKey.current !== key) reset();
    shownKey.current = key;
  }, [key, reset]);

  useEffect(() => {
    const el = ref.current!, s = live.current;
    const fingers = new Map<number, { x: number; y: number }>();
    let start = { x: 0, y: 0, travelled: false, pinched: false }, lastTap = { t: 0, x: 0, y: 0 };
    let speed = { x: 0, y: 0, t: 0 };
    const local = (e: { clientX: number; clientY: number }) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const down = (e: PointerEvent) => {
      if ((e.target as Element).closest('button, a') || (e.pointerType === 'mouse' && e.button !== 0)) return;
      cancelAnimationFrame(s.raf);
      const p = local(e);
      fingers.set(e.pointerId, p);
      try { el.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
      if (fingers.size === 1) { start = { ...p, travelled: false, pinched: false }; speed = { x: 0, y: 0, t: e.timeStamp }; } else start.pinched = true;
    };
    const move = (e: PointerEvent) => {
      const old = fingers.get(e.pointerId);
      if (!old || !s.view) return;
      const p = local(e);
      if (fingers.size === 1) {
        if (!start.travelled && !start.pinched && Math.hypot(p.x - start.x, p.y - start.y) < 6) return;
        start.travelled = true;
        const dt = Math.max(1, e.timeStamp - speed.t);
        speed = { x: speed.x * 0.6 + ((p.x - old.x) / dt) * 0.4, y: speed.y * 0.6 + ((p.y - old.y) / dt) * 0.4, t: e.timeStamp };
        fingers.set(e.pointerId, p);
        mark(true);
        show(clamp({ ...s.view, x: s.view.x + p.x - old.x, y: s.view.y + p.y - old.y }));
      } else {
        const before = [...fingers.values()].slice(0, 2);
        fingers.set(e.pointerId, p);
        const after = [...fingers.values()].slice(0, 2);
        const gap = (q: { x: number; y: number }[]) => Math.max(1, Math.hypot(q[0].x - q[1].x, q[0].y - q[1].y));
        const mid = (q: { x: number; y: number }[]) => ({ x: (q[0].x + q[1].x) / 2, y: (q[0].y + q[1].y) / 2 });
        const a = mid(before), b = mid(after);
        mark(true);
        show(zoomed({ ...s.view, x: s.view.x + b.x - a.x, y: s.view.y + b.y - a.y }, gap(after) / gap(before), b.x, b.y));
      }
    };
    const up = (e: PointerEvent) => {
      if (!fingers.delete(e.pointerId)) return;
      if (fingers.size || !s.view || e.type === 'pointercancel') return;
      if (start.travelled || start.pinched) {
        if (start.pinched || e.pointerType === 'mouse' || calm() || e.timeStamp - speed.t > 60) return;
        let { x: vx, y: vy } = speed, last = performance.now();
        const coast = (now: number) => {
          const dt = Math.min(32, Math.max(0, now - last)), slow = Math.pow(0.995, dt);
          last = now; vx *= slow; vy *= slow;
          show(clamp({ ...s.view!, x: s.view!.x + vx * dt, y: s.view!.y + vy * dt }));
          if (Math.hypot(vx, vy) > 0.03) s.raf = requestAnimationFrame(coast);
        };
        if (Math.hypot(vx, vy) > 0.15) s.raf = requestAnimationFrame(coast);
        return;
      }
      const p = local(e);
      if (e.timeStamp - lastTap.t < 320 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 32) {
        lastTap.t = 0; mark(true); glide(zoomed(s.view, 2.3, p.x, p.y));
      } else if (!props.current.onTap((p.x - s.view.x) / s.view.k, (p.y - s.view.y) / s.view.k)) lastTap = { t: e.timeStamp, ...p };
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      if (!s.view) return;
      cancelAnimationFrame(s.raf);
      const p = local(e), dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      mark(true);
      show(zoomed(s.view, Math.exp(-Math.max(-80, Math.min(80, dy)) * (e.ctrlKey ? 0.012 : 0.003)), p.x, p.y));
    };
    // Safari on Mac sends its own pinch events. Stop them zooming the whole page.
    let g = 1;
    const gesture = (e: Event) => {
      e.preventDefault();
      const scale = (e as Event & { scale?: number }).scale ?? 1;
      if (e.type === 'gesturestart') g = 1;
      else if (!fingers.size && s.view) { const p = local(e as unknown as MouseEvent); mark(true); show(zoomed(s.view, scale / g, p.x, p.y)); }
      g = scale;
    };
    // Keep the browser's own fling and tap handling out of it. Otherwise Android drops a button tap made just after a fast drag.
    const touch = (e: TouchEvent) => { if (!(e.target as Element).closest('button, a')) e.preventDefault(); };
    el.addEventListener('touchstart', touch, { passive: false });
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('gesturestart', gesture); el.addEventListener('gesturechange', gesture);
    return () => {
      el.removeEventListener('touchstart', touch);
      el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
      el.removeEventListener('wheel', wheel);
      el.removeEventListener('gesturestart', gesture); el.removeEventListener('gesturechange', gesture);
      cancelAnimationFrame(s.raf); cancelAnimationFrame(s.paint); s.paint = 0;
    };
  }, [clamp, glide, mark, show, zoomed]);

  return { ref, view, moved, zoomBy, reset, focus };
}
