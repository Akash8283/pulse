/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Geist', 'system-ui', 'sans-serif'],
        display: ['"Instrument Serif"', 'Georgia', 'serif'],
      },
      colors: {
        // Warm neutrals: near-black to stone. "white" is a soft paper white, never pure #fff.
        white: '#f3efe8',
        ink: { 950: '#0d0c0b', 900: '#151412', 850: '#1b1a17', 800: '#23211e', 700: '#302d29', 600: '#4b4742', 400: '#8e8981', 300: '#b8b2a8' },
        // One accent: muted brass, used sparingly
        brand: { 400: '#dcc196', 500: '#c9a46a', 600: '#a8854f' },
        grape: { 400: '#dcc196', 500: '#c9a46a' },
        go: '#4c9a74',
        stop: '#c8493f',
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
