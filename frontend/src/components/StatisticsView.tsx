import { useState, useEffect } from 'react';
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  PieChart as PieChartIcon,
  Calendar,
  DollarSign,
  ArrowUpRight,
  ArrowDownLeft,
  FileText,
  Receipt,
  RefreshCw
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  LineChart,
  Line
} from 'recharts';

import { API_BASE } from '../config';

interface MonthlyData {
  month: string;
  month_label: string;
  credits: number;
  debits: number;
  net: number;
  solde_cumul: number;
}

interface CategoryData {
  name: string;
  amount: number;
  count: number;
  type: string;
  color: string;
  percentage: number;
}

interface OverviewData {
  period: number;
  totals: {
    credits: number;
    debits: number;
    net: number;
    transaction_count: number;
  };
  monthly_evolution: MonthlyData[];
}

interface CategoryStats {
  categories: CategoryData[];
  non_categorized: { credits: number; debits: number; count: number };
  total: number;
}

const PERIOD_OPTIONS = [
  { value: 1, label: '1 mois' },
  { value: 3, label: '3 mois' },
  { value: 6, label: '6 mois' },
  { value: 12, label: '12 mois' },
];

const COLORS = [
  '#273177', '#3a4a9e', '#5a6bc9', '#7b8ce0', 
  '#22c55e', '#16a34a', '#15803d',
  '#f59e0b', '#d97706', '#b45309',
  '#ef4444', '#dc2626', '#b91c1c'
];

