import {
  pgTable,
  serial,
  integer,
  varchar,
  timestamp,
} from 'drizzle-orm/pg-core';
import { tenantsTable } from './tenants.schema';

export const vendorsTable = pgTable('vendors', {
  id: serial().primaryKey(),
  tenantId: integer('tenant_id')
    .references(() => tenantsTable.id)
    .notNull(),
  name: varchar({ length: 255 }).notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});
