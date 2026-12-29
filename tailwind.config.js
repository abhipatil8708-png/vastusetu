/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        saffron: {
          DEFAULT: '#F28C28',
          50: '#FEF5EA',
          100: '#FCE7CC',
          200: '#F9CF99',
          500: '#F28C28',
          600: '#D97312',
          700: '#B45D0D',
        },
        indiaGreen: {
          DEFAULT: '#138808',
          50: '#ECF8EA',
          100: '#D2EFCE',
          600: '#138808',
          700: '#0E6A06',
        },
        navy: {
          DEFAULT: '#183153',
          50: '#F0F4F9',
          100: '#DCE5F0',
          200: '#B8C9DF',
          600: '#244675',
          700: '#1E3C64',
          800: '#183153',
          900: '#10223A',
        },
        portalBg: '#F4F6F9',
        portalText: '#263238',
      },
      fontFamily: {
        sans: [
          '"Noto Sans"',
          '"Noto Sans Kannada"',
          'system-ui',
          '-apple-system',
          '"Segoe UI"',
          'Roboto',
          'sans-serif',
        ],
      },
      boxShadow: {
        card: '0 1px 2px rgba(16, 34, 58, 0.06), 0 1px 3px rgba(16, 34, 58, 0.05)',
        'card-hover': '0 6px 18px rgba(16, 34, 58, 0.10), 0 2px 4px rgba(16, 34, 58, 0.05)',
        header: '0 2px 8px rgba(16, 34, 58, 0.07)',
      },
    },
  },
  plugins: [],
};
