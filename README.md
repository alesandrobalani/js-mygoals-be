# js-mygoals-be
Um projeto utilizando IA para construção para acompanhar a vida financeira familiar, e buscar a continua evolução para a liberdade financeira.

## Sobre
API backend em NestJS com Clean Architecture para gerenciamento de transações financeiras familiares.

## Estrutura
- `src/domain` - entidades e contratos (repositories)
- `src/use-cases` - casos de uso da aplicação (accounts, categories, transactions, transaction-items, auth)
- `src/infrastructure` - implementações de persistência e infra
- `src/modules` - controllers e modules do Nest
- `src/auth` - estratégias JWT, guards e decorators de autenticação
- `src/dto` - objetos de transferência de dados e validações

## Rodando
1. `npm install`
2. `npm run start:dev`

API padrão: `http://localhost:3000`

## Testes
- Testes unitários: `npm test`
- Testes de integração: `npm run test:integration`

## Campos da Transação
- **description**: string (opcional)
- **amount**: number > 0 (obrigatório)
- **type**: 'income' | 'expense' (obrigatório)
- **categoryId**: string (obrigatório)
- **transactionItemId**: string (obrigatório)
- **transactionDate**: Date (obrigatório)
- **accountId**: string (obrigatório)
- **dueDate**: Date (opcional) - se informado, será usado como data da transação; se não informado, será igual à transactionDate

## Regras de Negócio
- Se `dueDate` for informado, `transactionDate` será definido como `dueDate`
- Se `dueDate` não for informado, será definido como `transactionDate`
- Itens de transação têm nomes únicos
- Não é possível remover um item de transação se houver transações associadas a ele

## Transferência entre Contas
- Endpoint: `POST /transactions/transfer`
- Obrigatórios: `debitAccountId` (origem), `creditAccountId` (destino), `categoryId`, `transactionItemId`, `transactionDate`, `amount`
- Opcionais: `description`, `dueDate` (padrão: `transactionDate`), `settled` (padrão: `true`)
- Origem e destino iguais retornam 400
- A categoria informada (`categoryId`) deve ter `isTransfer: true`; caso contrário, retorna 400
- Recursos não encontrados (categoria, contas, item) retornam 400
- Ao criar uma transferência são geradas duas transações, gravadas atomicamente (tudo ou nada): uma de **despesa** (`expense`) na conta debitada e uma de **receita** (`income`) na conta creditada
- As duas transações compartilham o mesmo `transferId` (retornado na resposta e nas listagens)
- `DELETE /transactions/:id` de qualquer um dos lados remove **as duas** transações
- Transações de transferência não podem ser editadas: `PUT /transactions/:id` retorna 400 (exclua e crie de novo)
- A migration `SeedTransferCategory` cria a categoria "Transferência" (`isTransfer: true`) se não houver nenhuma
- Transferências são excluídas dos sumários de receita/despesa

## Cópia de Lançamentos para Competências Futuras
- Endpoint: `POST /transactions/copy` (body: `transactionIds`, `targetMonths`, `dryRun?`)
- A competência de um lançamento é o mês do seu `dueDate`
- `transactionIds`: 1 a 500 UUIDs sem repetição; `targetMonths`: 1 a 24 meses `YYYY-MM` sem repetição; `dryRun`: boolean, padrão `false`
- Cada origem é copiada para cada mês de destino com `description`, `amount`, `type`, conta, categoria e item; `settled` sempre `false`
- `dueDate` mantém o dia no mês de destino (ou o último dia do mês, ex.: 31/01 → 28/02); `transactionDate` é deslocada pelo mesmo número de meses, com o mesmo ajuste
- Duplicados (mesmos conta, categoria, item, tipo, valor, descrição e `dueDate` calculado — no banco ou no próprio lote) são pulados e listados em `skipped`
- Ids inexistentes → `404` com `notFoundIds`; transferências (`category.isTransfer`) → `400` com `transferIds`. Nesses casos nada é criado
- `dryRun: true` não grava nada (prévia); `dryRun: false` grava tudo em uma única transação de banco (tudo ou nada)
- Resposta `200`: `{ dryRun, created: [{ sourceId, targetMonth, description, amount, type, dueDate, transactionDate }], skipped: [{ sourceId, targetMonth, dueDate, reason: "duplicate" }] }` (datas em `YYYY-MM-DD`)

## Autenticação e Autorização

A API utiliza JWT (JSON Web Tokens) com refresh token rotation e controle de acesso baseado em papéis (RBAC).

### Papéis de usuário

| Papel | Descrição |
|-------|-----------|
| `admin` | Administrador — pode criar novos usuários e acessar todos os recursos |
| `user` | Usuário comum — pode acessar os recursos financeiros (transações, contas, categorias, itens) |

### Usuário admin padrão (seed)
- **Email:** `admin@mygoals.com`
- **Senha:** `Admin@12345`
- ⚠️ Troque a senha após o primeiro login em produção.

### Fluxo
1. `POST /auth/login` (público) → obtém `accessToken` (JWT com `role`, 15 min) e `refreshToken` (UUID, 7 dias)
2. Use o `accessToken` no header `Authorization: Bearer` para acessar endpoints protegidos
3. Quando o `accessToken` expirar, use `POST /auth/refresh` para obter novos tokens
4. Cada refresh token é de uso único (rotation)

### Segurança
- Senhas armazenadas com bcrypt (12 salt rounds)
- Role do usuário embutida no JWT — verificada a cada requisição
- Guards JWT e RBAC globais aplicados a todas as rotas
- Refresh tokens armazenados no banco e invalidados após uso

