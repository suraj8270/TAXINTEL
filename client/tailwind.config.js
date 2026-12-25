/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        graphite: {
          DEFAULT: '#1C1D20',
          light: '#26282C',
          lighter: '#32353B',
          dark: '#141517',
        },
        cloud: {
          DEFAULT: '#F2F4F1',
          muted: '#C8CCC6',
          subtle: '#8E938C',
        },
        sunshine: {
          DEFAULT: '#FFC928',
          hover: '#EAB308',
          soft: 'rgba(255, 201, 40, 0.14)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
    },
  },
  plugins: [],
};