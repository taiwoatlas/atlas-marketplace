import type { Config } from 'tailwindcss'
export default {
  content: ['./app/**/*.{ts,tsx}'],
  theme: { extend: {
    colors: { primary: '#0a5a24', dark: '#052e16', leaf: '#2e8b4a', gold: '#c8921d', paper: '#f6f6f1', line: '#e2e3da' },
    fontFamily: { head: ['var(--font-outfit)', 'sans-serif'], body: ['var(--font-open)', 'sans-serif'], label: ['var(--font-montserrat)', 'sans-serif'] },
  } },
} satisfies Config
