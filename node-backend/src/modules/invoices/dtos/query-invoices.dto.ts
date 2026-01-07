import { IsOptional, IsIn, IsNumber } from 'class-validator';
import {
  invoiceStatusValues,
  type InvoiceStatus,
} from 'src/db/schemas/invoices.schema';

export class QueryInvoicesDto {
  @IsOptional()
  @IsIn(invoiceStatusValues)
  status?: InvoiceStatus;

  @IsOptional()
  @IsNumber()
  vendorId?: number;

  @IsOptional()
  invoiceDateFrom?: Date;

  @IsOptional()
  invoiceDateTo?: Date;

  @IsOptional()
  @IsNumber()
  minAmount?: number;

  @IsOptional()
  @IsNumber()
  maxAmount?: number;

  // pagination
  @IsOptional()
  @IsNumber()
  limit?: number;

  @IsOptional()
  @IsNumber()
  offset?: number;
}
