import { pgTable, uuid, varchar, timestamp, serial } from 'drizzle-orm/pg-core';

export const tenantsTable = pgTable('tenants', {
  id: serial().primaryKey(),
  name: varchar({ length: 255 }).notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});
