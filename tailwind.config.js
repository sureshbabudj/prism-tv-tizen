/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        prism: {
          bg: 'var(--prism-bg)',
          surface: 'var(--prism-surface)',
          surfaceFocus: 'var(--prism-surface-focus)',
          glass: 'var(--prism-glass)',
          border: 'var(--prism-border)',
          text: 'var(--prism-text)',
          muted: 'var(--prism-text-muted)',
          accent: 'var(--prism-accent)',
          live: 'var(--prism-live)',
        },
      },
      spacing: {
        'safe-x': 'var(--prism-safe-x)',
        'safe-y': 'var(--prism-safe-y)',
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Display"',
          '"Inter"',
          '"Segoe UI"',
          'Roboto',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
};
