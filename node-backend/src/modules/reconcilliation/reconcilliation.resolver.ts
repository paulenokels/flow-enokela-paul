import { Resolver, Query, Args, Int, Mutation } from '@nestjs/graphql';
import { ReconcilliationService } from './reconcilliation.service';
import { MatchCandidateModel } from './models/match-candidate.model';
import { ConfirmedMatchModel } from './models/confirmed-match.model';

@Resolver()
export class ReconcilliationResolver {
  constructor(
    private readonly reconcilliationService: ReconcilliationService,
  ) {}

  @Query(() => String, { name: 'explainReconciliation' })
  async explainReconciliation(
    @Args('tenantId', { type: () => Int }) tenantId: number,
    @Args('invoiceId', { type: () => Int }) invoiceId: number,
    @Args('transactionId', { type: () => Int }) transactionId: number,
  ) {
    try {
      const result = await this.reconcilliationService.explain(
        tenantId,
        invoiceId,
        transactionId,
      );
      return result;
    } catch (error) {
      return 'Failed to explain reconciliation';
    }
  }

  @Mutation(() => [MatchCandidateModel])
  async reconcile(@Args('tenantId', { type: () => Int }) tenantId: number) {
    try {
      const result = await this.reconcilliationService.reconcile(tenantId);
      console.log('result', result);
      return result;
    } catch (error) {
      return 'Failed to reconcile';
    }
  }

  @Mutation(() => ConfirmedMatchModel, { name: 'confirmMatch' })
  async confirmMatch(
    @Args('tenantId', { type: () => Int }) tenantId: number,
    @Args('matchId', { type: () => Int }) matchId: number,
  ) {
    try {
      const result = await this.reconcilliationService.confirmMatch(
        tenantId,
        matchId,
      );
      return result;
    } catch (error) {
      return 'Failed to confirm match';
    }
  }
}
