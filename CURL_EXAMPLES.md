# Exemplos de cURL

Exemplos de requisições para testar a API localmente em `http://localhost:3000`.

## Autenticação

### Login como admin (primeiro acesso)
```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@mygoals.com",
    "password": "Admin@12345"
  }'
```

### Registrar um novo usuário (somente admin)
```bash
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token-do-admin>" \
  -d '{
    "name": "João Silva",
    "email": "joao@email.com",
    "password": "senha1234",
    "role": "user"
  }'
```

### Login
```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "joao@email.com",
    "password": "senha1234"
  }'
```
Resposta: `{ "user": {...}, "accessToken": "...", "refreshToken": "..." }`

### Renovar tokens (refresh)
```bash
curl -X POST http://localhost:3000/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{
    "refreshToken": "<seu-refresh-token>"
  }'
```

### Logout
```bash
curl -X POST http://localhost:3000/auth/logout \
  -H "Authorization: Bearer <seu-access-token>" \
  -H "Content-Type: application/json" \
  -d '{
    "refreshToken": "<seu-refresh-token>"
  }'
```

### Obter usuário autenticado
```bash
curl -X GET http://localhost:3000/auth/me \
  -H "Authorization: Bearer <seu-access-token>"
```

## Transações

### Criar uma transação de receita
```bash
curl -X POST http://localhost:3000/transactions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <seu-access-token>" \
  -d '{
    "description": "Salário mensal",
    "amount": 5000.00,
    "type": "income",
    "categoryId": "9",
    "transactionItemId": "1",
    "transactionDate": "2024-01-15",
    "accountId": "1",
    "dueDate": "2024-01-15"
  }'
```

### Criar uma transação de despesa
```bash
curl -X POST http://localhost:3000/transactions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <seu-access-token>" \
  -d '{
    "amount": 150.50,
    "type": "expense",
    "categoryId": "2",
    "transactionItemId": "2",
    "transactionDate": "2024-01-10",
    "accountId": "1"
  }'
```

### Criar transação com data de vencimento diferente
```bash
curl -X POST http://localhost:3000/transactions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <seu-access-token>" \
  -d '{
    "description": "Cartão de crédito",
    "amount": 200.00,
    "type": "expense",
    "categoryId": "1",
    "transactionItemId": "3",
    "transactionDate": "2024-01-01",
    "accountId": "2",
    "dueDate": "2024-01-15"
  }'
```

### Criar uma transferência entre contas
```bash
curl -X POST http://localhost:3000/transactions/transfer \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <seu-access-token>" \
  -d '{
    "debitAccountId": "<id-da-conta-origem>",
    "creditAccountId": "<id-da-conta-destino>",
    "categoryId": "<id-de-categoria-com-isTransfer-true>",
    "transactionItemId": "<id-do-item>",
    "description": "Reserva de emergência",
    "transactionDate": "2024-06-01",
    "amount": 1000.00
  }'
```
Retorna `201 Created` com `{ "debit": {...}, "credit": {...} }`.
Regras:
- `description`, `dueDate` (padrão: `transactionDate`) e `settled` (padrão: `true`) são opcionais
- A categoria deve ter `isTransfer: true` (retorna 400 caso contrário)
- Contas, categoria ou item inexistentes retornam 400; origem igual ao destino também
- As duas transações recebem o mesmo `transferId` e são gravadas atomicamente
- Excluir qualquer um dos lados (`DELETE /transactions/:id`) remove o par; editar (`PUT`) retorna 400

