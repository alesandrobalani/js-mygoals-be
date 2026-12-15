import { MigrationInterface, QueryRunner } from 'typeorm';

/** Liga os dois lançamentos de uma transferência entre contas pelo mesmo `transferId`. */
export class AddTransferIdToTransaction1704153600013 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE transactions ADD COLUMN IF NOT EXISTS "transferId" uuid NULL;`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_transactions_transfer_id ON transactions ("transferId");`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS idx_transactions_transfer_id;`);
    await queryRunner.query(`ALTER TABLE transactions DROP COLUMN IF EXISTS "transferId";`);
  }
}
