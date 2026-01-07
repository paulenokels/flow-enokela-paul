import { Module } from '@nestjs/common';
import { TenantsController } from './tenants.controller';
import { TenantsService } from './tenants.service';
import { TenantsResolver } from './tenants.resolver';
import { InvoicesService } from 'src/modules/invoices/invoices.service';
import { BankTransactionsService } from 'src/modules/bank-transactions/bank-transactions.service';
import { ReconcilliationService } from 'src/modules/reconcilliation/reconcilliation.service';
import { IdempotencyModule } from '../idempotency/idempotency.module';

@Module({
  controllers: [TenantsController],
  providers: [
    TenantsService,
    TenantsResolver,
    InvoicesService,
    BankTransactionsService,
    ReconcilliationService,
  ],
  imports: [IdempotencyModule],
})
export class TenantsModule {}
