import { useState, useEffect } from 'react';
import { 
  ArrowLeft, 
  TrendingDown, 
  TrendingUp,
  Calendar,
  Hash,
  PieChart
} from 'lucide-react';
import type { Category, Transaction } from '../types';

interface Props {
  category: Category;
  onBack: () => void;
}

export function CategoryStats({ category, onBack }: Props) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    total: 0,
    totalAmount: 0,
    avgAmount: 0,
    minAmount: 0,
    maxAmount: 0,
    byMonth: {} as Record<string, number>,
  });

  useEffect(() => {
    fetchTransactions();
  }, [category.id]);

  const fetchTransactions = async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/transactions?category_id=${category.id}&limit=500`);
      const data = await response.json();
      setTransactions(data.transactions);
      calculateStats(data.transactions);
    } catch (err) {
      console.error('Erreur:', err);
    } finally {
      setLoading(false);
    }
  };

  const calculateStats = (txs: Transaction[]) => {
    if (txs.length === 0) {
      setStats({
        total: 0,
        totalAmount: 0,
        avgAmount: 0,
        minAmount: 0,
        maxAmount: 0,
        byMonth: {},
      });
      return;
    }

    // Conversion robuste - gère strings, numbers, null, undefined, ""
    const toNumber = (val: unknown): number => {
      if (val === null || val === undefined || val === '') return 0;
      const num = Number(val);
      return isNaN(num) ? 0 : num;
    };
    
    const getAmount = (tx: Transaction): number => {
      // 1. Utiliser montant si disponible
      const montantNum = toNumber(tx.montant);
      if (montantNum !== 0) {
        return Math.abs(montantNum);
      }
      // 2. Sinon utiliser debit/credit
      const debit = toNumber(tx.debit);
      const credit = toNumber(tx.credit);
      return debit > 0 ? debit : credit;
    };
    
    const amounts = txs.map(getAmount);
    const totalAmount = amounts.reduce((sum, a) => sum + a, 0);
    
    // Grouper par mois
    const byMonth: Record<string, number> = {};
    txs.forEach(tx => {
      const date = new Date(tx.date_operation);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const amount = getAmount(tx);
      byMonth[key] = (byMonth[key] || 0) + amount;
    });

    setStats({
      total: txs.length,
      totalAmount,
      avgAmount: totalAmount / txs.length,
      minAmount: Math.min(...amounts),
      maxAmount: Math.max(...amounts),
      byMonth,
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'EUR',
    }).format(amount);
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(date);
  };

  const formatMonth = (key: string) => {
    const [year, month] = key.split('-');
    const date = new Date(parseInt(year), parseInt(month) - 1);
    return new Intl.DateTimeFormat('fr-FR', {
      month: 'long',
      year: 'numeric',
    }).format(date);
  };

  const isDebit = category.type === 'depense';

  // Trier les mois par date décroissante
  const sortedMonths = Object.entries(stats.byMonth)
    .sort(([a], [b]) => b.localeCompare(a));

  // Trouver le max pour les barres
  const maxMonthAmount = Math.max(...Object.values(stats.byMonth), 1);

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div className="mb-8">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-slate-400 hover:text-slate-200 mb-4 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Retour aux catégories
        </button>
        
        <div className="flex items-center gap-4">
          <div 
            className="w-12 h-12 rounded-xl flex items-center justify-center"
            style={{ backgroundColor: `${category.color}20` }}
          >
            <div 
              className="w-4 h-4 rounded-full"
              style={{ backgroundColor: category.color }}
            />
          </div>
          <div>
            <h1 className="text-3xl font-display font-bold text-slate-200">
              {category.name}
            </h1>
            <p className="text-slate-500">
              {category.type === 'depense' ? 'Catégorie de dépense' : 'Catégorie de recette'}
            </p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="glass rounded-xl p-12 text-center">
          <p className="text-slate-400">Chargement des statistiques...</p>
        </div>
      ) : stats.total === 0 ? (
        <div className="glass rounded-xl p-12 text-center">
          <PieChart className="w-12 h-12 text-slate-600 mx-auto mb-4" />
          <p className="text-slate-400">Aucune transaction dans cette catégorie</p>
        </div>
      ) : (
        <>
          {/* Stats cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <div className="glass rounded-xl p-4">
              <div className="flex items-center gap-2 text-slate-500 mb-2">
                <Hash className="w-4 h-4" />
                <span className="text-xs uppercase tracking-wider">Transactions</span>
              </div>
              <p className="text-2xl font-bold text-slate-200">{stats.total}</p>
            </div>
            
            <div className="glass rounded-xl p-4">
              <div className="flex items-center gap-2 text-slate-500 mb-2">
                {isDebit ? <TrendingDown className="w-4 h-4" /> : <TrendingUp className="w-4 h-4" />}
                <span className="text-xs uppercase tracking-wider">Total</span>
              </div>
              <p className={`text-2xl font-bold ${isDebit ? 'text-red-400' : 'text-emerald-400'}`}>
                {formatCurrency(stats.totalAmount)}
              </p>
            </div>
            
            <div className="glass rounded-xl p-4">
              <div className="flex items-center gap-2 text-slate-500 mb-2">
                <Calendar className="w-4 h-4" />
                <span className="text-xs uppercase tracking-wider">Moyenne</span>
              </div>
              <p className="text-2xl font-bold text-slate-200">
                {formatCurrency(stats.avgAmount)}
              </p>
            </div>
            
            <div className="glass rounded-xl p-4">
              <div className="flex items-center gap-2 text-slate-500 mb-2">
                <PieChart className="w-4 h-4" />
                <span className="text-xs uppercase tracking-wider">Min / Max</span>
              </div>
              <p className="text-lg font-bold text-slate-200">
                {formatCurrency(stats.minAmount)}
                <span className="text-slate-500 mx-1">→</span>
                {formatCurrency(stats.maxAmount)}
              </p>
            </div>
          </div>

          {/* Monthly breakdown */}
          <div className="glass rounded-xl p-6 mb-8">
            <h3 className="font-medium text-slate-200 mb-4">Évolution par mois</h3>
            <div className="space-y-3">
              {sortedMonths.map(([month, amount]) => (
                <div key={month} className="flex items-center gap-4">
                  <span className="text-sm text-slate-400 w-32">
                    {formatMonth(month)}
                  </span>
                  <div className="flex-1 h-6 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${(amount / maxMonthAmount) * 100}%`,
                        backgroundColor: category.color,
                      }}
                    />
                  </div>
                  <span className={`text-sm font-medium w-24 text-right ${isDebit ? 'text-red-400' : 'text-emerald-400'}`}>
                    {formatCurrency(amount)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Recent transactions */}
          <div className="glass rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-800/50">
              <h3 className="font-medium text-slate-200">
                Dernières transactions ({Math.min(transactions.length, 20)})
              </h3>
            </div>
            <div className="divide-y divide-slate-800/30">
              {transactions.slice(0, 20).map((tx, index) => {
                // Conversion robuste - gère strings, numbers, null, undefined, ""
                const toNum = (val: unknown): number => {
                  if (val === null || val === undefined || val === '') return 0;
                  const num = Number(val);
                  return isNaN(num) ? 0 : num;
                };
                
                let txIsDebit: boolean;
                let amount: number;
                
                // 1. Utiliser montant si disponible (signé)
                const montantNum = toNum(tx.montant);
                if (montantNum !== 0) {
                  txIsDebit = montantNum < 0;
                  amount = Math.abs(montantNum);
                } else {
                  // 2. Sinon utiliser debit/credit
                  const debitVal = toNum(tx.debit);
                  const creditVal = toNum(tx.credit);
                  txIsDebit = debitVal > 0;
                  amount = txIsDebit ? debitVal : creditVal;
                }
                
                return (
                  <div key={tx.id || index} className="p-4 hover:bg-slate-800/20 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className={`
                        w-8 h-8 rounded-lg flex items-center justify-center
                        ${txIsDebit ? 'bg-red-500/10 text-red-400' : 'bg-emerald-500/10 text-emerald-400'}
                      `}>
                        {txIsDebit ? <TrendingDown className="w-4 h-4" /> : <TrendingUp className="w-4 h-4" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-200 truncate">
                          {tx.nature}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatDate(tx.date_operation)}
                        </p>
                      </div>
                      <span className={`text-sm font-medium ${txIsDebit ? 'text-red-400' : 'text-emerald-400'}`}>
                        {txIsDebit ? '-' : '+'}{formatCurrency(Math.abs(amount))}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
