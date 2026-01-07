import { BadRequestException, Injectable } from '@nestjs/common';
import * as dbClient from 'src/db/db.client';
import { InjectDb } from 'src/db/db.provider';
import { bankTransactionsTable } from 'src/db/schemas/banktransactions.schema';
import { ImportBankTransactionDto } from './dtos/import-bank-transaction.dto';
import { eq } from 'drizzle-orm';
import { MAX_COUNT_PER_PAGE } from 'src/configs';
import { IdempotencyService } from '../idempotency/idempotency.service';
import {
  IDEMPOTENCY_STATUS,
  idempotencyKeys,
} from 'src/db/schemas/idempotency.schema';

type BankTransaction = typeof bankTransactionsTable.$inferSelect;

@Injectable()
export class BankTransactionsService {
  constructor(
    @InjectDb() private readonly db: dbClient.DB,
    private idempotencyService: IdempotencyService,
  ) {}

  public async importTransactions(
    tenantId: number,
    banktransactions: ImportBankTransactionDto[],
    idempotencyKey: string,
  ): Promise<BankTransaction[]> {
    try {
      if (!idempotencyKey) {
        throw new BadRequestException('Idempotency key is required');
      }
      if (!banktransactions || banktransactions.length === 0) {
        return [];
      }
      const normalized = banktransactions.map((i) => ({
        ...i,
        tenantId,
        amount: i.amount.toFixed(2),
      }));

      const result = await this.db.transaction(async (tx) => {
        const idempotency = await this.idempotencyService.begin(
          idempotencyKey,
          banktransactions,
        );

        if (idempotency.status === IDEMPOTENCY_STATUS.COMPLETED) {
          return idempotency.response as BankTransaction[];
        }

        const createdTransactions = await tx
          .insert(bankTransactionsTable)
          .values(normalized)
          .returning();

        await tx
          .update(idempotencyKeys)
          .set({
            status: IDEMPOTENCY_STATUS.COMPLETED,
            response: createdTransactions,
          })
          .where(eq(idempotencyKeys.key, idempotencyKey));

        return createdTransactions;
      });

      return result;
    } catch (error) {
      throw error;
    }
  }

  public async getTransactions(
    tenantId: number,
    opts?: { limit?: number; offset?: number },
  ): Promise<BankTransaction[]> {
    try {
      let query = this.db
        .select()
        .from(bankTransactionsTable)
        .where(eq(bankTransactionsTable.tenantId, tenantId));
      if (opts?.limit) query.limit(Math.min(opts.limit, MAX_COUNT_PER_PAGE));
      if (opts?.offset) query.offset(opts.offset);
      return await query.execute();
    } catch (error) {
      throw error;
    }
  }
}
