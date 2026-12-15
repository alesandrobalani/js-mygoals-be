import { MigrationInterface, QueryRunner } from 'typeorm';
import * as crypto from 'crypto';

/** Garante ao menos uma categoria de transferência para o formulário de transferência entre contas. */
export class SeedTransferCategory1704153600014 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `INSERT INTO categories (id, name, description, "isTransfer")
       SELECT $1, 'Transferência', 'Transferência entre contas', true
       WHERE NOT EXISTS (SELECT 1 FROM categories WHERE "isTransfer" = true)
       ON CONFLICT (name) DO NOTHING`,
      [crypto.randomUUID()],
    );
  }

  public async down(): Promise<void> {
    // Não remove: a categoria pode já estar em uso por lançamentos.
  }
}
