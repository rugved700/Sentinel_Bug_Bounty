/** @type {import('tailwindcss').Config} */
const config = {
  content: [
    './src/**/*.{ts,tsx}',
    '../../packages/ui/src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        canvas: 'rgb(var(--base) / <alpha-value>)',
        background: 'rgb(var(--background) / <alpha-value>)',
        surface: 'rgb(var(--surface) / <alpha-value>)',
        foreground: 'rgb(var(--foreground) / <alpha-value>)',
        muted: 'rgb(var(--muted) / <alpha-value>)',
        border: 'rgb(var(--border) / <alpha-value>)',
        accent: 'rgb(var(--accent) / <alpha-value>)',
        'accent-hover': 'rgb(var(--accent-hover) / <alpha-value>)',
        'accent-soft': 'rgb(var(--accent-soft) / <alpha-value>)',
        link: 'rgb(var(--link) / <alpha-value>)',
        'link-hover': 'rgb(var(--link-hover) / <alpha-value>)',
        'warn-text': 'rgb(var(--warn-text) / <alpha-value>)',
        'blob-blue': 'rgb(var(--blob-blue) / <alpha-value>)',
        'blob-teal': 'rgb(var(--blob-teal) / <alpha-value>)',
        'blob-lavender': 'rgb(var(--blob-lavender) / <alpha-value>)',
        'blob-sky': 'rgb(var(--blob-sky) / <alpha-value>)',
      },
      backgroundImage: {
        'brand-gradient': 'var(--brand-gradient)',
      },
      boxShadow: {
        glass: 'var(--shadow-glass)',
        card: 'var(--shadow-card)',
        'accent-hover': 'var(--shadow-accent-hover)',
        drawer: 'var(--shadow-drawer)',
      },
      fontFamily: {
        display: [
          'var(--font-display)',
          'var(--font-sans)',
          'ui-sans-serif',
          'system-ui',
          'sans-serif',
        ],
        sans: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;
