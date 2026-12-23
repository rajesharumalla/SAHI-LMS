/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef2ff',
          100: '#e0e7ff',
          200: '#c7d2fe',
          300: '#a5b4fc',
          400: '#818cf8',
          500: '#5b5cf0',
          600: '#4338ca',
          700: '#3730a3',
          800: '#2b267d',
          900: '#1e1b4b',
          950: '#111030',
        },
        saffron: {
          50: '#fff8ed',
          100: '#ffefd4',
          200: '#ffdba8',
          300: '#ffc071',
          400: '#ff9d38',
          500: '#f97c16',
          600: '#ea5f0c',
          700: '#c2470c',
          800: '#9a3912',
          900: '#7c3112',
        },
        navy: {
          700: '#18254a',
          800: '#111a36',
          900: '#0b132b',
          950: '#070d20',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(16, 24, 40, 0.04), 0 8px 24px -12px rgba(30, 27, 75, 0.14)',
        'card-hover': '0 2px 4px rgba(16, 24, 40, 0.04), 0 18px 36px -14px rgba(30, 27, 75, 0.24)',
        glow: '0 12px 32px -10px rgba(249, 124, 22, 0.5)',
        indigo: '0 12px 32px -12px rgba(67, 56, 202, 0.55)',
      },
      borderRadius: {
        '2xl': '1.125rem',
        '3xl': '1.5rem',
      },
      keyframes: {
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.55' },
        },
        wiggle: {
          '0%, 100%': { transform: 'rotate(-4deg)' },
          '50%': { transform: 'rotate(4deg)' },
        },
        popIn: {
          '0%': { transform: 'scale(0.82)', opacity: '0' },
          '65%': { transform: 'scale(1.05)', opacity: '1' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        gradientPan: {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
        bob: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-5px)' },
        },
        twinkle: {
          '0%, 100%': { opacity: '0.25', transform: 'scale(0.8)' },
          '50%': { opacity: '1', transform: 'scale(1.15)' },
        },
      },
      animation: {
        shimmer: 'shimmer 1.6s infinite',
        float: 'float 5s ease-in-out infinite',
        'pulse-soft': 'pulseSoft 2s ease-in-out infinite',
        wiggle: 'wiggle 0.45s ease-in-out',
        'pop-in': 'popIn 0.4s cubic-bezier(0.22, 1, 0.36, 1) both',
        'gradient-pan': 'gradientPan 9s ease infinite',
        bob: 'bob 2.6s ease-in-out infinite',
        twinkle: 'twinkle 2.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
