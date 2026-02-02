"""
Repository pour accéder aux données via Google Sheets.
Remplace les requêtes SQLAlchemy.
"""

from typing import Optional, List, Dict, Any
from datetime import date, datetime
import json

from ..services.google_service import get_google_service


class GoogleRepository:
    """Repository générique pour Google Sheets."""
    
    def __init__(self, sheet_name: str):
        self.sheet_name = sheet_name
        self.gs = get_google_service()
    
    def get_all(self, filters: Dict[str, Any] = None) -> List[Dict[str, Any]]:
        """Récupère tous les enregistrements avec filtres optionnels."""
        rows = self.gs.get_all_rows(self.sheet_name)
        
        if not filters:
            return rows
        
        result = []
        for row in rows:
            match = True
            for key, value in filters.items():
                if value is None:
                    continue
                row_value = row.get(key)
                # Comparaison flexible
                if str(row_value) != str(value):
                    match = False
                    break
            if match:
                result.append(row)
        
        return result
    
    def get_by_id(self, id: int) -> Optional[Dict[str, Any]]:
        """Récupère un enregistrement par ID."""
        return self.gs.get_row_by_id(self.sheet_name, id)
    
    def create(self, data: Dict[str, Any]) -> Dict[str, Any]:
        """Crée un nouvel enregistrement."""
        # Générer l'ID
        data['id'] = self.gs.get_next_id(self.sheet_name)
        
        # Ajouter les timestamps
        now = datetime.now().isoformat()
        if 'created_at' not in data:
            data['created_at'] = now
        if 'updated_at' not in data:
            data['updated_at'] = now
        
        self.gs.add_row(self.sheet_name, data)
        return data
    
    def update(self, id: int, data: Dict[str, Any]) -> bool:
        """Met à jour un enregistrement."""
        data['updated_at'] = datetime.now().isoformat()
        return self.gs.update_row(self.sheet_name, id, data)
    
    def delete(self, id: int) -> bool:
        """Supprime un enregistrement."""
        return self.gs.delete_row(self.sheet_name, id)
    
    def bulk_delete(self, ids: List[int]) -> int:
        """Supprime plusieurs enregistrements en une seule opération."""
        return self.gs.bulk_delete_rows(self.sheet_name, ids)
    
    def count(self, filters: Dict[str, Any] = None) -> int:
        """Compte les enregistrements."""
        return len(self.get_all(filters))
    
    def find_one(self, filters: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        """Trouve un seul enregistrement."""
        rows = self.get_all(filters)
        return rows[0] if rows else None


# Repositories spécialisés

class TransactionRepository(GoogleRepository):
    def __init__(self):
        super().__init__('Transactions')
    
    def find_by_hash(self, hash_unique: str) -> Optional[Dict[str, Any]]:
        """Trouve une transaction par son hash."""
        return self.find_one({'hash_unique': hash_unique})
    
    def get_all_hashes(self) -> set:
        """Récupère tous les hash existants en une seule requête."""
        rows = self.get_all()
        return {row.get('hash_unique', '') for row in rows if row.get('hash_unique')}
    
    def bulk_create(self, data_list: List[Dict[str, Any]]) -> int:
        """Crée plusieurs transactions en batch."""
        if not data_list:
            return 0
        
        # Récupérer le prochain ID
        next_id = self.gs.get_next_id(self.sheet_name)
        now = datetime.now().isoformat()
        
        # Préparer les données avec IDs et timestamps
        for i, data in enumerate(data_list):
            data['id'] = next_id + i
            if 'created_at' not in data:
                data['created_at'] = now
            if 'updated_at' not in data:
                data['updated_at'] = now
        
        # Ajouter en batch
        return self.gs.add_rows_batch(self.sheet_name, data_list)
    
    def get_by_compte(self, compte_iban: str) -> List[Dict[str, Any]]:
        """Récupère les transactions d'un compte."""
        return self.get_all({'compte_iban': compte_iban})
    
    def get_uncategorized(self) -> List[Dict[str, Any]]:
        """Récupère les transactions non catégorisées."""
        rows = self.get_all()
        return [
            r for r in rows 
            if (not r.get('category_ids') or str(r.get('category_ids', '')).strip() == '') 
            and (not r.get('category_id') or str(r.get('category_id', '')).strip() == '')
        ]
    
    def get_by_date_range(self, start_date: date, end_date: date) -> List[Dict[str, Any]]:
        """Récupère les transactions dans une plage de dates."""
        rows = self.get_all()
        result = []
        for row in rows:
            date_str = row.get('date_operation', '')
            if date_str:
                try:
                    row_date = datetime.fromisoformat(date_str).date() if 'T' in date_str else datetime.strptime(date_str, '%Y-%m-%d').date()
                    if start_date <= row_date <= end_date:
                        result.append(row)
                except:
                    pass
        return result


class CategoryRepository(GoogleRepository):
    def __init__(self):
        super().__init__('Categories')
    
    def get_by_type(self, type_cat: str) -> List[Dict[str, Any]]:
        """Récupère les catégories par type (recette/depense)."""
        return self.get_all({'type': type_cat})
    
    def get_by_name(self, name: str) -> Optional[Dict[str, Any]]:
        """Trouve une catégorie par nom."""
        return self.find_one({'name': name})


class InvoiceRepository(GoogleRepository):
    def __init__(self):
        super().__init__('Invoices')
    
    def get_next_number(self, prefix: str = 'BE') -> str:
        """Génère le prochain numéro de facture."""
        rows = self.get_all()
        year = datetime.now().year
        
        # Trouver le dernier numéro de l'année
        max_num = 0
        for row in rows:
            number = row.get('number', '')
            if number.startswith(f'{prefix}-{year}-'):
                try:
                    num = int(number.split('-')[-1])
                    max_num = max(max_num, num)
                except:
                    pass
        
        return f"{prefix}-{year}-{max_num + 1:03d}"
    
    def get_unpaid(self) -> List[Dict[str, Any]]:
        """Récupère les factures non payées."""
        rows = self.get_all()
        return [r for r in rows if not r.get('is_paid') or r.get('is_paid') == 'False' or r.get('is_paid') == '0']


class ExpenseReportRepository(GoogleRepository):
    def __init__(self):
        super().__init__('ExpenseReports')
    
    def get_next_number(self) -> str:
        """Génère le prochain numéro de note de frais."""
        rows = self.get_all()
        year = datetime.now().year
        
        max_num = 0
        for row in rows:
            number = row.get('number', '')
            if number.startswith(f'NDF-{year}-'):
                try:
                    num = int(number.split('-')[-1])
                    max_num = max(max_num, num)
                except:
                    pass
        
        return f"NDF-{year}-{max_num + 1:03d}"
    
    def get_by_status(self, status: str) -> List[Dict[str, Any]]:
        """Récupère les notes de frais par statut."""
        return self.get_all({'status': status})


class ScheduledPaymentRepository(GoogleRepository):
    def __init__(self):
        super().__init__('ScheduledPayments')
    
    def get_pending(self) -> List[Dict[str, Any]]:
        """Récupère les paiements en attente."""
        return self.get_all({'status': 'pending'})
    
    def get_overdue(self) -> List[Dict[str, Any]]:
        """Récupère les paiements en retard."""
        rows = self.get_all({'status': 'pending'})
        today = date.today()
        overdue = []
        
        for row in rows:
            due_date_str = row.get('due_date', '')
            if due_date_str:
                try:
                    due_date = datetime.fromisoformat(due_date_str).date() if 'T' in due_date_str else datetime.strptime(due_date_str, '%Y-%m-%d').date()
                    if due_date < today:
                        overdue.append(row)
                except:
                    pass
        
        return overdue
    
    def mark_overdue(self):
        """Marque les paiements en retard."""
        overdue = self.get_overdue()
        for payment in overdue:
            self.update(payment['id'], {'status': 'overdue'})
        return len(overdue)


# Instances singleton
_transaction_repo = None
_category_repo = None
_invoice_repo = None
_expense_report_repo = None
_scheduled_payment_repo = None


def get_transaction_repo() -> TransactionRepository:
    global _transaction_repo
    if _transaction_repo is None:
        _transaction_repo = TransactionRepository()
    return _transaction_repo


def get_category_repo() -> CategoryRepository:
    global _category_repo
    if _category_repo is None:
        _category_repo = CategoryRepository()
    return _category_repo


def get_invoice_repo() -> InvoiceRepository:
    global _invoice_repo
    if _invoice_repo is None:
        _invoice_repo = InvoiceRepository()
    return _invoice_repo


def get_expense_report_repo() -> ExpenseReportRepository:
    global _expense_report_repo
    if _expense_report_repo is None:
        _expense_report_repo = ExpenseReportRepository()
    return _expense_report_repo


def get_scheduled_payment_repo() -> ScheduledPaymentRepository:
    global _scheduled_payment_repo
    if _scheduled_payment_repo is None:
        _scheduled_payment_repo = ScheduledPaymentRepository()
    return _scheduled_payment_repo
