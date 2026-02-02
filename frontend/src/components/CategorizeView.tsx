import { useState, useEffect, useRef } from 'react';
import { 
  Tag, 
  ChevronRight, 
  Check, 
  TrendingDown,
  TrendingUp,
  Sparkles,
  Plus,
  X,
  Upload,
  File,
  Trash
} from 'lucide-react';
import type { Transaction, Category } from '../types';

import { API_BASE } from '../config';

const CATEGORY_COLORS = [
  '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16',
  '#22c55e', '#10b981', '#14b8a6', '#06b6d4', '#0ea5e9',
  '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#d946ef',
  '#ec4899', '#f43f5e',
];

export function CategorizeView() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState<Set<number>>(new Set());
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [newCategory, setNewCategory] = useState({
    name: '',
    type: 'depense' as 'recette' | 'depense',
    color: CATEGORY_COLORS[0],
  });

  useEffect(() => {
    fetchUncategorized();
    fetchCategories();
  }, []);

  const fetchUncategorized = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/api/transactions?non_categorise=true`);
      const data = await response.json();
      setTransactions(data.transactions || []);
      setCurrentIndex(0);
    } catch (err) {
      console.error('Erreur:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await fetch(`${API_BASE}/api/categories`);
      const data = await response.json();
      setCategories(data.categories || []);
    } catch (err) {
      console.error('Erreur:', err);
    }
  };

  const toggleCategory = (categoryId: number) => {
    const newSelected = new Set(selectedCategories);
    if (newSelected.has(categoryId)) {
      newSelected.delete(categoryId);
    } else {
      newSelected.add(categoryId);
    }
    setSelectedCategories(newSelected);
  };

  const handleCategorize = async () => {
    const tx = transactions[currentIndex];
    if (!tx?.id || selectedCategories.size === 0) return;

    setUploading(true);
    try {
      // 1. Assign categories
      await fetch(`${API_BASE}/api/transactions/${tx.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category_ids: Array.from(selectedCategories) }),
      });

      // 2. Upload attachment if file is selected
      if (selectedFile) {
        const formData = new FormData();
        formData.append('file', selectedFile);

        await fetch(`${API_BASE}/api/transactions/${tx.id}/attachment`, {
          method: 'POST',
          body: formData,
        });
      }

      // Reset selection and move to next
      setSelectedCategories(new Set());
      setSelectedFile(null);
      
      if (currentIndex < transactions.length - 1) {
        setCurrentIndex(prev => prev + 1);
      } else {
        await fetchUncategorized();
      }
    } catch (err) {
      console.error('Erreur:', err);
      alert('Erreur lors de la catégorisation');
    } finally {
      setUploading(false);
    }
  };

  const skipTransaction = () => {
    setSelectedCategories(new Set());
    setSelectedFile(null);
    if (currentIndex < transactions.length - 1) {
      setCurrentIndex(prev => prev + 1);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
    }
  };

  const removeFile = () => {
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleCreateCategory = async () => {
    if (!newCategory.name.trim()) return;

    try {
      const response = await fetch(`${API_BASE}/api/categories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newCategory),
      });

      if (response.ok) {
        await fetchCategories();
        setShowNewCategory(false);
        setNewCategory({
          name: '',
          type: 'depense',
          color: CATEGORY_COLORS[Math.floor(Math.random() * CATEGORY_COLORS.length)],
        });
      }
    } catch (err) {
      console.error('Erreur:', err);
    }
  };

  const currentTx = transactions[currentIndex];

  const formatAmount = (tx: Transaction) => {
    // Conversion robuste - gère strings, numbers, null, undefined, ""
    const toNumber = (val: unknown): number => {
      if (val === null || val === undefined || val === '') return 0;
      const num = Number(val);
      return isNaN(num) ? 0 : num;
    };
    
    // 1. Utiliser montant si disponible (signé: négatif=débit, positif=crédit)
    const montantNum = toNumber(tx.montant);
    if (montantNum !== 0) {
      return {
        value: new Intl.NumberFormat('fr-FR', {
          style: 'currency',
          currency: tx.devise || 'EUR',
        }).format(Math.abs(montantNum)),
        isDebit: montantNum < 0,
      };
    }
    
    // 2. Sinon calculer depuis debit/credit
    const debitValue = toNumber(tx.debit);
    const creditValue = toNumber(tx.credit);
    const isDebit = debitValue > 0;
    const amount = isDebit ? debitValue : creditValue;
    
    return {
      value: new Intl.NumberFormat('fr-FR', {
        style: 'currency',
        currency: tx.devise || 'EUR',
      }).format(Math.abs(amount)),
      isDebit,
    };
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return new Intl.DateTimeFormat('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  };

  const recetteCategories = categories.filter(c => c.type === 'recette');
  const depenseCategories = categories.filter(c => c.type === 'depense');

  if (loading) {
    return (
      <div className="animate-fade-in flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <Sparkles className="w-12 h-12 text-primary-400 animate-pulse mx-auto mb-4" />
          <p className="text-slate-400">Chargement des transactions...</p>
        </div>
      </div>
    );
  }

  if (transactions.length === 0) {
    return (
      <div className="animate-fade-in">
        <div className="text-center py-16">
          <div className="w-20 h-20 rounded-full bg-emerald-500/10 flex items-center justify-center mx-auto mb-6">
            <Check className="w-10 h-10 text-emerald-400" />
          </div>
          <h2 className="text-2xl font-display font-bold text-slate-200 mb-2">
            Tout est catégorisé !
          </h2>
          <p className="text-slate-400">
            Aucune transaction en attente de catégorisation
          </p>
        </div>
      </div>
    );
  }

  const { value, isDebit } = formatAmount(currentTx);

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-display font-bold mb-2">
            <span className="gradient-text">Catégoriser</span>
          </h1>
          <p className="text-slate-400">
            {transactions.length} transaction{transactions.length > 1 ? 's' : ''} à catégoriser
          </p>
        </div>
        <button
          onClick={() => setShowNewCategory(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-500/20 text-primary-400 hover:bg-primary-500/30 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Nouvelle catégorie
        </button>
      </div>

      {/* New Category Modal */}
      {showNewCategory && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="glass rounded-2xl p-6 w-full max-w-md animate-slide-up">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-slate-200">Nouvelle catégorie</h3>
              <button
                onClick={() => setShowNewCategory(false)}
                className="p-1 hover:bg-slate-800 rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm text-slate-400 mb-1.5">Nom</label>
                <input
                  type="text"
                  value={newCategory.name}
                  onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })}
                  placeholder="Ex: Achats matériel"
                  className="w-full px-3 py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 focus:outline-none focus:border-primary-500/50"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-sm text-slate-400 mb-1.5">Type</label>
                <div className="flex gap-2">
                  <button
                    onClick={() => setNewCategory({ ...newCategory, type: 'depense' })}
                    className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      newCategory.type === 'depense'
                        ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                        : 'bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700'
                    }`}
                  >
                    Dépense
                  </button>
                  <button
                    onClick={() => setNewCategory({ ...newCategory, type: 'recette' })}
                    className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      newCategory.type === 'recette'
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : 'bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700'
                    }`}
                  >
                    Recette
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-sm text-slate-400 mb-1.5">Couleur</label>
                <div className="flex flex-wrap gap-2">
                  {CATEGORY_COLORS.map((color) => (
                    <button
                      key={color}
                      onClick={() => setNewCategory({ ...newCategory, color })}
                      className={`w-8 h-8 rounded-lg transition-transform ${
                        newCategory.color === color ? 'scale-110 ring-2 ring-white/30' : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowNewCategory(false)}
                className="flex-1 py-2.5 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 transition-colors"
              >
                Annuler
              </button>
              <button
                onClick={handleCreateCategory}
                disabled={!newCategory.name.trim()}
                className="flex-1 py-2.5 rounded-lg bg-primary-500 text-white hover:bg-primary-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Créer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Progress */}
      <div className="mb-8">
        <div className="flex items-center justify-between text-sm text-slate-400 mb-2">
          <span>Progression</span>
          <span>{currentIndex + 1} / {transactions.length}</span>
        </div>
        <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
          <div 
            className="h-full bg-gradient-to-r from-primary-500 to-accent-500 transition-all duration-300"
            style={{ width: `${((currentIndex + 1) / transactions.length) * 100}%` }}
          />
        </div>
      </div>

      {/* Current transaction */}
      <div className="glass rounded-2xl p-6 mb-8">
        <div className="flex items-start gap-4 mb-6">
          <div className={`
            w-14 h-14 rounded-xl flex items-center justify-center
            ${isDebit 
              ? 'bg-red-500/10 text-red-400' 
              : 'bg-emerald-500/10 text-emerald-400'
            }
          `}>
            {isDebit ? (
              <TrendingDown className="w-7 h-7" />
            ) : (
              <TrendingUp className="w-7 h-7" />
            )}
          </div>
          
          <div className="flex-1">
            <h2 className="text-xl font-semibold text-slate-200 mb-1">
              {currentTx.nature}
            </h2>
            <p className="text-sm text-slate-500">
              {formatDate(currentTx.date_operation)}
            </p>
            {currentTx.compte_nom && (
              <p className="text-xs text-slate-600 mt-1">
                {currentTx.compte_nom}
              </p>
            )}
          </div>
          
          <div className="text-right">
            <p className={`text-2xl font-bold ${isDebit ? 'text-red-400' : 'text-emerald-400'}`}>
              {isDebit ? '-' : '+'}{value}
            </p>
          </div>
        </div>
        
        {currentTx.details && (
          <div className="bg-slate-800/50 rounded-xl p-4 mb-4">
            <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Détails</p>
            <p className="text-sm text-slate-300">{currentTx.details}</p>
          </div>
        )}
        
        {currentTx.libelle_interbancaire && (
          <div className="text-xs text-slate-600">
            Libellé : {currentTx.libelle_interbancaire}
          </div>
        )}
      </div>

      {/* Attachment Upload Section */}
      <div className="glass rounded-xl p-4 mb-6">
        <h3 className="text-sm font-medium text-slate-400 mb-3">Justificatif (optionnel)</h3>
        
        {!selectedFile ? (
          <div>
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleFileSelect}
              className="hidden"
              accept="image/*,.pdf,.doc,.docx"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg border-2 border-dashed border-slate-700 hover:border-primary-500/50 hover:bg-primary-500/5 transition-all text-slate-400 hover:text-slate-300"
            >
              <Upload className="w-5 h-5" />
              <span>Ajouter un justificatif</span>
            </button>
            <p className="text-xs text-slate-600 mt-2 text-center">
              Image, PDF, ou document Word
            </p>
          </div>
        ) : (
          <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-800/50 border border-slate-700">
            <div className="w-10 h-10 rounded-lg bg-primary-500/10 flex items-center justify-center flex-shrink-0">
              <File className="w-5 h-5 text-primary-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-200 truncate">{selectedFile.name}</p>
              <p className="text-xs text-slate-500">
                {(selectedFile.size / 1024).toFixed(0)} KB
              </p>
            </div>
            <button
              onClick={removeFile}
              className="p-2 rounded-lg hover:bg-slate-700 text-slate-400 hover:text-red-400 transition-colors"
              title="Retirer le fichier"
            >
              <Trash className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Selected Categories Preview */}
      {selectedCategories.size > 0 && (
        <div className="glass rounded-xl p-4 mb-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-slate-400">Catégories sélectionnées</h3>
            <button
              onClick={() => setSelectedCategories(new Set())}
              className="text-xs text-slate-500 hover:text-slate-400 flex items-center gap-1"
            >
              <X className="w-3 h-3" />
              Tout effacer
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {Array.from(selectedCategories).map((catId) => {
              const cat = categories.find(c => c.id === catId);
              if (!cat) return null;
              return (
                <span 
                  key={catId}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium"
                  style={{ 
                    backgroundColor: `${cat.color}20`,
                    color: cat.color,
                    borderWidth: '1px',
                    borderColor: `${cat.color}40`
                  }}
                >
                  <Tag className="w-3.5 h-3.5" />
                  {cat.name}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Category selection */}
      {categories.length === 0 ? (
        <div className="glass rounded-xl p-8 text-center">
          <Tag className="w-12 h-12 text-slate-600 mx-auto mb-4" />
          <p className="text-slate-400 mb-4">Aucune catégorie créée</p>
          <button
            onClick={() => setShowNewCategory(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-500 text-white hover:bg-primary-600 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Créer une catégorie
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Dépenses */}
          <div>
            <h3 className="text-sm font-medium text-red-400 uppercase tracking-wider mb-3 px-1 flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-red-400" />
              Dépenses
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {depenseCategories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => toggleCategory(cat.id)}
                  className={`flex items-center gap-2 p-3 rounded-xl border transition-all group text-left ${
                    selectedCategories.has(cat.id)
                      ? 'bg-red-500/10 border-red-500/50'
                      : 'bg-slate-900/50 border-slate-800 hover:border-red-500/30 hover:bg-red-500/5'
                  }`}
                >
                  <div className="flex items-center gap-2 flex-1">
                    {selectedCategories.has(cat.id) ? (
                      <div className="w-4 h-4 rounded border-2 border-red-500 bg-red-500 flex items-center justify-center flex-shrink-0">
                        <Check className="w-3 h-3 text-white" strokeWidth={3} />
                      </div>
                    ) : (
                      <div className="w-4 h-4 rounded border-2 border-slate-600 flex-shrink-0" />
                    )}
                    <div 
                      className="w-2 h-2 rounded-full flex-shrink-0"
                      style={{ backgroundColor: cat.color }}
                    />
                    <span className="text-sm text-slate-300 group-hover:text-slate-100 transition-colors truncate">
                      {cat.name}
                    </span>
                  </div>
                </button>
              ))}
              {/* Bouton ajouter catégorie dépense */}
              <button
                onClick={() => {
                  setNewCategory({ ...newCategory, type: 'depense' });
                  setShowNewCategory(true);
                }}
                className="flex items-center justify-center gap-2 p-3 rounded-xl border-2 border-dashed border-slate-700 hover:border-red-500/50 hover:bg-red-500/5 transition-all group"
              >
                <Plus className="w-4 h-4 text-slate-500 group-hover:text-red-400" />
                <span className="text-sm text-slate-500 group-hover:text-red-400">Ajouter</span>
              </button>
            </div>
          </div>

          {/* Recettes */}
          <div>
            <h3 className="text-sm font-medium text-emerald-400 uppercase tracking-wider mb-3 px-1 flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-emerald-400" />
              Recettes
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {recetteCategories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => toggleCategory(cat.id)}
                  className={`flex items-center gap-2 p-3 rounded-xl border transition-all group text-left ${
                    selectedCategories.has(cat.id)
                      ? 'bg-emerald-500/10 border-emerald-500/50'
                      : 'bg-slate-900/50 border-slate-800 hover:border-emerald-500/30 hover:bg-emerald-500/5'
                  }`}
                >
                  <div className="flex items-center gap-2 flex-1">
                    {selectedCategories.has(cat.id) ? (
                      <div className="w-4 h-4 rounded border-2 border-emerald-500 bg-emerald-500 flex items-center justify-center flex-shrink-0">
                        <Check className="w-3 h-3 text-white" strokeWidth={3} />
                      </div>
                    ) : (
                      <div className="w-4 h-4 rounded border-2 border-slate-600 flex-shrink-0" />
                    )}
                    <div 
                      className="w-2 h-2 rounded-full flex-shrink-0"
                      style={{ backgroundColor: cat.color }}
                    />
                    <span className="text-sm text-slate-300 group-hover:text-slate-100 transition-colors truncate">
                      {cat.name}
                    </span>
                  </div>
                </button>
              ))}
              {/* Bouton ajouter catégorie recette */}
              <button
                onClick={() => {
                  setNewCategory({ ...newCategory, type: 'recette' });
                  setShowNewCategory(true);
                }}
                className="flex items-center justify-center gap-2 p-3 rounded-xl border-2 border-dashed border-slate-700 hover:border-emerald-500/50 hover:bg-emerald-500/5 transition-all group"
              >
                <Plus className="w-4 h-4 text-slate-500 group-hover:text-emerald-400" />
                <span className="text-sm text-slate-500 group-hover:text-emerald-400">Ajouter</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="mt-8 flex items-center justify-between">
        <button
          onClick={skipTransaction}
          className="text-sm text-slate-500 hover:text-slate-400 transition-colors"
        >
          Passer pour l'instant →
        </button>
        
        {selectedCategories.size > 0 && (
          <button
            onClick={handleCategorize}
            disabled={uploading}
            className="flex items-center gap-2 px-6 py-3 rounded-xl bg-primary-500 text-white hover:bg-primary-600 transition-all shadow-lg hover:shadow-glow disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {uploading ? (
              <>
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Enregistrement...
              </>
            ) : (
              <>
                <Check className="w-5 h-5" />
                Valider ({selectedCategories.size} catégorie{selectedCategories.size > 1 ? 's' : ''})
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
