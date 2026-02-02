from sqlalchemy import Column, Integer, String, Float, Date, DateTime, Text, Boolean
from sqlalchemy.sql import func
from pydantic import BaseModel
from typing import Optional
from datetime import date, datetime

from .database import Base


class ScheduledPaymentDB(Base):
    """Modèle pour les paiements à venir / échéances"""
    __tablename__ = "scheduled_payments"

    id = Column(Integer, primary_key=True, index=True)
    
    # Informations de base
    title = Column(String, nullable=False)  # Ex: "Loyer local", "Cotisation CVEC"
    description = Column(Text, nullable=True)
    
    # Montant et type
    amount = Column(Float, nullable=False)
    payment_type = Column(String, default="expense")  # "expense" ou "income"
    
    # Bénéficiaire / Payeur
    counterpart_name = Column(String, nullable=True)  # Nom du destinataire ou payeur
    counterpart_iban = Column(String, nullable=True)
    
    # Dates
    due_date = Column(Date, nullable=False)  # Date d'échéance
    
    # Récurrence
    is_recurring = Column(Boolean, default=False)
    recurrence_type = Column(String, nullable=True)  # "monthly", "quarterly", "yearly", "weekly"
    recurrence_end_date = Column(Date, nullable=True)  # Fin de la récurrence
    
    # Catégorie et compte
    category = Column(String, nullable=True)
    bank_account = Column(String, default="AECS")  # Compte concerné
    
    # Statut
    status = Column(String, default="pending")  # "pending", "paid", "cancelled", "overdue"
    paid_date = Column(Date, nullable=True)
    paid_amount = Column(Float, nullable=True)  # Montant réellement payé
    
    # Lien avec facture/note de frais
    linked_invoice_id = Column(Integer, nullable=True)
    linked_expense_report_id = Column(Integer, nullable=True)
    
    # Notes et priorité
    notes = Column(Text, nullable=True)
    priority = Column(String, default="normal")  # "low", "normal", "high", "urgent"
    
    # Métadonnées
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())


# Schémas Pydantic
class ScheduledPaymentBase(BaseModel):
    title: str
    description: Optional[str] = None
    amount: float
    payment_type: str = "expense"
    counterpart_name: Optional[str] = None
    counterpart_iban: Optional[str] = None
    due_date: date
    is_recurring: bool = False
    recurrence_type: Optional[str] = None
    recurrence_end_date: Optional[date] = None
    category: Optional[str] = None
    bank_account: str = "AECS"
    notes: Optional[str] = None
    priority: str = "normal"


class ScheduledPaymentCreate(ScheduledPaymentBase):
    pass


class ScheduledPaymentUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    amount: Optional[float] = None
    payment_type: Optional[str] = None
    counterpart_name: Optional[str] = None
    counterpart_iban: Optional[str] = None
    due_date: Optional[date] = None
    is_recurring: Optional[bool] = None
    recurrence_type: Optional[str] = None
    recurrence_end_date: Optional[date] = None
    category: Optional[str] = None
    bank_account: Optional[str] = None
    status: Optional[str] = None
    paid_date: Optional[date] = None
    paid_amount: Optional[float] = None
    notes: Optional[str] = None
    priority: Optional[str] = None


class ScheduledPayment(ScheduledPaymentBase):
    id: int
    status: str
    paid_date: Optional[date] = None
    paid_amount: Optional[float] = None
    linked_invoice_id: Optional[int] = None
    linked_expense_report_id: Optional[int] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
