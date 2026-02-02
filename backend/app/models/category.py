"""
Modèle pour les catégories personnalisées.
"""

from sqlalchemy import Column, Integer, String, Boolean, DateTime
from sqlalchemy.sql import func
from pydantic import BaseModel
from typing import Optional
from datetime import datetime

from .database import Base


class CategoryDB(Base):
    """Modèle SQLAlchemy pour les catégories personnalisées."""
    __tablename__ = "categories"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, nullable=False)
    type = Column(String, nullable=False)  # "recette" ou "depense"
    color = Column(String, default="#6366f1")  # Couleur hex pour l'UI
    icon = Column(String, default="tag")  # Nom de l'icône
    is_default = Column(Boolean, default=False)  # Catégories système
    created_at = Column(DateTime, default=func.now())


# Schémas Pydantic
class CategoryBase(BaseModel):
    name: str
    type: str  # "recette" ou "depense"
    color: Optional[str] = "#6366f1"
    icon: Optional[str] = "tag"


class CategoryCreate(CategoryBase):
    pass


class Category(CategoryBase):
    id: int
    is_default: bool
    created_at: datetime

    class Config:
        from_attributes = True


class CategoryUpdate(BaseModel):
    name: Optional[str] = None
    type: Optional[str] = None
    color: Optional[str] = None
    icon: Optional[str] = None
