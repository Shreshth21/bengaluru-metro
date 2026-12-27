import { useEffect, useRef, type ReactNode } from 'react';
import { Icon, RoundButton } from './ui';

/** A page over the app: the whole screen on phones, the side column on wide screens. */
export function Panel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => { const before = document.activeElement as HTMLElement | null; panel.current?.focus(); return () => before?.focus?.(); }, []);
  return (
    <div
      ref={panel} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === 'Escape') return onClose();
        if (e.key !== 'Tab') return;
        const stops = e.currentTarget.querySelectorAll<HTMLElement>('button, a'), first = stops[0], last = stops[stops.length - 1], now = document.activeElement;
        if (e.shiftKey ? now === first || now === panel.current : now === last) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
      }}
      className="picker fixed inset-0 z-30 flex flex-col bg-sheet outline-none lg:right-auto lg:w-[400px] lg:border-r lg:border-rule"
    >
      <div className="flex items-center gap-2 px-3 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))]">
        <RoundButton label="Close" onClick={onClose} className="!bg-transparent !shadow-none"><Icon name="back" /></RoundButton>
        <h2 className="text-lg font-semibold">{title}</h2>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-[calc(1rem+env(safe-area-inset-bottom))] text-[15px] leading-[22px] text-mute">{children}</div>
    </div>
  );
}
