import { useState, useEffect } from 'react';
import { Invoice } from '../types';

interface InvoiceListProps {
  onCreateNew: () => void;
}

import { API_BASE } from '../config';

export default function InvoiceList({ onCreateNew }: InvoiceListProps) {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'paid' | 'unpaid'>('all');
  const [stats, setStats] = useState({ total: 0, paid: 0, unpaid: 0, totalAmount: 0, paidAmount: 0, unpaidAmount: 0 });

  useEffect(() => {
    fetchInvoices();
  }, [filter]);

  const fetchInvoices = async () => {
    setLoading(true);
    try {
      let url = `${API_BASE}/api/invoices?limit=100`;
      if (filter === 'paid') url += '&is_paid=true';
      if (filter === 'unpaid') url += '&is_paid=false';

      const res = await fetch(url);
      const data = await res.json();
      setInvoices(data.invoices || []);

      // Calculer les stats
      const allRes = await fetch(`${API_BASE}/api/invoices?limit=1000`);
      const allData = await allRes.json();
      const all = allData.invoices || [];
      
      const paid = all.filter((i: Invoice) => i.is_paid);
      const unpaid = all.filter((i: Invoice) => !i.is_paid);
      
      setStats({
        total: all.length,
        paid: paid.length,
        unpaid: unpaid.length,
        totalAmount: all.reduce((s: number, i: Invoice) => s + i.total, 0),
        paidAmount: paid.reduce((s: number, i: Invoice) => s + i.total, 0),
        unpaidAmount: unpaid.reduce((s: number, i: Invoice) => s + i.total, 0),
      });
    } catch (err) {
      console.error('Erreur chargement factures:', err);
    }
    setLoading(false);
  };

  const handleMarkPaid = async (id: number, isPaid: boolean) => {
    try {
      await fetch(`${API_BASE}/api/invoices/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          is_paid: isPaid,
          paid_date: isPaid ? new Date().toISOString().split('T')[0] : null
        }),
      });
      fetchInvoices();
    } catch (err) {
      console.error('Erreur mise à jour:', err);
    }
  };

  const handleDownloadPDF = async (id: number, number: string) => {
    try {
      const res = await fetch(`${API_BASE}/api/invoices/${id}/pdf`);
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${number}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Erreur téléchargement PDF:', err);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Supprimer cette facture ?')) return;
    
    try {
      await fetch(`${API_BASE}/api/invoices/${id}`, { method: 'DELETE' });
      fetchInvoices();
    } catch (err) {
      console.error('Erreur suppression:', err);
    }
  };

  const formatCurrency = (amount: number) => 
    new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(amount);

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('fr-FR');
  };

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Factures</h1>
          <p className="text-slate-400">Gérez vos factures clients</p>
        </div>
        <button
          onClick={onCreateNew}
          className="px-5 py-2.5 bg-gradient-to-r from-primary-500 to-accent-500 text-white rounded-xl font-medium shadow-lg shadow-primary-500/20 hover:shadow-xl hover:shadow-primary-500/30 transition-all"
        >
          <span className="flex items-center gap-2">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Nouvelle facture
          </span>
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="glass rounded-2xl p-5 border border-slate-700/50">
          <div className="text-sm text-slate-400">Total factures</div>
          <div className="text-2xl font-bold text-slate-100">{stats.total}</div>
          <div className="text-sm text-slate-500">{formatCurrency(stats.totalAmount)}</div>
        </div>
        <div className="glass rounded-2xl p-5 border border-emerald-500/30">
          <div className="text-sm text-emerald-400">Payées</div>
          <div className="text-2xl font-bold text-emerald-400">{stats.paid}</div>
          <div className="text-sm text-emerald-500/60">{formatCurrency(stats.paidAmount)}</div>
        </div>
        <div className="glass rounded-2xl p-5 border border-amber-500/30">
          <div className="text-sm text-amber-400">En attente</div>
          <div className="text-2xl font-bold text-amber-400">{stats.unpaid}</div>
          <div className="text-sm text-amber-500/60">{formatCurrency(stats.unpaidAmount)}</div>
        </div>
      </div>

      {/* Filtres */}
      <div className="flex gap-2">
        {(['all', 'paid', 'unpaid'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-lg font-medium transition-all ${
              filter === f
                ? 'bg-primary-500/20 text-primary-400 border border-primary-500/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            {f === 'all' ? 'Toutes' : f === 'paid' ? 'Payées' : 'En attente'}
          </button>
        ))}
      </div>

      {/* Liste */}
      {loading ? (
        <div className="text-center py-12 text-slate-500">Chargement...</div>
      ) : invoices.length === 0 ? (
        <div className="text-center py-16 glass rounded-2xl border border-slate-700/50">
          <div className="text-6xl mb-4 opacity-50">📄</div>
          <p className="text-slate-400">Aucune facture</p>
          <button
            onClick={onCreateNew}
            className="mt-4 text-primary-400 font-medium hover:underline"
          >
            Créer votre première facture
          </button>
        </div>
      ) : (
        <div className="glass rounded-2xl border border-slate-700/50 overflow-hidden">
          <table className="w-full">
            <thead className="bg-slate-800/50 border-b border-slate-700/50">
              <tr>
                <th className="text-left px-6 py-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">N°</th>
                <th className="text-left px-6 py-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Client</th>
                <th className="text-left px-6 py-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Date</th>
                <th className="text-left px-6 py-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Échéance</th>
                <th className="text-right px-6 py-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Montant</th>
                <th className="text-center px-6 py-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Statut</th>
                <th className="text-center px-6 py-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/30">
              {invoices.map((invoice) => (
                <tr key={invoice.id} className="hover:bg-slate-800/30 transition-colors">
                  <td className="px-6 py-4">
                    <span className="font-mono text-sm font-medium text-slate-200">{invoice.number}</span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="font-medium text-slate-200">{invoice.client_name}</div>
                    {invoice.client_email && (
                      <div className="text-xs text-slate-500">{invoice.client_email}</div>
                    )}
                  </td>
                  <td className="px-6 py-4 text-slate-400">{formatDate(invoice.date_emission)}</td>
                  <td className="px-6 py-4">
                    {invoice.date_echeance ? (
                      <span className={`${
                        new Date(invoice.date_echeance) < new Date() && !invoice.is_paid
                          ? 'text-red-400 font-medium'
                          : 'text-slate-400'
                      }`}>
                        {formatDate(invoice.date_echeance)}
                      </span>
                    ) : '-'}
                  </td>
                  <td className="px-6 py-4 text-right font-semibold text-slate-100">
                    {formatCurrency(invoice.total)}
                  </td>
                  <td className="px-6 py-4 text-center">
                    <span className={`inline-flex px-3 py-1 rounded-full text-xs font-medium ${
                      invoice.is_paid
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                    }`}>
                      {invoice.is_paid ? '✓ Payée' : 'En attente'}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        onClick={() => handleDownloadPDF(invoice.id, invoice.number)}
                        className="p-2 text-slate-500 hover:text-slate-300 hover:bg-slate-700/50 rounded-lg transition-colors"
                        title="Télécharger PDF"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                        </svg>
                      </button>
                      <button
                        onClick={() => handleMarkPaid(invoice.id, !invoice.is_paid)}
                        className={`p-2 rounded-lg transition-colors ${
                          invoice.is_paid
                            ? 'text-amber-500 hover:text-amber-400 hover:bg-amber-500/10'
                            : 'text-emerald-500 hover:text-emerald-400 hover:bg-emerald-500/10'
                        }`}
                        title={invoice.is_paid ? 'Marquer non payée' : 'Marquer payée'}
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </button>
                      <button
                        onClick={() => handleDelete(invoice.id)}
                        className="p-2 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                        title="Supprimer"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
