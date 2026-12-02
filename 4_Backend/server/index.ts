import { createApp } from './app';
import { createServer as createHttps } from 'node:https';
import { existsSync, readFileSync } from 'node:fs';
import { exec } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PORT = Number(process.env.PORT ?? 3001);
const production = process.env.NODE_ENV === 'production';
const app = createApp({
  // site: ./site (pacote executável) ou ../dist-api (código-fonte, depois de npm run build:api)
  staticDir: process.env.QF_STATIC_DIR ?? [new URL('./site', import.meta.url), new URL('../dist-api', import.meta.url)].map((u) => fileURLToPath(u)).find((d) => existsSync(d)) ?? fileURLToPath(new URL('../dist-api', import.meta.url)),
  corsOrigins: (process.env.QF_CORS_ORIGIN ?? '').split(',').map((s) => s.trim()).filter(Boolean),
  // Sem serviço de e-mail, o link de recuperação de senha volta na resposta (somente fora de produção).
  demoResetToken: !production,
});

const { TLS_CERT, TLS_KEY } = process.env;
if (TLS_CERT && TLS_KEY) {
  createHttps({ cert: readFileSync(TLS_CERT), key: readFileSync(TLS_KEY) }, app).listen(PORT, () => console.log(`QueroFree API em https://localhost:${PORT}`));
} else {
  app.listen(PORT, () => {
    console.log(`QueroFree API em http://localhost:${PORT}${production ? ' (sem HTTPS: coloque atrás de um proxy HTTPS)' : ''}`);
    if (process.env.QF_OPEN === '1') { // abre o navegador (usado pelo INICIAR)
      const url = `http://localhost:${PORT}`;
      exec(process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`, () => {});
    }
  });
}
