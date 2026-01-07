"""Repository layer for database operations."""
from typing import List
from sqlalchemy.orm import sessionmaker

from core.models import MatchCandidate
from core.enums import MatchStatus
from core.types import Candidate
from config.database import engine


class MatchCandidateRepository:

    def __init__(self):
        """Initialize the repository with a session factory."""
        self.Session = sessionmaker(bind=engine)

    def save_candidates(self, candidates: List[Candidate]) -> List[MatchCandidate]:
        if not candidates:
            return []

        session = self.Session()
        saved_candidates = []
        try:
            for candidate in candidates:
                db_candidate = MatchCandidate(
                    tenant_id=candidate.tenant_id,
                    invoice_id=candidate.invoice_id,
                    bank_transaction_id=candidate.bank_transaction_id,
                    score=candidate.score,
                    status=MatchStatus.proposed
                )
                session.add(db_candidate)
                saved_candidates.append(db_candidate)

            # Flush to get IDs before commit
            session.flush()
            session.commit()

            # Refresh to ensure all fields (like created_at) are populated
            for db_candidate in saved_candidates:
                session.refresh(db_candidate)

            return saved_candidates
        except Exception as e:
            session.rollback()
            print(f"Error saving candidates to database: {e}")
            raise
        finally:
            session.close()
