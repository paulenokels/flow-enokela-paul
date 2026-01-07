import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DbModule } from './db/db.module';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { join } from 'node:path';
import { TenantsModule } from './modules/tenants/tenants.module';
import { InvoicesModule } from './modules/invoices/invoices.module';
import { BankTransactionsModule } from './modules/bank-transactions/bank-transactions.module';
import { ReconcilliationModule } from './modules/reconcilliation/reconcilliation.module';
import { IdempotencyModule } from './modules/idempotency/idempotency.module';
import { RlsInterceptor } from './interceptors/rls.interceptor';
import * as dotenv from 'dotenv';

dotenv.config();
@Module({
  imports: [
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      playground: true,
      autoSchemaFile: join(process.cwd(), 'src/db/schema.gql'),
      sortSchema: true,
    }),
    DbModule,
    TenantsModule,
    InvoicesModule,
    BankTransactionsModule,
    ReconcilliationModule,
    IdempotencyModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_INTERCEPTOR,
      useClass: RlsInterceptor,
    },
  ],
})
export class AppModule {}
