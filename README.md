# QueroFree

**Plataforma web que conecta freelancers a contratantes.** Motoboys, entregadores e outros profissionais autônomos encontram vagas, se candidatam, negociam e fecham contratos com restaurantes, comércios e empresas, tudo em um só lugar.

Projeto acadêmico do curso de **Ciência da Computação da Universidade São Judas Tadeu (USJT)**, 2026.

![Página inicial](2_Visual/Mockups/capturas/desktop-home.jpg)

## Funcionalidades

- **Freelancer:** perfil profissional e currículo, busca de vagas, candidaturas, negociação, contratos e avaliações.
- **Contratante:** publicação de vagas, gestão de candidatos, propostas, contratos e plano mensal.
- **Administrador:** verificação de perfis, denúncias, gestão de usuários e relatórios.
- Taxa de serviço de 5% para cada parte, com isenção nos 3 primeiros contratos do freelancer (pagamentos simulados).
- Notificações e chat de negociação em quase tempo real.
- Layout responsivo (desktop, tablet e celular).

## Tecnologias

| Camada | Tecnologias |
|---|---|
| Front-end | React 18, TypeScript, Tailwind CSS, React Router, Vite |
| Back-end | Node.js, Express, API REST |
| Banco de dados | SQLite |
| Segurança | Senhas com scrypt, token de sessão, controle de acesso por perfil, limite de tentativas de login |
| Testes | Vitest (35 testes de regras de negócio + 13 testes da API) |

## Como executar

**Protótipo sem servidor (mais rápido):** abra `3_Prototipo_LocalStorage/QueroFree_Prototipo.html` no navegador. Os dados ficam no próprio navegador.

**Versão completa com back-end** (requer Node.js 22 ou superior):

```bash
cd 4_Backend
npm install
npm run start   # abre em http://localhost:3001
npm test        # roda os testes
```

Contas de demonstração (dados fictícios):

| Perfil | E-mail | Senha |
|---|---|---|
| Administrador | admin@querofree.com | Admin@123 |
| Freelancer | ana@demo.com | Demo@123 |
| Contratante | sabor@demo.com | Demo@123 |

## Telas

| Painel do freelancer | Vagas | Painel do administrador |
|---|---|---|
| ![](2_Visual/Mockups/capturas/desktop-f-painel.jpg) | ![](2_Visual/Mockups/capturas/desktop-vagas.jpg) | ![](2_Visual/Mockups/capturas/desktop-a-painel.jpg) |

| Contrato | Negociação | Celular |
|---|---|---|
| ![](2_Visual/Mockups/capturas/desktop-f-contrato.jpg) | ![](2_Visual/Mockups/capturas/desktop-f-sala.jpg) | ![](2_Visual/Mockups/capturas/mobile-home.jpg) |

## Estrutura do repositório

```
1_Documentacao/Diagramas/  diagramas UML (casos de uso, classes e sequência)
2_Visual/                  wireframes, mockups, capturas de tela e mapa de navegação
3_Prototipo_LocalStorage/  protótipo sem servidor (arquivo único) e seu código-fonte
4_Backend/                 versão completa: React + API REST (Express) + SQLite
```

Detalhes da API, do banco e da segurança estão em [`4_Backend/README.md`](4_Backend/README.md).

## Equipe

Breno Ferreira Bueno, Carlos Vinicius dos Santos, Erick Soares Pereira, Felipe Nunes Bastos Figueredo, Gabriel de Oliveira Sousa, Matheus Felix Galdino da Silva e Wellington Jose de Paula Santos.

Orientador: Prof. Luiz Felipe Zanin Garcia.
