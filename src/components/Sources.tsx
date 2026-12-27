import { useEffect, useRef, type ReactNode } from 'react';
import { Icon, RoundButton } from './ui';

const LINKS = {
  timings: 'https://www.bmrc.co.in/metro-timings/',
  fares: 'https://english.bmrc.co.in:8282/English/uploads/news/english//fileuploads/Revised_Fare_Chart_for_webiste.pdf',
  pink: 'https://www.deccanherald.com/india/karnataka/bengaluru/bengaluru-namma-metro-pink-line-opens-to-public-from-november-14-check-routes-timings-frequency-and-more-4217486',
  feed: 'https://github.com/Vonter/bmrcl-gtfs', osm: 'https://www.openstreetmap.org/copyright', licence: 'https://opendatacommons.org/licenses/odbl/1-0/',
};
const Out = ({ to, children }: { to: keyof typeof LINKS; children: ReactNode }) => (
  <a href={LINKS[to]} target="_blank" rel="noreferrer" className="font-medium text-ink underline underline-offset-2">{children}<span className="sr-only"> (opens in a new tab)</span></a>
);
const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="flex flex-col gap-1.5 border-t border-rule py-4"><h3 className="text-[17px] font-semibold leading-6">{title}</h3>{children}</section>
);

export function Sources({ date, onClose }: { date: string; onClose: () => void }) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => { const before = document.activeElement as HTMLElement | null; panel.current?.focus(); return () => before?.focus?.(); }, []);
  return (
    <div
      ref={panel} role="dialog" aria-modal="true" aria-label="Where the data comes from" tabIndex={-1}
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
        <h2 className="text-lg font-semibold">Where the data comes from</h2>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-[calc(1rem+env(safe-area-inset-bottom))] text-[15px] leading-[22px] text-mute">
        <Part title="Fares">
          <p>BMRCL’s <Out to="fares">official fare chart</Out>. Fares go by the number of stations.</p>
        </Part>
        <Part title="Train timings">
          <p>BMRCL’s <Out to="timings">official timetables</Out>. Pink Line timings come from <Out to="pink">its opening announcement</Out>.</p>
          <p>BMRCL gives times only for some stations. The rest are estimates and can be a few minutes off. Extra late trains on special days, such as New Year’s Eve, aren’t included.</p>
        </Part>
        <Part title="Stations">
          <p>Locations are © <Out to="osm">OpenStreetMap contributors</Out>. The map isn’t to scale, so “You are here” is approximate.</p>
        </Part>
        <Part title="Put together by">
          <p><Out to="feed">bmrcl-gtfs</Out>, an unofficial open dataset built from all of these. This app uses its {date} version, under the <Out to="licence">Open Database License</Out>.</p>
        </Part>
        <Part title="Before you travel">
          <p>This app is unofficial. If a fare or a last train matters, check it with BMRCL.</p>
        </Part>
      </div>
    </div>
  );
}
