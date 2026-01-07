"""Core enums for the application."""
import enum


class MatchStatus(enum.Enum):
    """Status enum for matched candidates."""
    proposed = "proposed"
    rejected = "rejected"
    confirmed = "confirmed"

