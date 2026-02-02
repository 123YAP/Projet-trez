"""
Parser pour les relevés CSV de la Société Générale.

Format attendu:
- Séparateur: point-virgule (;)
- 6 lignes d'en-tête (banque, IBAN, type compte, date solde, montant solde, ligne vide)
- Colonnes: Date;Nature de l'opération;Débit;Crédit;Devise;Date de valeur;Libellé interbancaire
- Les détails d'une transaction s'étendent sur plusieurs lignes (lignes sans date)
"""

import csv
import hashlib
import re
from datetime import datetime
from io import StringIO
from typing import Optional
from dataclasses import dataclass, field


@dataclass
class ParsedTransaction:
    """Transaction extraite du CSV."""
    date_operation: datetime
    date_valeur: Optional[datetime]
    nature: str
    debit: Optional[float]
    credit: Optional[float]
    devise: str
    libelle_interbancaire: Optional[str]
    details: list[str] = field(default_factory=list)
    
    # Métadonnées du compte
    compte_iban: Optional[str] = None
    compte_nom: Optional[str] = None
    
    @property
    def montant(self) -> float:
        """Retourne le montant (négatif si débit, positif si crédit)."""
        if self.debit:
            return -self.debit
        return self.credit or 0.0
    
    @property
    def details_str(self) -> str:
        """Concatène les détails en une seule chaîne."""
        return " | ".join(self.details)
    
    @property
    def hash_unique(self) -> str:
        """Génère un hash unique pour éviter les doublons."""
        data = f"{self.date_operation}|{self.nature}|{self.debit}|{self.credit}|{self.details_str}"
        return hashlib.sha256(data.encode()).hexdigest()[:16]
    
    def to_dict(self) -> dict:
        """Convertit en dictionnaire pour l'API."""
        return {
            "date_operation": self.date_operation.strftime("%Y-%m-%d"),
            "date_valeur": self.date_valeur.strftime("%Y-%m-%d") if self.date_valeur else None,
            "nature": self.nature,
            "debit": self.debit,
            "credit": self.credit,
            "devise": self.devise,
            "libelle_interbancaire": self.libelle_interbancaire,
            "details": self.details_str,
            "compte_iban": self.compte_iban,
            "compte_nom": self.compte_nom,
            "hash_unique": self.hash_unique,
            "montant": self.montant,
        }


