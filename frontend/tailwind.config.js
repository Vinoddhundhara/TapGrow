/** @type {import('tailwindcss').Config} */
import colors from 'tailwindcss/colors';

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Brand: emerald (all existing `violet-*` classes map to the brand colour)
        violet: colors.emerald,
        purple: colors.emerald,
        gray: colors.slate,
        primary: {
          50: '#F0ECFF',
          100: '#E0D9FF',
          200: '#C2B3FF',
          300: '#A38DFF',
          400: '#8567FF',
          500: '#6D4AFF',
          600: '#5A35FF',
          700: '#4720F5',
          800: '#380DD8',
          900: '#2900B0',
        },
        secondary: {
          50: '#F5F3FF',
          100: '#EDE9FE',
          200: '#DDD6FE',
          300: '#C4B5FD',
          400: '#A78BFA',
          500: '#8B5CF6',
          600: '#7C3AED',
          700: '#6D28D9',
          800: '#5B21B6',
          900: '#4C1D95',
        },
        background: '#F6F8FA',
        surface: '#FFFFFF',
        'surface-2': '#F0EEF8',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(15,23,42,0.08), 0 1px 2px -1px rgba(15,23,42,0.08)',
        'card-hover': '0 4px 16px 0 rgba(15,23,42,0.15)',
        'card-lg': '0 10px 40px 0 rgba(15,23,42,0.12)',
      },
      borderRadius: {
        xl: '1rem',
        '2xl': '1.25rem',
      },
      animation: {
        'fade-in': 'fadeIn 0.2s ease-out',
        'slide-in': 'slideIn 0.25s ease-out',
      },
      keyframes: {
        fadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        slideIn: { '0%': { opacity: '0', transform: 'translateY(8px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
      }
    },
  },
  plugins: [],
};
