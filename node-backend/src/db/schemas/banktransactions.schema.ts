import {
  pgTable,
  serial,
  integer,
  varchar,
  numeric,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import { tenantsTable } from './tenants.schema';

export const bankTransactionsTable = pgTable('bank_transactions', {
  id: serial().primaryKey(),
  tenantId: integer('tenant_id')
    .references(() => tenantsTable.id)
    .notNull(),
  externalId: varchar('external_id', { length: 255 }),
  postedAt: timestamp('posted_at'),
  amount: numeric('amount', { precision: 14, scale: 2 }).notNull(),
  currency: varchar({ length: 3 }).default('USD').notNull(),
  description: text('description'),
  createdAt: timestamp('created_at').defaultNow(),
});
