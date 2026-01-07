import {
  pgTable,
  serial,
  integer,
  varchar,
  numeric,
  text,
  timestamp,
  pgEnum,
  date,
} from 'drizzle-orm/pg-core';
import { tenantsTable } from './tenants.schema';
import { vendorsTable } from './vendors.schema';

export const invoiceStatusValues = ['open', 'matched', 'paid'] as const;
export type InvoiceStatus = (typeof invoiceStatusValues)[number];

export const invoiceStatus = pgEnum('invoice_status', invoiceStatusValues);

export const invoicesTable = pgTable('invoices', {
  id: serial().primaryKey(),
  tenantId: integer('tenant_id')
    .references(() => tenantsTable.id)
    .notNull(),
  vendorId: integer('vendor_id').references(() => vendorsTable.id),
  invoiceNumber: varchar({ length: 100 }),
  amount: numeric('amount', { precision: 14, scale: 2 }).notNull(),
  currency: varchar({ length: 3 }).default('USD').notNull(),
  invoiceDate: date('invoice_date'),
  description: text('description'),
  status: invoiceStatus().default('open').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
  deletedAt: timestamp('deleted_at'),
});
