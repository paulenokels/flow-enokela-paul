import { Resolver, Query, Args, Int, Mutation } from '@nestjs/graphql';
import { BankTransactionsService } from './bank-transactions.service';
import { BankTransactionModel } from './models/bank-transaction.model';
import { ImportBankTransactionInput } from './inputs/import-bank-transaction.input';

@Resolver(() => BankTransactionModel)
export class BankTransactionsResolver {
  constructor(private readonly service: BankTransactionsService) {}

  @Query(() => [BankTransactionModel], { name: 'bankTransactions' })
  async bankTransactions(
    @Args('tenantId', { type: () => Int }) tenantId: number,
    @Args('limit', { type: () => Int, nullable: true }) limit?: number,
    @Args('offset', { type: () => Int, nullable: true }) offset?: number,
  ) {
    try {
      const result = await this.service.getTransactions(tenantId, {
        limit,
        offset,
      });
      return result;
    } catch (error) {
      return 'Failed to fetch bank transactions';
    }
  }

  @Mutation(() => [BankTransactionModel])
  async importBankTransactions(
    @Args('tenantId', { type: () => Int }) tenantId: number,
    @Args({ name: 'input', type: () => [ImportBankTransactionInput] })
    input: ImportBankTransactionInput[],
    @Args('idempotencyKey', { type: () => String })
    idempotencyKey: string,
  ) {
    try {
      const result = await this.service.importTransactions(
        tenantId,
        input as any,
        idempotencyKey,
      );
      return result;
    } catch (error) {
      return 'Failed to import bank transactions';
    }
  }
}
