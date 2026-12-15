import { BadRequestException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { randomUUID } from 'crypto';
import { createTestDataSource, createTestRepositories, seedTestCategories } from '../../test-utils/test-datasource';
import { TransactionEntity } from '../../infrastructure/persistence/postgresql/transaction.entity';
import { AccountEntity } from '../../infrastructure/persistence/postgresql/account.entity';
import { TransactionItemEntity } from '../../infrastructure/persistence/postgresql/transaction-item.entity';
import { TransactionItem } from '../../domain/entities/transaction-item.entity';
import { TransactionType } from '../../dto/create-transaction.dto';
import { CreateTransferTransactionUseCase } from './create-transfer-transaction.usecase';
import { DeleteTransactionUseCase } from './delete-transaction.usecase';

describe('CreateTransferTransactionUseCase', () => {
  let dataSource: DataSource;
  let repos: ReturnType<typeof createTestRepositories>;

  beforeAll(async () => {
    dataSource = await createTestDataSource();
    repos = createTestRepositories(dataSource);
    await seedTestCategories(dataSource);
  });

  afterAll(async () => { await dataSource.destroy(); });

  beforeEach(async () => {
    await dataSource.getRepository(TransactionEntity).clear();
    await dataSource.getRepository(AccountEntity).clear();
    await dataSource.getRepository(TransactionItemEntity).clear();
  });

  afterEach(() => { jest.restoreAllMocks(); });

  const makeUseCase = () => new CreateTransferTransactionUseCase(
    repos.transactionRepository,
    repos.categoryRepository,
    repos.accountRepository,
    repos.transactionItemRepository,
  );

  const setup = async () => {
    const source = await repos.accountRepository.create({ id: randomUUID(), name: 'Corrente', description: undefined, updatedAt: new Date() });
    const destination = await repos.accountRepository.create({ id: randomUUID(), name: 'Poupança', description: undefined, updatedAt: new Date() });
    const item = await repos.transactionItemRepository.create(new TransactionItem(randomUUID(), 'Reserva', undefined, new Date()));
    return { source, destination, item };
  };

  const countTransactions = () => dataSource.getRepository(TransactionEntity).count();

  it('cria despesa na origem e receita no destino, ligadas pelo mesmo transferId', async () => {
    const { source, destination, item } = await setup();

    const result = await makeUseCase().execute({
      debitAccountId: source.id,
      creditAccountId: destination.id,
      categoryId: '12',
      transactionItemId: item.id,
      description: '  Reserva de emergência  ',
      transactionDate: new Date('2024-06-10'),
      amount: 250.5,
    });

    expect(result.debit).toMatchObject({ type: TransactionType.EXPENSE, settled: true, description: 'Reserva de emergência' });
    expect(result.debit.account.id).toBe(source.id);
    expect(Number(result.debit.amount)).toBe(250.5);
    expect(result.credit).toMatchObject({ type: TransactionType.INCOME, settled: true });
    expect(result.credit.account.id).toBe(destination.id);
    expect(result.debit.transferId).toBeDefined();
    expect(result.debit.transferId).toBe(result.credit.transferId);
    // Sem dueDate, vence na própria data do lançamento.
    expect(String(result.debit.dueDate)).toBe(String(result.debit.transactionDate));
    expect(await countTransactions()).toBe(2);
  });

  it('respeita dueDate e settled informados', async () => {
    const { source, destination, item } = await setup();

    const result = await makeUseCase().execute({
      debitAccountId: source.id,
      creditAccountId: destination.id,
      categoryId: '12',
      transactionItemId: item.id,
      transactionDate: new Date('2024-06-10'),
      dueDate: new Date('2024-06-15'),
      amount: 10,
      settled: false,
    });

    expect(result.debit.settled).toBe(false);
    expect(result.credit.settled).toBe(false);
    expect(String(result.credit.dueDate)).not.toBe(String(result.credit.transactionDate));
  });

  it('rejeita origem igual ao destino sem gravar nada', async () => {
    const { source, item } = await setup();

    await expect(makeUseCase().execute({
      debitAccountId: source.id,
      creditAccountId: source.id,
      categoryId: '12',
      transactionItemId: item.id,
      transactionDate: new Date('2024-06-10'),
      amount: 10,
    })).rejects.toThrow(BadRequestException);
    expect(await countTransactions()).toBe(0);
  });

  it('rejeita categoria que não é de transferência', async () => {
    const { source, destination, item } = await setup();

    await expect(makeUseCase().execute({
      debitAccountId: source.id,
      creditAccountId: destination.id,
      categoryId: '1',
      transactionItemId: item.id,
      transactionDate: new Date('2024-06-10'),
      amount: 10,
    })).rejects.toThrow('is not a transfer category');
  });

  it('rejeita conta de destino ou item inexistentes', async () => {
    const { source, destination, item } = await setup();
    const base = { categoryId: '12', transactionDate: new Date('2024-06-10'), amount: 10 };

    await expect(makeUseCase().execute({ ...base, debitAccountId: source.id, creditAccountId: randomUUID(), transactionItemId: item.id }))
      .rejects.toThrow(BadRequestException);
    await expect(makeUseCase().execute({ ...base, debitAccountId: source.id, creditAccountId: destination.id, transactionItemId: randomUUID() }))
      .rejects.toThrow(BadRequestException);
    expect(await countTransactions()).toBe(0);
  });

  it('é atômica: se o segundo lançamento falhar, o primeiro não fica gravado', async () => {
    const { source, destination, item } = await setup();
    const manager = dataSource.getRepository(TransactionEntity).manager;
    const realTransaction = manager.transaction.bind(manager) as (run: (m: EntityManager) => Promise<unknown>) => Promise<unknown>;

    // Dentro da transação de banco, a gravação do segundo lançamento (crédito) falha.
    jest.spyOn(manager, 'transaction').mockImplementationOnce(((run: (m: EntityManager) => Promise<unknown>) =>
      realTransaction(async (txManager) => {
        const realSave = txManager.save.bind(txManager) as (...args: unknown[]) => Promise<unknown>;
        let calls = 0;
        jest.spyOn(txManager, 'save').mockImplementation(((...args: unknown[]) => {
          calls += 1;
          if (calls === 2) return Promise.reject(new Error('falha simulada'));
          return realSave(...args);
        }) as never);
        return run(txManager);
      })) as never);

    await expect(makeUseCase().execute({
      debitAccountId: source.id,
      creditAccountId: destination.id,
      categoryId: '12',
      transactionItemId: item.id,
      transactionDate: new Date('2024-06-10'),
      amount: 10,
    })).rejects.toThrow('falha simulada');
    expect(await countTransactions()).toBe(0);
  });

  it('excluir um lado da transferência remove o par', async () => {
    const { source, destination, item } = await setup();
    const { debit } = await makeUseCase().execute({
      debitAccountId: source.id,
      creditAccountId: destination.id,
      categoryId: '12',
      transactionItemId: item.id,
      transactionDate: new Date('2024-06-10'),
      amount: 10,
    });

    await new DeleteTransactionUseCase(repos.transactionRepository).execute(debit.id);
    expect(await countTransactions()).toBe(0);
  });
});
