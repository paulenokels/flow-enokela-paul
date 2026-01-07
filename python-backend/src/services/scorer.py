"""Scoring service for matching invoices and transactions."""
import os
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from core.types import InvoiceInput, TransactionInput

from dotenv import load_dotenv

load_dotenv()


class MatcherScorer:
    """Service for computing match scores between invoices and transactions."""
    
    def score_pair(self, inv: 'InvoiceInput', tx: 'TransactionInput') -> float:
        """
        Compute a heuristic match score in the range [0, 100].

        Components (non-overlapping, capped at 100 total):
        - Amount: exact match or within a tolerance
        - Date proximity: closer dates score higher, up to a small window
        - Description similarity: simple token-overlap ratio
        """
        print(f"Scoring Invoice {inv.id} and Transaction {tx.id}")

        # Hard fail if currencies differ
        if (inv.currency or "").lower() != (tx.currency or "").lower():
            print("Currencies differ → score 0")
            return 0.0

        amount_score = self._score_amount(inv, tx)
        date_score = self._score_date(inv, tx)
        desc_score = self._score_description(inv, tx)

        total_score = amount_score + date_score + desc_score
        total_score = round(min(total_score, 100.0), 2)

        print(
            f"Score breakdown for Invoice {inv.id} and Transaction {tx.id}: "
            f"amount={amount_score:.2f}, date={date_score:.2f}, "
            f"description={desc_score:.2f}, total={total_score:.2f}"
        )
        return total_score

    def _score_amount(self, inv: 'InvoiceInput', tx: 'TransactionInput') -> float:
        """Amount component: up to 60 points."""
        if inv.amount is None or tx.amount is None:
            return 0.0

        # Environment overrides with sensible numeric defaults
        max_amount_score = float(os.getenv("AMOUNT_MATCH_SCORE", "60"))
        tolerance = float(os.getenv("AMOUNT_MATCH_TOLERANCE", "5"))
        diff = abs(inv.amount - tx.amount)
        if diff == 0:
            # Exact amount match (strong)
            return max_amount_score

        # Amount match within tolerance – linearly decay to 0 over a band
        # e.g. within ±5 units still gets some credit
        if diff < tolerance:
            return max_amount_score * (1.0 - diff / tolerance)
        return 0.0

    def _score_date(self, inv: 'InvoiceInput', tx: 'TransactionInput') -> float:
        """Date proximity component: up to 20 points."""
        if not getattr(inv, "date", None) or not getattr(tx, "date", None):
            return 0.0

        max_date_match_score = float(os.getenv("DATE_MATCH_SCORE", "20"))
        max_window = int(os.getenv("DATE_MATCH_WINDOW", "7"))

        try:
            day_diff = abs((inv.date - tx.date).days)
            if day_diff <= 3:
                # Within ±3 days – strong signal
                return max_date_match_score
            if day_diff <= max_window:
                # Linearly decay between 3 and max_window days
                span = max_window - 3
                return max_date_match_score * (1.0 - (day_diff - 3) / span)
        except Exception:
            # If dates aren't comparable, just skip date scoring
            return 0.0

        return 0.0

    def _score_description(self, inv: 'InvoiceInput', tx: 'TransactionInput') -> float:
        """Description similarity component: up to 20 points."""
        if not inv.description or not tx.description:
            return 0.0

        max_description_score = float(
            os.getenv("DESCRIPTION_MATCH_SCORE", "20"))
        inv_tokens = set(inv.description.lower().split())
        tx_tokens = set(tx.description.lower().split())
        if not inv_tokens or not tx_tokens:
            return 0.0

        overlap = inv_tokens & tx_tokens
        union = inv_tokens | tx_tokens
        ratio = len(overlap) / len(union) if union else 0.0
        return max_description_score * ratio

