"""
Modèle pour les factures.
"""

from sqlalchemy import Column, Integer, String, Float, Date, DateTime, Text, JSON
from sqlalchemy.sql import func
from pydantic import BaseModel
from typing import Optional
from datetime import date, datetime

from .database import Base


class InvoiceDB(Base):
    """Modèle SQLAlchemy pour les factures."""
    __tablename__ = "invoices"

    id = Column(Integer, primary_key=True, index=True)
    
    # Numérotation
    number = Column(String, unique=True, nullable=False)  # Ex: "FA-2025-001"
    
    # Dates
    date_emission = Column(Date, nullable=False)
    date_echeance = Column(Date, nullable=True)
    
    # Client
    client_name = Column(String, nullable=False)
    client_address = Column(Text, nullable=True)
    client_email = Column(String, nullable=True)
    client_siret = Column(String, nullable=True)
    
    # Émetteur (l'association)
    emitter_name = Column(String, default="AECS - Association des Élèves de CentraleSupélec")
    emitter_address = Column(Text, nullable=True)
    emitter_siret = Column(String, nullable=True)
    
    # Lignes de facturation (stockées en JSON)
    lines = Column(JSON, nullable=False)  # [{description, quantity, unit_price, total}]
    
    # Totaux
    subtotal = Column(Float, nullable=False)  # HT
    tax_rate = Column(Float, default=0)  # TVA en % (0 pour asso)
    tax_amount = Column(Float, default=0)
    total = Column(Float, nullable=False)  # TTC
    
    # Paiement
    payment_method = Column(String, nullable=True)  # Virement, Chèque, etc.
    payment_reference = Column(String, nullable=True)  # IBAN, etc.
    bank_account = Column(String, default="AECS")  # Clé du compte bancaire
    is_paid = Column(Integer, default=0)  # 0 = non payé, 1 = payé
    paid_date = Column(Date, nullable=True)
    
    # Notes
    notes = Column(Text, nullable=True)
    
    # Signature (base64 PNG)
    signature_data = Column(Text, nullable=True)
    
    # Fichier PDF généré
    pdf_path = Column(String, nullable=True)
    
    # Métadonnées
    created_at = Column(DateTime, default=func.now())
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now())


# Schémas Pydantic
class InvoiceLine(BaseModel):
    description: str
    quantity: float = 1
    unit_price: float
    total: Optional[float] = None  # Calculé automatiquement


class InvoiceBase(BaseModel):
    number: Optional[str] = None  # Généré auto si non fourni
    date_emission: date
    date_echeance: Optional[date] = None
    
    client_name: str
    client_address: Optional[str] = None
    client_email: Optional[str] = None
    client_siret: Optional[str] = None
    
    emitter_name: str = "AECS - Association des Élèves de CentraleSupélec"
    emitter_address: Optional[str] = "3 rue Joliot-Curie, 91190 Gif-sur-Yvette"
    emitter_siret: Optional[str] = None
    
    lines: list[InvoiceLine]
    
    tax_rate: float = 0
    
    payment_method: Optional[str] = "Virement bancaire"
    payment_reference: Optional[str] = None
    bank_account: str = "AECS"  # Clé du compte bancaire (AECS, AECS LA GUILDE, etc.)
    
    notes: Optional[str] = None
    signature_data: Optional[str] = None  # Signature en base64 PNG


class InvoiceCreate(InvoiceBase):
    pass


class Invoice(InvoiceBase):
    id: int
    subtotal: float
    tax_amount: float
    total: float
    is_paid: bool
    paid_date: Optional[date] = None
    pdf_path: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class InvoiceUpdate(BaseModel):
    is_paid: Optional[bool] = None
    paid_date: Optional[date] = None
    notes: Optional[str] = None