export default function StatisticsView() {
  const [period, setPeriod] = useState(12);
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [categoryStats, setCategoryStats] = useState<CategoryStats | null>(null);
  const [expenseCategories, setExpenseCategories] = useState<CategoryStats | null>(null);
  const [incomeCategories, setIncomeCategories] = useState<CategoryStats | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'categories' | 'invoices'>('overview');

  useEffect(() => {
    fetchAllStats();
  }, [period]);

  const fetchAllStats = async () => {
    setLoading(true);
    try {
      const [overviewRes, catRes, expenseRes, incomeRes] = await Promise.all([
        fetch(`${API_BASE}/api/statistics/overview?period=${period}`),
        fetch(`${API_BASE}/api/statistics/by-category?period=${period}`),
        fetch(`${API_BASE}/api/statistics/by-category?period=${period}&type_filter=depense`),
        fetch(`${API_BASE}/api/statistics/by-category?period=${period}&type_filter=recette`),
      ]);

      if (overviewRes.ok) setOverview(await overviewRes.json());
      if (catRes.ok) setCategoryStats(await catRes.json());
      if (expenseRes.ok) setExpenseCategories(await expenseRes.json());
      if (incomeRes.ok) setIncomeCategories(await incomeRes.json());
    } catch (err) {
      console.error('Erreur chargement stats:', err);
    }
    setLoading(false);
  };

  const formatCurrency = (value: number) => {
    return value.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-slate-800/95 backdrop-blur-sm border border-slate-700 rounded-xl p-3 shadow-xl">
          <p className="text-slate-300 font-medium mb-2">{label}</p>
          {payload.map((entry: any, index: number) => (
            <p key={index} className="text-sm" style={{ color: entry.color }}>
              {entry.name}: {formatCurrency(entry.value)}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  const cardClass = "bg-slate-900/30 backdrop-blur-sm border border-[#273177]/30 rounded-2xl p-6";
  const inputClass = "bg-slate-800/50 border border-slate-600/50 rounded-xl px-4 py-2.5 text-slate-100 focus:border-[#273177] focus:ring-1 focus:ring-[#273177] focus:outline-none transition-colors";

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-3 border-[#273177] border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-400">Chargement des statistiques...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-100 flex items-center gap-3">
            <BarChart3 className="w-8 h-8 text-[#273177]" />
            Statistiques
          </h1>
          <p className="text-slate-400 mt-1">Vue d'ensemble de votre trésorerie</p>
        </div>
        
        <div className="flex items-center gap-4">
          <select
            value={period}
            onChange={(e) => setPeriod(Number(e.target.value))}
            className={inputClass}
          >
            {PERIOD_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
          <button
            onClick={fetchAllStats}
            className="p-2.5 bg-slate-800/50 hover:bg-slate-700/50 rounded-xl transition-colors"
            title="Actualiser"
          >
            <RefreshCw className="w-5 h-5 text-slate-400" />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-700/50 pb-2">
        {[
          { id: 'overview', label: 'Vue générale', icon: TrendingUp },
          { id: 'categories', label: 'Par catégorie', icon: PieChartIcon },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-colors ${
              activeTab === tab.id
                ? 'bg-[#273177] text-white'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && overview && (
        <div className="space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className={`${cardClass} flex items-center gap-4`}>
              <div className="w-14 h-14 bg-green-500/20 rounded-xl flex items-center justify-center">
                <ArrowDownLeft className="w-7 h-7 text-green-400" />
              </div>
              <div>
                <p className="text-sm text-slate-400">Total recettes</p>
                <p className="text-2xl font-bold text-green-400">
                  {formatCurrency(overview.totals.credits)}
                </p>
              </div>
            </div>

            <div className={`${cardClass} flex items-center gap-4`}>
              <div className="w-14 h-14 bg-red-500/20 rounded-xl flex items-center justify-center">
                <ArrowUpRight className="w-7 h-7 text-red-400" />
              </div>
              <div>
                <p className="text-sm text-slate-400">Total dépenses</p>
                <p className="text-2xl font-bold text-red-400">
                  {formatCurrency(overview.totals.debits)}
                </p>
              </div>
            </div>

            <div className={`${cardClass} flex items-center gap-4`}>
              <div className={`w-14 h-14 rounded-xl flex items-center justify-center ${
                overview.totals.net >= 0 ? 'bg-green-500/20' : 'bg-red-500/20'
              }`}>
                {overview.totals.net >= 0 ? (
                  <TrendingUp className="w-7 h-7 text-green-400" />
                ) : (
                  <TrendingDown className="w-7 h-7 text-red-400" />
                )}
              </div>
              <div>
                <p className="text-sm text-slate-400">Solde net</p>
                <p className={`text-2xl font-bold ${overview.totals.net >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {overview.totals.net >= 0 ? '+' : ''}{formatCurrency(overview.totals.net)}
                </p>
              </div>
            </div>

            <div className={`${cardClass} flex items-center gap-4`}>
              <div className="w-14 h-14 bg-[#273177]/30 rounded-xl flex items-center justify-center">
                <Calendar className="w-7 h-7 text-[#5a6bc9]" />
              </div>
              <div>
                <p className="text-sm text-slate-400">Transactions</p>
                <p className="text-2xl font-bold text-slate-100">
                  {overview.totals.transaction_count}
                </p>
              </div>
            </div>
          </div>

          {/* Monthly Evolution Chart */}
          <div className={cardClass}>
            <h2 className="text-lg font-semibold text-slate-100 mb-6">Évolution mensuelle</h2>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={overview.monthly_evolution}>
                  <defs>
                    <linearGradient id="colorCredits" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#22c55e" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorDebits" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis 
                    dataKey="month_label" 
                    stroke="#64748b" 
                    tick={{ fill: '#94a3b8', fontSize: 12 }}
                  />
                  <YAxis 
                    stroke="#64748b" 
                    tick={{ fill: '#94a3b8', fontSize: 12 }}
                    tickFormatter={(v) => `${(v/1000).toFixed(0)}k`}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend />
                  <Area 
                    type="monotone" 
                    dataKey="credits" 
                    name="Recettes"
                    stroke="#22c55e" 
                    fill="url(#colorCredits)" 
                    strokeWidth={2}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="debits" 
                    name="Dépenses"
                    stroke="#ef4444" 
                    fill="url(#colorDebits)" 
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Net Balance Evolution */}
          <div className={cardClass}>
            <h2 className="text-lg font-semibold text-slate-100 mb-6">Balance nette par mois</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={overview.monthly_evolution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis 
                    dataKey="month_label" 
                    stroke="#64748b" 
                    tick={{ fill: '#94a3b8', fontSize: 12 }}
                  />
                  <YAxis 
                    stroke="#64748b" 
                    tick={{ fill: '#94a3b8', fontSize: 12 }}
                    tickFormatter={(v) => `${(v/1000).toFixed(0)}k`}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar 
                    dataKey="net" 
                    name="Balance nette"
                    radius={[4, 4, 0, 0]}
                  >
                    {overview.monthly_evolution.map((entry, index) => (
                      <Cell 
                        key={`cell-${index}`} 
                        fill={entry.net >= 0 ? '#22c55e' : '#ef4444'} 
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Cumulative Balance */}
          <div className={cardClass}>
            <h2 className="text-lg font-semibold text-slate-100 mb-6">Solde cumulé</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={overview.monthly_evolution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis 
                    dataKey="month_label" 
                    stroke="#64748b" 
                    tick={{ fill: '#94a3b8', fontSize: 12 }}
                  />
                  <YAxis 
                    stroke="#64748b" 
                    tick={{ fill: '#94a3b8', fontSize: 12 }}
                    tickFormatter={(v) => `${(v/1000).toFixed(0)}k`}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Line 
                    type="monotone" 
                    dataKey="solde_cumul" 
                    name="Solde cumulé"
                    stroke="#273177" 
                    strokeWidth={3}
                    dot={{ fill: '#273177', strokeWidth: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Categories Tab */}
      {activeTab === 'categories' && (
        <div className="space-y-6">
          {/* Expenses by Category */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Dépenses */}
            <div className={cardClass}>
              <h2 className="text-lg font-semibold text-slate-100 mb-4 flex items-center gap-2">
                <ArrowUpRight className="w-5 h-5 text-red-400" />
                Dépenses par catégorie
              </h2>
              {expenseCategories && expenseCategories.categories.length > 0 ? (
                <>
                  <div className="h-64 mb-4">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={expenseCategories.categories.slice(0, 8)}
                          dataKey="amount"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          outerRadius={80}
                          label={({ name, percentage }) => `${name} (${percentage.toFixed(1)}%)`}
                          labelLine={{ stroke: '#64748b' }}
                        >
                          {expenseCategories.categories.slice(0, 8).map((_, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(value: number) => formatCurrency(value)} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {expenseCategories.categories.map((cat, i) => (
                      <div key={cat.name} className="flex items-center justify-between py-2 border-b border-slate-700/30">
                        <div className="flex items-center gap-2">
                          <div 
                            className="w-3 h-3 rounded-full" 
                            style={{ backgroundColor: COLORS[i % COLORS.length] }}
                          />
                          <span className="text-slate-300">{cat.name}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-red-400 font-medium">{formatCurrency(cat.amount)}</span>
                          <span className="text-slate-500 text-sm ml-2">({cat.percentage.toFixed(1)}%)</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-slate-500 text-center py-8">Aucune dépense catégorisée</p>
              )}
            </div>

            {/* Recettes */}
            <div className={cardClass}>
              <h2 className="text-lg font-semibold text-slate-100 mb-4 flex items-center gap-2">
                <ArrowDownLeft className="w-5 h-5 text-green-400" />
                Recettes par catégorie
              </h2>
              {incomeCategories && incomeCategories.categories.length > 0 ? (
                <>
                  <div className="h-64 mb-4">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={incomeCategories.categories.slice(0, 8)}
                          dataKey="amount"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          outerRadius={80}
                          label={({ name, percentage }) => `${name} (${percentage.toFixed(1)}%)`}
                          labelLine={{ stroke: '#64748b' }}
                        >
                          {incomeCategories.categories.slice(0, 8).map((_, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(value: number) => formatCurrency(value)} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {incomeCategories.categories.map((cat, i) => (
                      <div key={cat.name} className="flex items-center justify-between py-2 border-b border-slate-700/30">
                        <div className="flex items-center gap-2">
                          <div 
                            className="w-3 h-3 rounded-full" 
                            style={{ backgroundColor: COLORS[i % COLORS.length] }}
                          />
                          <span className="text-slate-300">{cat.name}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-green-400 font-medium">{formatCurrency(cat.amount)}</span>
                          <span className="text-slate-500 text-sm ml-2">({cat.percentage.toFixed(1)}%)</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-slate-500 text-center py-8">Aucune recette catégorisée</p>
              )}
            </div>
          </div>

          {/* Non categorized */}
          {categoryStats && categoryStats.non_categorized.count > 0 && (
            <div className={`${cardClass} bg-orange-500/5 border-orange-500/30`}>
              <h3 className="text-lg font-semibold text-orange-400 mb-2">
                Transactions non catégorisées
              </h3>
              <p className="text-slate-400">
                {categoryStats.non_categorized.count} transaction(s) non catégorisée(s) représentant{' '}
                <span className="text-green-400">{formatCurrency(categoryStats.non_categorized.credits)}</span> en recettes et{' '}
                <span className="text-red-400">{formatCurrency(categoryStats.non_categorized.debits)}</span> en dépenses.
              </p>
            </div>
          )}

          {/* Top Categories Bar Chart */}
          {categoryStats && categoryStats.categories.length > 0 && (
            <div className={cardClass}>
              <h2 className="text-lg font-semibold text-slate-100 mb-6">Top des catégories (toutes)</h2>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart 
                    data={categoryStats.categories.slice(0, 10)} 
                    layout="vertical"
                    margin={{ left: 100 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                    <XAxis 
                      type="number"
                      stroke="#64748b" 
                      tick={{ fill: '#94a3b8', fontSize: 12 }}
                      tickFormatter={(v) => `${(v/1000).toFixed(0)}k €`}
                    />
                    <YAxis 
                      type="category"
                      dataKey="name"
                      stroke="#64748b" 
                      tick={{ fill: '#94a3b8', fontSize: 12 }}
                      width={100}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar 
                      dataKey="amount" 
                      name="Montant"
                      radius={[0, 4, 4, 0]}
                    >
                      {categoryStats.categories.slice(0, 10).map((entry, index) => (
                        <Cell 
                          key={`cell-${index}`} 
                          fill={entry.type === 'depense' ? '#ef4444' : '#22c55e'} 
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
