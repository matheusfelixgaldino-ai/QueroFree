import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Build em arquivo único (HTML com JS/CSS/fontes embutidos): abre direto por duplo clique, via file://.
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  base: './',
  // Desenvolvimento da versão com API: repassa /api ao servidor (npm run api).
  server: { proxy: { '/api': 'http://localhost:3001' } },
});
