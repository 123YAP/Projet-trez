import { useState, useEffect } from 'react';
import { 
  Calendar, 
  Plus, 
  Filter, 
  AlertTriangle, 
  Clock, 
  CheckCircle2, 
  XCircle,
  Repeat,
  ArrowUpRight,
  ArrowDownLeft,
  Trash2,
  Edit,
  DollarSign
} from 'lucide-react';
import type { ScheduledPayment, ScheduledPaymentSummary, BankAccount, PaymentStatus, PaymentPriority } from '../types';

interface ScheduledPaymentListProps {
  onCreateNew: () => void;
}

import { API_BASE } from '../config';

const STATUS_CONFIG: Record<PaymentStatus, { label: string; color: string; icon: any }> = {
  pending: { label: 'En attente', color: 'text-yellow-400 bg-yellow-400/10', icon: Clock },
  paid: { label: 'Payé', color: 'text-green-400 bg-green-400/10', icon: CheckCircle2 },
  cancelled: { label: 'Annulé', color: 'text-slate-400 bg-slate-400/10', icon: XCircle },
  overdue: { label: 'En retard', color: 'text-red-400 bg-red-400/10', icon: AlertTriangle },
};

const PRIORITY_CONFIG: Record<PaymentPriority, { label: string; color: string }> = {
  low: { label: 'Basse', color: 'text-slate-400' },
  normal: { label: 'Normale', color: 'text-blue-400' },
  high: { label: 'Haute', color: 'text-orange-400' },
  urgent: { label: 'Urgent', color: 'text-red-400' },
};

const RECURRENCE_LABELS: Record<string, string> = {
  weekly: 'Hebdomadaire',
  monthly: 'Mensuel',
  quarterly: 'Trimestriel',
  yearly: 'Annuel',
};

