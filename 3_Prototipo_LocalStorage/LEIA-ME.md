# QueroFree — Protótipo (localStorage)

Versão do QueroFree **sem servidor**: todos os dados ficam no `localStorage` do navegador. É a versão para demonstração rápida.

## Executar sem instalar nada
**Dê dois cliques em `QueroFree_Prototipo.html`** (arquivo único, funciona offline). Não abra o `index.html` de dentro de `codigo-fonte`: ele é só a entrada do código e precisa de build.

## Executar o código (pasta `codigo-fonte`)
```bash
cd codigo-fonte
npm install
npm run dev        # desenvolvimento
npm test           # testes das regras de negócio
npm run build      # gera dist/index.html (arquivo único, o mesmo do executável)
```

## Contas de demonstração
Na tela de login há 3 botões de acesso rápido:

| Perfil | E-mail | Senha |
|---|---|---|
| Administrador | admin@querofree.com | Admin@123 |
| Freelancer — Ana Souza | ana@demo.com | Demo@123 |
| Contratante — Sabor & Cia | sabor@demo.com | Demo@123 |

Outras contas de exemplo (senha `Demo@123`): bruno@, brilho@, logi@, helena@, padaria@ e diego@demo.com. Pagamentos por cartão e Pix são simulados; nenhum número completo de cartão é guardado.

## Estrutura
- `src/pages`, `src/components`, `src/layouts` — telas e interface (React + Tailwind)
- `src/services` — regras de negócio (vagas, negociação, contratos, taxas, plano, avaliações, denúncias)
- `src/data`, `src/types`, `src/utils` — dados de exemplo, tipos e utilitários
- `src/test` — testes (Vitest)

A versão com servidor e banco de dados está em `../4_Backend`.