class SGCSVParser:
    """Parser pour les relevés CSV Société Générale."""
    
    def __init__(self):
        self.compte_iban: Optional[str] = None
        self.compte_nom: Optional[str] = None
        self.solde: Optional[float] = None
        self.date_solde: Optional[datetime] = None
    
    def parse(self, csv_content: str) -> list[ParsedTransaction]:
        """
        Parse le contenu CSV et retourne la liste des transactions.
        
        Args:
            csv_content: Contenu brut du fichier CSV
            
        Returns:
            Liste des transactions parsées
        """
        # Nettoyer le contenu (enlever BOM si présent)
        if csv_content.startswith('\ufeff'):
            csv_content = csv_content[1:]
        
        lines = csv_content.strip().split('\n')
        
        # Extraire les métadonnées de l'en-tête (6 premières lignes)
        self._parse_header(lines[:6])
        
        # Parser les transactions (à partir de la ligne 8, après l'en-tête des colonnes)
        transactions = self._parse_transactions(lines[7:])
        
        return transactions
    
    def _parse_header(self, header_lines: list[str]) -> None:
        """Extrait les métadonnées de l'en-tête."""
        for i, line in enumerate(header_lines):
            parts = self._split_csv_line(line)
            
            if i == 1 and len(parts) >= 2:
                # Ligne 2: IBAN et nom du compte
                self.compte_iban = self._clean_value(parts[0])
                self.compte_nom = self._clean_value(parts[1]) if len(parts) > 1 else None
            
            elif i == 4 and len(parts) >= 2:
                # Ligne 5: Solde
                self.solde = self._parse_amount(parts[1])
    
    def _parse_transactions(self, lines: list[str]) -> list[ParsedTransaction]:
        """Parse les lignes de transactions."""
        transactions: list[ParsedTransaction] = []
        current_transaction: Optional[ParsedTransaction] = None
        
        for line in lines:
            if not line.strip():
                continue
                
            parts = self._split_csv_line(line)
            if len(parts) < 7:
                continue
            
            date_str = self._clean_value(parts[0])
            
            if date_str:
                # Nouvelle transaction (ligne avec date)
                if current_transaction:
                    transactions.append(current_transaction)
                
                current_transaction = self._create_transaction(parts)
            
            elif current_transaction:
                # Ligne de détail (sans date) - appartient à la transaction courante
                detail = self._extract_detail(parts)
                if detail:
                    current_transaction.details.append(detail)
        
        # Ne pas oublier la dernière transaction
        if current_transaction:
            transactions.append(current_transaction)
        
        return transactions
    
    def _create_transaction(self, parts: list[str]) -> ParsedTransaction:
        """Crée une transaction à partir d'une ligne CSV."""
        return ParsedTransaction(
            date_operation=self._parse_date(self._clean_value(parts[0])),
            nature=self._clean_value(parts[1]),
            debit=self._parse_amount(parts[2]),
            credit=self._parse_amount(parts[3]),
            devise=self._clean_value(parts[4]) or "EUR",
            date_valeur=self._parse_date(self._clean_value(parts[5])) if parts[5].strip() else None,
            libelle_interbancaire=self._clean_value(parts[6]) if len(parts) > 6 else None,
            compte_iban=self.compte_iban,
            compte_nom=self.compte_nom,
        )
    
    def _extract_detail(self, parts: list[str]) -> Optional[str]:
        """Extrait le texte de détail d'une ligne sans date."""
        # Les détails sont généralement dans la colonne "Nature" (index 1)
        detail = self._clean_value(parts[1]) if len(parts) > 1 else None
        return detail if detail else None
    
    def _split_csv_line(self, line: str) -> list[str]:
        """Découpe une ligne CSV en tenant compte des guillemets."""
        reader = csv.reader(StringIO(line), delimiter=';', quotechar='"')
        try:
            return next(reader)
        except StopIteration:
            return []
    
    def _clean_value(self, value: str) -> Optional[str]:
        """Nettoie une valeur (enlève guillemets et espaces)."""
        if not value:
            return None
        cleaned = value.strip().strip('"').strip()
        return cleaned if cleaned else None
    
    def _parse_date(self, date_str: Optional[str]) -> Optional[datetime]:
        """Parse une date au format DD/MM/YYYY."""
        if not date_str:
            return None
        try:
            return datetime.strptime(date_str, "%d/%m/%Y")
        except ValueError:
            return None
    
    def _parse_amount(self, amount_str: str) -> Optional[float]:
        """
        Parse un montant au format français (1 234,56).
        Retourne toujours une valeur POSITIVE (la distinction débit/crédit
        est faite par la colonne, pas par le signe).
        
        Gère:
        - Espaces comme séparateur de milliers
        - Virgule comme séparateur décimal
        - Signe négatif avec tiret (ignoré, on prend la valeur absolue)
        """
        if not amount_str:
            return None
            
        cleaned = amount_str.strip().strip('"').strip()
        if not cleaned:
            return None
        
        # Enlever le signe négatif si présent (on veut toujours la valeur absolue)
        if cleaned.startswith('-'):
            cleaned = cleaned[1:]
        
        # Enlever les espaces (séparateurs de milliers)
        cleaned = cleaned.replace(' ', '').replace('\u00a0', '')
        
        # Remplacer la virgule par un point
        cleaned = cleaned.replace(',', '.')
        
        try:
            return float(cleaned)  # Toujours positif
        except ValueError:
            return None


# Fonction utilitaire pour usage direct
def parse_sg_csv(csv_content: str) -> list[dict]:
    """
    Parse un fichier CSV Société Générale et retourne les transactions.
    
    Args:
        csv_content: Contenu du fichier CSV
        
    Returns:
        Liste de dictionnaires représentant les transactions
    """
    parser = SGCSVParser()
    transactions = parser.parse(csv_content)
    return [t.to_dict() for t in transactions]
