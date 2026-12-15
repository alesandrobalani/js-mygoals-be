# Plano — 08-transfer-transaction

Registro do que foi implementado e das mudanças em relação ao `01-prompt.txt`. Atualizado em 2026-12-15.

## Contrato HTTP

```
POST /transactions/transfer        (JWT, role USER)
Body: {
  debitAccountId: string,      // origem: recebe a despesa
  creditAccountId: string,     // destino: recebe a receita
  categoryId: string,          // categoria com isTransfer = true
  transactionItemId: string,
  transactionDate: Date,
  amount: number (>= 0.01),
  description?: string,
  dueDate?: Date,              // padrão: transactionDate
  settled?: boolean            // padrão: true
}

201 { debit: Transaction, credit: Transaction }   // ambos com o mesmo transferId
400 validação, origem = destino, categoria sem isTransfer, categoria/conta/item inexistente
500 erro inesperado; nenhum lançamento é gravado
```

## Mudanças em relação ao prompt original

1. **`dueDate` e `settled` deixaram de ser obrigatórios.** O prompt pedia todos os campos obrigatórios; na prática o
   vencimento de uma transferência é a própria data e ela nasce efetivada, então viraram opcionais com esses padrões.
   O frontend não envia `dueDate`.
2. **`description` opcional**, gravada nos dois lançamentos.
3. **Origem igual ao destino ⇒ 400** (não estava no prompt).
4. **Vínculo do par por `transferId`** (uuid, mesmo valor nos dois lançamentos; nulo nos demais):
   - `DELETE /transactions/:id` em qualquer lado remove o par (`deleteByTransferId`, um único DELETE).
   - `PUT /transactions/:id` em lançamento de transferência ⇒ 400 (exclua e crie de novo).

## Componentes

- Migration `1704153600013-AddTransferIdToTransaction`: coluna `transferId uuid NULL` + índice.
- Migration `1704153600014-SeedTransferCategory`: cria a categoria "Transferência" (`isTransfer = true`) se não houver nenhuma.
- `Transaction` (domínio) e `TransactionEntity` (TypeORM): campo `transferId`.
- `TransactionRepository.createPair` (transação de banco, tudo ou nada) e `deleteByTransferId`.
- Use cases: `CreateTransferTransactionUseCase`, `DeleteTransactionUseCase`, `UpdateTransactionUseCase`.
- Mapeamento entity ↔ domínio centralizado em `toEntity` / `toDomain` no repositório PostgreSQL.

## Testes

- Unitários (`create-transfer-transaction.usecase.spec.ts`): par ligado pelo mesmo `transferId`, padrões e valores informados
  de `dueDate`/`settled`, origem = destino, categoria não-transferência, conta/item inexistentes, atomicidade, exclusão do par.
- Integração (`transactions.integration.spec.ts`): `POST /transactions/transfer` (happy e bad flows), exclusão do par,
  `PUT` em transferência ⇒ 400.

## Limitações conhecidas

- Transferências gravadas **antes** da migration `...013` ficam com `transferId` nulo: podem ser editadas e a exclusão remove
  só um lado. Se houver dados antigos, é preciso uma migration de backfill que ligue os pares.
