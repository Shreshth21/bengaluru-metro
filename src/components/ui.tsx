import type { ButtonHTMLAttributes, ReactNode } from 'react';

const PATHS = {
  back: 'M12 4l-6 6 6 6', close: 'M5 5l10 10M15 5L5 15', plus: 'M10 4v12M4 10h12', minus: 'M4 10h12', chevron: 'M5 8l5 5 5-5',
  swap: 'M6 16V4M6 4L3 7M6 4l3 3M14 4v12M14 16l3-3M14 16l-3-3', fit: 'M7 3H3v4M13 3h4v4M7 17H3v-4M13 17h4v-4',
  expand: 'M12 3h5v5M17 3l-5.5 5.5M8 17H3v-5M3 17l5.5-5.5', shrink: 'M16.5 8.5h-5v-5M11.5 8.5L17 3M3.5 11.5h5v5M8.5 11.5L3 17',
  share: 'M10 12.5V3M7 5.8L10 3l3 2.8M6.5 8.5h-1A1.5 1.5 0 0 0 4 10v5.5A1.5 1.5 0 0 0 5.5 17h9a1.5 1.5 0 0 0 1.5-1.5V10a1.5 1.5 0 0 0-1.5-1.5h-1',
  lines: 'M3.5 5.5h13M3.5 10h13M3.5 14.5h7', add: 'M6.5 3h7A3.5 3.5 0 0 1 17 6.5v7a3.5 3.5 0 0 1-3.5 3.5h-7A3.5 3.5 0 0 1 3 13.5v-7A3.5 3.5 0 0 1 6.5 3ZM10 7v6M7 10h6',
  dots: 'M5.2 10a.7.7 0 1 1-1.4 0 .7.7 0 0 1 1.4 0ZM10.7 10a.7.7 0 1 1-1.4 0 .7.7 0 0 1 1.4 0ZM16.2 10a.7.7 0 1 1-1.4 0 .7.7 0 0 1 1.4 0Z', more: 'M10.7 4.5a.7.7 0 1 1-1.4 0 .7.7 0 0 1 1.4 0ZM10.7 10a.7.7 0 1 1-1.4 0 .7.7 0 0 1 1.4 0ZM10.7 15.5a.7.7 0 1 1-1.4 0 .7.7 0 0 1 1.4 0Z',
  near: 'M17 3L3 9l6 2 2 6 6-14Z',
  moon: 'M16.5 11.8A7 7 0 1 1 8.2 3.5a5.6 5.6 0 0 0 8.3 8.3Z',
  sun: 'M13.4 10a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 0 1 6.8 0ZM10 2.2v1.6M10 16.2v1.6M2.2 10h1.6M16.2 10h1.6M4.5 4.5l1.1 1.1M14.4 14.4l1.1 1.1M4.5 15.5l1.1-1.1M14.4 5.6l1.1-1.1',
};
export const Icon = ({ name, size = 20 }: { name: keyof typeof PATHS; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>
);
export const RoundButton = ({ label, children, className = '', ...rest }: { label: string; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button type="button" aria-label={label} title={label} className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-sheet shadow-line active:bg-field ${className}`} {...rest}>{children}</button>
);
