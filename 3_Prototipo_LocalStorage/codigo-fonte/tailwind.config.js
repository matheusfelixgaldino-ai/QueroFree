/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#0E1B3D', 700: '#26355C', 500: '#55618A', 400: '#7C86A8', 300: '#A9B1CB', 200: '#D3D8E8', 100: '#E8EBF4' },
        paper: { DEFAULT: '#F4F6FB', 50: '#FAFBFE' },
        brand: { 50: '#EEF1FF', 100: '#DDE3FF', 200: '#BCC8FF', 400: '#6F85FF', 500: '#4A63F5', 600: '#2F47E0', 700: '#2438B8', 800: '#1B2B8C' },
        signal: { 50: '#FFF8E0', 100: '#FFEFB3', 300: '#FFD95C', 400: '#FFC82C', 500: '#F2B000', 700: '#8A6300' },
        ok: { 50: '#E6F7F0', 500: '#14A06B', 700: '#0B6E49' },
        warn: { 50: '#FFF3E0', 500: '#E88A00', 700: '#8F5300' },
        danger: { 50: '#FDECEC', 500: '#E0443E', 700: '#9B2420' },
      },
      fontFamily: {
        display: ['"Bricolage Grotesque Variable"', 'system-ui', 'sans-serif'],
        sans: ['"Instrument Sans Variable"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        lift: '0 1px 0 rgba(14,27,61,.04), 0 8px 24px -12px rgba(14,27,61,.18)',
        pop: '0 12px 40px -12px rgba(14,27,61,.35)',
      },
    },
  },
  plugins: [],
};
