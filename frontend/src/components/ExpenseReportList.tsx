import { useState, useEffect } from 'react';
import { ExpenseReport } from '../types';

interface ExpenseReportListProps {
  onCreateNew: () => void;
}

import { API_BASE } from '../config';

const STATUS_LABELS: Record<string, { label: string; color: string; bg: string }> = {
  pending: { label: 'En attente', color: 'text-amber-400', bg: 'bg-amber-500/20' },
  validated: { label: 'Validée', color: 'text-blue-400', bg: 'bg-blue-500/20' },
  reimbursed: { label: 'Remboursée', color: 'text-emerald-400', bg: 'bg-emerald-500/20' },
  rejected: { label: 'Rejetée', color: 'text-red-400', bg: 'bg-red-500/20' },
};

export default function ExpenseReportList({ onCreateNew }: ExpenseReportListProps) {
  const [reports, setReports] = useState<ExpenseReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [filterRequester, setFilterRequester] = useState('');

  const fetchReports = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterStatus) params.append('status', filterStatus);
      if (filterRequester) params.append('requester', filterRequester);
      
      const res = await fetch(`${API_BASE}/api/expense-reports?${params}`);
      const data = await res.json();
      setReports(data.expense_reports || []);
    } catch (err) {
      console.error('Erreur chargement notes de frais:', err);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchReports();
  }, [filterStatus, filterRequester]);

  const downloadPDF = async (report: ExpenseReport) => {
    try {
      const res = await fetch(`${API_BASE}/api/expense-reports/${report.id}/pdf`);
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${report.number}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Erreur téléchargement PDF:', err);
    }
  };

  const updateStatus = async (report: ExpenseReport, newStatus: string) => {
    try {
      await fetch(`${API_BASE}/api/expense-reports/${report.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      fetchReports();
    } catch (err) {
      console.error('Erreur mise à jour statut:', err);
    }
  };

  const deleteReport = async (report: ExpenseReport) => {
    if (!confirm(`Supprimer la note de frais ${report.number} ?`)) return;
    
    try {
      await fetch(`${API_BASE}/api/expense-reports/${report.id}`, {
        method: 'DELETE',
      });
      fetchReports();
    } catch (err) {
      console.error('Erreur suppression:', err);
    }
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('fr-FR');
  };

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(amount);

  return (
    <div className="p-6">
      {/* En-tête */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Notes de Frais</h1>
          <p className="text-slate-400 mt-1">Gérez les demandes de remboursement</p>
        </div>
        <button
          onClick={onCreateNew}
          className="px-6 py-3 bg-gradient-to-r from-primary-500 to-accent-500 text-white rounded-xl font-semibold shadow-lg shadow-primary-500/20 hover:shadow-xl hover:shadow-primary-500/30 transition-all flex items-center gap-2"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Nouvelle note de frais
        </button>
      </div>

      {/* Filtres */}
      <div className="glass rounded-2xl p-4 mb-6 border border-slate-700/50">
        <div className="flex flex-wrap gap-4">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs text-slate-400 mb-1">Demandeur</label>
            <input
              type="text"
              value={filterRequester}
              onChange={(e) => setFilterRequester(e.target.value)}
              placeholder="Rechercher..."
              className="w-full px-3 py-2 rounded-lg bg-slate-800/50 border border-slate-600/50 text-slate-100 text-sm"
            />
          </div>
          <div className="min-w-[150px]">
            <label className="block text-xs text-slate-400 mb-1">Statut</label>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-800/50 border border-slate-600/50 text-slate-100 text-sm"
            >
              <option value="">Tous</option>
              <option value="pending">En attente</option>
              <option value="validated">Validée</option>
              <option value="reimbursed">Remboursée</option>
              <option value="rejected">Rejetée</option>
            </select>
          </div>
        </div>
      </div>

      {/* Statistiques rapides */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        {[
          { status: 'pending', icon: '⏳' },
          { status: 'validated', icon: '✓' },
          { status: 'reimbursed', icon: '💰' },
          { status: 'rejected', icon: '✗' },
        ].map(({ status, icon }) => {
          const count = reports.filter(r => r.status === status).length;
          const total = reports.filter(r => r.status === status).reduce((sum, r) => sum + r.total, 0);
          const { label, color, bg } = STATUS_LABELS[status];
          
          return (
            <div key={status} className={`glass rounded-xl p-4 border border-slate-700/50 ${bg}`}>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xl">{icon}</span>
                <span className={`text-sm font-medium ${color}`}>{label}</span>
              </div>
              <div className="text-2xl font-bold text-slate-100">{count}</div>
              <div className="text-sm text-slate-400">{formatCurrency(total)}</div>
            </div>
          );
        })}
      </div>

      {/* Liste */}
      {loading ? (
        <div className="text-center py-12 text-slate-400">Chargement...</div>
      ) : reports.length === 0 ? (
        <div className="glass rounded-2xl p-12 text-center border border-slate-700/50">
          <div className="text-6xl mb-4">📋</div>
          <h3 className="text-xl font-semibold text-slate-100 mb-2">Aucune note de frais</h3>
          <p className="text-slate-400 mb-6">Créez votre première demande de remboursement</p>
          <button
            onClick={onCreateNew}
            className="px-6 py-3 bg-primary-500 text-white rounded-xl font-semibold hover:bg-primary-600 transition-colors"
          >
            Créer une note de frais
          </button>
        </div>
      ) : (
        <div className="glass rounded-2xl border border-slate-700/50 overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-700/50">
                <th className="text-left p-4 text-slate-400 font-medium text-sm">N°</th>
                <th className="text-left p-4 text-slate-400 font-medium text-sm">Date</th>
                <th className="text-left p-4 text-slate-400 font-medium text-sm">Demandeur</th>
                <th className="text-center p-4 text-slate-400 font-medium text-sm">Dépenses</th>
                <th className="text-right p-4 text-slate-400 font-medium text-sm">Total</th>
                <th className="text-center p-4 text-slate-400 font-medium text-sm">Statut</th>
                <th className="text-right p-4 text-slate-400 font-medium text-sm">Actions</th>
              </tr>
            </thead>
            <tbody>
              {reports.map((report) => {
                const { label, color, bg } = STATUS_LABELS[report.status] || STATUS_LABELS.pending;
                
                return (
                  <tr key={report.id} className="border-b border-slate-700/30 hover:bg-slate-800/30">
                    <td className="p-4">
                      <span className="font-mono text-sm text-primary-400">{report.number}</span>
                    </td>
                    <td className="p-4 text-slate-300">{formatDate(report.date_submitted)}</td>
                    <td className="p-4">
                      <div className="text-slate-100 font-medium">{report.requester_name}</div>
                      {report.requester_email && (
                        <div className="text-slate-500 text-sm">{report.requester_email}</div>
                      )}
                    </td>
                    <td className="p-4 text-center text-slate-400">
                      {report.expenses_count || report.expenses?.length || 0}
                    </td>
                    <td className="p-4 text-right font-semibold text-emerald-400">
                      {formatCurrency(report.total)}
                    </td>
                    <td className="p-4 text-center">
                      <span className={`px-3 py-1 rounded-full text-xs font-medium ${color} ${bg}`}>
                        {label}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => downloadPDF(report)}
                          className="p-2 text-slate-400 hover:text-primary-400 hover:bg-primary-500/10 rounded-lg transition-colors"
                          title="Télécharger PDF"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                        </button>
                        
                        {report.status === 'pending' && (
                          <>
                            <button
                              onClick={() => updateStatus(report, 'validated')}
                              className="p-2 text-slate-400 hover:text-emerald-400 hover:bg-emerald-500/10 rounded-lg transition-colors"
                              title="Valider"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                              </svg>
                            </button>
                            <button
                              onClick={() => updateStatus(report, 'rejected')}
                              className="p-2 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                              title="Rejeter"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                              </svg>
                            </button>
                          </>
                        )}
                        
                        {report.status === 'validated' && (
                          <button
                            onClick={() => updateStatus(report, 'reimbursed')}
                            className="p-2 text-slate-400 hover:text-emerald-400 hover:bg-emerald-500/10 rounded-lg transition-colors"
                            title="Marquer remboursée"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                            </svg>
                          </button>
                        )}
                        
                        <button
                          onClick={() => deleteReport(report)}
                          className="p-2 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                          title="Supprimer"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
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
  );
}
