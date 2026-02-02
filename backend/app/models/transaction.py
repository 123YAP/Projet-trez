from sqlalchemy import Column, Integer, String, Float, Date, DateTime, ForeignKey
from sqlalchemy.sql import func
from pydantic import BaseModel
from datetime import date, datetime
from typing import Optional

from .database import Base


class TransactionDB(Base):
    """Modèle SQLAlchemy pour les transactions en base."""
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)
    
    # Infos de base
    date_operation = Column(Date, nullable=False, index=True)
    date_valeur = Column(Date, nullable=True)
    nature = Column(String, nullable=False)
    
    # Montants (un seul sera rempli)
    debit = Column(Float, nullable=True)
    credit = Column(Float, nullable=True)
    devise = Column(String, default="EUR")
    
    # Détails
    libelle_interbancaire = Column(String, nullable=True)
    details = Column(String, nullable=True)
    
    # Catégorisation - référence à la table categories
    category_id = Column(Integer, ForeignKey("categories.id"), nullable=True)
    justificatif_path = Column(String, nullable=True)
    
    # Métadonnées du compte
    compte_iban = Column(String, nullable=True, index=True)
    compte_nom = Column(String, nullable=True)
    import_date = Column(DateTime, default=func.now())
    
    # Pour éviter les doublons
    hash_unique = Column(String, unique=True, index=True)


# Schémas Pydantic pour l'API
class TransactionBase(BaseModel):
    date_operation: date
    date_valeur: Optional[date] = None
    nature: str
    debit: Optional[float] = None
    credit: Optional[float] = None
    devise: str = "EUR"
    libelle_interbancaire: Optional[str] = None
    details: Optional[str] = None
    category_id: Optional[int] = None
    justificatif_path: Optional[str] = None
    compte_iban: Optional[str] = None
    compte_nom: Optional[str] = None


class TransactionCreate(TransactionBase):
    hash_unique: str


class Transaction(TransactionBase):
    id: int
    import_date: datetime
    hash_unique: str

    class Config:
        from_attributes = True


class TransactionUpdate(BaseModel):
    category_id: Optional[int] = None
    justificatif_path: Optional[str] = None
