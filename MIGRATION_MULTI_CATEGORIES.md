# Migration vers le Système Multi-Catégories

## 🎯 Nouveautés

### ✨ Changements majeurs

1. **Support multi-catégories** : Chaque transaction peut maintenant avoir plusieurs catégories
2. **Suppression en batch optimisée** : Les suppressions multiples sont maintenant groupées pour éviter les quotas Google Sheets
3. **Système de catégorisation amélioré** : Interface multi-sélection dans la vue de catégorisation

## 📋 Migration Automatique

### Étape 1 : Ajouter la colonne `category_ids` dans Google Sheets

Au premier démarrage, le système détectera automatiquement l'absence de la colonne `category_ids` et :
- Ajoutera la nouvelle colonne automatiquement
- Migrera les données de `category_id` vers `category_ids`

### Étape 2 : Initialiser les catégories par défaut (optionnel)

Si vous n'avez pas encore de catégories :

```bash
cd backend
python init_categories.py
```

Ou via l'API :
```bash
curl -X POST http://localhost:8000/api/categories/init-defaults
```

### Étape 3 : Migrer les données existantes (si nécessaire)

Si certaines transactions n'ont pas été migrées automatiquement :

```bash
curl -X POST http://localhost:8000/api/transactions/migrate-categories
```

## 🧪 Tests

### Test complet du système

```bash
cd backend
python test_multi_categories.py
```

Ce script va :
1. ✅ Initialiser les catégories par défaut
2. ✅ Assigner plusieurs catégories à une transaction
3. ✅ Ajouter une catégorie supplémentaire
4. ✅ Retirer une catégorie
5. ✅ Vérifier que tout fonctionne

## 🎨 Nouvelles Fonctionnalités

### Interface de Catégorisation

- **Multi-sélection** : Cliquez sur plusieurs catégories avant de valider
- **Aperçu** : Voyez les catégories sélectionnées avant validation
- **Cases à cocher** : Design cohérent avec le reste de l'application

### Liste des Transactions

- **Affichage multi-badges** : Chaque catégorie s'affiche comme un badge coloré
- **Suppression en batch** : Sélectionnez plusieurs transactions et supprimez-les en une fois

## 🔧 API Endpoints

### Nouveaux endpoints

```
PATCH /api/transactions/{id}
Body: { "category_ids": [1, 2, 3] }
→ Assigne plusieurs catégories

POST /api/transactions/{id}/categories/{category_id}
→ Ajoute une catégorie à une transaction

DELETE /api/transactions/{id}/categories/{category_id}
→ Retire une catégorie d'une transaction

POST /api/transactions/bulk-delete
Body: { "ids": [1, 2, 3, ...] }
→ Supprime plusieurs transactions en batch

POST /api/transactions/migrate-categories
→ Migre category_id → category_ids

POST /api/categories/init-defaults
→ Initialise 10 catégories par défaut

GET /api/transactions/{id}/debug
→ Debug : voir les données brutes d'une transaction
```

### Rétrocompatibilité

L'ancien endpoint fonctionne toujours :
```
PATCH /api/transactions/{id}
Body: { "category_id": 1 }
→ Assigne UNE catégorie (converti en category_ids="1")
```

## 🔍 Débogage

Si les catégories ne s'affichent pas :

1. **Vérifier les logs du serveur** - Cherchez les lignes `[CATEGORIES]`
2. **Tester avec le script** : `python backend/test_multi_categories.py`
3. **Vérifier Google Sheets** :
   - La colonne `category_ids` existe ?
   - Les valeurs sont au format "1,2,3" ou "1" ?
4. **Debug une transaction** : `GET /api/transactions/{id}/debug`

## 💾 Format de Stockage

### Google Sheets
```
category_ids: "1,2,3"  (comma-separated string)
```

### API Response
```json
{
  "category_ids": "1,2,3",
  "categories": [
    { "id": 1, "name": "Événements", "color": "#ef4444" },
    { "id": 2, "name": "Matériel", "color": "#f59e0b" },
    { "id": 3, "name": "Transport", "color": "#06b6d4" }
  ],
  "category": { ... }  // Premier élément (backward compat)
}
```

## 🚨 Notes Importantes

- **Quota Google Sheets** : Les suppressions en batch sont limitées à 10 lignes par requête avec un délai de 0.1s entre chaque batch pour éviter les quotas
- **Cache** : Le système maintient un cache en mémoire qui est mis à jour immédiatement, Google Sheets est mis à jour en arrière-plan
- **IDs normalisés** : Tous les IDs sont convertis en strings et normalisés ("1.0" → "1") pour éviter les problèmes de matching
