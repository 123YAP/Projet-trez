# Guide des Justificatifs de Transaction

## 📎 Vue d'ensemble

Le système permet maintenant d'attacher des justificatifs (pièces jointes) à chaque transaction. Ces fichiers sont stockés sur Google Drive et peuvent être ajoutés, consultés et téléchargés à tout moment.

## ✨ Fonctionnalités

### 1. Ajout de justificatif lors de la catégorisation

Dans la vue **Catégoriser** :
- Un champ d'upload optionnel est affiché sous la transaction actuelle
- Cliquez sur "Ajouter un justificatif" pour sélectionner un fichier
- Le fichier sera uploadé automatiquement lors de la validation
- Formats acceptés : images, PDF, documents Word

### 2. Gestion des catégories dans la liste

Dans la **Liste des transactions** :
- **Retirer une catégorie** : Survolez un badge de catégorie → cliquez sur la ✕
- **Ajouter une catégorie** : Cliquez sur le bouton ➕ → sélectionnez dans la liste
- Support multi-catégories : une transaction peut avoir plusieurs catégories

### 3. Consultation et téléchargement

**Cliquez sur n'importe quelle transaction** pour ouvrir le modal de détails qui affiche :
- Toutes les informations de la transaction
- Les catégories assignées
- Le justificatif attaché (si présent)

**Actions disponibles** :
- 📥 **Télécharger** : Télécharge le fichier sur votre ordinateur
- 🔗 **Ouvrir dans Drive** : Ouvre le fichier directement dans Google Drive
- 🗑️ **Supprimer** : Supprime le justificatif (la transaction reste)

### 4. Ajout de justificatif ultérieur

Si vous avez catégorisé une transaction sans justificatif :
1. Cliquez sur la transaction dans la liste
2. Dans le modal, cliquez sur "Ajouter un justificatif"
3. Sélectionnez votre fichier
4. L'upload démarre automatiquement

## 🔧 API Endpoints

### Upload d'un justificatif
```
POST /api/transactions/{transaction_id}/attachment
Content-Type: multipart/form-data
Body: file (fichier)
```

### Téléchargement
```
GET /api/transactions/{transaction_id}/attachment
Returns: fichier en application/octet-stream
```

### Suppression
```
DELETE /api/transactions/{transaction_id}/attachment
```

## 💾 Stockage

### Google Drive
- Tous les fichiers sont stockés dans le dossier Google Drive configuré
- Format du nom : `tx_{transaction_id}_justificatif.{ext}`
- Les IDs des fichiers Drive sont stockés dans `justificatif_path`
- Les liens directs sont dans `justificatif_link`

### Google Sheets
Nouvelles colonnes ajoutées automatiquement :
- `justificatif_path` : ID du fichier Drive
- `justificatif_link` : Lien direct vers Drive
- `justificatif_filename` : Nom original du fichier

## 📝 Formats acceptés

- **Images** : JPG, PNG, GIF, WebP
- **Documents** : PDF
- **Office** : DOC, DOCX

## 🎯 Cas d'usage

### Scénario 1 : Catégorisation avec justificatif
1. Importez vos transactions
2. Allez dans "Catégoriser"
3. Pour chaque transaction :
   - Sélectionnez les catégories
   - Ajoutez le justificatif si disponible
   - Cliquez "Valider"

### Scénario 2 : Ajout tardif de justificatif
1. Une transaction est déjà catégorisée
2. Vous recevez le justificatif plus tard
3. Cliquez sur la transaction dans la liste
4. Uploadez le fichier dans le modal

### Scénario 3 : Vérification comptable
1. Ouvrez la liste des transactions
2. Cliquez sur une transaction
3. Consultez toutes les infos + justificatif
4. Téléchargez si nécessaire pour archivage

## 🔒 Sécurité

- Les fichiers sont stockés dans votre Google Drive avec les permissions configurées
- Seuls les utilisateurs ayant accès au spreadsheet peuvent accéder aux fichiers
- Les IDs de fichiers Drive sont privés et uniques

## ⚡ Performance

- Upload en arrière-plan pendant la catégorisation
- Les fichiers sont téléchargés à la demande
- Liens directs vers Drive pour accès rapide

## 🐛 Dépannage

**Le fichier ne s'uploade pas** :
- Vérifiez la taille du fichier (limite Google Drive : 5TB mais pratique < 100MB)
- Vérifiez votre connexion internet
- Consultez les logs du serveur

**Le justificatif n'apparaît pas** :
- Actualisez la page
- Vérifiez que l'upload s'est bien terminé
- Consultez l'endpoint debug : `GET /api/transactions/{id}/debug`

**Erreur de téléchargement** :
- Le fichier a peut-être été supprimé de Drive manuellement
- Vérifiez les permissions Google Drive
- Consultez les logs serveur pour les détails
