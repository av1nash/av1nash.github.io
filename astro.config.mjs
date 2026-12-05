import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://av1nash.github.io',
  vite: {
    plugins: [tailwindcss()],
  },
});
