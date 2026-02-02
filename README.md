# AECS Trésorerie

Application de gestion de trésorerie pour l'Association des Élèves de CentraleSupélec.

![Version](https://img.shields.io/badge/version-2.0.0-blue)
![Platform](https://img.shields.io/badge/platform-Windows-lightgrey)

## 🚀 Installation rapide

### Prérequis
- Windows 10/11
- Connexion Internet (pour l'installation initiale)

### Installation

1. **Extraire** le dossier `AECS-Tresorerie` où vous le souhaitez
2. **Clic droit** sur `INSTALL.bat` → **Exécuter en tant qu'administrateur**
3. Suivre les instructions à l'écran

L'installation téléchargera automatiquement Python et Node.js si nécessaire.

## 🎯 Utilisation

### Démarrer l'application

Double-cliquez sur **`AECS-Tresorerie.bat`**

L'application s'ouvrira automatiquement dans votre navigateur.

### Identifiants par défaut

| Utilisateur | Mot de passe | Rôle |
|-------------|--------------|------|
| `admin` | `aecs2025` | Administrateur |
| `tresorier` | `tresorier2025` | Trésorier |

### Accès réseau local (LAN)

Pour permettre à d'autres personnes sur le même réseau d'accéder à l'application :

1. Lancez **`START-LAN.bat`** au lieu de `AECS-Tresorerie.bat`
2. Partagez l'adresse IP affichée (ex: `http://192.168.1.100:5173`)

## 📋 Fonctionnalités

### 📥 Import de relevés
- Import de fichiers CSV (format Société Générale)
- Détection automatique des doublons
- Support multi-comptes

### 🏷️ Catégorisation
- Création de catégories personnalisées
- Interface de catégorisation rapide
- Statistiques par catégorie

### 🧾 Factures
- Génération de factures PDF professionnelles
- Signature manuscrite intégrée
- Suivi des paiements
- Multi-branches AECS

### 📝 Notes de frais
- Création de notes de frais
- Ajout de justificatifs (images, PDF)
- Workflow de validation

### 📅 Paiements à venir
- Gestion des échéances
- Paiements récurrents
- Alertes de retard

### 📊 Statistiques
- Vue d'ensemble financière
- Graphiques d'évolution
- Analyse par catégorie

## 🔧 Configuration

### Google Drive / Sheets

Les données sont stockées dans Google Sheets. La configuration est déjà effectuée.

**Spreadsheet**: Les données sont accessibles depuis votre Google Drive partagé.

### Modifier les identifiants

Éditez le fichier `backend/app/services/auth_service.py` pour modifier les utilisateurs et mots de passe.

## 📁 Structure du projet

```
AECS-Tresorerie/
├── backend/           # Serveur API Python
│   ├── app/
│   │   ├── main.py   # Point d'entrée API
│   │   ├── services/ # Services (PDF, Google, Auth)
│   │   └── ...
│   └── credentials.json  # Clé Google API
├── frontend/          # Interface utilisateur React
│   └── src/
├── AECS-Tresorerie.bat  # Lanceur principal
├── START-LAN.bat        # Lanceur réseau local
├── STOP.bat             # Arrêt des serveurs
└── INSTALL.bat          # Script d'installation
```

## ❓ Dépannage

### L'application ne démarre pas

1. Vérifiez que l'installation s'est bien terminée
2. Relancez `INSTALL.bat` en administrateur
3. Vérifiez votre antivirus (il peut bloquer Python/Node)

### Erreur de connexion

1. Vérifiez que les serveurs sont bien démarrés (fenêtres minimisées)
2. Essayez d'accéder à `http://localhost:8000` (API)
3. Redémarrez l'application avec `AECS-Tresorerie.bat`

### Accès LAN ne fonctionne pas

1. Vérifiez que le pare-feu autorise les ports 8000 et 5173
2. Vérifiez que les deux machines sont sur le même réseau
3. Désactivez temporairement le pare-feu pour tester

## 📞 Support

Pour toute question, contactez le trésorier de l'AECS.

---

**© 2025 Association des Élèves de CentraleSupélec**
