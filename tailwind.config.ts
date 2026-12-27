import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/app/**/*.{ts,tsx}',
    './src/components/**/*.{ts,tsx}',
    './src/lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      colors: {
        obsidian: {
          950: '#09090B',
          900: '#0D0E12',
          850: '#111217',
          800: '#161821',
          750: '#1C1F2B',
        },
        surface: {
          DEFAULT: 'var(--bg-surface)',
          canvas: 'var(--bg-canvas)',
          elevated: 'var(--bg-surface-elevated)',
          recessed: 'var(--bg-recessed)',
          subtle: 'var(--bg-surface-elevated)',
          border: 'var(--border-hairline)',
        },
        brand: {
          50: '#EEF2FF',
          100: '#E0E7FF',
          200: '#C7D2FE',
          400: '#818CF8',
          500: '#6366F1',
          600: '#4F46E5',
          700: '#4338CA',
          800: '#3730A3',
          900: '#312E81',
        },
        accent: {
          indigo: '#6366F1',
          cyan: '#06B6D4',
          emerald: '#10B981',
          amber: '#F59E0B',
          rose: '#F43F5E',
        },
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        'card-hover': 'var(--shadow-card-hover)',
        'glow-emerald': '0 0 20px -6px rgba(16, 185, 129, 0.45)',
        'glow-amber': '0 0 20px -6px rgba(245, 158, 11, 0.45)',
        'glow-rose': '0 0 20px -6px rgba(244, 63, 94, 0.5)',
        'glow-indigo': '0 0 24px -6px rgba(99, 102, 241, 0.55)',
        'glow-cyan': '0 0 20px -6px rgba(6, 182, 212, 0.45)',
      },
      keyframes: {
        'pulse-soft': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.42' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        'radar-spin': {
          '0%': { transform: 'rotate(0deg)' },
          '100%': { transform: 'rotate(360deg)' },
        },
        'border-dash': {
          '0%': { backgroundPosition: '0 0' },
          '100%': { backgroundPosition: '32px 0' },
        },
      },
      animation: {
        'pulse-soft': 'pulse-soft 2s ease-in-out infinite',
        shimmer: 'shimmer 1.6s linear infinite',
        'radar-spin': 'radar-spin 9s linear infinite',
        'border-dash': 'border-dash 1.2s linear infinite',
      },
    },
  },
  plugins: [],
};

export default config;