### Variáveis de ambiente obrigatórias
- `JWT_SECRET` — segredo para assinar os JWTs (**obrigatório em produção**)

## Endpoints

### Auth (públicos — sem token)
- `POST /auth/login` - autentica e retorna tokens (body: email, password)
- `POST /auth/refresh` - renova tokens (body: refreshToken)

### Auth (somente `admin`)
- `POST /auth/register` - cria novo usuário (body: email, password, name, role?)

### Auth (qualquer usuário autenticado)
- `POST /auth/logout` - revoga refresh token (body: refreshToken)
- `GET /auth/me` - retorna dados do usuário autenticado (`id`, `email`, `name`, `role`, `updatedAt`)

### Recursos financeiros (roles `user` e `admin`)
- POST `/transactions` - cria transação (body: description?, amount, type, categoryId, transactionItemId, transactionDate, accountId, dueDate?)
- POST `/transactions/transfer` - cria transferência entre contas, gerando uma transação de débito e uma de crédito (body: debitAccountId, creditAccountId, categoryId, transactionItemId, transactionDate, amount; opcionais: description, dueDate, settled)
- POST `/transactions/copy` - copia lançamentos para competências futuras, com prévia via `dryRun` (body: transactionIds, targetMonths, dryRun?)
- DELETE `/transactions/:id` - remove uma transação (204 No Content; 404 se não encontrada)
- GET `/transactions/strategic-view` - retorna lista de transações do período com nomes resolvidos (query: startDate, endDate)

#### Visão Estratégica (`GET /transactions/strategic-view`)

Retorna todas as transações do período informado com os dados de referência resolvidos por nome:

| Campo | Tipo | Descrição |
|-------|------|-----------|
| `id` | string (UUID) | Identificador da transação |
| `description` | string? | Descrição da transação |
| `amount` | number | Valor da transação |
| `type` | `income` \| `expense` | Tipo da transação |
| `categoryName` | string | Nome da categoria |
| `itemName` | string | Nome do item de transação |
| `accountName` | string | Nome da conta |
| `transactionDate` | date | Data da transação |
| `dueDate` | date | Data de vencimento |
| `settled` | boolean | Se foi efetivada |

Query params obrigatórios: `startDate` e `endDate` (formato `YYYY-MM-DD`). Ordenado por `dueDate DESC`.
- POST `/categories` - cria categoria (body: name, description?)
- GET `/categories` - lista categorias
- POST `/accounts` - cria conta (body: name, description?)
- GET `/accounts` - lista contas
- POST `/transaction-items` - cria item de transação (body: name, description?)
- GET `/transaction-items` - lista itens de transação
- GET `/transaction-items/:id` - obtém item de transação por ID
- PUT `/transaction-items/:id` - atualiza item de transação (body: name?, description?)
- DELETE `/transaction-items/:id` - remove item de transação

## Exemplos de cURL

Veja [CURL_EXAMPLES.md](CURL_EXAMPLES.md) para exemplos completos de requisições de autenticação, transações, contas, categorias e itens de transação.

## Otimizações de Performance
- **Particionamento**: Tabela `transactions` particionada por ano usando `dueDate` para melhor performance em consultas históricas
- **Índices**:
  - `idx_transactions_transaction_item_id` - consultas por item de transação
  - `idx_transactions_account_id` - consultas por conta
  - `idx_transactions_category_id` - consultas por categoria
  - `idx_transactions_due_date_type` - consultas compostas por data de vencimento e tipo

## Docker (desenvolvimento)
1. `docker compose up --build`
2. A API sobe em `http://localhost:3000`

### PostgreSQL via Docker
- `DB_MODE=postgres`
- `DB_HOST=postgres`
- `DB_PORT=5432`
- `DB_USERNAME=postgres`
- `DB_PASSWORD=password`
- `DB_DATABASE=js_mygoals_be`
- `JWT_SECRET=<segredo-forte-aqui>` (**obrigatório em produção**)

## Migrations
- Migrations executam automaticamente na inicialização quando `DB_MODE=postgres`
- Primeira migração: `1704153600000-CreateTransactionTable.ts`
  - Cria tabela `transactions` com todas as colunas
  - Enums para `type` (income/expense) e `category`
- Segunda migração: `1704153600001-CreateAccountTable.ts`
  - Cria tabela `accounts`
- Terceira migração: `1704153600002-CreateCategoryTable.ts`
  - Cria tabela `categories`
- Quarta migração: `1704153600003-SeedDefaultCategories.ts`
  - Insere categorias padrão
- Quinta migração: `1704153600004-CreateTransactionItemTable.ts`
  - Cria tabela `transaction_items`
  - Adiciona coluna `transactionItemId` à tabela `transactions`
- Sexta migração: `1704153600005-OptimizeTransactionTable.ts`
  - Converte tabela `transactions` para particionada por ano (usando `dueDate`)
  - Cria índices de consulta por `transactionItemId`, `accountId`, `categoryId` e composto `(dueDate, type)`
- Sétima migração: `1704153600006-MakeTransactionDescriptionOptional.ts`
  - Torna o campo `description` da tabela `transactions` opcional (nullable)
- Oitava migração: `1704153600007-CreateUserTable.ts`
  - Cria tabela `users` (id UUID, email único, passwordHash, name)
  - Índice em `email` para performance no login
- Nona migração: `1704153600008-CreateRefreshTokenTable.ts`
  - Cria tabela `refresh_tokens` (id UUID, token único, userId FK, expiresAt, revokedAt)
  - Índices em `token` e `userId`
  - Cascade delete ao remover usuário
- Para reverter manualmente (dev):
  ```bash
  npx typeorm migration:revert -d dist/database/database.config.js
  ```
