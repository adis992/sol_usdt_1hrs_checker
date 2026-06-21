import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#05070d',
        panel: 'rgba(18, 22, 33, 0.55)',
        border: 'rgba(120, 140, 180, 0.18)',
        bull: '#00e599',
        bear: '#ff3b6b',
        neutral: '#8aa0b8',
        accent: '#4eb1ff',
        gold: '#ffd05b',
      },
      boxShadow: {
        glow: '0 0 30px rgba(78,177,255,0.25)',
      },
      backgroundImage: {
        grid: 'radial-gradient(circle at 50% 50%, rgba(78,177,255,0.07), transparent 60%)',
      },
    },
  },
  plugins: [],
};
export default config;
