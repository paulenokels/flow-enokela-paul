import sys
from datetime import date
from pathlib import Path
from unittest.mock import patch, MagicMock

# Add src directory to path for imports
sys.path.insert(0, str(Path(__file__).parent.parent / "src"))

from api.schema import Query
from core.types import InvoiceInput, TransactionInput


@patch('api.schema.MatchCandidateRepository')
def test_score_candidates_simple(mock_repo_class):
    # Create a mock repository instance
    mock_repo_instance = MagicMock()
    mock_repo_class.return_value = mock_repo_instance
    
    # Mock the save_candidates method to return a list with a mock MatchCandidate
    mock_db_candidate = MagicMock()
    mock_db_candidate.id = 1
    mock_db_candidate.invoice_id = 1
    mock_db_candidate.bank_transaction_id = 11
    mock_db_candidate.score = 90.0
    mock_db_candidate.tenant_id = 1
    mock_repo_instance.save_candidates.return_value = [mock_db_candidate]
    
    q = Query()
    invoices = [InvoiceInput(
        id=1, amount=100.0, currency="USD", description="Office supplies", date=date.today())]
    transactions = [TransactionInput(
        id=11, amount=100.0, currency="USD", description="Office supplies from Acme", date=date.today())]

    result = q.scoreCandidates(
        tenantId=1, invoices=invoices, transactions=transactions, topN=5)
    assert len(result) == 1
    candidate = result[0]
    assert candidate.invoice_id == 1
    assert candidate.bank_transaction_id == 11
    assert candidate.score >= 90.0


@patch('api.schema.MatchCandidateRepository')
def test_score_candidates_multiple(mock_repo_class):
    # Create a mock repository instance
    mock_repo_instance = MagicMock()
    mock_repo_class.return_value = mock_repo_instance
    
    # Mock the save_candidates method to return mock MatchCandidate objects
    mock_db_candidate1 = MagicMock()
    mock_db_candidate1.id = 1
    mock_db_candidate1.invoice_id = 1
    mock_db_candidate1.bank_transaction_id = 11
    mock_db_candidate1.score = 80.0
    mock_db_candidate1.tenant_id = 1
    
    mock_db_candidate2 = MagicMock()
    mock_db_candidate2.id = 2
    mock_db_candidate2.invoice_id = 2
    mock_db_candidate2.bank_transaction_id = 12
    mock_db_candidate2.score = 68.0
    mock_db_candidate2.tenant_id = 1
    
    mock_repo_instance.save_candidates.return_value = [mock_db_candidate1, mock_db_candidate2]
    
    q = Query()
    invoices = [InvoiceInput(id=1, amount=100.0, date=date.today()),
                InvoiceInput(id=2, amount=200.0, date=date.today())]
    transactions = [TransactionInput(
        id=11, amount=100.0, date=date.today()), TransactionInput(id=12, amount=201.0, date=date.today())]

    res = q.scoreCandidates(tenantId=1, invoices=invoices,
                            transactions=transactions, topN=2)
    assert len(res) == 2
    # top should be perfect 100->100
    assert res[0].invoice_id == 1 and res[0].bank_transaction_id == 11
