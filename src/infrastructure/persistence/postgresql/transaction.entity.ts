import { Entity, Column, PrimaryColumn, UpdateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { TransactionType } from '../../../dto/create-transaction.dto';
import { CategoryEntity } from './category.entity';
import { AccountEntity } from './account.entity';
import { TransactionItemEntity } from './transaction-item.entity';

@Entity('transactions')
export class TransactionEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column({ type: 'text', nullable: true })
  description?: string | null;

  @Column('decimal', { precision: 10, scale: 2 })
  amount!: number;

  @Column({
    type: 'simple-enum',
    enum: TransactionType,
  })
  type!: TransactionType;

  @ManyToOne(() => CategoryEntity)
  @JoinColumn({ name: 'categoryId' })
  category!: CategoryEntity;

  @Column('uuid')
  categoryId!: string;

  @ManyToOne(() => TransactionItemEntity)
  @JoinColumn({ name: 'transactionItemId' })
  transactionItem!: TransactionItemEntity;

  @Column('uuid')
  transactionItemId!: string;

  @ManyToOne(() => AccountEntity)
  @JoinColumn({ name: 'accountId' })
  account!: AccountEntity;

  @Column('uuid')
  accountId!: string;

  @Column({ type: 'date' })
  transactionDate!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @Column({ type: 'date' })
  dueDate!: Date;

  @Column({type: 'boolean'})
  settled!: boolean;

  /** Mesmo valor nos dois lançamentos de uma transferência; nulo nos demais. */
  @Column({ type: 'uuid', nullable: true })
  transferId?: string | null;
}
