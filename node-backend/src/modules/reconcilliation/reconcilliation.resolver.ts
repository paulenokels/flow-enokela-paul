import { Resolver, Query, Args, Int, Mutation } from '@nestjs/graphql';
import { ReconcilliationService } from './reconcilliation.service';
import { MatchedCandidateStatus } from 'src/db/schemas/matchedCandidates.schema';
import { SuccessResponse, ErrorResponse } from 'src/common/generic.response';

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
      return ErrorResponse.toJson(
        error.message || 'Failed to explain reconciliation',
      );
    }
  }

  @Query(() => String, { name: 'reconcile' })
  async reconcile(@Args('tenantId', { type: () => Int }) tenantId: number) {
    try {
      const result = await this.reconcilliationService.reconcile(tenantId);
      return result;
    } catch (error) {
      return ErrorResponse.toJson(error.message || 'Failed to reconcile');
    }
  }

  @Query(() => String, { name: 'matchCandidates' })
  async matchCandidates(
    @Args('tenantId', { type: () => Int }) tenantId: number,
    @Args('status', { type: () => String, nullable: true }) status?: string,
  ) {
    try {
      const result = await this.reconcilliationService.getMatchCandidates(
        tenantId,
        { status },
      );
      return result;
    } catch (error) {
      return ErrorResponse.toJson(
        error.message || 'Failed to fetch match candidates',
      );
    }
  }

  @Mutation(() => String, { name: 'reconcileMutation' })
  async reconcileMutation(
    @Args('tenantId', { type: () => Int }) tenantId: number,
  ) {
    try {
      const result = await this.reconcilliationService.reconcile(tenantId);
      return result;
    } catch (error) {
      return ErrorResponse.toJson(error.message || 'Failed to reconcile');
    }
  }

  @Mutation(() => String, { name: 'confirmMatch' })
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
      return ErrorResponse.toJson(error.message || 'Failed to confirm match');
    }
  }
}
