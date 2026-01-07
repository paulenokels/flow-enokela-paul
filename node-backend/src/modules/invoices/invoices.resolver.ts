import { Resolver, Query, Args, Int, Mutation } from '@nestjs/graphql';
import { InvoicesService } from './invoices.service';
import { InvoiceModel } from './models/invoice.model';
import { QueryInvoicesDto } from './dtos/query-invoices.dto';
import { CreateInvoiceInput } from './inputs/create-invoice.input';
import { SuccessResponse, ErrorResponse } from 'src/common/generic.response';
import * as schemas from 'src/db/schemas';

@Resolver(() => InvoiceModel)
export class InvoicesResolver {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Query(() => [InvoiceModel], { name: 'invoices' })
  async invoices(
    @Args('tenantId', { type: () => Int }) tenantId: number,
    @Args('status', { type: () => String, nullable: true })
    status?: schemas.InvoiceStatus,
    @Args('vendorId', { type: () => Int, nullable: true }) vendorId?: number,
    @Args('limit', { type: () => Int, nullable: true }) limit?: number,
    @Args('offset', { type: () => Int, nullable: true }) offset?: number,
  ) {
    try {
      const filters: QueryInvoicesDto = {
        status,
        vendorId,
        limit,
        offset,
      };
      const result = await this.invoicesService.getInvoices(filters);
      return result;
    } catch (error) {
      return 'Failed to fetch invoices';
    }
  }

  @Mutation(() => InvoiceModel)
  async createInvoice(
    @Args('tenantId', { type: () => Int }) tenantId: number,
    @Args('input') input: CreateInvoiceInput,
  ) {
    try {
      const result = await this.invoicesService.createInvoice(
        tenantId,
        input as any,
      );
      return result;
    } catch (error) {
      return ErrorResponse.toJson(error.message || 'Failed to create invoice');
    }
  }

  @Mutation(() => InvoiceModel, { nullable: true })
  async deleteInvoice(
    @Args('tenantId', { type: () => Int }) tenantId: number,
    @Args('invoiceId', { type: () => Int }) invoiceId: number,
  ) {
    try {
      const result = await this.invoicesService.deleteInvoice(invoiceId);
      return result;
    } catch (error) {
      return ErrorResponse.toJson(error.message || 'Failed to delete invoice');
    }
  }
}
