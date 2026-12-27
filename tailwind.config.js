/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.tsx'],
  theme: {
    screens: { lg: '760px' },
    extend: {
      colors: Object.fromEntries(['ground', 'sheet', 'field', 'rule', 'ink', 'mute', 'here'].map((c) => [c, `var(--${c})`])),
      boxShadow: { line: 'var(--line)', float: 'var(--float)' },
      fontFamily: { sans: ['"Hanken Grotesk Variable"', 'system-ui', '"Noto Sans Kannada"', '"Kannada Sangam MN"', 'sans-serif'] },
    },
  },
};
