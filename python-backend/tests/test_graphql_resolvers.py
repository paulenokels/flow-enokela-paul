"""Tests to verify Strawberry GraphQL resolvers return expected structure."""
import pytest
import sys
from datetime import date
from pathlib import Path
from unittest.mock import patch, MagicMock

# Add src directory to path for imports
sys.path.insert(0, str(Path(__file__).parent.parent / "src"))

from core.types import InvoiceInput, TransactionInput, Candidate, Explanation
from api.schema import schema, Query


def test_scoreCandidates_resolver_structure():
    """Test that scoreCandidates resolver returns expected Candidate structure."""
    # Mock the repository to avoid database calls
    with patch('api.schema.MatchCandidateRepository') as mock_repo_class:
        mock_repo_instance = MagicMock()
        mock_repo_class.return_value = mock_repo_instance
        
        # Mock the save_candidates method to return a mock MatchCandidate
        mock_db_candidate = MagicMock()
        mock_db_candidate.id = 1
        mock_db_candidate.invoice_id = 1
        mock_db_candidate.bank_transaction_id = 11
        mock_db_candidate.score = 90.0
        mock_db_candidate.tenant_id = 1
        mock_repo_instance.save_candidates.return_value = [mock_db_candidate]

        query = Query()
        invoices = [
            InvoiceInput(id=1, amount=100.0, currency="USD",
                         description="Office supplies", date=date.today())
        ]
        transactions = [
            TransactionInput(id=11, amount=100.0, currency="USD",
                             description="Office supplies from Acme", date=date.today())
        ]

        result = query.scoreCandidates(
            tenantId=1,
            invoices=invoices,
            transactions=transactions,
            topN=5
        )

        # Verify result is a list
        assert isinstance(result, list)
        assert len(result) > 0

        # Verify each candidate has the expected structure
        candidate = result[0]
        assert isinstance(candidate, Candidate)
        assert hasattr(candidate, 'invoice_id')
        assert hasattr(candidate, 'bank_transaction_id')
        assert hasattr(candidate, 'tenant_id')
        assert hasattr(candidate, 'score')

        # Verify types
        assert isinstance(candidate.invoice_id, int)
        assert isinstance(candidate.bank_transaction_id, int)
        assert isinstance(candidate.tenant_id, int)
        assert isinstance(candidate.score, (int, float))

        # Verify values
        assert candidate.invoice_id == 1
        assert candidate.bank_transaction_id == 11
        assert candidate.tenant_id == 1
        assert 0 <= candidate.score <= 100  # Score should be in valid range


def test_scoreCandidates_resolver_sorts_by_score():
    """Test that scoreCandidates returns results sorted by score descending."""
    with patch('api.schema.MatchCandidateRepository') as mock_repo_class:
        mock_repo_instance = MagicMock()
        mock_repo_class.return_value = mock_repo_instance
        
        # Mock save_candidates to return candidates in the order they would be saved
        # (which should match the sorted order)
        def mock_save(candidates):
            # Return mock MatchCandidate objects matching the input candidates
            return [
                MagicMock(
                    id=i+1,
                    invoice_id=c.invoice_id,
                    bank_transaction_id=c.bank_transaction_id,
                    score=c.score,
                    tenant_id=c.tenant_id
                )
                for i, c in enumerate(candidates)
            ]
        
        mock_repo_instance.save_candidates.side_effect = mock_save

        query = Query()
        invoices = [
            InvoiceInput(id=1, amount=100.0,
                         currency="USD", date=date.today()),
            InvoiceInput(id=2, amount=200.0, currency="USD", date=date.today())
        ]
        transactions = [
            TransactionInput(id=11, amount=100.0,
                             currency="USD", date=date.today()),
            TransactionInput(id=12, amount=201.0,
                             currency="USD", date=date.today())
        ]

        result = query.scoreCandidates(
            tenantId=1,
            invoices=invoices,
            transactions=transactions,
            topN=10
        )

        # Verify results are sorted by score descending
        if len(result) > 1:
            for i in range(len(result) - 1):
                assert result[i].score >= result[i + 1].score, \
                    f"Results not sorted: {result[i].score} < {result[i + 1].score}"


def test_scoreCandidates_resolver_respects_topN():
    """Test that scoreCandidates respects the topN parameter."""
    with patch('api.schema.MatchCandidateRepository') as mock_repo_class:
        mock_repo_instance = MagicMock()
        mock_repo_class.return_value = mock_repo_instance
        
        # Mock save_candidates to return candidates
        def mock_save(candidates):
            return [
                MagicMock(
                    id=i+1,
                    invoice_id=c.invoice_id,
                    bank_transaction_id=c.bank_transaction_id,
                    score=c.score,
                    tenant_id=c.tenant_id
                )
                for i, c in enumerate(candidates)
            ]
        
        mock_repo_instance.save_candidates.side_effect = mock_save

        query = Query()
        invoices = [
            InvoiceInput(id=1, amount=100.0,
                         currency="USD", date=date.today()),
            InvoiceInput(id=2, amount=200.0, currency="USD", date=date.today())
        ]
        transactions = [
            TransactionInput(id=11, amount=100.0,
                             currency="USD", date=date.today()),
            TransactionInput(id=12, amount=201.0,
                             currency="USD", date=date.today())
        ]

        result = query.scoreCandidates(
            tenantId=1,
            invoices=invoices,
            transactions=transactions,
            topN=2
        )

        # Verify topN limit is respected
        assert len(result) <= 2


def test_explain_resolver_structure():
    """Test that explain resolver returns expected Explanation structure."""
    with patch('api.schema.AI') as mock_ai:
        mock_ai_instance = MagicMock()
        mock_ai.return_value = mock_ai_instance
        mock_ai_instance.llm_explaination.return_value = {
            'explanation': 'This is a test explanation.',
            'confidence': 'high',
            'deterministic': False
        }

        query = Query()
        invoice = InvoiceInput(id=1, amount=100.0, currency="USD",
                               description="Office supplies", date=date.today())
        transaction = TransactionInput(
            id=11, amount=100.0, currency="USD", description="Office supplies", date=date.today())

        result = query.explain(invoice, transaction)

        # Verify result is an Explanation object
        assert isinstance(result, Explanation)
        assert hasattr(result, 'explanation')
        assert hasattr(result, 'confidence')
        assert hasattr(result, 'deterministic')

        # Verify types
        assert isinstance(result.explanation, str)
        assert isinstance(result.confidence, str)
        assert isinstance(result.deterministic, bool)

        # Verify values are not None/empty
        assert result.explanation is not None
        assert result.confidence is not None
        assert result.confidence in ['low', 'medium', 'high']
