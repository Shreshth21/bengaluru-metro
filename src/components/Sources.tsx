import type { ReactNode } from 'react';
import { Panel } from './Panel';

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
  return (
    <Panel title="Where the data comes from" onClose={onClose}>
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
    </Panel>
  );
}
