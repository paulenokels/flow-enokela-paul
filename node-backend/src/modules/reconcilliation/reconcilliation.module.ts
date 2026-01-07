import { Module } from '@nestjs/common';
import { ReconcilliationService } from './reconcilliation.service';
import { ReconcilliationResolver } from './reconcilliation.resolver';
import { InvoicesModule } from '../invoices/invoices.module';
import { BankTransactionsModule } from '../bank-transactions/bank-transactions.module';

@Module({
  providers: [ReconcilliationService, ReconcilliationResolver],
  imports: [InvoicesModule, BankTransactionsModule],
})
export class ReconcilliationModule {}
