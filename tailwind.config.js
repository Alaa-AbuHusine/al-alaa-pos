/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/renderer/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        header: '#0F172A',
        primary: {
          DEFAULT: '#1D4ED8', // Vibrant Blue
          hover: '#1E40AF',
          light: '#DBEAFE',
        },
        accent: {
          DEFAULT: '#F97316', // Orange
          hover: '#EA580C',
          light: '#FFEDD5',
        },
        success: {
          DEFAULT: '#059669', // Emerald Green
          hover: '#047857',
          light: '#D1FAE5',
        },
        warning: {
          DEFAULT: '#F59E0B',
          hover: '#D97706',
        },
        danger: {
          DEFAULT: '#EF4444',
          hover: '#DC2626',
        },
        'pos-bg': '#F1F5F9',
        'card-bg': '#FFFFFF',
        'text-primary': '#0F172A',
        'text-secondary': '#64748B',
        border: '#CBD5E1',
      },
      fontFamily: {
        sans: ['Cairo', 'Tajawal', 'IBM Plex Sans Arabic', 'system-ui', 'sans-serif'],
        mono: ['Courier New', 'monospace'],
      },
      screens: {
        'pos-sm': '1280px',
        'pos-md': '1366px',
        'pos-lg': '1920px',
      }
    },
  },
  plugins: [],
}
