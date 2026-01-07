"""Strawberry GraphQL type definitions."""
import strawberry
from datetime import date as Date
import typing


@strawberry.input
class InvoiceInput:
    """Input type for invoice data."""
    id: int
    amount: float
    currency: str = 'USD'
    description: typing.Optional[str] = None
    date: Date


@strawberry.input
class TransactionInput:
    """Input type for transaction data."""
    id: int
    amount: float
    currency: str = 'USD'
    description: typing.Optional[str] = None
    date: Date


@strawberry.input
class ExplanationInput:
    """Input type for explanation requests."""
    invoice: InvoiceInput
    transaction: TransactionInput


@strawberry.type
class Candidate:
    """GraphQL type for match candidates."""
    id: typing.Optional[int] = None
    invoice_id: int
    bank_transaction_id: int
    tenant_id: int
    score: float


@strawberry.type
class Explanation:
    """GraphQL type for match explanations."""
    explanation: str
    confidence: str
    deterministic: bool

