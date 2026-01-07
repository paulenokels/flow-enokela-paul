import { pgTable, serial, text, jsonb, timestamp } from 'drizzle-orm/pg-core';
export enum IDEMPOTENCY_STATUS {
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
}
export const idempotencyKeys = pgTable('idempotency_keys', {
  id: serial().primaryKey(),
  key: text().notNull().unique(),
  requestHash: text('request_hash').notNull(),
  status: text({
    enum: [IDEMPOTENCY_STATUS.IN_PROGRESS, IDEMPOTENCY_STATUS.COMPLETED],
  }).notNull(),
  response: jsonb(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
