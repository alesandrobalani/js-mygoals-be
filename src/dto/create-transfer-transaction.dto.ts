import { Expose, Type } from 'class-transformer';
import { IsBoolean, IsDate, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CreateTransferTransactionDto {
  /** Conta de origem (recebe o lançamento de despesa). */
  @Expose()
  @IsString()
  @IsNotEmpty()
  debitAccountId!: string;

  /** Conta de destino (recebe o lançamento de receita). */
  @Expose()
  @IsString()
  @IsNotEmpty()
  creditAccountId!: string;

  /** Deve ser uma categoria com `isTransfer = true`. */
  @Expose()
  @IsString()
  @IsNotEmpty()
  categoryId!: string;

  @Expose()
  @IsString()
  @IsNotEmpty()
  transactionItemId!: string;

  @Expose()
  @IsOptional()
  @IsString()
  description?: string;

  @Expose()
  @Type(() => Date)
  @IsDate()
  transactionDate!: Date;

  /** Padrão: `transactionDate`. */
  @Expose()
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  dueDate?: Date;

  @Expose()
  @IsNumber()
  @Min(0.01)
  amount!: number;

  /** Padrão: `true`. */
  @Expose()
  @IsOptional()
  @IsBoolean()
  settled?: boolean;
}
