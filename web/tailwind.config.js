/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'] },
      colors: {
        ink: { 950: '#0b0a12', 900: '#13111d', 850: '#1a1726', 800: '#221e31', 700: '#2e2942', 600: '#463f60', 400: '#8d85a8', 300: '#b3acc9' },
        brand: { 400: '#ff7aa8', 500: '#ff4f8b', 600: '#e83a76' },
        grape: { 400: '#a78bfa', 500: '#8b5cf6' },
      },
      boxShadow: { glow: '0 10px 40px -10px rgba(255,79,139,.55)' },
      keyframes: {
        ripple: { '0%': { transform: 'scale(1)', opacity: '.6' }, '100%': { transform: 'scale(2.2)', opacity: '0' } },
        'slide-up': { '0%': { transform: 'translateY(16px)', opacity: '0' }, '100%': { transform: 'translateY(0)', opacity: '1' } },
      },
      animation: { ripple: 'ripple 1.8s ease-out infinite', 'slide-up': 'slide-up .25s ease-out' },
    },
  },
  plugins: [],
};
