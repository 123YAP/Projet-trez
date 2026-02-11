"""
API FastAPI pour la gestion de trésorerie AECS.
Version Google Sheets - Plus de base de données SQLite.
"""

from fastapi import FastAPI, UploadFile, File, HTTPException, Depends, Query, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from typing import Optional, List
from datetime import date, datetime
from pydantic import BaseModel
import os
import json
import hashlib
import logging

from .parser import SGCSVParser
from .repositories import (
    get_transaction_repo,
    get_category_repo,
    get_invoice_repo,
    get_expense_report_repo,
    get_scheduled_payment_repo,
)
from .services.pdf_generator import InvoicePDFGenerator, get_bank_accounts
from .services.expense_pdf_generator import ExpenseReportPDFGenerator
from .services.google_service import get_google_service
from .services.auth_service import (
    authenticate_user,
    create_access_token,
    get_current_user,
    verify_token,
)

# Configure logging
logger = logging.getLogger(__name__)

app = FastAPI(
    title="AECS Tresorerie API",
    description="API de gestion de tresorerie pour associations (Google Sheets)",
    version="2.0.0"
)

# Configuration CORS pour le frontend (permet l'accès LAN)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Autorise toutes les origines pour le mode LAN
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
async def root():
    """Point d'entree de l'API."""
    return {
        "message": "AECS Tresorerie API",
        "version": "2.0.0",
        "storage": "Google Sheets"
    }


# ==========================================
# AUTHENTIFICATION
# ==========================================

