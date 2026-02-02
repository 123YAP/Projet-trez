"""
Service pour interagir avec Google Drive et Google Sheets.
Remplace la base de données SQLite.
"""

import os
import json
import logging
import gspread
from google.oauth2.credentials import Credentials as UserCredentials
from google_auth_oauthlib.flow import InstalledAppFlow
from google.auth.transport.requests import Request
from googleapiclient.discovery import build
from googleapiclient.http import MediaFileUpload, MediaIoBaseUpload
from datetime import datetime, date
from typing import Optional, List, Dict, Any
from io import BytesIO

# Configurer le logger
logger = logging.getLogger(__name__)

# Scopes nécessaires
SCOPES = [
    'https://www.googleapis.com/auth/spreadsheets',
    'https://www.googleapis.com/auth/drive',
    'https://www.googleapis.com/auth/drive.file'
]

# Chemins
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CLIENT_SECRETS_PATH = os.path.join(PROJECT_ROOT, 'client_secrets.json')
TOKEN_PATH = os.path.join(PROJECT_ROOT, 'token.json')
# On garde l'ancien chemin au cas où, mais on va privilégier OAuth2
CREDENTIALS_PATH = os.path.join(PROJECT_ROOT, 'credentials.json')

# Charger les variables d'environnement
from dotenv import load_dotenv
load_dotenv()

# Configuration - ID du dossier Drive et du Spreadsheet
DRIVE_FOLDER_ID = os.environ.get('DRIVE_FOLDER_ID', '1PoYthqGG5q3UNy1UxJh0JpYJaIlButDo')
INVOICES_FOLDER_ID = os.environ.get('INVOICES_FOLDER_ID', '1TQlsw1HmcOw2DDrYRW8GCwVtA3KtmTg_')
EXPENSES_FOLDER_ID = os.environ.get('EXPENSES_FOLDER_ID', '12SXJiV-QLqj90WW1U-T_aY3uxN-EN0N1')
SPREADSHEET_ID = '1SBDN-bnTs4wE0SnyDl9ioCHLK165KSuVzwxbBsQEnAM'
SPREADSHEET_NAME = "AECS_Tresorerie_Data"


