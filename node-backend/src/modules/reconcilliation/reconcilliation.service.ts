import { Injectable, NotFoundException } from '@nestjs/common';
import * as dbClient from 'src/db/db.client';
import { InjectDb } from 'src/db/db.provider';
import {
  matchedCandidatesTable,
  MatchedCandidateStatus,
} from 'src/db/schemas/matchedCandidates.schema';
import { invoicesTable } from 'src/db/schemas/invoices.schema';
import { and, eq, ne, isNull } from 'drizzle-orm';
import { InvoicesService } from '../invoices/invoices.service';
import { BankTransactionsService } from '../bank-transactions/bank-transactions.service';

type MatchedCandidate = typeof matchedCandidatesTable.$inferSelect;

export interface ReconcileResult {
  tenantId: number;
  matches: Array<{
    invoiceId: number;
    transactionId: number;
    tenantId: number;
    score: number;
  }>;
}

export interface ExplainResult {
  tenantId: number;
  matchId: number;
  invoiceId: number;
  transactionId: number;
  explanation: string;
  confidence: string;
  deterministic: boolean;
}

@Injectable()
export class ReconcilliationService {
  private readonly pythonBackendUrl: string;

  constructor(
    @InjectDb() private readonly db: dbClient.DB,
    private readonly invoiceService: InvoicesService,
    private readonly bankTransactionService: BankTransactionsService,
  ) {
    this.pythonBackendUrl =
      process.env.PYTHON_BACKEND_URL || 'http://localhost:8000/graphql';
  }

  private formatDate(date: Date | string | null | undefined): string {
    if (!date) {
      return new Date().toISOString().split('T')[0];
    }
    if (date instanceof Date) {
      return date.toISOString().split('T')[0];
    }
    if (typeof date === 'string') {
      return date.split('T')[0];
    }
    return new Date().toISOString().split('T')[0];
  }

