const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Geist', 'system-ui', 'sans-serif'],
        display: ['"Instrument Serif"', 'Georgia', 'serif'],
      },
      // Every colour comes from a CSS variable (see index.css), so light and dark themes swap them.
      // "white" is the text colour and "ink" the surfaces: in light mode they simply trade places.
      colors: {
        white: v('fg'),
        ink: { 950: v('ink-950'), 900: v('ink-900'), 850: v('ink-850'), 800: v('ink-800'), 700: v('ink-700'), 600: v('ink-600'), 400: v('ink-400'), 300: v('ink-300') },
        brand: { 400: v('brand-400'), 500: v('brand-500'), 600: v('brand-600') },
        grape: { 400: v('brand-400'), 500: v('brand-500') },
        go: v('go'),
        stop: v('stop'),
        'stop-soft': v('stop-soft'),
        'go-soft': v('go-soft'),
        paper: '#f3efe8', // fixed light text, for words over photos
      },
      boxShadow: { glow: '0 1px 2px rgba(0,0,0,.4)' },
      keyframes: {
        ripple: { '0%': { transform: 'scale(1)', opacity: '.35' }, '100%': { transform: 'scale(1.7)', opacity: '0' } },
        'slide-up': { '0%': { transform: 'translateY(12px)', opacity: '0' }, '100%': { transform: 'translateY(0)', opacity: '1' } },
      },
      animation: { ripple: 'ripple 2.6s cubic-bezier(.2,.6,.3,1) infinite', 'slide-up': 'slide-up .3s cubic-bezier(.2,.7,.3,1)' },
    },
  },
  plugins: [],
};
