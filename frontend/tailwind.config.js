/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50:  '#eff6ff',
          100: '#dbeafe',
          200: '#bfdbfe',
          300: '#93c5fd',
          400: '#60a5fa',
          500: '#1877F2',
          600: '#1877F2',
          700: '#1464D8',
          800: '#1055c0',
          900: '#0d45a0',
          950: '#0a3480',
        },
        zoho: {
          success:  '#00C896',
          warning:  '#FF6B35',
          danger:   '#FF4444',
          bg:       '#F5F7FA',
          card:     '#FFFFFF',
          sidebar:  '#1A2332',
          active:   '#1877F2',
          text:     '#1A1A2E',
          muted:    '#6B7280',
          border:   '#E5E7EB',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
}