  public async reconcile(tenantId: number): Promise<ReconcileResult> {
    try {
      const invoices = await this.invoiceService.getInvoices({
        status: 'open',
      });
      const bankTransactions =
        await this.bankTransactionService.getTransactions(tenantId);

      // Transform invoices and transactions to match Python backend GraphQL schema
      const invoiceInputs = invoices.map((inv) => ({
        id: inv.id,
        amount: parseFloat(inv.amount),
        currency: inv.currency || 'USD',
        description: inv.description || null,
        date: this.formatDate(inv?.invoiceDate || inv?.createdAt),
      }));

      const transactionInputs = bankTransactions.map((tx) => ({
        id: tx.id,
        amount: parseFloat(tx.amount),
        currency: tx.currency || 'USD',
        description: tx.description || null,
        date: this.formatDate(tx.postedAt),
      }));

      // Build GraphQL query
      const query = `
      query ScoreCandidates($tenantId: Int!, $invoices: [InvoiceInput!]!, $transactions: [TransactionInput!]!, $topN: Int) {
        scoreCandidates(tenantId: $tenantId, invoices: $invoices, transactions: $transactions, topN: $topN) {
          id,
          invoiceId,
          bankTransactionId,
          tenantId,
          score,
          id
        }
      }
    `;

      const variables = {
        tenantId,
        invoices: invoiceInputs,
        transactions: transactionInputs,
        topN: 3,
      };

      const response = await fetch(this.pythonBackendUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query,
          variables,
        }),
      });

      if (!response.ok) {
        throw new Error(`GraphQL request failed: ${response.statusText}`);
      }

      const result = await response.json();

      if (result.errors) {
        throw new Error(`GraphQL errors: ${JSON.stringify(result.errors)}`);
      }

      const candidates = result.data?.scoreCandidates || [];

      return {
        tenantId,
        matches: candidates,
      };
    } catch (error) {
      throw error;
    }
  }

  public async confirmMatch(
    tenantId: number,
    matchId: number,
  ): Promise<MatchedCandidate | null> {
    try {
      const updated = await this.db.transaction(async (tx) => {
        const [candidate] = await tx
          .update(matchedCandidatesTable)
          .set({ status: 'confirmed' })
          .where(
            and(
              eq(matchedCandidatesTable.id, matchId),
              eq(matchedCandidatesTable.tenantId, tenantId),
            ),
          )
          .returning();

        if (!candidate) {
          return null;
        }

        await tx
          .update(invoicesTable)
          .set({ status: 'matched' })
          .where(
            and(
              eq(invoicesTable.id, candidate.invoiceId),
              eq(invoicesTable.tenantId, tenantId),
              isNull(invoicesTable.deletedAt), // Only update non-deleted invoices
            ),
          );

        // Reject all other matched candidates with the same invoice_id and transaction_id
        await tx
          .update(matchedCandidatesTable)
          .set({ status: 'rejected' })
          .where(
            and(
              eq(matchedCandidatesTable.invoiceId, candidate.invoiceId),
              eq(
                matchedCandidatesTable.bankTransactionId,
                candidate.bankTransactionId,
              ),
              eq(matchedCandidatesTable.tenantId, tenantId),
              ne(matchedCandidatesTable.id, matchId), // Exclude the current match being confirmed
            ),
          );

        return candidate as MatchedCandidate;
      });

      return updated;
    } catch (error) {
      throw error;
    }
  }

  public async getMatchCandidates(
    tenantId: number,
    filters?: { status?: string },
  ): Promise<MatchedCandidate[]> {
    try {
      const conds: any[] = [eq(matchedCandidatesTable.tenantId, tenantId)];
      if (filters?.status)
        conds.push(
          eq(
            matchedCandidatesTable.status,
            filters.status as MatchedCandidateStatus,
          ),
        );
      return await this.db
        .select()
        .from(matchedCandidatesTable)
        .where(and(...conds))
        .execute();
    } catch (error) {
      throw error;
    }
  }

  public async explain(
    tenantId: number,
    invoiceId: number,
    transactionId: number,
  ): Promise<ExplainResult> {
    try {
      const matched = await this.db.query.matchedCandidatesTable.findFirst({
        where: and(
          eq(matchedCandidatesTable.invoiceId, invoiceId),
          eq(matchedCandidatesTable.bankTransactionId, transactionId),
          eq(matchedCandidatesTable.tenantId, tenantId),
        ),
        with: {
          invoice: true,
          bankTransaction: true,
        },
      });

      if (!matched) {
        throw new NotFoundException(
          `Matched candidate not found for invoice ${invoiceId} and transaction ${transactionId}`,
        );
      }

      if (!matched.invoice || !matched.bankTransaction) {
        throw new NotFoundException(
          'Invoice or transaction not found for matched candidate',
        );
      }

      // Transform to Python backend GraphQL schema format
      const invoiceInput = {
        id: matched.invoice.id,
        amount: parseFloat(matched.invoice.amount),
        currency: matched.invoice.currency || 'USD',
        description: matched.invoice.description || null,
        date: this.formatDate(matched.invoice.invoiceDate),
      };

      const transactionInput = {
        id: matched.bankTransaction.id,
        amount: parseFloat(matched.bankTransaction.amount),
        currency: matched.bankTransaction.currency || 'USD',
        description: matched.bankTransaction.description || null,
        date: this.formatDate(matched.bankTransaction.postedAt),
      };

      const query = `
      query Explain($invoice: InvoiceInput!, $transaction: TransactionInput!) {
        explain(invoice: $invoice, transaction: $transaction) {
          explanation
          confidence
          deterministic
        }
      }
    `;

      const variables = {
        invoice: invoiceInput,
        transaction: transactionInput,
      };

      const response = await fetch(this.pythonBackendUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query,
          variables,
        }),
      });

      if (!response.ok) {
        throw new Error(`GraphQL request failed: ${response.statusText}`);
      }

      const result = await response.json();

      if (result.errors) {
        throw new Error(`GraphQL errors: ${JSON.stringify(result.errors)}`);
      }

      const explanation = result.data?.explain;

      if (!explanation) {
        throw new Error('No explanation returned from GraphQL query');
      }

      return {
        tenantId,
        matchId: matched.id,
        invoiceId: matched.invoice.id,
        transactionId: matched.bankTransaction.id,
        explanation: explanation.explanation,
        confidence: explanation.confidence,
        deterministic: explanation.deterministic,
      };
    } catch (error) {
      throw error;
    }
  }
}
