# QueroFree — Back-end e API (Node + Express + SQLite)

## Como executar (localhost)
Requisito: Node.js 22.13 ou superior (https://nodejs.org). Na pasta `4_Backend`:

```bash
npm install
npm run start        # gera o site com API e sobe tudo em http://localhost:3001
```

Abra http://localhost:3001 no navegador. Os dados ficam em `server/data/querofree.db` (apague o arquivo para voltar ao estado inicial). Para parar, use Ctrl+C. O protótipo sem servidor (abre com duplo clique) está em `../3_Prototipo_LocalStorage`.

Esta versão troca o armazenamento no navegador (localStorage) por um **servidor Node.js + banco SQLite** com **API REST**.
O site (React) fica na mesma pasta (`src`) e, nesta versão, conversa com o servidor.

## Arquitetura

```
Navegador (React)  ──HTTP/JSON──►  API REST (Express)  ──►  Regras de negócio (src/services)  ──►  SQLite
   cópia de leitura  ◄──/api/sync──   autenticação por token      as mesmas regras testadas           1 tabela por coleção
```

- **O servidor é a fonte de verdade.** Toda operação que altera dados (publicar vaga, candidatar-se, negociar, pagar taxa, concluir...) é uma chamada à API; o servidor valida o usuário, aplica as regras de negócio e grava no banco.
- **As regras de negócio são as mesmas do protótipo** (`src/services`), agora executadas no servidor. Os 35 testes de regras continuam passando.
- **O navegador não confia em si mesmo:** o usuário que age é sempre o do token (o servidor ignora qualquer ID de "ator" enviado pelo cliente).
- **Visão por usuário (`GET /api/sync`):** o servidor envia só o que o usuário pode ver (próprios contratos, negociações, cartões e notificações; dados de contato de terceiros só com relação direta, RN44/RN46; ADM vê tudo). Visitante recebe só o público. A cópia é atualizada a cada 4 s (chat e notificações em quase tempo real).

## Como executar

Requisitos: Node.js 22 ou superior.

```bash
npm install
npm run start        # gera o site com API e sobe tudo em http://localhost:3001
```

Outros comandos:

| Comando | Para quê |
|---|---|
| `npm run api` | só o servidor (porta 3001) |
| `npm run dev:api` | site em modo desenvolvimento (Vite) apontando para `/api` (use junto com `npm run api`; o Vite repassa `/api` ao servidor) |
| `npm test` | 35 testes de regras + 13 testes da API |
| `npm run typecheck` / `npm run typecheck:server` | verificação de tipos (site / servidor) |
| `npm run build` | versão local de arquivo único (sem servidor), igual à anterior |

Na versão com API a tela de login **não** tem acesso rápido: entre digitando e-mail e senha. Contas de demonstração já cadastradas no banco (senha `Demo@123`): `ana@demo.com` (freelancer) e `sabor@demo.com` (contratante); administrador `admin@querofree.com` / `Admin@123`. Há outras contas de apoio nos dados de exemplo (`bruno@`, `brilho@`, `logi@`, `helena@`, `padaria@`, `diego@demo.com`).

Variáveis de ambiente: `PORT` (3001), `QF_DB` (caminho do arquivo SQLite; padrão `server/data/querofree.db`), `QF_STATIC_DIR` (pasta do site), `QF_CORS_ORIGIN` (origens permitidas, se o site for servido de outro endereço), `NODE_ENV=production`, `TLS_CERT` e `TLS_KEY` (ativam HTTPS direto no Node).

## Banco de dados (SQLite)

Uma tabela por coleção (`users`, `freelancer_profiles`, `contractor_profiles`, `jobs`, `applications`, `negotiations`, `proposals`, `messages`, `contracts`, `cards`, `reviews`, `reports`, `notifications`, `reset_tokens`), cada uma com `id`, `pos` e `data` (JSON do registro), mais:

- `api_sessions`: sessões (só o **hash SHA-256 do token** é gravado, validade de 7 dias);
- `audit_log`: registro de cada chamada (data, usuário, rota, status, IP);
- `kv`: metadados;
- índices por e-mail do usuário, status de vaga e de contrato e usuário da notificação.

## Segurança implementada

- Senhas com **scrypt** (N=16384) e sal aleatório por usuário; o hash nunca sai do servidor.
- Token de sessão aleatório de 256 bits (`Authorization: Bearer`), revogado no logout, na troca de senha (demais sessões) e na exclusão da conta; contas bloqueadas/suspensas/removidas perdem o acesso.
- Controle de acesso por rota (público / logado / administrador) e por regra de negócio (ex.: só contratante publica vaga; só participante age no contrato; notificação só do dono).
- Limite de tentativas de login e de recuperação de senha (8 por 10 minutos por IP + e-mail → HTTP 429).
- Cabeçalhos de segurança, corpo limitado a 12 MB, erros internos sem detalhes para o cliente.
- Cartão: apenas bandeira e 4 últimos dígitos são gravados.

## Limitações conhecidas

- **HTTPS (RNF03):** o servidor aceita certificado (`TLS_CERT`/`TLS_KEY`) ou deve ficar atrás de um proxy HTTPS na hospedagem; na execução local usa HTTP.
- **Pagamentos:** Pix e cartão são **simulados** (não há gateway). Não existe envio real de e-mail; fora de produção o link de recuperação de senha volta na resposta da API.
- SQLite em um único processo (adequado ao porte do projeto); para vários servidores seria necessário um banco como PostgreSQL.
- Atualização por consulta a cada 4 s (não usa WebSocket).

## Rotas da API (por Sprint)

Todas as respostas são JSON. Sucesso: `{"data": ...}` (login/cadastro também devolvem `"token"`). Erro: `{"error": "mensagem", "fields": {...}}` com HTTP 400 (regra/validação), 401 (sem login), 403 (sem permissão), 429 (muitas tentativas). A lista também está em `GET /api/routes`. Rotas adicionais: `GET /api/health` e `GET /api/sync`.

### Sprint 1 – Cadastro, autenticação e perfis

| Método | Rota | Acesso | O que faz |
|---|---|---|---|
| POST | `/api/auth/register` | público | Cadastro de usuário (freelancer ou contratante PF) |
| POST | `/api/auth/register-contractor` | público | Cadastro de contratante com CPF/CNPJ e prova de existência |
| POST | `/api/auth/login` | público | Login; devolve o token de sessão |
| POST | `/api/auth/logout` | logado | Encerra a sessão (revoga o token) |
| POST | `/api/auth/password-reset` | público | Solicita a recuperação de senha |
| POST | `/api/auth/password-reset/validate` | público | Valida o link de recuperação |
| POST | `/api/auth/password-reset/confirm` | público | Define a nova senha |
| POST | `/api/account/change-password` | logado | Altera a senha |
| PATCH | `/api/account` | logado | Atualiza nome e telefone |
| POST | `/api/account/roles` | logado | Ativa o segundo perfil (freelancer/contratante) |
| POST | `/api/me/freelancer-profile` | logado | Cria o perfil de freelancer, se ainda não existir |
| POST | `/api/me/contractor-profile` | logado | Cria o perfil de contratante, se ainda não existir |
| PUT | `/api/me/freelancer-profile` | logado | Salva o currículo/perfil do freelancer |
| PUT | `/api/me/contractor-profile` | logado | Salva o perfil do contratante |
| POST | `/api/me/documents` | logado | Anexa documento ao perfil |
| DELETE | `/api/me/documents/:docId` | logado | Remove documento do perfil |

### Sprint 2 – Vagas e busca

| Método | Rota | Acesso | O que faz |
|---|---|---|---|
| POST | `/api/jobs` | logado | Publica uma vaga |
| PUT | `/api/jobs/:id` | logado | Edita uma vaga |
| POST | `/api/jobs/:id/status` | logado | Altera o status da vaga (publicar, encerrar, cancelar, excluir) |

### Sprint 3 – Candidaturas

| Método | Rota | Acesso | O que faz |
|---|---|---|---|
| POST | `/api/jobs/:jobId/applications` | logado | Candidata-se à vaga |
| POST | `/api/applications/:id/cancel` | logado | Cancela a candidatura |
| POST | `/api/applications/:id/accept` | logado | Aceita a candidatura |
| POST | `/api/applications/:id/reject` | logado | Recusa a candidatura |

### Sprint 4 – Negociação e contratação

| Método | Rota | Acesso | O que faz |
|---|---|---|---|
| POST | `/api/applications/:applicationId/negotiation` | logado | Inicia a negociação com a proposta inicial |
| POST | `/api/negotiations/:id/messages` | logado | Envia mensagem no chat da negociação |
| POST | `/api/negotiations/:id/proposals` | logado | Envia contraproposta |
| POST | `/api/negotiations/:id/proposals/:proposalId/accept` | logado | Aceita a proposta e gera o contrato |
| POST | `/api/negotiations/:id/proposals/:proposalId/refuse` | logado | Recusa a proposta |
| POST | `/api/negotiations/:id/close` | logado | Encerra a negociação |
| POST | `/api/contracts/:id/cancel` | logado | Cancela o contrato (com reembolso conforme a política) |

### Sprint 5 – Conclusão, avaliação e reputação

| Método | Rota | Acesso | O que faz |
|---|---|---|---|
| POST | `/api/contracts/:id/start` | logado | Inicia o serviço (exige taxas quitadas) |
| POST | `/api/contracts/:id/confirm-completion` | logado | Confirma a conclusão (as duas partes concluem o contrato) |
| POST | `/api/contracts/:id/reviews` | logado | Avalia a outra parte |

### Sprint 6 – Notificações, denúncias, administração e exclusão de conta

| Método | Rota | Acesso | O que faz |
|---|---|---|---|
| DELETE | `/api/account` | logado | Exclui a conta (exige a senha) |
| POST | `/api/notifications/:id/read` | logado | Marca a notificação como lida |
| POST | `/api/notifications/read-all` | logado | Marca todas como lidas |
| DELETE | `/api/notifications/:id` | logado | Remove a notificação |
| POST | `/api/reports` | logado | Registra uma denúncia |
| POST | `/api/reports/:id/status` | administrador | Analisa a denúncia (procedente/improcedente) |
| POST | `/api/reports/:id/action` | administrador | Aplica medida: suspender, bloquear ou remover conteúdo |
| POST | `/api/admin/users/:id/status` | administrador | Suspende, bloqueia ou reativa usuário |
| DELETE | `/api/admin/jobs/:id` | administrador | Remove vaga |
| DELETE | `/api/admin/reviews/:id` | administrador | Remove avaliação |

### Sprint 7 – Verificação de perfis

| Método | Rota | Acesso | O que faz |
|---|---|---|---|
| POST | `/api/account/verify-email` | logado | Marca o e-mail como verificado |
| POST | `/api/me/freelancer-verification` | logado | Envia a prova de existência do freelancer |
| POST | `/api/me/contractor-verification` | logado | Envia a prova de existência do contratante |
| POST | `/api/admin/users/:id/verification` | administrador | Aprova ou rejeita a verificação de perfil |

### Sprint 8 – Taxas, plano mensal, cartão e reembolso

| Método | Rota | Acesso | O que faz |
|---|---|---|---|
| POST | `/api/contracts/:id/fees/card` | logado | Paga a taxa da parte com cartão |
| POST | `/api/contracts/:id/fees/pix` | logado | Gera o Pix da taxa |
| POST | `/api/contracts/:id/fees/pix/confirm` | logado | Confirma o pagamento do Pix (simulado) |
| PUT | `/api/me/card` | logado | Cadastra o cartão (somente bandeira e 4 últimos dígitos) |
| DELETE | `/api/me/card` | logado | Remove o cartão |
| POST | `/api/me/plan` | logado | Assina o plano mensal do contratante |
| DELETE | `/api/me/plan` | logado | Cancela o plano (reembolso em até 7 dias) |

## Estrutura das pastas
- `server/` — servidor: `app.ts` (rotas Express), `auth.ts` (senha, token, limite de tentativas), `snapshot.ts` (visão por usuário), `shim.ts`/`bootstrap.ts` (armazenamento SQLite), `index.ts` (inicialização)
- `src/shared/routes.ts` — tabela única das 54 rotas (usada pelo servidor e pelo site)
- `src/services` — regras de negócio (executam no servidor); `src/services/client.ts` e `remote.ts` — cliente da API
- `src/pages`, `src/components`, `src/layouts` — interface (React + Tailwind)
- `src/test` — 35 testes de regras e 13 testes da API
