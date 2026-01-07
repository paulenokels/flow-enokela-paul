import {
  pgTable,
  serial,
  integer,
  numeric,
  timestamp,
  pgEnum,
} from 'drizzle-orm/pg-core';
import { relations, sql } from 'drizzle-orm';
import { tenantsTable } from './tenants.schema';
import { invoicesTable } from './invoices.schema';
import { bankTransactionsTable } from './banktransactions.schema';
export const matchedCandidateStatusValues = [
  'proposed',
  'rejected',
  'confirmed',
] as const;
export const matchedCandidateStatus = pgEnum(
  'matched_candidate_status',
  matchedCandidateStatusValues,
);
export type MatchedCandidateStatus =
  (typeof matchedCandidateStatusValues)[number];

export const matchedCandidatesTable = pgTable('matched_candidates', {
  id: serial().primaryKey(),
  tenantId: integer('tenant_id')
    .references(() => tenantsTable.id)
    .notNull(),
  invoiceId: integer('invoice_id')
    .references(() => invoicesTable.id)
    .notNull(),
  bankTransactionId: integer('bank_transaction_id')
    .references(() => bankTransactionsTable.id)
    .notNull(),
  score: numeric('score', { precision: 5, scale: 2 }),
  status: matchedCandidateStatus().default('proposed'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const matchedCandidatesRelations = relations(
  matchedCandidatesTable,
  ({ one }) => ({
    invoice: one(invoicesTable, {
      fields: [matchedCandidatesTable.invoiceId],
      references: [invoicesTable.id],
    }),
    bankTransaction: one(bankTransactionsTable, {
      fields: [matchedCandidatesTable.bankTransactionId],
      references: [bankTransactionsTable.id],
    }),
  }),
);