class LoginRequest(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    username: str
    role: str


@app.post("/api/auth/login", response_model=TokenResponse)
async def login(request: LoginRequest):
    """Authentifie un utilisateur et retourne un token JWT."""
    user = authenticate_user(request.username, request.password)
    
    if not user:
        raise HTTPException(
            status_code=401,
            detail="Nom d'utilisateur ou mot de passe incorrect"
        )
    
    access_token = create_access_token(
        data={"sub": user["username"], "role": user["role"]}
    )
    
    return TokenResponse(
        access_token=access_token,
        username=user["username"],
        role=user["role"]
    )


@app.get("/api/auth/verify")
async def verify_auth(current_user: dict = Depends(get_current_user)):
    """Verifie si le token est valide."""
    return {
        "valid": True,
        "username": current_user["username"],
        "role": current_user["role"]
    }


@app.get("/api/auth/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    """Retourne les infos de l'utilisateur connecte."""
    return current_user


# ==========================================
# IMPORT DE RELEVES
# ==========================================

@app.post("/api/import/csv")
async def import_csv(file: UploadFile = File(...)):
    """Importe un fichier CSV de releve bancaire."""
    if not file.filename.endswith('.csv'):
        raise HTTPException(status_code=400, detail="Le fichier doit etre un CSV")
    
    try:
        content = await file.read()
        content_str = content.decode('latin-1')
        
        parser = SGCSVParser()
        parsed_transactions = parser.parse(content_str)
        
        # Recuperer les infos du compte depuis le parser
        compte_info = {
            'iban': parser.compte_iban,
            'nom': parser.compte_nom
        }
        
        # Convertir en dictionnaires
        transactions = [t.to_dict() for t in parsed_transactions]
        
        repo = get_transaction_repo()
        
        # Recuperer tous les hash existants en UNE SEULE requete
        existing_hashes = repo.get_all_hashes()
        
        # Preparer les transactions a importer (filtrer les doublons localement)
        transactions_to_import = []
        duplicates = 0
        
        for t in transactions:
            # Creer un hash unique
            hash_data = f"{t['date_operation']}_{t['nature']}_{t['debit']}_{t['credit']}_{t.get('details', '')}"
            hash_unique = hashlib.md5(hash_data.encode()).hexdigest()[:16]
            
            # Verifier les doublons localement
            if hash_unique in existing_hashes:
                duplicates += 1
                continue
            
            # Ajouter le hash au set pour eviter les doublons dans le meme fichier
            existing_hashes.add(hash_unique)
            
            # Preparer les donnees - garder les valeurs originales du parser
            # debit/credit sont None ou un float positif
            debit_val = t.get('debit')  # None ou montant positif
            credit_val = t.get('credit')  # None ou montant positif
            montant_val = t.get('montant', 0)
            
            transaction_data = {
                'date_operation': t['date_operation'],
                'date_valeur': t.get('date_valeur'),
                'nature': t['nature'],
                'debit': debit_val if debit_val is not None else '',
                'credit': credit_val if credit_val is not None else '',
                'devise': t.get('devise', 'EUR'),
                'libelle_interbancaire': t.get('libelle_interbancaire'),
                'details': t.get('details'),
                'compte_iban': compte_info.get('iban'),
                'compte_nom': compte_info.get('nom'),
                'import_date': datetime.now().isoformat(),
                'hash_unique': hash_unique,
                'category_ids': '',  # Comma-separated list of category IDs
                'justificatif_path': '',
                # Inclure montant pour l'affichage frontend (signe: negatif=debit, positif=credit)
                'montant': montant_val,
            }
            
            transactions_to_import.append(transaction_data)
        
        # Importer toutes les transactions en UNE SEULE requete batch
        imported = repo.bulk_create(transactions_to_import) if transactions_to_import else 0
        
        return {
            "success": True,
            "filename": file.filename,
            "compte": compte_info,
            "stats": {
                "total_parsed": len(transactions),
                "imported": imported,
                "duplicates": duplicates,
                "errors": 0
            },
            "transactions": transactions_to_import  # Retourner les transactions importees pour l'apercu
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur lors du parsing: {str(e)}")


# ==========================================
# TRANSACTIONS
# ==========================================

@app.get("/api/transactions")
async def get_transactions(
    compte: Optional[str] = None,
    category_id: Optional[int] = None,
    non_categorise_only: bool = False,
    non_categorise: bool = False,  # Alias for backward compatibility
    date_debut: Optional[str] = None,
    date_fin: Optional[str] = None,
    type_operation: Optional[str] = None,
    montant_min: Optional[float] = None,
    montant_max: Optional[float] = None,
    search: Optional[str] = None,
    limit: int = 500,
    group_by_compte: bool = False,
):
    """Liste les transactions avec filtres."""
    repo = get_transaction_repo()
    
    if non_categorise_only or non_categorise:
        transactions = repo.get_uncategorized()
    else:
        transactions = repo.get_all()
    
    # Faire une copie pour ne pas modifier le cache
    transactions = [dict(t) for t in transactions]
    
    # Appliquer les filtres
    if compte:
        transactions = [t for t in transactions if compte in str(t.get('compte_iban', ''))]
    
    if category_id:
        # Filter by category - check if category_id is in the comma-separated list
        transactions = [
            t for t in transactions 
            if str(category_id) in str(t.get('category_ids', '')).split(',')
            or str(category_id) == str(t.get('category_id', ''))  # Backward compat
        ]
    
    if date_debut:
        transactions = [t for t in transactions if str(t.get('date_operation', '')) >= date_debut]
    
    if date_fin:
        transactions = [t for t in transactions if str(t.get('date_operation', '')) <= date_fin]
    
    # Filtre par type d'operation (debit/credit)
    if type_operation == 'debit':
        transactions = [t for t in transactions if float(t.get('debit') or 0) > 0]
    elif type_operation == 'credit':
        transactions = [t for t in transactions if float(t.get('credit') or 0) > 0]
    
    # Filtre par montant
    if montant_min is not None:
        transactions = [t for t in transactions if abs(float(t.get('montant') or 0)) >= montant_min]
    if montant_max is not None:
        transactions = [t for t in transactions if abs(float(t.get('montant') or 0)) <= montant_max]
    
    # Filtre par recherche textuelle
    if search:
        search_lower = search.lower()
        transactions = [t for t in transactions if 
            search_lower in str(t.get('nature', '')).lower() or
            search_lower in str(t.get('details', '')).lower() or
            search_lower in str(t.get('libelle_interbancaire', '')).lower()
        ]
    
    # Trier par date
    transactions.sort(key=lambda x: x.get('date_operation', ''), reverse=True)
    
    # Limiter le nombre de resultats
    transactions = transactions[:limit]
    
    # Ajouter les infos de categories (support multi-categories)
    cat_repo = get_category_repo()
    all_categories = cat_repo.get_all()
    
    # Build dict - normalize all IDs to strings
    categories = {}
    for c in all_categories:
        cid = c.get('id')
        if cid is not None and str(cid).strip():
            # Normalize ID - convert "1.0" -> "1", etc.
            normalized_id = str(cid).strip()
            try:
                # Try to convert to int if it's numeric
                if normalized_id.replace('.', '', 1).replace('-', '', 1).isdigit():
                    normalized_id = str(int(float(normalized_id)))
            except:
                pass
            categories[normalized_id] = c
    
    logger.info(f"[CATEGORIES] {len(categories)} categories loaded, IDs: {list(categories.keys())}")
    
    matched_count = 0
    unmatched_count = 0
    
    for t in transactions:
        # Parse category_ids (comma-separated string)
        cat_ids_raw = t.get('category_ids', '') or t.get('category_id', '')  # Backward compat
        
        cat_list = []
        if cat_ids_raw and str(cat_ids_raw).strip():
            # Split by comma and normalize each ID
            id_strings = str(cat_ids_raw).split(',')
            for id_str in id_strings:
                id_str = id_str.strip()
                if not id_str:
                    continue
                
                # Normalize
                try:
                    if id_str.replace('.', '', 1).replace('-', '', 1).isdigit():
                        id_str = str(int(float(id_str)))
                except:
                    pass
                
                if id_str in categories:
                    cat_list.append(categories[id_str])
                    matched_count += 1
                else:
                    unmatched_count += 1
                    logger.warning(f"[CATEGORIES] Transaction {t.get('id')}: category_id '{id_str}' not found")
        
        # Set categories array (for multi-category support)
        t['categories'] = cat_list
        # Keep 'category' for backward compatibility (first category or None)
        t['category'] = cat_list[0] if cat_list else None
        
        # S'assurer que montant existe (pour les anciennes donnees)
        if not t.get('montant'):
            debit = float(t.get('debit') or 0)
            credit = float(t.get('credit') or 0)
            t['montant'] = credit - debit if credit else -debit
    
    logger.info(f"[CATEGORIES] Summary: {matched_count} matched, {unmatched_count} unmatched")
    
    return {"transactions": transactions, "count": len(transactions)}


@app.get("/api/transactions/{transaction_id}/debug")
async def debug_transaction(transaction_id: int):
    """Debug endpoint pour voir les données brutes d'une transaction."""
    repo = get_transaction_repo()
    transaction = repo.get_by_id(transaction_id)
    
    if not transaction:
        raise HTTPException(status_code=404, detail="Transaction non trouvee")
    
    # Get category info
    cat_repo = get_category_repo()
    categories = cat_repo.get_all()
    
    cat_ids_raw = transaction.get('category_ids', '')
    parsed_ids = [s.strip() for s in str(cat_ids_raw).split(',') if s.strip()]
    
    return {
        "transaction": transaction,
        "category_ids_raw": cat_ids_raw,
        "category_ids_parsed": parsed_ids,
        "category_id_old": transaction.get('category_id'),  # Old field for backward compat
        "all_categories": categories,
    }


@app.get("/api/transactions/comptes")
async def get_comptes():
    """Liste les comptes bancaires avec leurs stats."""
    repo = get_transaction_repo()
    transactions = repo.get_all()
    
    comptes = {}
    for t in transactions:
        iban = t.get('compte_iban') or 'Inconnu'
        if iban not in comptes:
            comptes[iban] = {
                'iban': iban,
                'nom': t.get('compte_nom'),
                'nb_transactions': 0,
                'total_credits': 0,
                'total_debits': 0,
            }
        comptes[iban]['nb_transactions'] += 1
        comptes[iban]['total_credits'] += float(t.get('credit') or 0)
        comptes[iban]['total_debits'] += float(t.get('debit') or 0)
    
    for c in comptes.values():
        c['solde'] = c['total_credits'] - c['total_debits']
    
    return {"comptes": list(comptes.values())}


class TransactionUpdate(BaseModel):
    category_ids: Optional[List[int]] = None
    category_id: Optional[int] = None  # Backward compatibility


@app.patch("/api/transactions/{transaction_id}")
async def update_transaction(transaction_id: int, update: TransactionUpdate):
    """Met a jour une transaction (categories)."""
    repo = get_transaction_repo()
    
    logger.info(f"[UPDATE] PATCH /api/transactions/{transaction_id}")
    
    # First check the transaction exists
    before_tx = repo.get_by_id(transaction_id)
    if not before_tx:
        logger.error(f"[UPDATE] Transaction {transaction_id} not found!")
        raise HTTPException(status_code=404, detail="Transaction non trouvee")
    
    logger.info(f"[UPDATE] Before: category_ids = '{before_tx.get('category_ids', '')}'")
    
    update_data = {}
    
    # Support both single category (backward compat) and multiple categories
    if update.category_ids is not None:
        # Multi-category mode
        cat_ids_str = ','.join(str(cid) for cid in update.category_ids)
        update_data['category_ids'] = cat_ids_str
        logger.info(f"[UPDATE] Setting category_ids = '{cat_ids_str}'")
    elif update.category_id is not None:
        # Single category mode (backward compat)
        update_data['category_ids'] = str(update.category_id)
        logger.info(f"[UPDATE] Setting category_ids = '{update.category_id}' (single mode)")
    
    if update_data:
        success = repo.update(transaction_id, update_data)
        logger.info(f"[UPDATE] Update returned: {success}")
        
        if not success:
            raise HTTPException(status_code=404, detail="Transaction non trouvee")
        
        # Verify the update
        updated_tx = repo.get_by_id(transaction_id)
        if updated_tx:
            logger.info(f"[UPDATE] After: category_ids = '{updated_tx.get('category_ids', '')}' (type: {type(updated_tx.get('category_ids', '')).__name__})")
        else:
            logger.error(f"[UPDATE] Transaction {transaction_id} not found after update!")
    
    return {"success": True}


@app.delete("/api/transactions/{transaction_id}")
async def delete_transaction(transaction_id: int):
    """Supprime une transaction."""
    repo = get_transaction_repo()
    success = repo.delete(transaction_id)
    
    if not success:
        raise HTTPException(status_code=404, detail="Transaction non trouvee")
    
    return {"success": True}


@app.post("/api/transactions/{transaction_id}/categories/{category_id}")
async def add_category_to_transaction(transaction_id: int, category_id: int):
    """Ajoute une catégorie à une transaction."""
    repo = get_transaction_repo()
    
    tx = repo.get_by_id(transaction_id)
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction non trouvee")
    
    # Get current category IDs
    current_ids = str(tx.get('category_ids', '')).strip()
    id_list = [s.strip() for s in current_ids.split(',') if s.strip()]
    
    # Add new category if not already present
    cat_id_str = str(category_id)
    if cat_id_str not in id_list:
        id_list.append(cat_id_str)
        new_ids = ','.join(id_list)
        repo.update(transaction_id, {'category_ids': new_ids})
        logger.info(f"[CATEGORIES] Added category {category_id} to transaction {transaction_id}: '{new_ids}'")
    
    return {"success": True, "category_ids": id_list}


@app.delete("/api/transactions/{transaction_id}/categories/{category_id}")
async def remove_category_from_transaction(transaction_id: int, category_id: int):
    """Retire une catégorie d'une transaction."""
    repo = get_transaction_repo()
    
    tx = repo.get_by_id(transaction_id)
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction non trouvee")
    
    # Get current category IDs
    current_ids = str(tx.get('category_ids', '')).strip()
    id_list = [s.strip() for s in current_ids.split(',') if s.strip()]
    
    # Remove category
    cat_id_str = str(category_id)
    if cat_id_str in id_list:
        id_list.remove(cat_id_str)
        new_ids = ','.join(id_list)
        repo.update(transaction_id, {'category_ids': new_ids})
        logger.info(f"[CATEGORIES] Removed category {category_id} from transaction {transaction_id}: '{new_ids}'")
    
    return {"success": True, "category_ids": id_list}


class BulkDeleteRequest(BaseModel):
    ids: List[int]


@app.post("/api/transactions/bulk-delete")
async def bulk_delete_transactions(request: BulkDeleteRequest):
    """Supprime plusieurs transactions en une seule fois."""
    repo = get_transaction_repo()
    deleted_count = repo.bulk_delete(request.ids)
    
    return {"success": True, "deleted": deleted_count}


@app.post("/api/transactions/{transaction_id}/attachment")
async def upload_transaction_attachment(transaction_id: int, file: UploadFile = File(...)):
    """Upload un justificatif pour une transaction."""
    repo = get_transaction_repo()
    gs = get_google_service()
    
    # Check transaction exists
    tx = repo.get_by_id(transaction_id)
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction non trouvee")
    
    try:
        # Read file content
        content = await file.read()
        
        # Generate filename with transaction ID
        file_ext = os.path.splitext(file.filename)[1]
        drive_filename = f"tx_{transaction_id}_justificatif{file_ext}"
        
        # Get current year for folder organization
        current_year = datetime.now().year
        
        # Create year folder and Justificatifs subfolder if needed
        year_folder_id = gs.get_or_create_folder(str(current_year))
        justificatifs_folder_id = gs.get_or_create_folder("Justificatifs", parent_id=year_folder_id)
        
        # Upload to Google Drive in the Justificatifs folder
        file_id = gs.upload_bytes(
            content, 
            drive_filename, 
            file.content_type or 'application/octet-stream',
            folder_id=justificatifs_folder_id
        )
        
        if not file_id:
            raise HTTPException(status_code=500, detail="Erreur lors de l'upload vers Google Drive")
        
        # Update transaction with file ID and link
        file_link = gs.get_file_link(file_id)
        repo.update(transaction_id, {
            'justificatif_path': file_id,  # Store file_id for later download
            'justificatif_link': file_link,  # Store link for quick access
            'justificatif_filename': file.filename
        })
        
        logger.info(f"[ATTACHMENT] Uploaded {file.filename} for transaction {transaction_id}: {file_id} in /{current_year}/Justificatifs")
        
        return {
            "success": True,
            "file_id": file_id,
            "file_link": file_link,
            "filename": file.filename
        }
    except Exception as e:
        logger.error(f"[ATTACHMENT] Error uploading: {e}")
        raise HTTPException(status_code=500, detail=f"Erreur lors de l'upload: {str(e)}")


@app.get("/api/transactions/{transaction_id}/attachment")
async def download_transaction_attachment(transaction_id: int):
    """Télécharge le justificatif d'une transaction."""
    repo = get_transaction_repo()
    gs = get_google_service()
    
    tx = repo.get_by_id(transaction_id)
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction non trouvee")
    
    file_id = tx.get('justificatif_path')
    if not file_id:
        raise HTTPException(status_code=404, detail="Aucun justificatif pour cette transaction")
    
    try:
        # Download from Google Drive
        content = gs.download_file(file_id)
        if not content:
            raise HTTPException(status_code=404, detail="Fichier introuvable sur Google Drive")
        
        filename = tx.get('justificatif_filename', 'justificatif')
        
        return Response(
            content=content,
            media_type="application/octet-stream",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'}
        )
    except Exception as e:
        logger.error(f"[ATTACHMENT] Error downloading: {e}")
        raise HTTPException(status_code=500, detail=f"Erreur lors du téléchargement: {str(e)}")


@app.delete("/api/transactions/{transaction_id}/attachment")
async def delete_transaction_attachment(transaction_id: int):
    """Supprime le justificatif d'une transaction."""
    repo = get_transaction_repo()
    gs = get_google_service()
    
    tx = repo.get_by_id(transaction_id)
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction non trouvee")
    
    file_id = tx.get('justificatif_path')
    if file_id:
        # Delete from Google Drive
        gs.delete_file(file_id)
    
    # Clear justificatif fields
    repo.update(transaction_id, {
        'justificatif_path': '',
        'justificatif_link': '',
        'justificatif_filename': ''
    })
    
    return {"success": True}


# ==========================================
# CATEGORIES
# ==========================================

class CategoryCreate(BaseModel):
    name: str
    type: str = "depense"
    color: str = "#3B82F6"
    icon: str = "tag"


@app.get("/api/categories")
async def get_categories(type: Optional[str] = None):
    """Liste les categories."""
    repo = get_category_repo()
    
    if type:
        categories = repo.get_by_type(type)
    else:
        categories = repo.get_all()
    
    logger.info(f"GET /api/categories returning {len(categories)} categories")
    if categories:
        logger.info(f"First category: {categories[0]}")
    
    return {"categories": categories}


@app.post("/api/categories")
async def create_category(category: CategoryCreate):
    """Cree une nouvelle categorie."""
    repo = get_category_repo()
    
    # Verifier si la categorie existe deja
    existing = repo.get_by_name(category.name)
    if existing:
        raise HTTPException(status_code=400, detail="Cette categorie existe deja")
    
    data = {
        'name': category.name,
        'type': category.type,
        'color': category.color,
        'icon': category.icon,
        'is_default': False,
    }
    
    result = repo.create(data)
    return result


@app.delete("/api/categories/{category_id}")
async def delete_category(category_id: int):
    """Supprime une categorie."""
    repo = get_category_repo()
    success = repo.delete(category_id)
    
    if not success:
        raise HTTPException(status_code=404, detail="Categorie non trouvee")
    
    return {"success": True}


@app.post("/api/transactions/migrate-categories")
async def migrate_categories():
    """Migre les anciennes données category_id vers category_ids."""
    repo = get_transaction_repo()
    transactions = repo.get_all()
    
    migrated = 0
    for tx in transactions:
        old_cat_id = tx.get('category_id')
        current_cat_ids = tx.get('category_ids', '')
        
        # Si category_ids est vide mais category_id a une valeur
        if old_cat_id and str(old_cat_id).strip() and not current_cat_ids:
            repo.update(tx['id'], {'category_ids': str(old_cat_id)})
            migrated += 1
    
    return {
        "success": True,
        "migrated": migrated,
        "total": len(transactions)
    }


@app.post("/api/categories/init-defaults")
async def init_default_categories():
    """Initialise les catégories par défaut si elles n'existent pas."""
    repo = get_category_repo()
    
    default_categories = [
        # Dépenses
        {'name': 'Événements', 'type': 'depense', 'color': '#ef4444', 'icon': 'calendar', 'is_default': True},
        {'name': 'Communication', 'type': 'depense', 'color': '#f97316', 'icon': 'megaphone', 'is_default': True},
        {'name': 'Matériel', 'type': 'depense', 'color': '#f59e0b', 'icon': 'package', 'is_default': True},
        {'name': 'Administratif', 'type': 'depense', 'color': '#8b5cf6', 'icon': 'file-text', 'is_default': True},
        {'name': 'Restauration', 'type': 'depense', 'color': '#ec4899', 'icon': 'utensils', 'is_default': True},
        {'name': 'Transport', 'type': 'depense', 'color': '#06b6d4', 'icon': 'car', 'is_default': True},
        # Recettes
        {'name': 'Cotisations', 'type': 'recette', 'color': '#22c55e', 'icon': 'users', 'is_default': True},
        {'name': 'Sponsoring', 'type': 'recette', 'color': '#10b981', 'icon': 'award', 'is_default': True},
        {'name': 'Ventes', 'type': 'recette', 'color': '#14b8a6', 'icon': 'shopping-cart', 'is_default': True},
        {'name': 'Subventions', 'type': 'recette', 'color': '#0ea5e9', 'icon': 'gift', 'is_default': True},
    ]
    
    created_count = 0
    existing = repo.get_all()
    existing_names = {c['name'] for c in existing}
    
    for cat_data in default_categories:
        if cat_data['name'] not in existing_names:
            repo.create(cat_data)
            created_count += 1
    
    return {
        "success": True,
        "created": created_count,
        "total": len(repo.get_all())
    }


# ==========================================
# FACTURES
# ==========================================

class InvoiceLine(BaseModel):
    description: str
    quantity: float
    unit_price: float


class InvoiceCreate(BaseModel):
    date_emission: str
    date_echeance: Optional[str] = None
    client_name: str
    client_address: Optional[str] = None
    client_email: Optional[str] = None
    client_siret: Optional[str] = None
    lines: List[InvoiceLine]
    tax_rate: float = 0
    bank_account: str = "AECS"
    notes: Optional[str] = None
    signature_image: Optional[str] = None
    signer_name: Optional[str] = None  # "Antoine Kerneis - Vice Trésorier" ou "Alexia Gibault - Trésorière"


@app.get("/api/invoices")
async def get_invoices():
    """Liste les factures."""
    repo = get_invoice_repo()
    invoices = repo.get_all()
    
    # Trier par date
    invoices.sort(key=lambda x: x.get('date_emission', ''), reverse=True)
    
    return {"invoices": invoices}


@app.post("/api/invoices")
async def create_invoice(invoice: InvoiceCreate):
    """Cree une nouvelle facture."""
    repo = get_invoice_repo()
    gs = get_google_service()
    
    # Generer le numero
    number = repo.get_next_number()
    
    # Calculer les totaux
    lines_data = [l.model_dump() for l in invoice.lines]
    subtotal = sum(l['quantity'] * l['unit_price'] for l in lines_data)
    tax_amount = subtotal * (invoice.tax_rate / 100)
    total = subtotal + tax_amount
    
    # Preparer les donnees
    invoice_data = {
        'number': number,
        'date_emission': invoice.date_emission,
        'date_echeance': invoice.date_echeance,
        'client_name': invoice.client_name,
        'client_address': invoice.client_address,
        'client_email': invoice.client_email,
        'client_siret': invoice.client_siret,
        'emitter_name': 'Association des Eleves de CentraleSupelec',
        'lines': lines_data,
        'subtotal': subtotal,
        'tax_rate': invoice.tax_rate,
        'tax_amount': tax_amount,
        'total': total,
        'bank_account': invoice.bank_account,
        'notes': invoice.notes,
        'signature_image': invoice.signature_image,
        'signer_name': invoice.signer_name,
        'is_paid': False,
        'pdf_path': '',
    }
    
    # Generer le PDF en memoire (pas de stockage local)
    pdf_generator = InvoicePDFGenerator()
    
    pdf_data = {
        'number': number,
        'date_emission': invoice.date_emission,
        'date_echeance': invoice.date_echeance,
        'client_name': invoice.client_name,
        'client_address': invoice.client_address,
        'lines': lines_data,
        'subtotal': subtotal,
        'tax_rate': invoice.tax_rate,
        'tax_amount': tax_amount,
        'total': total,
        'bank_account': invoice.bank_account,
        'notes': invoice.notes,
        'signature_image': invoice.signature_image,
        'signer_name': invoice.signer_name,
    }
    
    try:
        pdf_bytes = pdf_generator.generate(pdf_data)  # Sans output_path
        
        # Upload directement sur Google Drive dans le dossier factures
        file_id = gs.upload_bytes(pdf_bytes, f"{number}.pdf", 'application/pdf', folder_id=gs.invoices_folder_id)
        if file_id:
            invoice_data['pdf_path'] = gs.get_file_link(file_id)
    except Exception as e:
        print(f"Erreur generation PDF: {e}")
    
    # Sauvegarder dans Google Sheets
    result = repo.create(invoice_data)
    
    return {
        "id": result['id'],
        "number": number,
        "total": total,
        "pdf_link": invoice_data.get('pdf_path', ''),
    }


@app.get("/api/invoices/{invoice_id}/pdf")
async def get_invoice_pdf(invoice_id: int):
    """Telecharge le PDF d'une facture."""
    repo = get_invoice_repo()
    invoice = repo.get_by_id(invoice_id)
    
    if not invoice:
        raise HTTPException(status_code=404, detail="Facture non trouvee")
    
    # Regenerer le PDF
    pdf_generator = InvoicePDFGenerator()
    
    lines = invoice.get('lines', [])
    if isinstance(lines, str):
        lines = json.loads(lines)
    
    pdf_data = {
        'number': invoice['number'],
        'date_emission': invoice.get('date_emission'),
        'date_echeance': invoice.get('date_echeance'),
        'client_name': invoice.get('client_name'),
        'client_address': invoice.get('client_address'),
        'lines': lines,
        'subtotal': float(invoice.get('subtotal', 0)),
        'tax_rate': float(invoice.get('tax_rate', 0)),
        'tax_amount': float(invoice.get('tax_amount', 0)),
        'total': float(invoice.get('total', 0)),
        'bank_account': invoice.get('bank_account', 'AECS'),
        'notes': invoice.get('notes'),
        'signature_image': invoice.get('signature_image'),
        'signer_name': invoice.get('signer_name'),
    }
    
    pdf_bytes = pdf_generator.generate(pdf_data)
    
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{invoice["number"]}.pdf"'}
    )


class InvoiceUpdate(BaseModel):
    is_paid: Optional[bool] = None
    paid_date: Optional[str] = None
    notes: Optional[str] = None


@app.patch("/api/invoices/{invoice_id}")
async def update_invoice(invoice_id: int, update: InvoiceUpdate):
    """Met a jour une facture (statut de paiement, notes)."""
    repo = get_invoice_repo()
    
    invoice = repo.get_by_id(invoice_id)
    if not invoice:
        raise HTTPException(status_code=404, detail="Facture non trouvee")
    
    update_data = {}
    if update.is_paid is not None:
        update_data['is_paid'] = update.is_paid
    if update.paid_date is not None:
        update_data['paid_date'] = update.paid_date
    if update.notes is not None:
        update_data['notes'] = update.notes
    
    if update_data:
        repo.update(invoice_id, update_data)
    
    return {"success": True}


@app.delete("/api/invoices/{invoice_id}")
async def delete_invoice(invoice_id: int):
    """Supprime une facture."""
    repo = get_invoice_repo()
    success = repo.delete(invoice_id)
    
    if not success:
        raise HTTPException(status_code=404, detail="Facture non trouvee")
    
    return {"success": True}


# ==========================================
# NOTES DE FRAIS
# ==========================================

class ExpenseLine(BaseModel):
    date: str
    description: str
    amount: float
    category: Optional[str] = None


class ExpenseReportCreate(BaseModel):
    requester_name: str
    requester_email: Optional[str] = None
    requester_iban: Optional[str] = None
    requester_bic: Optional[str] = None
    date_submitted: str
    expenses: List[ExpenseLine]
    bank_account: str = "AECS"
    notes: Optional[str] = None


@app.get("/api/expense-reports")
async def get_expense_reports():
    """Liste les notes de frais."""
    repo = get_expense_report_repo()
    reports = repo.get_all()
    
    # Trier par date
    reports.sort(key=lambda x: x.get('date_submitted', ''), reverse=True)
    
    return {"expense_reports": reports}


@app.post("/api/expense-reports")
async def create_expense_report(report: ExpenseReportCreate):
    """Cree une nouvelle note de frais."""
    repo = get_expense_report_repo()
    gs = get_google_service()
    
    # Generer le numero
    number = repo.get_next_number()
    
    # Calculer le total
    expenses_data = [e.model_dump() for e in report.expenses]
    total = sum(e['amount'] for e in expenses_data)
    
    # Preparer les donnees
    report_data = {
        'number': number,
        'requester_name': report.requester_name,
        'requester_email': report.requester_email,
        'requester_iban': report.requester_iban,
        'requester_bic': report.requester_bic,
        'date_submitted': report.date_submitted,
        'expenses': expenses_data,
        'total': total,
        'status': 'pending',
        'bank_account': report.bank_account,
        'notes': report.notes,
        'pdf_path': '',
    }
    
    # Generer le PDF en memoire (pas de stockage local)
    pdf_generator = ExpenseReportPDFGenerator()
    
    try:
        # Créer un dossier pour cette note de frais
        folder_id = gs.create_subfolder(number, parent_id=gs.expenses_folder_id)
        
        pdf_bytes = pdf_generator.generate(report_data)  # Sans output_path
        
        # Upload directement sur Google Drive dans le nouveau dossier
        file_id = gs.upload_bytes(pdf_bytes, f"{number}.pdf", 'application/pdf', folder_id=folder_id)
        if file_id:
            report_data['pdf_path'] = gs.get_file_link(file_id)
    except Exception as e:
        print(f"Erreur generation PDF: {e}")
    
    result = repo.create(report_data)
    
    return {
        "id": result['id'],
        "number": number,
        "total": total,
    }


@app.post("/api/expense-reports/with-files")
async def create_expense_report_with_files(
    data: str = Form(...),  # JSON string with all report data
    file_0: UploadFile = File(None),
    file_1: UploadFile = File(None),
    file_2: UploadFile = File(None),
    file_3: UploadFile = File(None),
    file_4: UploadFile = File(None),
):
    """Cree une note de frais avec fichiers justificatifs (stockage Google Drive uniquement)."""
    repo = get_expense_report_repo()
    gs = get_google_service()
    
    # Parser les donnees JSON
    report_json = json.loads(data)
    requester_name = report_json.get('requester_name')
    requester_email = report_json.get('requester_email')
    requester_iban = report_json.get('requester_iban')
    requester_bic = report_json.get('requester_bic')
    date_submitted = report_json.get('date_submitted')
    expenses_data = report_json.get('expenses', [])
    bank_account = report_json.get('bank_account')
    notes = report_json.get('notes')
    
    total = sum(float(e.get('amount', 0)) for e in expenses_data)
    
    # Generer le numero
    number = repo.get_next_number()
    
    # Créer un dossier pour cette note de frais sur Google Drive
    report_folder_id = gs.create_subfolder(number, parent_id=gs.expenses_folder_id)
    
    # Traiter les fichiers justificatifs EN MEMOIRE (pas de stockage local)
    files = [file_0, file_1, file_2, file_3, file_4]
    justificatifs_drive_ids = []
    
    for i, file in enumerate(files):
        if file and file.filename:
            # Lire le contenu en memoire
            content = await file.read()
            file_ext = os.path.splitext(file.filename)[1]
            
            # Upload directement sur Google Drive DANS LE SOUS-DOSSIER
            drive_filename = f"{number}_justif_{i}{file_ext}"
            file_id = gs.upload_bytes(content, drive_filename, file.content_type, folder_id=report_folder_id)
            
            if file_id:
                justificatifs_drive_ids.append({
                    'index': i,
                    'filename': file.filename,
                    'drive_id': file_id,
                    'drive_link': gs.get_file_link(file_id),
                })
            
            # Ajouter les bytes a la depense pour le generateur PDF
            if i < len(expenses_data):
                expenses_data[i]['justificatif_filename'] = file.filename
                expenses_data[i]['justificatif_bytes'] = content  # Bytes en memoire pour le PDF
    
    # Preparer les donnees (sans les bytes pour le stockage)
    expenses_for_storage = []
    for e in expenses_data:
        expense_copy = {k: v for k, v in e.items() if k != 'justificatif_bytes'}
        expenses_for_storage.append(expense_copy)
    
    report_data = {
        'number': number,
        'requester_name': requester_name,
        'requester_email': requester_email,
        'requester_iban': requester_iban,
        'requester_bic': requester_bic,
        'date_submitted': date_submitted,
        'expenses': expenses_for_storage,  # Sans les bytes
        'total': total,
        'status': 'pending',
        'bank_account': bank_account or 'AECS',
        'notes': notes,
        'pdf_path': '',
        'justificatifs_drive': json.dumps(justificatifs_drive_ids),  # Liens Drive des justifs
        'folder_id': report_folder_id, # Optionnel : stocker l'ID du dossier
    }
    
    # Generer le PDF avec les justificatifs EN MEMOIRE
    pdf_generator = ExpenseReportPDFGenerator()
    
    try:
        # Passer expenses_data avec les bytes pour le PDF
        pdf_input = {**report_data, 'expenses': expenses_data}
        pdf_bytes = pdf_generator.generate(pdf_input)  # Pas de fichier local
        
        # Upload PDF directement sur Google Drive DANS LE SOUS-DOSSIER
        pdf_file_id = gs.upload_bytes(pdf_bytes, f"{number}.pdf", 'application/pdf', folder_id=report_folder_id)
        if pdf_file_id:
            report_data['pdf_path'] = gs.get_file_link(pdf_file_id)
    except Exception as e:
        print(f"Erreur generation PDF: {e}")
        import traceback
        traceback.print_exc()
    
    result = repo.create(report_data)
    
    return {
        "id": result['id'],
        "number": number,
        "total": total,
        "justificatifs": len(justificatifs_drive_ids),
        "pdf_link": report_data.get('pdf_path', ''),
    }


@app.get("/api/expense-reports/{report_id}/pdf")
async def get_expense_report_pdf(report_id: int):
    """Telecharge le PDF d'une note de frais."""
    repo = get_expense_report_repo()
    gs = get_google_service()
    report = repo.get_by_id(report_id)
    
    if not report:
        raise HTTPException(status_code=404, detail="Note de frais non trouvee")
    
    pdf_generator = ExpenseReportPDFGenerator()
    
    expenses = report.get('expenses', [])
    if isinstance(expenses, str):
        expenses = json.loads(expenses)
    
    # Récupérer les justificatifs depuis Drive si nécessaire
    justificatifs_drive = report.get('justificatifs_drive')
    if justificatifs_drive:
        try:
            justifs_list = json.loads(justificatifs_drive)
            for j in justifs_list:
                idx = j.get('index')
                drive_id = j.get('drive_id')
                if idx is not None and drive_id and idx < len(expenses):
                    # Télécharger les bytes depuis Drive
                    file_bytes = gs.download_file(drive_id)
                    if file_bytes:
                        expenses[idx]['justificatif_bytes'] = file_bytes
                        expenses[idx]['justificatif_filename'] = j.get('filename')
        except Exception as e:
            print(f"Erreur recuperation justificatifs depuis Drive: {e}")
    
    report_data = {
        'number': report['number'],
        'requester_name': report.get('requester_name'),
        'requester_email': report.get('requester_email'),
        'requester_iban': report.get('requester_iban'),
        'requester_bic': report.get('requester_bic'),
        'date_submitted': report.get('date_submitted'),
        'expenses': expenses,
        'total': float(report.get('total', 0)),
        'status': report.get('status', 'pending'),
        'bank_account': report.get('bank_account', 'AECS'),
        'notes': report.get('notes'),
    }
    
    pdf_bytes = pdf_generator.generate(report_data)
    
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{report["number"]}.pdf"'}
    )


@app.patch("/api/expense-reports/{report_id}")
async def update_expense_report(report_id: int, status: Optional[str] = None):
    """Met a jour une note de frais."""
    repo = get_expense_report_repo()
    
    update_data = {}
    if status:
        update_data['status'] = status
        if status == 'validated':
            update_data['date_validated'] = date.today().isoformat()
        elif status == 'reimbursed':
            update_data['date_reimbursed'] = date.today().isoformat()
    
    success = repo.update(report_id, update_data)
    if not success:
        raise HTTPException(status_code=404, detail="Note de frais non trouvee")
    
    return {"success": True}


@app.delete("/api/expense-reports/{report_id}")
async def delete_expense_report(report_id: int):
    """Supprime une note de frais."""
    repo = get_expense_report_repo()
    success = repo.delete(report_id)
    
    if not success:
        raise HTTPException(status_code=404, detail="Note de frais non trouvee")
    
    return {"success": True}


# ==========================================
# PAIEMENTS A VENIR
# ==========================================

class ScheduledPaymentCreate(BaseModel):
    title: str
    description: Optional[str] = None
    amount: float
    payment_type: str = "expense"
    counterpart_name: Optional[str] = None
    counterpart_iban: Optional[str] = None
    due_date: str
    is_recurring: bool = False
    recurrence_type: Optional[str] = None
    recurrence_end_date: Optional[str] = None
    category: Optional[str] = None
    bank_account: str = "AECS"
    notes: Optional[str] = None
    priority: str = "normal"


class ScheduledPaymentUpdate(BaseModel):
    title: Optional[str] = None
    amount: Optional[float] = None
    status: Optional[str] = None
    paid_date: Optional[str] = None
    paid_amount: Optional[float] = None


@app.get("/api/scheduled-payments")
async def get_scheduled_payments(
    status: Optional[str] = None,
    payment_type: Optional[str] = None,
    bank_account: Optional[str] = None,
    priority: Optional[str] = None,
):
    """Liste les paiements a venir."""
    repo = get_scheduled_payment_repo()
    
    # Marquer les paiements en retard
    repo.mark_overdue()
    
    # Recuperer les paiements
    payments = repo.get_all()
    
    # Appliquer les filtres
    if status:
        payments = [p for p in payments if p.get('status') == status]
    if payment_type:
        payments = [p for p in payments if p.get('payment_type') == payment_type]
    if bank_account:
        payments = [p for p in payments if p.get('bank_account') == bank_account]
    if priority:
        payments = [p for p in payments if p.get('priority') == priority]
    
    # Trier par date d'echeance
    payments.sort(key=lambda x: x.get('due_date', ''))
    
    # Calculer les totaux
    pending_payments = [p for p in payments if p.get('status') in ['pending', 'overdue']]
    total_pending = sum(float(p.get('amount', 0)) for p in pending_payments if p.get('payment_type') == 'expense')
    total_income = sum(float(p.get('amount', 0)) for p in pending_payments if p.get('payment_type') == 'income')
    
    return {
        "payments": payments,
        "summary": {
            "total_pending_expenses": total_pending,
            "total_pending_income": total_income,
            "net_pending": total_income - total_pending,
            "count": len(payments),
            "overdue_count": len([p for p in payments if p.get('status') == 'overdue']),
        }
    }


@app.post("/api/scheduled-payments")
async def create_scheduled_payment(payment: ScheduledPaymentCreate):
    """Cree un nouveau paiement a venir."""
    repo = get_scheduled_payment_repo()
    
    data = {
        'title': payment.title,
        'description': payment.description,
        'amount': payment.amount,
        'payment_type': payment.payment_type,
        'counterpart_name': payment.counterpart_name,
        'counterpart_iban': payment.counterpart_iban,
        'due_date': payment.due_date,
        'is_recurring': payment.is_recurring,
        'recurrence_type': payment.recurrence_type,
        'recurrence_end_date': payment.recurrence_end_date,
        'category': payment.category,
        'bank_account': payment.bank_account,
        'notes': payment.notes,
        'priority': payment.priority,
        'status': 'pending',
    }
    
    result = repo.create(data)
    
    return {
        "id": result['id'],
        "title": result['title'],
        "amount": result['amount'],
        "due_date": result['due_date'],
    }


@app.post("/api/scheduled-payments/{payment_id}/mark-paid")
async def mark_payment_paid(payment_id: int):
    """Marque un paiement comme paye."""
    repo = get_scheduled_payment_repo()
    
    payment = repo.get_by_id(payment_id)
    if not payment:
        raise HTTPException(status_code=404, detail="Paiement non trouve")
    
    update_data = {
        'status': 'paid',
        'paid_date': date.today().isoformat(),
        'paid_amount': payment.get('amount'),
    }
    
    repo.update(payment_id, update_data)
    
    # Si recurrent, creer la prochaine occurrence
    if payment.get('is_recurring') and payment.get('recurrence_type'):
        from dateutil.relativedelta import relativedelta
        
        due_date = datetime.strptime(payment['due_date'], '%Y-%m-%d').date()
        
        if payment['recurrence_type'] == 'weekly':
            next_date = due_date + relativedelta(weeks=1)
        elif payment['recurrence_type'] == 'monthly':
            next_date = due_date + relativedelta(months=1)
        elif payment['recurrence_type'] == 'quarterly':
            next_date = due_date + relativedelta(months=3)
        elif payment['recurrence_type'] == 'yearly':
            next_date = due_date + relativedelta(years=1)
        else:
            next_date = None
        
        if next_date:
            end_date = payment.get('recurrence_end_date')
            if not end_date or next_date <= datetime.strptime(end_date, '%Y-%m-%d').date():
                new_payment = {
                    'title': payment['title'],
                    'description': payment.get('description'),
                    'amount': payment['amount'],
                    'payment_type': payment['payment_type'],
                    'counterpart_name': payment.get('counterpart_name'),
                    'counterpart_iban': payment.get('counterpart_iban'),
                    'due_date': next_date.isoformat(),
                    'is_recurring': True,
                    'recurrence_type': payment['recurrence_type'],
                    'recurrence_end_date': end_date,
                    'category': payment.get('category'),
                    'bank_account': payment.get('bank_account'),
                    'notes': payment.get('notes'),
                    'priority': payment.get('priority', 'normal'),
                    'status': 'pending',
                }
                repo.create(new_payment)
    
    return {"success": True}


@app.patch("/api/scheduled-payments/{payment_id}")
async def update_scheduled_payment(payment_id: int, update: ScheduledPaymentUpdate):
    """Met a jour un paiement."""
    repo = get_scheduled_payment_repo()
    
    update_data = update.model_dump(exclude_unset=True)
    success = repo.update(payment_id, update_data)
    
    if not success:
        raise HTTPException(status_code=404, detail="Paiement non trouve")
    
    return {"success": True}


@app.delete("/api/scheduled-payments/{payment_id}")
async def delete_scheduled_payment(payment_id: int):
    """Supprime un paiement."""
    repo = get_scheduled_payment_repo()
    success = repo.delete(payment_id)
    
    if not success:
        raise HTTPException(status_code=404, detail="Paiement non trouve")
    
    return {"success": True}


# ==========================================
# COMPTES BANCAIRES
# ==========================================

@app.get("/api/bank-accounts")
async def get_bank_accounts_list():
    """Liste les comptes bancaires disponibles."""
    accounts = get_bank_accounts()
    return {"accounts": list(accounts.values())}


# ==========================================
# STATISTIQUES
# ==========================================

@app.get("/api/statistics/overview")
async def get_statistics_overview(period: int = 12):
    """Statistiques generales."""
    from dateutil.relativedelta import relativedelta
    from collections import defaultdict
    
    repo = get_transaction_repo()
    
    end_date = date.today()
    start_date = end_date - relativedelta(months=period)
    
    transactions = repo.get_by_date_range(start_date, end_date)
    
    total_credits = sum(float(t.get('credit') or 0) for t in transactions)
    total_debits = sum(float(t.get('debit') or 0) for t in transactions)
    
    # Evolution mensuelle
    monthly = defaultdict(lambda: {'credits': 0, 'debits': 0})
    for t in transactions:
        date_str = t.get('date_operation', '')
        if date_str:
            month_key = date_str[:7]  # YYYY-MM
            monthly[month_key]['credits'] += float(t.get('credit') or 0)
            monthly[month_key]['debits'] += float(t.get('debit') or 0)
    
    monthly_evolution = []
    cumul = 0
    for month in sorted(monthly.keys()):
        net = monthly[month]['credits'] - monthly[month]['debits']
        cumul += net
        monthly_evolution.append({
            'month': month,
            'month_label': datetime.strptime(month, '%Y-%m').strftime('%b %Y'),
            'credits': monthly[month]['credits'],
            'debits': monthly[month]['debits'],
            'net': net,
            'solde_cumul': cumul,
        })
    
    return {
        "period": period,
        "totals": {
            "credits": total_credits,
            "debits": total_debits,
            "net": total_credits - total_debits,
            "transaction_count": len(transactions),
        },
        "monthly_evolution": monthly_evolution,
    }


@app.get("/api/statistics/by-category")
async def get_statistics_by_category(period: int = 12, type_filter: Optional[str] = None):
    """Statistiques par categorie."""
    from dateutil.relativedelta import relativedelta
    from collections import defaultdict
    
    trans_repo = get_transaction_repo()
    cat_repo = get_category_repo()
    
    end_date = date.today()
    start_date = end_date - relativedelta(months=period)
    
    transactions = trans_repo.get_by_date_range(start_date, end_date)
    categories = {str(c['id']): c for c in cat_repo.get_all()}
    
    cat_stats = defaultdict(lambda: {'amount': 0, 'count': 0, 'type': None, 'color': '#666'})
    non_cat = {'credits': 0, 'debits': 0, 'count': 0}
    
    for t in transactions:
        cat_id = str(t.get('category_id', ''))
        if cat_id and cat_id in categories:
            cat = categories[cat_id]
            if type_filter and cat['type'] != type_filter:
                continue
            amount = float(t.get('debit') or 0) if cat['type'] == 'depense' else float(t.get('credit') or 0)
            cat_stats[cat['name']]['amount'] += amount
            cat_stats[cat['name']]['count'] += 1
            cat_stats[cat['name']]['type'] = cat['type']
            cat_stats[cat['name']]['color'] = cat.get('color', '#666')
        else:
            non_cat['credits'] += float(t.get('credit') or 0)
            non_cat['debits'] += float(t.get('debit') or 0)
            non_cat['count'] += 1
    
    result = [{'name': k, **v} for k, v in cat_stats.items()]
    result.sort(key=lambda x: x['amount'], reverse=True)
    
    total = sum(c['amount'] for c in result)
    for c in result:
        c['percentage'] = (c['amount'] / total * 100) if total > 0 else 0
    
    return {
        "period": period,
        "categories": result,
        "non_categorized": non_cat,
        "total": total,
    }


@app.post("/api/expense-reports/{report_id}/upload-files")
async def upload_expense_justificatifs(report_id: int, files: List[UploadFile] = File(...)):
    """
    Ancien endpoint pour uploader les justificatifs. 
    Maintenant, les fichiers sont envoyés avec la création, mais on garde cet endpoint pour la compatibilité.
    """
    repo = get_expense_report_repo()
    gs = get_google_service()
    
    report = repo.get_by_id(report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Note de frais non trouvee")
    
    number = report.get('number')
    expenses = report.get('expenses', [])
    if isinstance(expenses, str):
        expenses = json.loads(expenses)
    
    justificatifs_drive = report.get('justificatifs_drive')
    justifs_list = json.loads(justificatifs_drive) if justificatifs_drive else []
    
    # Upload chaque fichier
    for i, file in enumerate(files):
        content = await file.read()
        file_ext = os.path.splitext(file.filename)[1]
        drive_filename = f"{number}_extra_{i}{file_ext}"
        
        file_id = gs.upload_bytes(content, drive_filename, file.content_type)
        if file_id:
            justifs_list.append({
                'index': len(justifs_list), # On les ajoute à la fin
                'filename': file.filename,
                'drive_id': file_id,
                'drive_link': gs.get_file_link(file_id),
            })
    
    # Mettre à jour le rapport
    repo.update(report_id, {'justificatifs_drive': json.dumps(justifs_list)})
    
    return {"success": True, "count": len(files)}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