class GoogleService:
    """Service singleton pour gérer Google Drive et Sheets avec cache en mémoire."""
    
    _instance = None
    _initialized = False
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance
    
    def __init__(self):
        if self._initialized:
            return
            
        self.credentials = None
        self.sheets_client = None
        self.drive_service = None
        self.spreadsheet = None
        self.drive_folder_id = DRIVE_FOLDER_ID
        self.invoices_folder_id = INVOICES_FOLDER_ID
        self.expenses_folder_id = EXPENSES_FOLDER_ID
        
        # Cache en mémoire pour éviter les appels API répétés
        self._cache: Dict[str, List[Dict[str, Any]]] = {}
        self._cache_loaded: Dict[str, bool] = {}
        
        self._initialize()
        self._initialized = True
    
    def _initialize(self):
        """Initialise les clients Google en utilisant OAuth2 (Compte Utilisateur)."""
        creds = None
        
        # Le fichier token.json stocke les jetons d'accès et de rafraîchissement de l'utilisateur
        if os.path.exists(TOKEN_PATH):
            try:
                creds = UserCredentials.from_authorized_user_file(TOKEN_PATH, SCOPES)
            except Exception as e:
                logger.error(f"Erreur lors du chargement de token.json: {e}")
        
        # Si les identifiants ne sont pas valides ou n'existent pas, connectez-vous
        if not creds or not creds.valid:
            if creds and creds.expired and creds.refresh_token:
                try:
                    creds.refresh(Request())
                except Exception as e:
                    logger.error(f"Erreur lors du rafraîchissement du token: {e}")
                    creds = None
            
            if not creds:
                if not os.path.exists(CLIENT_SECRETS_PATH):
                    logger.error(f"Fichier {CLIENT_SECRETS_PATH} non trouvé. Impossible d'initialiser Google Services.")
                    return
                
                try:
                    flow = InstalledAppFlow.from_client_secrets_file(CLIENT_SECRETS_PATH, SCOPES)
                    creds = flow.run_local_server(port=0)
                    # Enregistrez les identifiants pour la prochaine exécution
                    with open(TOKEN_PATH, 'w') as token:
                        token.write(creds.to_json())
                except Exception as e:
                    logger.error(f"Erreur lors du flux d'authentification OAuth2: {e}")
                    return

        self.credentials = creds
        
        try:
            # Client gspread pour Sheets
            self.sheets_client = gspread.authorize(self.credentials)
            
            # Service Drive
            self.drive_service = build('drive', 'v3', credentials=self.credentials)
            
            logger.info("Google Services initialises avec succès via OAuth2")
            
            # Verifier l'acces au dossier Drive
            self._verify_folder_access()
            
        except Exception as e:
            logger.error(f"Erreur initialisation des clients Google: {e}")
    
    def _verify_folder_access(self):
        """Verifie que l'utilisateur a acces au dossier Drive."""
        if not self.drive_service or not self.drive_folder_id:
            return
        
        try:
            folder = self.drive_service.files().get(
                fileId=self.drive_folder_id,
                fields='id, name, mimeType',
                supportsAllDrives=True
            ).execute()
            
            logger.info(f"Dossier Drive accessible: {folder.get('name')} ({folder.get('id')})")
                
        except Exception as e:
            logger.error(f"ATTENTION: Le dossier Drive '{self.drive_folder_id}' n'est pas accessible!")
            logger.error(f"Erreur: {e}")
    
    def set_drive_folder(self, folder_id: str):
        """Configure l'ID du dossier Drive."""
        self.drive_folder_id = folder_id
        logger.info(f"Dossier Drive configure: {folder_id}")
    
    def get_or_create_spreadsheet(self) -> Optional[gspread.Spreadsheet]:
        """Récupère le spreadsheet principal (déjà créé manuellement)."""
        if not self.sheets_client:
            return None
        
        if self.spreadsheet:
            return self.spreadsheet
        
        try:
            # Ouvrir le spreadsheet par son ID
            self.spreadsheet = self.sheets_client.open_by_key(SPREADSHEET_ID)
            logger.info(f"Spreadsheet ouvert: {self.spreadsheet.title}")
            
            # Vérifier si les feuilles existent, sinon les créer
            existing_sheets = [ws.title for ws in self.spreadsheet.worksheets()]
            required_sheets = ['Transactions', 'Categories', 'Invoices', 'ExpenseReports', 'ScheduledPayments']
            
            if not all(sheet in existing_sheets for sheet in required_sheets):
                logger.info(" Creation des feuilles manquantes...")
                self._create_sheets()
            
            return self.spreadsheet
            
        except Exception as e:
            logger.error(f" Erreur spreadsheet: {e}")
            import traceback
            traceback.print_exc()
            return None
    
    def _create_sheets(self):
        """Crée les feuilles pour chaque type de données."""
        if not self.spreadsheet:
            return
        
        sheets_config = {
            'Transactions': [
                'id', 'date_operation', 'date_valeur', 'nature', 'debit', 'credit',
                'devise', 'libelle_interbancaire', 'details', 'category_id',
                'justificatif_path', 'compte_iban', 'compte_nom', 'import_date', 'hash_unique', 'montant'
            ],
            'Categories': [
                'id', 'name', 'type', 'color', 'icon', 'is_default', 'created_at'
            ],
            'Invoices': [
                'id', 'number', 'date_emission', 'date_echeance', 'client_name',
                'client_address', 'client_email', 'client_siret', 'emitter_name',
                'emitter_address', 'emitter_siret', 'lines', 'subtotal', 'tax_rate',
                'tax_amount', 'total', 'payment_method', 'payment_reference',
                'bank_account', 'is_paid', 'paid_date', 'notes', 'pdf_path',
                'signature_image', 'created_at', 'updated_at'
            ],
            'ExpenseReports': [
                'id', 'number', 'requester_name', 'requester_email', 'requester_iban',
                'requester_bic', 'date_submitted', 'date_validated', 'date_reimbursed',
                'expenses', 'total', 'status', 'rejection_reason', 'notes',
                'bank_account', 'pdf_path', 'created_at', 'updated_at'
            ],
            'ScheduledPayments': [
                'id', 'title', 'description', 'amount', 'payment_type',
                'counterpart_name', 'counterpart_iban', 'due_date', 'is_recurring',
                'recurrence_type', 'recurrence_end_date', 'category', 'bank_account',
                'status', 'paid_date', 'paid_amount', 'linked_invoice_id',
                'linked_expense_report_id', 'notes', 'priority', 'created_at', 'updated_at'
            ],
        }
        
        # Supprimer la feuille par défaut "Sheet1" si elle existe
        try:
            default_sheet = self.spreadsheet.worksheet('Sheet1')
            self.spreadsheet.del_worksheet(default_sheet)
        except:
            pass
        
        for sheet_name, headers in sheets_config.items():
            try:
                worksheet = self.spreadsheet.add_worksheet(
                    title=sheet_name, rows=1000, cols=len(headers)
                )
                worksheet.update('A1', [headers])
                # Formater l'en-tête
                worksheet.format('A1:Z1', {
                    'backgroundColor': {'red': 0.15, 'green': 0.19, 'blue': 0.47},
                    'textFormat': {'foregroundColor': {'red': 1, 'green': 1, 'blue': 1}, 'bold': True}
                })
                logger.info(f" Feuille creee: {sheet_name}")
            except Exception as e:
                logger.error(f" Erreur creation {sheet_name}: {e}")
    
    def get_worksheet(self, name: str) -> Optional[gspread.Worksheet]:
        """Récupère une feuille par son nom."""
        spreadsheet = self.get_or_create_spreadsheet()
        if not spreadsheet:
            return None
        try:
            ws = spreadsheet.worksheet(name)
            # Vérifier si le header 'montant' existe pour Transactions
            if name == 'Transactions':
                try:
                    headers = ws.row_values(1)
                    if 'montant' not in headers:
                        # D'abord redimensionner la feuille si nécessaire
                        next_col = len(headers) + 1
                        if ws.col_count < next_col:
                            ws.resize(cols=next_col)
                            logger.info(f" Feuille redimensionnee a {next_col} colonnes")
                        # Ajouter le header montant
                        ws.update_cell(1, next_col, 'montant')
                        logger.info(f" Header 'montant' ajoute a la feuille Transactions")
                except Exception as e:
                    logger.warning(f" Impossible d'ajouter le header montant: {e}")
            return ws
        except Exception as e:
            logger.error(f" Erreur get_worksheet({name}): {e}")
            return None
    
    # ==========================================
    # MÉTHODES CRUD GÉNÉRIQUES
    # ==========================================
    
    def get_next_id(self, sheet_name: str) -> int:
        """Génère le prochain ID pour une feuille (utilise le cache)."""
        # Utiliser le cache si disponible
        if self._cache_loaded.get(sheet_name, False) and sheet_name in self._cache:
            rows = self._cache[sheet_name]
            if not rows:
                return 1
            ids = [int(r.get('id', 0)) for r in rows if r.get('id')]
            return max(ids) + 1 if ids else 1
        
        # Sinon charger depuis Google Sheets
        worksheet = self.get_worksheet(sheet_name)
        if not worksheet:
            return 1
        
        try:
            values = worksheet.col_values(1)  # Colonne ID
            if len(values) <= 1:  # Seulement l'en-tête
                return 1
            
            ids = [int(v) for v in values[1:] if str(v).isdigit()]
            return max(ids) + 1 if ids else 1
        except Exception as e:
            logger.warning(f" get_next_id: {e}")
            return 1
    
    def refresh_cache(self, sheet_name: str = None):
        """Force le rechargement du cache depuis Google Sheets."""
        if sheet_name:
            self._cache_loaded[sheet_name] = False
            self.get_all_rows(sheet_name, force_refresh=True)
        else:
            # Recharger tout
            for name in list(self._cache_loaded.keys()):
                self._cache_loaded[name] = False
            self._cache.clear()
            logger.debug(" Cache vidé, sera rechargé au prochain accès")
    
    def add_row(self, sheet_name: str, data: Dict[str, Any]) -> int:
        """Ajoute une ligne à une feuille."""
        worksheet = self.get_worksheet(sheet_name)
        if not worksheet:
            return -1
        
        headers = worksheet.row_values(1)
        row = []
        for header in headers:
            value = data.get(header, '')
            # Convertir les types complexes
            if isinstance(value, (dict, list)):
                value = json.dumps(value, default=str)
            elif isinstance(value, (date, datetime)):
                value = value.isoformat()
            elif value is None:
                value = ''
            row.append(str(value))
        
        worksheet.append_row(row, value_input_option='USER_ENTERED')
        
        # Mettre à jour le cache
        if sheet_name in self._cache:
            self._cache[sheet_name].append(data)
        
        return data.get('id', -1)
    
    def add_rows_batch(self, sheet_name: str, data_list: List[Dict[str, Any]]) -> int:
        """Ajoute plusieurs lignes en une seule requête (batch)."""
        if not data_list:
            return 0
        
        worksheet = self.get_worksheet(sheet_name)
        if not worksheet:
            logger.error(f" add_rows_batch: impossible d'obtenir la feuille {sheet_name}")
            return -1
        
        try:
            headers = worksheet.row_values(1)
            logger.debug(f" Headers de {sheet_name}: {headers}")
        except Exception as e:
            logger.error(f" add_rows_batch: erreur lecture headers: {e}")
            return -1
        
        rows = []
        
        for data in data_list:
            row = []
            for header in headers:
                value = data.get(header, '')
                # Convertir les types complexes
                if isinstance(value, (dict, list)):
                    value = json.dumps(value, default=str)
                elif isinstance(value, (date, datetime)):
                    value = value.isoformat()
                elif value is None:
                    value = ''
                row.append(str(value))
            rows.append(row)
        
        # Ajouter toutes les lignes en une seule requête
        try:
            worksheet.append_rows(rows, value_input_option='USER_ENTERED')
            logger.info(f" {len(rows)} lignes ajoutees a {sheet_name}")
            
            # Mettre à jour le cache
            if sheet_name in self._cache:
                self._cache[sheet_name].extend(data_list)
            else:
                self._cache[sheet_name] = data_list
                self._cache_loaded[sheet_name] = True
            
            return len(rows)
        except Exception as e:
            logger.error(f" add_rows_batch: erreur append_rows: {e}")
            import traceback
            traceback.print_exc()
            return -1
    
    def get_all_rows(self, sheet_name: str, force_refresh: bool = False) -> List[Dict[str, Any]]:
        """Récupère toutes les lignes d'une feuille (depuis le cache si disponible)."""
        # Utiliser le cache si disponible
        if not force_refresh and self._cache_loaded.get(sheet_name, False):
            return self._cache.get(sheet_name, [])
        
        # Sinon, charger depuis Google Sheets
        worksheet = self.get_worksheet(sheet_name)
        if not worksheet:
            return []
        
        try:
            records = worksheet.get_all_records()
            
            # Convertir les champs JSON
            for record in records:
                for key, value in record.items():
                    if isinstance(value, str) and (value.startswith('[') or value.startswith('{')):
                        try:
                            record[key] = json.loads(value)
                        except:
                            pass
            
            # Mettre en cache
            self._cache[sheet_name] = records
            self._cache_loaded[sheet_name] = True
            logger.debug(f" {sheet_name}: {len(records)} lignes chargees depuis Google Sheets")
            
            return records
        except Exception as e:
            logger.error(f" get_all_rows({sheet_name}): {e}")
            return self._cache.get(sheet_name, [])
    
    def get_row_by_id(self, sheet_name: str, id: int) -> Optional[Dict[str, Any]]:
        """Récupère une ligne par son ID."""
        rows = self.get_all_rows(sheet_name)
        for row in rows:
            if row.get('id') == id:
                return row
        return None
    
    def update_row(self, sheet_name: str, id: int, data: Dict[str, Any]) -> bool:
        """Met à jour une ligne par son ID."""
        # D'abord mettre à jour le cache
        if sheet_name in self._cache:
            for i, row in enumerate(self._cache[sheet_name]):
                if row.get('id') == id:
                    self._cache[sheet_name][i].update(data)
                    break
        
        # Puis mettre à jour Google Sheets en arrière-plan
        worksheet = self.get_worksheet(sheet_name)
        if not worksheet:
            return True  # Cache mis à jour, c'est OK
        
        try:
            # Trouver la ligne dans le sheet
            id_col = worksheet.col_values(1)
            row_idx = None
            for i, val in enumerate(id_col):
                if str(val) == str(id):
                    row_idx = i + 1  # 1-indexed
                    break
            
            if not row_idx:
                return True  # Pas trouvé dans sheet mais cache mis à jour
            
            headers = worksheet.row_values(1)
            row = worksheet.row_values(row_idx)
            
            # Mettre à jour les valeurs
            for key, value in data.items():
                if key in headers:
                    col_idx = headers.index(key)
                    if isinstance(value, (dict, list)):
                        value = json.dumps(value, default=str)
                    elif isinstance(value, (date, datetime)):
                        value = value.isoformat()
                    elif value is None:
                        value = ''
                    while len(row) <= col_idx:
                        row.append('')
                    row[col_idx] = str(value)
            
            worksheet.update(f'A{row_idx}', [row])
        except Exception as e:
            logger.warning(f" update_row: erreur Google Sheets (cache OK): {e}")
        
        return True
    
    def delete_row(self, sheet_name: str, id: int) -> bool:
        """Supprime une ligne par son ID."""
        # D'abord supprimer du cache
        if sheet_name in self._cache:
            self._cache[sheet_name] = [r for r in self._cache[sheet_name] if r.get('id') != id]
        
        # Puis supprimer de Google Sheets
        worksheet = self.get_worksheet(sheet_name)
        if not worksheet:
            return True  # Cache mis à jour
        
        try:
            id_col = worksheet.col_values(1)
            for i, val in enumerate(id_col):
                if str(val) == str(id):
                    worksheet.delete_rows(i + 1)
                    break
        except Exception as e:
            logger.warning(f" delete_row: erreur Google Sheets (cache OK): {e}")
        
        return True
    
    def find_rows(self, sheet_name: str, filters: Dict[str, Any]) -> List[Dict[str, Any]]:
        """Trouve des lignes avec des filtres."""
        rows = self.get_all_rows(sheet_name)
        result = []
        
        for row in rows:
            match = True
            for key, value in filters.items():
                if row.get(key) != value:
                    match = False
                    break
            if match:
                result.append(row)
        
        return result
    
    # ==========================================
    # GOOGLE DRIVE - FICHIERS
    # ==========================================
    
    def upload_file(self, file_path: str, mime_type: str = None, folder_id: str = None) -> Optional[str]:
        """Upload un fichier sur Google Drive (dans le dossier partage)."""
        if not self.drive_service:
            return None
        
        folder = folder_id or self.drive_folder_id
        if not folder:
            logger.warning("Pas de dossier Drive configure")
            return None
        
        try:
            file_name = os.path.basename(file_path)
            
            file_metadata = {
                'name': file_name,
                'parents': [folder]
            }
            
            media = MediaFileUpload(file_path, mimetype=mime_type)
            
            # supportsAllDrives=True permet l'upload vers les Shared Drives
            file = self.drive_service.files().create(
                body=file_metadata,
                media_body=media,
                fields='id, webViewLink',
                supportsAllDrives=True
            ).execute()
            
            logger.info(f"Fichier uploade: {file_name} -> {file.get('id')}")
            return file.get('id')
            
        except Exception as e:
            logger.error(f"Erreur upload fichier '{file_path}': {e}")
            return None
    
    def upload_bytes(self, content: bytes, filename: str, mime_type: str, folder_id: str = None) -> Optional[str]:
        """Upload des bytes sur Google Drive (dans le dossier partage)."""
        if not self.drive_service:
            logger.error("Drive service not initialized")
            return None
        
        folder = folder_id or self.drive_folder_id
        if not folder:
            logger.error("No folder ID configured for upload")
            return None
        
        try:
            file_metadata = {
                'name': filename,
                'parents': [folder]
            }
            
            media = MediaIoBaseUpload(BytesIO(content), mimetype=mime_type)
            
            # supportsAllDrives=True permet l'upload vers les Shared Drives
            file = self.drive_service.files().create(
                body=file_metadata,
                media_body=media,
                fields='id, webViewLink',
                supportsAllDrives=True
            ).execute()
            
            logger.info(f"Fichier uploade: {filename} -> {file.get('id')}")
            return file.get('id')
            
        except Exception as e:
            logger.error(f"Erreur upload bytes '{filename}': {e}")
            return None
    
    def get_file_link(self, file_id: str) -> Optional[str]:
        """Récupère le lien de visualisation d'un fichier."""
        if not self.drive_service or not file_id:
            return None
        
        try:
            file = self.drive_service.files().get(
                fileId=file_id, fields='webViewLink'
            ).execute()
            return file.get('webViewLink')
        except:
            return None
    
    def delete_file(self, file_id: str) -> bool:
        """Supprime un fichier de Drive."""
        if not self.drive_service or not file_id:
            return False
        
        try:
            self.drive_service.files().delete(fileId=file_id).execute()
            return True
        except:
            return False
    
    def download_file(self, file_id: str) -> Optional[bytes]:
        """Télécharge le contenu d'un fichier depuis Google Drive."""
        if not self.drive_service or not file_id:
            return None
        
        try:
            from googleapiclient.http import MediaIoBaseDownload
            request = self.drive_service.files().get_media(fileId=file_id)
            fh = BytesIO()
            downloader = MediaIoBaseDownload(fh, request)
            done = False
            while done is False:
                status, done = downloader.next_chunk()
            
            return fh.getvalue()
        except Exception as e:
            logger.error(f"Erreur téléchargement fichier Drive {file_id}: {e}")
            return None
    
    def create_subfolder(self, name: str, parent_id: str = None) -> Optional[str]:
        """Crée un sous-dossier dans Drive."""
        if not self.drive_service:
            return None
        
        parent = parent_id or self.drive_folder_id
        
        try:
            file_metadata = {
                'name': name,
                'mimeType': 'application/vnd.google-apps.folder',
                'parents': [parent] if parent else []
            }
            
            folder = self.drive_service.files().create(
                body=file_metadata, 
                fields='id',
                supportsAllDrives=True
            ).execute()
            
            return folder.get('id')
            
        except Exception as e:
            logger.error(f" Erreur creation dossier: {e}")
            return None


# Instance singleton
google_service = GoogleService()


def get_google_service() -> GoogleService:
    """Récupère l'instance du service Google."""
    return google_service
