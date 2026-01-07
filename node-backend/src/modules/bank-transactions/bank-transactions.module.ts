import { Module } from '@nestjs/common';
import { BankTransactionsService } from './bank-transactions.service';
import { BankTransactionsResolver } from './bank-transactions.resolver';
import { IdempotencyModule } from '../idempotency/idempotency.module';

@Module({
  providers: [BankTransactionsService, BankTransactionsResolver],
  imports: [IdempotencyModule],
  exports: [BankTransactionsService],
})
export class BankTransactionsModule {}
