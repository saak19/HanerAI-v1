import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#1A1A2E',
          light:   '#252542',
          dark:    '#0f0f1a',
          surface: '#1e1e38',
          border:  '#2d2d52',
        },
        electric: {
          DEFAULT: '#4A90D9',
          dark:    '#3a7bc8',
          light:   '#dbeeff',
          muted:   '#1e3a5f',
        },
        green: {
          DEFAULT: '#25D366',
          dark:    '#1ab855',
          muted:   '#0d3320',
        },
      },
      boxShadow: {
        glow:       '0 0 0 3px rgba(74,144,217,0.3), 0 0 24px rgba(74,144,217,0.15)',
        'glow-lg':  '0 0 0 5px rgba(74,144,217,0.4), 0 0 40px rgba(74,144,217,0.25)',
        'glow-green': '0 0 0 3px rgba(37,211,102,0.3), 0 0 24px rgba(37,211,102,0.15)',
      },
      animation: {
        'glow-pulse':  'glowPulse 2.5s ease-in-out infinite',
        'pulse-green': 'pulseGreen 2s ease-in-out infinite',
      },
      keyframes: {
        glowPulse: {
          '0%, 100%': {
            boxShadow: '0 0 0 3px rgba(74,144,217,0.25), 0 0 20px rgba(74,144,217,0.10)',
          },
          '50%': {
            boxShadow: '0 0 0 5px rgba(74,144,217,0.50), 0 0 35px rgba(74,144,217,0.25)',
          },
        },
        pulseGreen: {
          '0%, 100%': {
            boxShadow: '0 0 0 3px rgba(37,211,102,0.25), 0 0 20px rgba(37,211,102,0.10)',
          },
          '50%': {
            boxShadow: '0 0 0 6px rgba(37,211,102,0.50), 0 0 35px rgba(37,211,102,0.30)',
          },
        },
      },
    },
  },
  plugins: [],
};

export default config;
