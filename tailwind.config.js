/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      // The easing of src/lib/motion.ts, so colour changes and movement settle the same way.
      transitionTimingFunction: { DEFAULT: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      transitionDuration: { DEFAULT: '180ms' },
      // Ink-tinted neutrals and one blue accent (brand). In dark mode 950 is the page,
      // 900 a card, 800 a raised surface. Other hues are muted: emerald, amber and rose
      // carry status, the rest only tell courses and chart series apart.
      colors: {
        // The three lightest greys are sky-tinted in the light theme only; values live in index.css.
        slate: { 50: 'rgb(var(--slate-50) / <alpha-value>)', 100: 'rgb(var(--slate-100) / <alpha-value>)', 200: 'rgb(var(--slate-200) / <alpha-value>)', 300: '#c6cdd6', 400: '#8e98a6', 500: '#5d6876', 600: '#4b5665', 700: '#343d4a', 800: '#232a35', 900: '#161b23', 950: '#0b0e13' },
        ink: 'rgb(var(--ink) / <alpha-value>)',
        brand: { 50: '#eef5fd', 100: '#dceafa', 200: '#bfd9f5', 300: '#92bfee', 400: '#5c9fe2', 500: '#3283d6', 600: '#1c66b4', 700: '#185494', 800: '#184778', 900: '#193c62', 950: '#11263f' },
        indigo: { 50: '#f1f4fa', 100: '#e2e8f4', 200: '#cad4ea', 300: '#a8b7da', 400: '#8397c6', 500: '#667cb1', 600: '#4f6498', 700: '#43547f', 800: '#394767', 900: '#313c55', 950: '#1f2637' },
        violet: { 50: '#f5f3f8', 100: '#eae6f1', 200: '#d7d0e4', 300: '#bbafd0', 400: '#9d8db8', 500: '#83719f', 600: '#6b5a86', 700: '#594b6f', 800: '#4a3f5c', 900: '#3e364c', 950: '#272131' },
        emerald: { 50: '#eff7f3', 100: '#dceee5', 200: '#bbdecd', 300: '#90c7ae', 400: '#5fab8b', 500: '#3f906f', 600: '#2d7559', 700: '#265f49', 800: '#214d3c', 900: '#1c3f33', 950: '#0f251e' },
        teal: { 50: '#eff7f7', 100: '#dbecec', 200: '#badada', 300: '#8ec0c0', 400: '#62a2a3', 500: '#478788', 600: '#386e70', 700: '#315a5c', 800: '#2b4a4c', 900: '#263f41', 950: '#142526' },
        sky: { 50: '#eff6fa', 100: '#dcebf3', 200: '#bdd9e8', 300: '#92bfd7', 400: '#639fc0', 500: '#4585a8', 600: '#356c8c', 700: '#2e5971', 800: '#2a4b5e', 900: '#26404f', 950: '#172833' },
        rose: { 50: '#fcf3f3', 100: '#f8e5e6', 200: '#f1cfd2', 300: '#e6acb1', 400: '#d67f88', 500: '#c55b67', 600: '#ab4250', 700: '#8f3542', 800: '#772f3a', 900: '#652b35', 950: '#38141a' },
        amber: { 50: '#fbf7ec', 100: '#f6ebcc', 200: '#ecd79b', 300: '#e0bd64', 400: '#d0a041', 500: '#b58431', 600: '#8a6118', 700: '#704f18', 800: '#5e4319', 900: '#4f3918', 950: '#2d1f0a' },
        orange: { 50: '#fbf5f0', 100: '#f6e7db', 200: '#ecceb7', 300: '#dfac88', 400: '#d0885a', 500: '#bf6f3e', 600: '#9b5429', 700: '#804524', 800: '#6a3b22', 900: '#58331f', 950: '#301a0e' },
        saffron: { 50: '#fbf5f0', 100: '#f6e7db', 200: '#ecceb7', 300: '#f0b083', 400: '#e58f55', 500: '#e67f3c', 600: '#b0551c', 700: '#8a4419', 800: '#6f3a1a', 900: '#5b3219', 950: '#32190b' },
        navy: { 700: '#343d4a', 800: '#232a35', 900: '#161b23', 950: '#0b0e13' },
      },
      fontFamily: {
        // One family drawn for both Latin and Devanagari; the wordmark keeps its own face.
        // Apple devices use the system face already installed on them; everything else gets IBM Plex Sans.
        sans: ['-apple-system', 'BlinkMacSystemFont', '"IBM Plex Sans"', '"IBM Plex Sans Devanagari"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['-apple-system', 'BlinkMacSystemFont', '"IBM Plex Sans"', '"IBM Plex Sans Devanagari"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      letterSpacing: { tight: '-0.01em' },
      boxShadow: {
        btn: '0 1px 2px rgb(16 50 95 / 0.25), 0 6px 14px -6px rgb(16 60 120 / 0.45)',
        card: '0 1px 1px rgb(20 40 70 / 0.03), 0 2px 6px -1px rgb(20 40 70 / 0.04), 0 12px 28px -12px rgb(20 40 70 / 0.10)',
        'card-hover': '0 1px 2px rgb(20 40 70 / 0.05), 0 6px 14px -4px rgb(20 40 70 / 0.08), 0 24px 48px -16px rgb(20 40 70 / 0.18)',
      },
      borderRadius: { lg: '8px', xl: '11px', '2xl': '18px', '3xl': '24px' },
      transitionTimingFunction: { DEFAULT: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      keyframes: { shimmer: { '100%': { transform: 'translateX(100%)' } } },
      animation: { shimmer: 'shimmer 1.6s infinite' },
    },
  },
  plugins: [],
};
