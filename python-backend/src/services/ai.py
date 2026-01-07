"""OpenAI integration for explaining invoice-transaction matches."""
from __future__ import annotations
from typing import Any, Dict
from core.types import InvoiceInput, TransactionInput

import json
import logging
import os
from dotenv import load_dotenv

log = logging.getLogger(__name__)
load_dotenv()

# Try to import the OpenAI python client. If it's not available we still provide fallback behavior.
try:
    from openai import OpenAI
except Exception:  # pragma: no cover - tested by simulating missing key/errors
    OpenAI = None


class AIError(Exception):
    """Custom exception for AI-related errors."""
    pass


class AI:
    """Service for generating AI-powered explanations of invoice-transaction matches."""

    model = os.environ.get("OPENAI_MODEL", "gpt-3.5-turbo")
    timeout = 120  # seconds

    def deterministic_explanation(
        self,
        invoice: 'InvoiceInput',
        transaction: 'TransactionInput',
        heuristic_score: float
    ) -> Dict[str, Any]:
        """Return a deterministic explanation based on the heuristic_score and available fields."""
        reason_parts = []
        # Basic checks
        if invoice.amount is not None and transaction.amount is not None:
            diff = abs(float(invoice.amount) - float(transaction.amount))
            reason_parts.append(f"amount difference {diff}")

        if invoice.currency and transaction.currency and invoice.currency.lower() == transaction.currency.lower():
            reason_parts.append("currency matches")

        desc_match = False
        if invoice.description and transaction.description:
            inv_words = set(invoice.description.lower().split())
            tx_words = set(transaction.description.lower().split())
            if inv_words & tx_words:
                desc_match = True
                reason_parts.append("description overlap")

        if heuristic_score >= 80:
            explanation = (
                f"Heuristic strongly suggests a match (score={heuristic_score}). "
                + ("; ".join(reason_parts) if reason_parts else "")
            )
            confidence = "high"
        elif heuristic_score >= 50:
            explanation = (
                f"Heuristic indicates a possible match (score={heuristic_score}). "
                + ("; ".join(reason_parts) if reason_parts else "")
            )
            confidence = "medium"
        else:
            explanation = (
                f"Heuristic suggests a low likelihood of match (score={heuristic_score}). "
                + ("; ".join(reason_parts) if reason_parts else "")
            )
            confidence = "low"

        # Keep explanation succinct
        if len(explanation.split()) > 60:
            explanation = " ".join(explanation.split()[:60]) + "..."

        return {"explanation": explanation.strip(), "confidence": confidence, "deterministic": True}

    def llm_explaination(
        self,
        invoice: 'InvoiceInput',
        transaction: 'TransactionInput',
        heuristic_score: float,
    ) -> Dict[str, Any]:
        """Call the OpenAI API to obtain a short explanation why an invoice and a transaction may match.

        Returns a dict with keys:
        - explanation: str (2-6 sentences ideally)
        - confidence: Optional[str] (low|medium|high)
        - deterministic: bool (true when the fallback is used)

        The function never sends tenant identifiers or PII beyond the allowed fields to the AI.
        """
        # Sanity defaults
        model = self.model
        timeout = self.timeout

        # Validate and limit context to allowed fields only
        safe_invoice = {
            "amount": invoice.amount,
            "date": invoice.date,
            "description": invoice.description,
        }
        safe_transaction = {
            "amount": transaction.amount,
            "date": transaction.date,
            "description": transaction.description,
        }

        # If OpenAI client or key missing - fallback deterministically
        api_key = os.environ.get("OPENAI_API_KEY")
        openai_client = None
        # Configure client
        try:
            if OpenAI is not None:
                openai_client = OpenAI(api_key=api_key)
        except Exception:
            print("AI client not available")

        if openai_client is None or not api_key:
            log.warning(
                "OpenAI client or API key not available, returning deterministic fallback.")
            return self.deterministic_explanation(invoice, transaction, heuristic_score)

        # Build a concise prompt that instructs the model to output JSON only
        system_prompt = (
            "You are a concise assistant that explains whether an invoice and a transaction are the same financial event. "
            "Return ONLY a JSON object with keys: explanation (a short 2-6 sentence explanation), and optional confidence ('low'|'medium'|'high'). "
            "Keep it factual based on the provided fields."
        )

        user_prompt = json.dumps(
            {
                "invoice": safe_invoice,
                "transaction": safe_transaction,
                "heuristic_score": heuristic_score,
            },
            default=str,
            ensure_ascii=False,
            indent=2,
        )

        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ]

        try:
            # Use Chat Completions API (compatible with openai python client)
            resp = openai_client.chat.completions.create(
                model=model,
                messages=messages,
                temperature=0.0,
                max_tokens=200,
            )

            content = None
            # Safe navigation of response - OpenAI client returns object with attributes
            try:
                # Access as object attributes (newer OpenAI client)
                if hasattr(resp, 'choices') and len(resp.choices) > 0:
                    message = resp.choices[0].message
                    if hasattr(message, 'content'):
                        content = message.content
            except Exception:
                # Fallback: try accessing as dict (older versions)
                try:
                    content = resp["choices"][0]["message"]["content"]
                except (TypeError, KeyError, IndexError):
                    content = None

            if not content:
                raise AIError("empty response from AI")

            # The model was instructed to return JSON; try to parse
            parsed = json.loads(content)

            explanation = parsed.get("explanation")
            confidence = parsed.get("confidence")

            if not explanation or not isinstance(explanation, str):
                raise AIError("invalid explanation in AI response")

            return {"explanation": explanation.strip(), "confidence": confidence, "deterministic": False}

        except Exception as exc:  # any failure => deterministic fallback
            log.exception("AI call failed or returned invalid data: %s", exc)
            return self.deterministic_explanation(invoice, transaction, heuristic_score)
