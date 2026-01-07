"""SQLAlchemy database models."""
from sqlalchemy import Column, Integer, Numeric, Enum as SQLEnum, DateTime
from sqlalchemy.sql import func

from core.enums import MatchStatus
from config.database import Base, engine


class MatchCandidate(Base):
    """SQLAlchemy model for matched candidates."""
    __tablename__ = 'matched_candidates'
    
    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, nullable=False)
    invoice_id = Column(Integer, nullable=False)
    bank_transaction_id = Column(Integer, nullable=False)
    score = Column(Numeric(precision=5, scale=2), nullable=False)
    status = Column(
        SQLEnum(MatchStatus, native_enum=True,
                name='matched_candidate_status'),
        nullable=False,
        default=MatchStatus.proposed
    )
    created_at = Column(DateTime, nullable=False, server_default=func.now())


# Create tables if not exist
Base.metadata.create_all(engine)
