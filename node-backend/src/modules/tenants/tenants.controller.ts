import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  Delete,
  ParseIntPipe,
  Headers,
  ParseArrayPipe,
} from '@nestjs/common';
import { TenantsService } from './tenants.service';
import { InvoicesService } from 'src/modules/invoices/invoices.service';
import { BankTransactionsService } from 'src/modules/bank-transactions/bank-transactions.service';
import { ReconcilliationService } from 'src/modules/reconcilliation/reconcilliation.service';
import { CreateTenantDto } from './dtos/create-tenant.dto';
import { CreateInvoiceDto } from 'src/modules/invoices/dtos/create-invoice.dto';
import { QueryInvoicesDto } from 'src/modules/invoices/dtos/query-invoices.dto';
import { ImportBankTransactionDto } from 'src/modules/bank-transactions/dtos/import-bank-transaction.dto';
import { idempotencyKeys } from 'src/db/schemas/idempotency.schema';
import { SuccessResponse, ErrorResponse } from 'src/common/generic.response';

@Controller('tenants')
export class TenantsController {
  constructor(
    private readonly tenantsService: TenantsService,
    private readonly invoicesService: InvoicesService,
    private readonly bankTransactionsService: BankTransactionsService,
    private readonly reconcilliationService: ReconcilliationService,
  ) {}

  @Post()
  async create(@Body() createTenantDto: CreateTenantDto) {
    try {
      const result = await this.tenantsService.createTenant(createTenantDto);
      return SuccessResponse.toJson(result);
    } catch (error) {
      return ErrorResponse.toJson(error.message || 'Failed to create tenant');
    }
  }

  @Get()
  async findAll() {
    try {
      const result = await this.tenantsService.getTenants();
      return SuccessResponse.toJson(result);
    } catch (error) {
      return ErrorResponse.toJson(error.message || 'Failed to fetch tenants');
    }
  }

  @Post(':tenantId/invoices')
  async createInvoice(
    @Param('tenantId', ParseIntPipe) tenantId: number,
    @Body() createInvoiceDto: CreateInvoiceDto,
  ) {
    try {
      const result = await this.invoicesService.createInvoice(
        tenantId,
        createInvoiceDto,
      );
      return SuccessResponse.toJson(result);
    } catch (error) {
      return ErrorResponse.toJson(error.message || 'Failed to create invoice');
    }
  }

  @Get(':tenantId/invoices')
  async findInvoices(
    @Param('tenantId', ParseIntPipe) tenantId: number,
    @Query() query: QueryInvoicesDto,
  ) {
    try {
      const result = await this.invoicesService.getInvoices(query);
      return SuccessResponse.toJson(result);
    } catch (error) {
      return ErrorResponse.toJson(error.message || 'Failed to fetch invoices');
    }
  }

  @Delete(':tenantId/invoices/:id')
  async removeInvoice(@Param('id', ParseIntPipe) id: number) {
    try {
      const result = await this.invoicesService.deleteInvoice(id);
      return SuccessResponse.toJson(result);
    } catch (error) {
      return ErrorResponse.toJson(error.message || 'Failed to delete invoice');
    }
  }

  @Post(':tenantId/bank-transactions/import')
  async importBankTransactions(
    @Param('tenantId', ParseIntPipe) tenantId: number,
    @Body(new ParseArrayPipe({ items: ImportBankTransactionDto }))
    payload: ImportBankTransactionDto[],
    @Headers('idempotency-key') idempotencyKey: string,
  ) {
    try {
      const result = await this.bankTransactionsService.importTransactions(
        tenantId,
        payload,
        idempotencyKey,
      );
      return SuccessResponse.toJson(result);
    } catch (error) {
      return ErrorResponse.toJson(
        error.message || 'Failed to import bank transactions',
      );
    }
  }

  @Post(':tenantId/reconcile')
  async reconcile(@Param('tenantId', ParseIntPipe) tenantId: number) {
    try {
      const result = await this.reconcilliationService.reconcile(tenantId);
      return SuccessResponse.toJson(result);
    } catch (error) {
      return ErrorResponse.toJson(error.message || 'Failed to reconcile');
    }
  }

  @Post(':tenantId/matches/:matchId/confirm')
  async confirmMatch(
    @Param('tenantId', ParseIntPipe) tenantId: number,
    @Param('matchId', ParseIntPipe) matchId: number,
  ) {
    try {
      const result = await this.reconcilliationService.confirmMatch(
        tenantId,
        matchId,
      );
      return SuccessResponse.toJson(result);
    } catch (error) {
      return ErrorResponse.toJson(error.message || 'Failed to confirm match');
    }
  }

  @Get(':tenantId/reconcile/explain')
  async explain(
    @Param('tenantId', ParseIntPipe) tenantId: number,
    @Query('invoice_id') invoiceId: number,
    @Query('transaction_id') transactionId: number,
  ) {
    try {
      const result = await this.reconcilliationService.explain(
        tenantId,
        invoiceId,
        transactionId,
      );
      return SuccessResponse.toJson(result);
    } catch (error) {
      return ErrorResponse.toJson(
        error.message || 'Failed to explain reconciliation',
      );
    }
  }
}
