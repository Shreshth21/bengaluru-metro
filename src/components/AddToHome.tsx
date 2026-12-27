import { useState, type ReactNode } from 'react';
import { firstTap, phoneOf, type First, type Phone, type useInstall } from '../lib/install';
import { Panel } from './Panel';
import { Icon } from './ui';

const RING = 'ring-[3px] ring-here';
/** The browser's address bar, with the button to tap ringed. */
const Bar = ({ before, left, right }: { before?: ReactNode; left?: ReactNode; right?: ReactNode }) => (
  <span className="flex w-full items-center gap-3">
    {before}<span className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full bg-sheet px-1.5 text-[13px] text-mute shadow-line">{left}<span className="truncate px-1.5">{window.location.host}</span></span>{right}
  </span>
);
const Tap = ({ icon }: { icon: Parameters<typeof Icon>[0]['name'] }) => <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sheet text-ink ${RING}`}><Icon name={icon} /></span>;
const Row = ({ icon, children }: { icon: Parameters<typeof Icon>[0]['name']; children: string }) => <span className={`flex h-12 w-full items-center gap-3 rounded-2xl bg-sheet px-4 text-[16px] text-ink ${RING}`}><Icon name={icon} />{children}</span>;
/** The last screen: its title, and the button in the top corner. */
const Last = ({ title, children }: { title: string; children: string }) => (
  <span className="flex w-full items-center justify-between gap-3 text-[15px] font-semibold text-ink"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sheet"><Icon name="close" size={16} /></span>{title}<span className={`flex h-9 items-center rounded-full bg-here px-4 text-white ring-offset-2 ring-offset-field ${RING}`}>{children}</span></span>
);
/** The round buttons in the middle of the iPhone's share sheet. */
const Circles = () => (
  <span className="grid w-full grid-cols-4 text-center text-[12px] leading-4 text-ink">
    {[0, 1, 2].map((i) => <span key={i} className="flex flex-col items-center gap-2 opacity-50"><span className="h-11 w-11 rounded-full bg-sheet" /><span className="h-2 w-10 rounded-full bg-sheet" /></span>)}
    <span className="flex flex-col items-center gap-2"><span className={`flex h-11 w-11 items-center justify-center rounded-full bg-sheet ${RING}`}><Icon name="chevron" /></span>View More</span>
  </span>
);

interface Step { title: string; help: string; picture: ReactNode }
const SHARE: Step = { title: 'Tap Share', help: 'It’s in the menu that opens.', picture: <Row icon="share">Share</Row> };
const FIRST: Record<First, Step[]> = {
  lines: [{ title: 'Tap the three lines', help: 'They’re beside the web address. If you see the Share button instead, tap that and go to step 3.', picture: <Bar left={<Tap icon="lines" />} /> }, SHARE],
  dots: [{ title: 'Tap the three dots', help: 'They’re beside the web address. If you see the Share button instead, tap that and go to step 3.', picture: <Bar right={<Tap icon="dots" />} /> }, SHARE],
  chrome: [{ title: 'Tap Share', help: 'It’s at the top left, beside the web address.', picture: <Bar before={<Tap icon="share" />} /> }],
  share: [{ title: 'Tap Share', help: 'It’s at the bottom of the screen or beside the web address.', picture: <Bar right={<Tap icon="share" />} /> }],
};
const steps = (phone: Phone, first: First): Step[] => (phone === 'iphone' ? [
  ...FIRST[first],
  ...(first === 'share' ? [] : [{ title: 'Tap View More', help: 'It’s the arrow pointing down. If it isn’t there, skip this step.', picture: <Circles /> }]),
  { title: 'Tap Add to Home Screen', help: first === 'share' ? 'It’s further down the list. If you see View More, tap that first.' : 'Scroll down the list to find it.', picture: <Row icon="add">Add to Home Screen</Row> },
  { title: 'Tap Add', help: 'It’s at the top right. Leave “Open as Web App” on.', picture: <Last title="Add to Home Screen">Add</Last> },
] : [
  { title: 'Tap the three dots', help: 'They’re at the top of Chrome, beside the web address.', picture: <Bar right={<Tap icon="more" />} /> },
  { title: 'Tap Install and create shortcut', help: 'Some phones say “Add to Home screen”.', picture: <Row icon="add">Install and create shortcut</Row> },
  { title: 'Tap Install', help: 'Then look for the Metro BLR icon.', picture: <span className={`ml-auto flex h-10 items-center rounded-full bg-sheet px-5 text-[16px] font-semibold text-ink ${RING}`}>Install</span> },
]);

export function AddToHome({ installed, canInstall, install, onClose }: Pick<ReturnType<typeof useInstall>, 'installed' | 'canInstall' | 'install'> & { onClose: () => void }) {
  const oneTap = canInstall && !installed;
  const [phone, setPhone] = useState<Phone>(() => phoneOf(navigator.userAgent)), [done, setDone] = useState(false);
  return (
    <Panel title="Add to home screen" onClose={onClose}>
      <div className="flex items-center gap-4 pb-5">
        <img src="/icon-192.png" alt="" width={64} height={64} className="rounded-2xl shadow-line" />
        <p className="text-[17px] leading-6 text-ink" role="status">{done ? 'Done. Look for the Metro BLR icon on your home screen.' : installed ? 'You already have it. Here’s how to add it to another phone.' : 'Open it with one tap, like any other app. It works without internet too.'}</p>
      </div>
      {oneTap && (
        <>
          <button type="button" onClick={async () => setDone(await install())} className="h-14 w-full rounded-[20px] bg-ink text-[17px] font-semibold text-sheet active:opacity-80">Add it now</button>
          <p className="pb-3 pt-7">If that doesn’t work, or for another phone:</p>
        </>
      )}
      {!done && (
        <>
          <div role="group" aria-label="Your phone" className="mb-5 flex rounded-full bg-field p-1">
            {(['iphone', 'android'] as const).map((p) => <button key={p} type="button" aria-pressed={phone === p} onClick={() => setPhone(p)} className={`h-11 flex-1 rounded-full text-[15px] font-semibold ${phone === p ? 'bg-sheet text-ink shadow-line' : 'text-mute'}`}>{p === 'iphone' ? 'iPhone' : 'Android'}</button>)}
          </div>
          <ol className="flex flex-col gap-5">
            {steps(phone, firstTap(navigator.userAgent)).map((s, i) => (
              <li key={phone + i} className="flex flex-col gap-2.5">
                <div className="flex gap-3">
                  <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-[15px] font-bold text-sheet">{i + 1}</span>
                  <div><h3 className="text-[17px] font-semibold leading-7 text-ink">{s.title}</h3><p>{s.help}</p></div>
                </div>
                <div aria-hidden="true" className="flex rounded-[20px] bg-field p-4">{s.picture}</div>
              </li>
            ))}
          </ol>
          <p className="pt-5">{phone === 'iphone' ? `Can’t find these? Open ${window.location.host} in Safari. The first time you open the new icon, have internet on.` : `Can’t find these? Open ${window.location.host} in Chrome.`}</p>
        </>
      )}
    </Panel>
  );
}