export default function ScheduledPaymentList({ onCreateNew }: ScheduledPaymentListProps) {
  const [payments, setPayments] = useState<ScheduledPayment[]>([]);
  const [summary, setSummary] = useState<ScheduledPaymentSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  
  // Filtres
  const [showFilters, setShowFilters] = useState(false);
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [filterType, setFilterType] = useState<string>('');
  const [filterAccount, setFilterAccount] = useState<string>('');
  const [filterPriority, setFilterPriority] = useState<string>('');

  useEffect(() => {
    fetchPayments();
    fetchBankAccounts();
  }, [filterStatus, filterType, filterAccount, filterPriority]);

  const fetchBankAccounts = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/bank-accounts`);
      const data = await res.json();
      setBankAccounts(data.accounts || []);
    } catch (err) {
      console.error('Erreur chargement comptes:', err);
    }
  };

  const fetchPayments = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterStatus) params.append('status', filterStatus);
      if (filterType) params.append('payment_type', filterType);
      if (filterAccount) params.append('bank_account', filterAccount);
      if (filterPriority) params.append('priority', filterPriority);

      const res = await fetch(`${API_BASE}/api/scheduled-payments?${params}`);
      const data = await res.json();
      setPayments(data.payments || []);
      setSummary(data.summary || null);
    } catch (err) {
      console.error('Erreur chargement paiements:', err);
    }
    setLoading(false);
  };

  const handleMarkPaid = async (payment: ScheduledPayment) => {
    if (!confirm(`Marquer "${payment.title}" comme payé ?`)) return;
    
    try {
      const res = await fetch(`${API_BASE}/api/scheduled-payments/${payment.id}/mark-paid`, {
        method: 'POST',
      });
      if (res.ok) {
        fetchPayments();
      }
    } catch (err) {
      console.error('Erreur:', err);
    }
  };

  const handleCancel = async (payment: ScheduledPayment) => {
    if (!confirm(`Annuler "${payment.title}" ?`)) return;
    
    try {
      const res = await fetch(`${API_BASE}/api/scheduled-payments/${payment.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'cancelled' }),
      });
      if (res.ok) {
        fetchPayments();
      }
    } catch (err) {
      console.error('Erreur:', err);
    }
  };

  const handleDelete = async (payment: ScheduledPayment) => {
    if (!confirm(`Supprimer définitivement "${payment.title}" ?`)) return;
    
    try {
      const res = await fetch(`${API_BASE}/api/scheduled-payments/${payment.id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        fetchPayments();
      }
    } catch (err) {
      console.error('Erreur:', err);
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const getDaysUntil = (dateStr: string) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dueDate = new Date(dateStr);
    dueDate.setHours(0, 0, 0, 0);
    const diff = Math.ceil((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    return diff;
  };

  const cardClass = "bg-slate-900/30 backdrop-blur-sm border border-[#273177]/30 rounded-2xl p-6";
  const inputClass = "w-full bg-slate-800/50 border border-slate-600/50 rounded-xl px-4 py-2.5 text-slate-100 placeholder-slate-500 focus:border-[#273177] focus:ring-1 focus:ring-[#273177] focus:outline-none transition-colors";

  return (
    <div className="p-6 space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-100 flex items-center gap-3">
            <Calendar className="w-8 h-8 text-[#273177]" />
            Paiements à venir
          </h1>
          <p className="text-slate-400 mt-1">Gérez vos échéances et paiements récurrents</p>
        </div>
        <button
          onClick={onCreateNew}
          className="flex items-center gap-2 px-5 py-2.5 bg-[#273177] hover:bg-[#3a4a9e] text-white rounded-xl font-medium transition-all shadow-lg hover:shadow-[#273177]/25"
        >
          <Plus className="w-5 h-5" />
          Nouvelle échéance
        </button>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className={`${cardClass} flex items-center gap-4`}>
            <div className="w-12 h-12 bg-red-500/20 rounded-xl flex items-center justify-center">
              <ArrowUpRight className="w-6 h-6 text-red-400" />
            </div>
            <div>
              <p className="text-sm text-slate-400">Dépenses à venir</p>
              <p className="text-xl font-bold text-red-400">
                {summary.total_pending_expenses.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} €
              </p>
            </div>
          </div>

          <div className={`${cardClass} flex items-center gap-4`}>
            <div className="w-12 h-12 bg-green-500/20 rounded-xl flex items-center justify-center">
              <ArrowDownLeft className="w-6 h-6 text-green-400" />
            </div>
            <div>
              <p className="text-sm text-slate-400">Recettes à venir</p>
              <p className="text-xl font-bold text-green-400">
                {summary.total_pending_income.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} €
              </p>
            </div>
          </div>

          <div className={`${cardClass} flex items-center gap-4`}>
            <div className="w-12 h-12 bg-[#273177]/30 rounded-xl flex items-center justify-center">
              <DollarSign className="w-6 h-6 text-[#5a6bc9]" />
            </div>
            <div>
              <p className="text-sm text-slate-400">Solde net</p>
              <p className={`text-xl font-bold ${summary.net_pending >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {summary.net_pending >= 0 ? '+' : ''}{summary.net_pending.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} €
              </p>
            </div>
          </div>

          <div className={`${cardClass} flex items-center gap-4`}>
            <div className="w-12 h-12 bg-orange-500/20 rounded-xl flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-orange-400" />
            </div>
            <div>
              <p className="text-sm text-slate-400">En retard</p>
              <p className="text-xl font-bold text-orange-400">{summary.overdue_count}</p>
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className={cardClass}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-slate-100">Liste des échéances</h2>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-colors ${
              showFilters ? 'bg-[#273177] text-white' : 'bg-slate-800/50 text-slate-300 hover:bg-slate-700/50'
            }`}
          >
            <Filter className="w-4 h-4" />
            Filtres
          </button>
        </div>

        {showFilters && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6 p-4 bg-slate-800/30 rounded-xl">
            <div>
              <label className="block text-sm text-slate-400 mb-1">Statut</label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className={inputClass}
              >
                <option value="">Tous</option>
                <option value="pending">En attente</option>
                <option value="overdue">En retard</option>
                <option value="paid">Payé</option>
                <option value="cancelled">Annulé</option>
              </select>
            </div>

            <div>
              <label className="block text-sm text-slate-400 mb-1">Type</label>
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className={inputClass}
              >
                <option value="">Tous</option>
                <option value="expense">Dépense</option>
                <option value="income">Recette</option>
              </select>
            </div>

            <div>
              <label className="block text-sm text-slate-400 mb-1">Compte</label>
              <select
                value={filterAccount}
                onChange={(e) => setFilterAccount(e.target.value)}
                className={inputClass}
              >
                <option value="">Tous</option>
                {bankAccounts.map(acc => (
                  <option key={acc.key} value={acc.key}>{acc.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm text-slate-400 mb-1">Priorité</label>
              <select
                value={filterPriority}
                onChange={(e) => setFilterPriority(e.target.value)}
                className={inputClass}
              >
                <option value="">Toutes</option>
                <option value="urgent">Urgent</option>
                <option value="high">Haute</option>
                <option value="normal">Normale</option>
                <option value="low">Basse</option>
              </select>
            </div>
          </div>
        )}

        {/* Payments Table */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="w-8 h-8 border-2 border-[#273177] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : payments.length === 0 ? (
          <div className="text-center py-12">
            <Calendar className="w-16 h-16 text-slate-600 mx-auto mb-4" />
            <p className="text-slate-400">Aucune échéance trouvée</p>
            <button
              onClick={onCreateNew}
              className="mt-4 text-[#5a6bc9] hover:text-[#273177] transition-colors"
            >
              Créer une première échéance
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left border-b border-slate-700/50">
                  <th className="pb-3 text-sm font-medium text-slate-400">Échéance</th>
                  <th className="pb-3 text-sm font-medium text-slate-400">Libellé</th>
                  <th className="pb-3 text-sm font-medium text-slate-400">Montant</th>
                  <th className="pb-3 text-sm font-medium text-slate-400">Statut</th>
                  <th className="pb-3 text-sm font-medium text-slate-400">Priorité</th>
                  <th className="pb-3 text-sm font-medium text-slate-400">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {payments.map((payment) => {
                  const daysUntil = getDaysUntil(payment.due_date);
                  const StatusIcon = STATUS_CONFIG[payment.status]?.icon || Clock;
                  
                  return (
                    <tr key={payment.id} className="group hover:bg-slate-800/30 transition-colors">
                      <td className="py-4">
                        <div className="flex flex-col">
                          <span className="text-slate-100 font-medium">{formatDate(payment.due_date)}</span>
                          {payment.status === 'pending' && (
                            <span className={`text-xs ${daysUntil < 0 ? 'text-red-400' : daysUntil <= 7 ? 'text-orange-400' : 'text-slate-500'}`}>
                              {daysUntil === 0 ? "Aujourd'hui" : daysUntil < 0 ? `${Math.abs(daysUntil)}j de retard` : `Dans ${daysUntil}j`}
                            </span>
                          )}
                          {payment.is_recurring && (
                            <span className="text-xs text-[#5a6bc9] flex items-center gap-1 mt-1">
                              <Repeat className="w-3 h-3" />
                              {RECURRENCE_LABELS[payment.recurrence_type || ''] || payment.recurrence_type}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-4">
                        <div className="flex flex-col">
                          <span className="text-slate-100">{payment.title}</span>
                          {payment.counterpart_name && (
                            <span className="text-xs text-slate-500">{payment.counterpart_name}</span>
                          )}
                          {payment.category && (
                            <span className="text-xs text-slate-500">{payment.category}</span>
                          )}
                        </div>
                      </td>
                      <td className="py-4">
                        <span className={`font-semibold ${payment.payment_type === 'expense' ? 'text-red-400' : 'text-green-400'}`}>
                          {payment.payment_type === 'expense' ? '-' : '+'}{payment.amount.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} €
                        </span>
                      </td>
                      <td className="py-4">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium ${STATUS_CONFIG[payment.status]?.color || ''}`}>
                          <StatusIcon className="w-3.5 h-3.5" />
                          {STATUS_CONFIG[payment.status]?.label || payment.status}
                        </span>
                      </td>
                      <td className="py-4">
                        <span className={`text-sm ${PRIORITY_CONFIG[payment.priority]?.color || ''}`}>
                          {PRIORITY_CONFIG[payment.priority]?.label || payment.priority}
                        </span>
                      </td>
                      <td className="py-4">
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          {payment.status === 'pending' || payment.status === 'overdue' ? (
                            <>
                              <button
                                onClick={() => handleMarkPaid(payment)}
                                className="p-2 text-green-400 hover:bg-green-400/10 rounded-lg transition-colors"
                                title="Marquer comme payé"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleCancel(payment)}
                                className="p-2 text-slate-400 hover:bg-slate-400/10 rounded-lg transition-colors"
                                title="Annuler"
                              >
                                <XCircle className="w-4 h-4" />
                              </button>
                            </>
                          ) : null}
                          <button
                            onClick={() => handleDelete(payment)}
                            className="p-2 text-red-400 hover:bg-red-400/10 rounded-lg transition-colors"
                            title="Supprimer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
