import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { 
  TrendingDown, 
  TrendingUp, 
  RefreshCw, 
  Search,
  Filter,
  Tag,
  X,
  Calendar,
  Wallet,
  ChevronDown,
  ChevronRight,
  Trash2,
  Check,
  Plus
} from 'lucide-react';
import type { Transaction, Category, Compte, TransactionFilters } from '../types';

import { API_BASE } from '../config';
import { TransactionDetailModal } from './TransactionDetailModal';

const DEFAULT_FILTERS: TransactionFilters = {
  compte: null,
  category_id: null,
  type_operation: null,
  date_debut: null,
  date_fin: null,
  montant_min: null,
  montant_max: null,
  search: '',
  non_categorise_only: false,
};

export function TransactionList() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [comptes, setComptes] = useState<Compte[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<TransactionFilters>(DEFAULT_FILTERS);
  const [expandedComptes, setExpandedComptes] = useState<Set<string>>(new Set());
  const [selectedTransactions, setSelectedTransactions] = useState<Set<number>>(new Set());
  const [showCategorySelector, setShowCategorySelector] = useState<number | null>(null);
  const [selectedTransactionDetail, setSelectedTransactionDetail] = useState<Transaction | null>(null);

  useEffect(() => {
    fetchComptes();
    fetchCategories();
  }, []);

  useEffect(() => {
    fetchTransactions();
  }, [filters]);

  const fetchComptes = async () => {
    try {
      const response = await fetch(`${API_BASE}/api/transactions/comptes`);
      const data = await response.json();
      setComptes(data.comptes || []);
      // Expand all comptes by default
      setExpandedComptes(new Set(data.comptes.map((c: Compte) => c.iban)));
    } catch (err) {
      console.error('Erreur:', err);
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

  const fetchTransactions = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.append('limit', '500');
      params.append('group_by_compte', 'true');
      
      if (filters.compte) params.append('compte', filters.compte);
      if (filters.category_id) params.append('category_id', filters.category_id.toString());
      if (filters.type_operation) params.append('type_operation', filters.type_operation);
      if (filters.date_debut) params.append('date_debut', filters.date_debut);
      if (filters.date_fin) params.append('date_fin', filters.date_fin);
      if (filters.montant_min) params.append('montant_min', filters.montant_min.toString());
      if (filters.montant_max) params.append('montant_max', filters.montant_max.toString());
      if (filters.search) params.append('search', filters.search);
      if (filters.non_categorise_only) params.append('non_categorise_only', 'true');
      
      const response = await fetch(`${API_BASE}/api/transactions?${params}`);
      const data = await response.json();
      setTransactions(data.transactions || []);
      setTotal(data.count || 0);
    } catch (err) {
      console.error('Erreur:', err);
    } finally {
      setLoading(false);
    }
  };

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
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(date);
  };

  const hasActiveFilters = () => {
    return filters.compte || 
           filters.category_id || 
           filters.type_operation || 
           filters.date_debut || 
           filters.date_fin || 
           filters.montant_min || 
           filters.montant_max ||
           filters.non_categorise_only;
  };

  const clearFilters = () => {
    setFilters({ ...DEFAULT_FILTERS, search: filters.search });
  };

  const toggleCompte = (iban: string) => {
    const newExpanded = new Set(expandedComptes);
    if (newExpanded.has(iban)) {
      newExpanded.delete(iban);
    } else {
      newExpanded.add(iban);
    }
    setExpandedComptes(newExpanded);
  };

  // Grouper les transactions par compte
  const transactionsByCompte = transactions.reduce((acc, tx) => {
    const key = tx.compte_iban || 'unknown';
    if (!acc[key]) acc[key] = [];
    acc[key].push(tx);
    return acc;
  }, {} as Record<string, Transaction[]>);

  const toggleSelection = (id: number) => {
    const newSelected = new Set(selectedTransactions);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedTransactions(newSelected);
  };

  const toggleAll = (ids: number[]) => {
    const allSelected = ids.every(id => selectedTransactions.has(id));
    const newSelected = new Set(selectedTransactions);
    
    if (allSelected) {
      ids.forEach(id => newSelected.delete(id));
    } else {
      ids.forEach(id => newSelected.add(id));
    }
    setSelectedTransactions(newSelected);
  };

  const deleteSelected = async () => {
    if (!window.confirm(`Voulez-vous vraiment supprimer ${selectedTransactions.size} transaction(s) ?`)) {
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/api/transactions/bulk-delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: Array.from(selectedTransactions) }),
      });
      
      if (response.ok) {
        setSelectedTransactions(new Set());
        fetchTransactions();
        fetchComptes();
      } else {
        alert('Erreur lors de la suppression des transactions');
      }
    } catch (err) {
      console.error('Erreur lors de la suppression:', err);
      alert('Erreur lors de la suppression des transactions');
    } finally {
      setLoading(false);
    }
  };

  const removeCategory = async (transactionId: number, categoryId: number) => {
    try {
      const response = await fetch(`${API_BASE}/api/transactions/${transactionId}/categories/${categoryId}`, {
        method: 'DELETE',
      });
      
      if (response.ok) {
        fetchTransactions();
      } else {
        alert('Erreur lors de la suppression de la catégorie');
      }
    } catch (err) {
      console.error('Erreur:', err);
      alert('Erreur lors de la suppression de la catégorie');
    }
  };

  const addCategory = async (transactionId: number, categoryId: number) => {
    try {
      const response = await fetch(`${API_BASE}/api/transactions/${transactionId}/categories/${categoryId}`, {
        method: 'POST',
      });
      
      if (response.ok) {
        setShowCategorySelector(null);
        fetchTransactions();
      } else {
        alert('Erreur lors de l\'ajout de la catégorie');
      }
    } catch (err) {
      console.error('Erreur:', err);
      alert('Erreur lors de l\'ajout de la catégorie');
    }
  };

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-display font-bold mb-2">
            <span className="gradient-text">Transactions</span>
          </h1>
          <p className="text-slate-400">
            {total} transaction{total > 1 ? 's' : ''} • {comptes.length} compte{comptes.length > 1 ? 's' : ''}
          </p>
        </div>
        
        <button
          onClick={fetchTransactions}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Actualiser
        </button>
        
        {selectedTransactions.size > 0 && (
          <button
            onClick={deleteSelected}
            className="ml-4 flex items-center gap-2 px-4 py-2 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/20 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            Supprimer ({selectedTransactions.size})
          </button>
        )}
      </div>

      {/* Search & Filters */}
      <div className="flex gap-4 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            type="text"
            placeholder="Rechercher une transaction..."
            value={filters.search}
            onChange={(e) => setFilters({ ...filters, search: e.target.value })}
            className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-slate-900/50 border border-slate-800 text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-primary-500/50 transition-colors"
          />
        </div>
        <button 
          onClick={() => setShowFilters(!showFilters)}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg transition-colors ${
            showFilters || hasActiveFilters()
              ? 'bg-primary-500/20 text-primary-400 border border-primary-500/30'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          <Filter className="w-4 h-4" />
          Filtres
          {hasActiveFilters() && (
            <span className="w-2 h-2 rounded-full bg-primary-400" />
          )}
        </button>
      </div>

      {/* Filters Panel */}
      {showFilters && (
        <div className="glass rounded-xl p-4 mb-6 animate-slide-up">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-medium text-slate-200">Filtres</h3>
            {hasActiveFilters() && (
              <button
                onClick={clearFilters}
                className="text-sm text-slate-400 hover:text-slate-300 flex items-center gap-1"
              >
                <X className="w-3 h-3" />
                Effacer les filtres
              </button>
            )}
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {/* Compte */}
            <div>
              <label className="block text-xs text-slate-500 mb-1.5">Compte</label>
              <select
                value={filters.compte || ''}
                onChange={(e) => setFilters({ ...filters, compte: e.target.value || null })}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-sm focus:outline-none focus:border-primary-500/50"
              >
                <option value="">Tous les comptes</option>
                {comptes.map((c) => (
                  <option key={c.iban} value={c.iban}>
                    {c.nom || c.iban.slice(-8)}
                  </option>
                ))}
              </select>
            </div>

            {/* Type */}
            <div>
              <label className="block text-xs text-slate-500 mb-1.5">Type</label>
              <select
                value={filters.type_operation || ''}
                onChange={(e) => setFilters({ 
                  ...filters, 
                  type_operation: e.target.value as 'debit' | 'credit' | null || null 
                })}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-sm focus:outline-none focus:border-primary-500/50"
              >
                <option value="">Tous</option>
                <option value="debit">Dépenses</option>
                <option value="credit">Recettes</option>
              </select>
            </div>

            {/* Catégorie */}
            <div>
              <label className="block text-xs text-slate-500 mb-1.5">Catégorie</label>
              <select
                value={filters.non_categorise_only ? 'none' : (filters.category_id?.toString() || '')}
                onChange={(e) => {
                  if (e.target.value === 'none') {
                    setFilters({ ...filters, category_id: null, non_categorise_only: true });
                  } else {
                    setFilters({ 
                      ...filters, 
                      category_id: e.target.value ? parseInt(e.target.value) : null,
                      non_categorise_only: false
                    });
                  }
                }}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-sm focus:outline-none focus:border-primary-500/50"
              >
                <option value="">Toutes</option>
                <option value="none">Non catégorisées</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Date début */}
            <div>
              <label className="block text-xs text-slate-500 mb-1.5">Date début</label>
              <input
                type="date"
                value={filters.date_debut || ''}
                onChange={(e) => setFilters({ ...filters, date_debut: e.target.value || null })}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-sm focus:outline-none focus:border-primary-500/50"
              />
            </div>

            {/* Date fin */}
            <div>
              <label className="block text-xs text-slate-500 mb-1.5">Date fin</label>
              <input
                type="date"
                value={filters.date_fin || ''}
                onChange={(e) => setFilters({ ...filters, date_fin: e.target.value || null })}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-sm focus:outline-none focus:border-primary-500/50"
              />
            </div>

            {/* Montant min */}
            <div>
              <label className="block text-xs text-slate-500 mb-1.5">Montant min (€)</label>
              <input
                type="number"
                placeholder="0"
                value={filters.montant_min || ''}
                onChange={(e) => setFilters({ 
                  ...filters, 
                  montant_min: e.target.value ? parseFloat(e.target.value) : null 
                })}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-sm focus:outline-none focus:border-primary-500/50"
              />
            </div>

            {/* Montant max */}
            <div>
              <label className="block text-xs text-slate-500 mb-1.5">Montant max (€)</label>
              <input
                type="number"
                placeholder="10000"
                value={filters.montant_max || ''}
                onChange={(e) => setFilters({ 
                  ...filters, 
                  montant_max: e.target.value ? parseFloat(e.target.value) : null 
                })}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-sm focus:outline-none focus:border-primary-500/50"
              />
            </div>
          </div>
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className="glass rounded-xl p-12 text-center">
          <RefreshCw className="w-8 h-8 text-primary-400 animate-spin mx-auto mb-4" />
          <p className="text-slate-400">Chargement...</p>
        </div>
      ) : transactions.length === 0 ? (
        <div className="glass rounded-xl p-12 text-center">
          <p className="text-slate-400">Aucune transaction trouvée</p>
          <p className="text-sm text-slate-600 mt-2">
            {hasActiveFilters() ? 'Essaye de modifier les filtres' : 'Importe un relevé CSV pour commencer'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {Object.entries(transactionsByCompte).map(([iban, txs]) => {
            const compte = comptes.find(c => c.iban === iban);
            const isExpanded = expandedComptes.has(iban);
            
            return (
              <div key={iban} className="glass rounded-xl overflow-hidden">
                {/* Compte Header */}
                <button
                  onClick={() => toggleCompte(iban)}
                  className="w-full p-4 flex items-center gap-4 hover:bg-slate-800/30 transition-colors"
                >
                  <div className="w-10 h-10 rounded-xl bg-primary-500/10 flex items-center justify-center">
                    <Wallet className="w-5 h-5 text-primary-400" />
                  </div>
                  <div className="flex-1 text-left">
                    <p className="font-medium text-slate-200">
                      {compte?.nom || 'Compte inconnu'}
                    </p>
                    <p className="text-xs text-slate-500 font-mono">
                      {iban}
                    </p>
                  </div>
                  <div className="text-right mr-4">
                    <p className="text-sm text-slate-400">{txs.length} opération{txs.length > 1 ? 's' : ''}</p>
                    {compte && (
                      <p className={`text-sm font-medium ${compte.solde >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                        {new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(compte.solde)}
                      </p>
                    )}
                  </div>
                  {isExpanded ? (
                    <ChevronDown className="w-5 h-5 text-slate-500" />
                  ) : (
                    <ChevronRight className="w-5 h-5 text-slate-500" />
                  )}
                </button>

                {/* Transactions */}
                {isExpanded && (
                  <div className="border-t border-slate-800/50">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-slate-800/30">
                          <th className="w-10 p-3 text-left">
                            <div 
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleAll(txs.map(t => t.id).filter((id): id is number => !!id));
                              }}
                              className={`
                                w-5 h-5 rounded border cursor-pointer flex items-center justify-center transition-all duration-200
                                ${txs.length > 0 && txs.every(tx => tx.id && selectedTransactions.has(tx.id))
                                  ? 'bg-primary-500 border-primary-500 text-white'
                                  : 'bg-slate-800/50 border-slate-600 hover:border-slate-500'
                                }
                              `}
                            >
                              {txs.length > 0 && txs.every(tx => tx.id && selectedTransactions.has(tx.id)) && (
                                <Check className="w-3.5 h-3.5" strokeWidth={3} />
                              )}
                            </div>
                          </th>
                          <th className="text-left p-3 text-xs font-medium text-slate-500 uppercase tracking-wider">
                            Date
                          </th>
                          <th className="text-left p-3 text-xs font-medium text-slate-500 uppercase tracking-wider">
                            Description
                          </th>
                          <th className="text-left p-3 text-xs font-medium text-slate-500 uppercase tracking-wider">
                            Catégorie
                          </th>
                          <th className="text-right p-3 text-xs font-medium text-slate-500 uppercase tracking-wider">
                            Montant
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/20">
                        {txs.map((tx, index) => {
                          const { value, isDebit } = formatAmount(tx);
                          
                          return (
                            <tr 
                              key={tx.id || index}
                              onClick={() => setSelectedTransactionDetail(tx)}
                              className={`cursor-pointer transition-colors ${
                                tx.id && selectedTransactions.has(tx.id) 
                                  ? 'bg-primary-500/5 hover:bg-primary-500/10' 
                                  : 'hover:bg-slate-800/20'
                              }`}
                            >
                              <td className="p-3">
                                <div 
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (tx.id) toggleSelection(tx.id);
                                  }}
                                  className={`
                                    w-5 h-5 rounded border cursor-pointer flex items-center justify-center transition-all duration-200
                                    ${tx.id && selectedTransactions.has(tx.id)
                                      ? 'bg-primary-500 border-primary-500 text-white'
                                      : 'bg-slate-800/50 border-slate-600 hover:border-slate-500'
                                    }
                                  `}
                                >
                                  {tx.id && selectedTransactions.has(tx.id) && (
                                    <Check className="w-3.5 h-3.5" strokeWidth={3} />
                                  )}
                                </div>
                              </td>
                              <td className="p-3">
                                <span className="text-sm text-slate-400">
                                  {formatDate(tx.date_operation)}
                                </span>
                              </td>
                              <td className="p-3">
                                <div className="flex items-center gap-3">
                                  <div className={`
                                    w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0
                                    ${isDebit 
                                      ? 'bg-red-500/10 text-red-400' 
                                      : 'bg-emerald-500/10 text-emerald-400'
                                    }
                                  `}>
                                    {isDebit ? (
                                      <TrendingDown className="w-3.5 h-3.5" />
                                    ) : (
                                      <TrendingUp className="w-3.5 h-3.5" />
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-sm font-medium text-slate-200 truncate max-w-md">
                                      {tx.nature}
                                    </p>
                                    {tx.details && (
                                      <p className="text-xs text-slate-500 truncate max-w-md">
                                        {tx.details}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="p-3">
                                <div className="flex flex-wrap gap-1 items-center relative">
                                  {tx.categories && tx.categories.length > 0 ? (
                                    <>
                                      {tx.categories.map((cat, idx) => (
                                        <span 
                                          key={idx}
                                          className="group/cat inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium relative"
                                          style={{ 
                                            backgroundColor: `${cat.color}20`,
                                            color: cat.color 
                                          }}
                                        >
                                          <Tag className="w-2.5 h-2.5" />
                                          {cat.name}
                                          <button
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              if (tx.id) removeCategory(tx.id, cat.id);
                                            }}
                                            className="opacity-0 group-hover/cat:opacity-100 ml-0.5 hover:scale-110 transition-all"
                                            title="Retirer cette catégorie"
                                          >
                                            <X className="w-3 h-3" />
                                          </button>
                                        </span>
                                      ))}
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setShowCategorySelector(showCategorySelector === tx.id ? null : tx.id || null);
                                        }}
                                        className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-300 transition-colors"
                                        title="Ajouter une catégorie"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  ) : (
                                    <>
                                      <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium bg-slate-800 text-slate-500">
                                        <Tag className="w-3 h-3" />
                                        Non catégorisé
                                      </span>
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setShowCategorySelector(showCategorySelector === tx.id ? null : tx.id || null);
                                        }}
                                        className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-300 transition-colors"
                                        title="Ajouter une catégorie"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  )}
                                  
                                </div>
                              </td>
                              <td className="p-3 text-right">
                                <span className={`text-sm font-medium ${isDebit ? 'text-red-400' : 'text-emerald-400'}`}>
                                  {isDebit ? '-' : '+'}{value}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Transaction Detail Modal */}
      {selectedTransactionDetail && (
        <TransactionDetailModal
          transaction={selectedTransactionDetail}
          onClose={() => setSelectedTransactionDetail(null)}
          onUpdate={() => {
            fetchTransactions();
            setSelectedTransactionDetail(null);
          }}
        />
      )}

      {/* Category Selector Modal - Using Portal for proper viewport centering */}
      {showCategorySelector !== null && createPortal(
        <>
          {/* Backdrop */}
          <div 
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(0, 0, 0, 0.2)',
              backdropFilter: 'blur(8px)',
              zIndex: 9998
            }}
            onClick={() => setShowCategorySelector(null)}
          />
          
          {/* Modal */}
          <div 
            style={{
              position: 'fixed',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              zIndex: 9999,
              width: '90vw',
              maxWidth: '28rem',
              background: 'rgba(15, 23, 42, 0.85)',
              backdropFilter: 'blur(16px)',
              border: '1px solid rgba(71, 85, 105, 0.3)',
              borderRadius: '0.75rem',
              padding: '1rem',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 10px 10px -5px rgba(0, 0, 0, 0.04)'
            }}
            className="animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3 pb-3 border-b border-slate-700/50">
              <span className="text-sm font-medium text-slate-300">Ajouter une catégorie</span>
              <button
                onClick={() => setShowCategorySelector(null)}
                className="p-1 rounded-lg hover:bg-slate-700 text-slate-400 hover:text-slate-300 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-[60vh] overflow-y-auto space-y-1.5">
              {(() => {
                const selectedTx = transactions.find(t => t.id === showCategorySelector);
                const availableCategories = categories.filter(
                  cat => !selectedTx?.categories?.some(tc => tc.id === cat.id)
                );
                
                return availableCategories.length > 0 ? (
                  availableCategories.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => {
                        if (showCategorySelector) addCategory(showCategorySelector, cat.id);
                      }}
                      className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-slate-700/50 transition-colors flex items-center gap-3"
                    >
                      <div 
                        className="w-3 h-3 rounded-full flex-shrink-0"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="text-sm text-slate-200 flex-1">{cat.name}</span>
                      <span className="text-xs text-slate-500">({cat.type})</span>
                    </button>
                  ))
                ) : (
                  <p className="text-sm text-slate-400 py-4 text-center">
                    Toutes les catégories sont assignées
                  </p>
                );
              })()}
            </div>
          </div>
        </>,
        document.body
      )}
    </div>
  );
}
