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
        'blob-mint': 'rgb(var(--blob-mint) / <alpha-value>)',
        'blob-lilac': 'rgb(var(--blob-lilac) / <alpha-value>)',
        'blob-sand': 'rgb(var(--blob-sand) / <alpha-value>)',
      },
      fontFamily: {
        display: [
          'var(--font-manrope)',
          'var(--font-inter)',
          'ui-sans-serif',
          'system-ui',
          'sans-serif',
        ],
        sans: ['var(--font-inter)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['var(--font-jetbrains-mono)', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;