### Copiar lançamentos para competências futuras
Prévia (nada é gravado):
```bash
curl -X POST http://localhost:3000/transactions/copy   -H "Content-Type: application/json"   -H "Authorization: Bearer <seu-access-token>"   -d '{
    "transactionIds": ["<id-da-transacao-1>", "<id-da-transacao-2>"],
    "targetMonths": ["2026-11", "2026-12", "2027-01"],
    "dryRun": true
  }'
```
Para gravar, envie `"dryRun": false` (ou omita o campo). Retorna `200 OK`:
```json
{
  "dryRun": true,
  "created": [
    {
      "sourceId": "<id-da-transacao-1>",
      "targetMonth": "2026-11",
      "description": "Aluguel",
      "amount": 1200,
      "type": "expense",
      "dueDate": "2026-11-30",
      "transactionDate": "2026-11-25"
    }
  ],
  "skipped": [
    { "sourceId": "<id-da-transacao-2>", "targetMonth": "2026-12", "dueDate": "2026-12-10", "reason": "duplicate" }
  ]
}
```
Regras:
- `transactionIds`: 1 a 500 UUIDs sem repetição; `targetMonths`: 1 a 24 valores `YYYY-MM` sem repetição
- Cópias nascem com `settled: false`; o dia do vencimento é mantido ou ajustado para o último dia do mês
- Duplicados são pulados e listados em `skipped`
- Ids inexistentes retornam `404` com `notFoundIds`; transferências retornam `400` com `transferIds` (nada é criado)
- Com `dryRun: false` a gravação é tudo ou nada

### Remover uma transação
```bash
curl -X DELETE http://localhost:3000/transactions/<id-da-transacao> \
  -H "Authorization: Bearer <seu-access-token>"
```
Retorna `204 No Content` em caso de sucesso ou `404 Not Found` se a transação não existir.

### Visão estratégica de transações por período
```bash
curl -X GET "http://localhost:3000/transactions/strategic-view?startDate=2024-01-01&endDate=2024-12-31" \
  -H "Authorization: Bearer <seu-access-token>"
```
Retorna array com todas as transações do período, com nomes resolvidos:
```json
[
  {
    "id": "uuid",
    "description": "Aluguel",
    "amount": 1200.00,
    "type": "expense",
    "categoryName": "Habitação",
    "itemName": "Aluguel mensal",
    "accountName": "Conta Corrente",
    "transactionDate": "2024-01-10",
    "dueDate": "2024-01-15",
    "settled": true
  }
]
```
Parâmetros obrigatórios: `startDate` e `endDate` (formato `YYYY-MM-DD`). Resultados ordenados por `dueDate DESC`.

## Categorias

### Listar todas as categorias
```bash
curl -X GET http://localhost:3000/categories \
  -H "Authorization: Bearer <seu-access-token>"
```

### Criar uma nova categoria
```bash
curl -X POST http://localhost:3000/categories \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <seu-access-token>" \
  -d '{
    "name": "Investimentos",
    "description": "Aplicações financeiras e investimentos"
  }'
```

### Criar uma categoria de transferência
```bash
curl -X POST http://localhost:3000/categories \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <seu-access-token>" \
  -d '{
    "name": "Transferência",
    "description": "Transferência de valores entre contas",
    "isTransfer": true
  }'
```

## Contas

### Listar todas as contas
```bash
curl -X GET http://localhost:3000/accounts \
  -H "Authorization: Bearer <seu-access-token>"
```

### Criar uma nova conta
```bash
curl -X POST http://localhost:3000/accounts \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <seu-access-token>" \
  -d '{
    "name": "Conta Corrente",
    "description": "Conta corrente do banco principal"
  }'
```

## Itens de Transação

### Listar todos os itens de transação
```bash
curl -X GET http://localhost:3000/transaction-items \
  -H "Authorization: Bearer <seu-access-token>"
```

### Criar um novo item de transação
```bash
curl -X POST http://localhost:3000/transaction-items \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <seu-access-token>" \
  -d '{
    "name": "Salário",
    "description": "Renda mensal do trabalho"
  }'
```

### Atualizar um item de transação
```bash
curl -X PUT http://localhost:3000/transaction-items/1 \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <seu-access-token>" \
  -d '{
    "name": "Salário Atualizado",
    "description": "Renda mensal atualizada"
  }'
```

### Remover um item de transação
```bash
curl -X DELETE http://localhost:3000/transaction-items/1 \
  -H "Authorization: Bearer <seu-access-token>"
```
