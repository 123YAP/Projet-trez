"""
Modèle pour les notes de frais.
"""

from sqlalchemy import Column, Integer, String, Float, Date, DateTime, Text, JSON
from sqlalchemy.sql import func
from pydantic import BaseModel
from typing import Optional
from datetime import date, datetime

from .database import Base


class ExpenseReportDB(Base):
    """Modèle SQLAlchemy pour les notes de frais."""
    __tablename__ = "expense_reports"

    id = Column(Integer, primary_key=True, index=True)
    
    # Numérotation
    number = Column(String, unique=True, nullable=False)  # Ex: "NDF-2026-001"
    
    # Demandeur
    requester_name = Column(String, nullable=False)
    requester_email = Column(String, nullable=True)
    requester_iban = Column(String, nullable=True)  # Pour le remboursement
    requester_bic = Column(String, nullable=True)
    
    # Dates
    date_submitted = Column(Date, nullable=False)  # Date de soumission
    date_validated = Column(Date, nullable=True)   # Date de validation
    date_reimbursed = Column(Date, nullable=True)  # Date de remboursement
    
    # Lignes de dépenses (stockées en JSON)
    # [{date, description, amount, category, justificatif_path}]
    expenses = Column(JSON, nullable=False)
    
    # Total
    total = Column(Float, nullable=False)
    
    # Statut: pending, validated, reimbursed, rejected
    status = Column(String, default="pending")
    
    # Motif de rejet si applicable
    rejection_reason = Column(Text, nullable=True)
    
    # Notes/commentaires
    notes = Column(Text, nullable=True)
    
    # Compte bancaire de l'association pour le remboursement
    bank_account = Column(String, default="AECS")
    
    # Fichier PDF généré
    pdf_path = Column(String, nullable=True)
    
    # Métadonnées
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())


# Schémas Pydantic
class ExpenseLine(BaseModel):
    date: date
    description: str
    amount: float
    category: Optional[str] = None
    justificatif_filename: Optional[str] = None  # Nom du fichier uploadé


class ExpenseReportBase(BaseModel):
    number: Optional[str] = None  # Généré auto si non fourni
    
    requester_name: str
    requester_email: Optional[str] = None
    requester_iban: Optional[str] = None
    requester_bic: Optional[str] = None
    
    date_submitted: date
    
    expenses: list[ExpenseLine]
    
    bank_account: str = "AECS"
    notes: Optional[str] = None


class ExpenseReportCreate(ExpenseReportBase):
    pass


class ExpenseReport(ExpenseReportBase):
    id: int
    total: float
    status: str
    date_validated: Optional[date] = None
    date_reimbursed: Optional[date] = None
    rejection_reason: Optional[str] = None
    pdf_path: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class ExpenseReportUpdate(BaseModel):
    status: Optional[str] = None
    date_validated: Optional[date] = None
    date_reimbursed: Optional[date] = None
    rejection_reason: Optional[str] = None
    notes: Optional[str] = None
