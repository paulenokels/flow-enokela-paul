import {
  BadRequestException,
  Injectable,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import * as dbClient from 'src/db/db.client';
import { InjectDb } from 'src/db/db.provider';
import { invoicesTable } from 'src/db/schemas/invoices.schema';
import { CreateInvoiceDto } from './dtos/create-invoice.dto';
import { QueryInvoicesDto } from './dtos/query-invoices.dto';
import { and, eq, gte, lte, isNull } from 'drizzle-orm';

type Invoice = typeof invoicesTable.$inferSelect;

@Injectable()
export class InvoicesService {
  constructor(@InjectDb() private readonly db: dbClient.DB) {}

  public async createInvoice(
    tenantId: number,
    dto: CreateInvoiceDto,
  ): Promise<Invoice> {
    try {
      const {
        vendorId,
        invoiceDate,
        invoiceNumber,
        currency,
        description,
        amount,
      } = dto;

      if (!invoiceNumber) {
        throw new BadRequestException('Invoice number is required');
      }

      const values = {
        tenantId,
        vendorId: vendorId ?? null,
        invoiceNumber: invoiceNumber,
        amount: amount.toFixed(2),
        currency: currency ?? 'USD',
        invoiceDate: invoiceDate
          ? new Date(invoiceDate).toISOString()
          : undefined,
        description: description,
      };

      const [existingInvoice] = await this.db
        .select()
        .from(invoicesTable)
        .where(
          and(
            eq(invoicesTable.tenantId, tenantId),
            eq(invoicesTable.invoiceNumber, invoiceNumber),
            isNull(invoicesTable.deletedAt), // Exclude deleted invoices
          ),
        )
        .limit(1)
        .execute();

      if (existingInvoice) {
        throw new BadRequestException(
          'Invoice with the same number already exists',
        );
      }

      const [invoice] = await this.db
        .insert(invoicesTable)
        .values(values)
        .returning();

      if (!invoice) {
        throw new InternalServerErrorException('Failed to create invoice');
      }
      return invoice;
    } catch (error) {
      throw error;
    }
  }

  public async getInvoices(filters: QueryInvoicesDto): Promise<Invoice[]> {
    try {
      const conds: any[] = [
        isNull(invoicesTable.deletedAt), // Exclude deleted invoices
      ];

      if (filters?.status) {
        conds.push(eq(invoicesTable.status, filters.status));
      }

      if (filters?.vendorId) {
        conds.push(eq(invoicesTable.vendorId, filters.vendorId));
      }

      if (filters?.invoiceDateFrom) {
        conds.push(
          gte(
            invoicesTable.invoiceDate,
            new Date(filters.invoiceDateFrom).toISOString(),
          ),
        );
      }

      if (filters?.invoiceDateTo) {
        conds.push(
          lte(
            invoicesTable.invoiceDate,
            new Date(filters.invoiceDateTo).toISOString(),
          ),
        );
      }
      if (filters?.minAmount) {
        conds.push(gte(invoicesTable.amount, String(filters.minAmount)));
      }

      if (filters?.maxAmount) {
        conds.push(lte(invoicesTable.amount, String(filters.maxAmount)));
      }

      const query = this.db
        .select()
        .from(invoicesTable)
        .where(and(...conds));

      if (filters?.limit) query.limit(Number(filters.limit));
      if (filters?.offset) query.offset(Number(filters.offset));

      return await query.execute();
    } catch (error) {
      throw error;
    }
  }

  public async deleteInvoice(id: number): Promise<Invoice> {
    try {
      const [invoice] = await this.db
        .select()
        .from(invoicesTable)
        .where(
          and(
            eq(invoicesTable.id, id),
            isNull(invoicesTable.deletedAt), // Only find non-deleted invoices
          ),
        )
        .execute();

      if (!invoice) {
        throw new NotFoundException(
          `Invoice with id ${id} not found for id= ${id}`,
        );
      }

      // Soft delete: set deletedAt timestamp
      const [deletedInvoice] = await this.db
        .update(invoicesTable)
        .set({ deletedAt: new Date() })
        .where(eq(invoicesTable.id, id))
        .returning();

      if (!deletedInvoice) {
        throw new InternalServerErrorException('Failed to delete invoice');
      }

      return deletedInvoice;
    } catch (error) {
      throw error;
    }
  }
}
