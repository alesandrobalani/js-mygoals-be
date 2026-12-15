import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TransactionRepository } from '../../domain/repositories/transaction.repository';

@Injectable()
export class DeleteTransactionUseCase {
  constructor(
    @Inject('TransactionRepository')
    private readonly transactionRepository: TransactionRepository,
  ) {}

  /** Remove o lançamento. Se fizer parte de uma transferência, remove os dois lados juntos. */
  async execute(id: string): Promise<void> {
    const transaction = await this.transactionRepository.findById(id);
    if (!transaction) {
      throw new NotFoundException('Transação não encontrada');
    }
    if (transaction.transferId) {
      await this.transactionRepository.deleteByTransferId(transaction.transferId);
      return;
    }
    await this.transactionRepository.delete(id);
  }
}
