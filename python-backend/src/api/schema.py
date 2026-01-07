"""GraphQL schema and resolvers."""
import os
import typing
import strawberry

from core.types import (
    Explanation,
    InvoiceInput,
    TransactionInput,
    Candidate,
)
from services.scorer import MatcherScorer
from services.ai import AI
from repositories.match_candidate_repository import MatchCandidateRepository


@strawberry.type
class Query:
    """GraphQL query root."""

    @strawberry.field
    def scoreCandidates(
        self,
        tenantId: int,
        invoices: typing.List[InvoiceInput],
        transactions: typing.List[TransactionInput],
        topN: typing.Optional[int] = 3,
    ) -> typing.List[Candidate]:
        """Score and return top matching candidates for invoices and transactions."""
        candidates: typing.List[Candidate] = []
        match_threshold = int(os.getenv('CANDIDATE_MATCH_THRESHOLD', 50))

        scorer = MatcherScorer()
        for inv in invoices:
            for tx in transactions:
                score = scorer.score_pair(inv, tx)
                if score < match_threshold:
                    continue
                candidates.append(
                    Candidate(
                        invoice_id=inv.id,
                        bank_transaction_id=tx.id,
                        score=score,
                        tenant_id=tenantId,
                    )
                )

        # Sort descending
        candidates.sort(key=lambda c: c.score, reverse=True)
        if topN is not None:
            candidates = candidates[:topN]

        print(f"Total candidates scored: {candidates}")

        # Save matched candidates to database
        if len(candidates) > 0:
            repository = MatchCandidateRepository()
            saved_db_candidates = repository.save_candidates(candidates)
            # Convert database objects to Candidate objects with IDs
            return [
                Candidate(
                    id=db_candidate.id,
                    invoice_id=db_candidate.invoice_id,
                    bank_transaction_id=db_candidate.bank_transaction_id,
                    score=float(db_candidate.score),
                    tenant_id=db_candidate.tenant_id,
                )
                for db_candidate in saved_db_candidates
            ]
        else:
            return []

    @strawberry.field
    def explain(
        self,
        invoice: InvoiceInput,
        transaction: TransactionInput
    ) -> Explanation:
        """Generate an explanation for why an invoice and transaction might match."""
        scorer = MatcherScorer()
        ai_service = AI()

        score = scorer.score_pair(invoice, transaction)
        explanation = ai_service.llm_explaination(invoice, transaction, score)

        return Explanation(
            explanation=explanation.get('explanation'),
            confidence=explanation.get('confidence'),
            deterministic=explanation.get('deterministic')
        )


schema = strawberry.Schema(query=Query)
