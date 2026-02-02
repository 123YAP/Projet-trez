import { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Download, Upload, File, Trash, ExternalLink, Wallet } from 'lucide-react';
import type { Transaction, Category } from '../types';
import { API_BASE } from '../config';

interface TransactionDetailModalProps {
  transaction: Transaction;
  onClose: () => void;
  onUpdate: () => void;
}

export function TransactionDetailModal({ transaction, onClose, onUpdate }: TransactionDetailModalProps) {
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const formatAmount = () => {
    const toNumber = (val: unknown): number => {
      if (val === null || val === undefined || val === '') return 0;
      const num = Number(val);
      return isNaN(num) ? 0 : num;
    };
    
    const montantNum = toNumber(transaction.montant);
    if (montantNum !== 0) {
      return {
        value: new Intl.NumberFormat('fr-FR', {
          style: 'currency',
          currency: transaction.devise || 'EUR',
        }).format(Math.abs(montantNum)),
        isDebit: montantNum < 0,
      };
    }
    
    const debitValue = toNumber(transaction.debit);
    const creditValue = toNumber(transaction.credit);
    const isDebit = debitValue > 0;
    const amount = isDebit ? debitValue : creditValue;
    
    return {
      value: new Intl.NumberFormat('fr-FR', {
        style: 'currency',
        currency: transaction.devise || 'EUR',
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

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !transaction.id) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch(`${API_BASE}/api/transactions/${transaction.id}/attachment`, {
        method: 'POST',
        body: formData,
      });

      if (response.ok) {
        onUpdate();
      } else {
        alert('Erreur lors de l\'upload du fichier');
      }
    } catch (err) {
      console.error('Erreur:', err);
      alert('Erreur lors de l\'upload du fichier');
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async () => {
    if (!transaction.id) return;

    try {
      const response = await fetch(`${API_BASE}/api/transactions/${transaction.id}/attachment`);
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = transaction.justificatif_filename || 'justificatif';
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      } else {
        alert('Erreur lors du téléchargement');
      }
    } catch (err) {
      console.error('Erreur:', err);
      alert('Erreur lors du téléchargement');
    }
  };

  const handleDelete = async () => {
    if (!transaction.id || !window.confirm('Voulez-vous vraiment supprimer ce justificatif ?')) return;

    try {
      const response = await fetch(`${API_BASE}/api/transactions/${transaction.id}/attachment`, {
        method: 'DELETE',
      });

      if (response.ok) {
        onUpdate();
      } else {
        alert('Erreur lors de la suppression');
      }
    } catch (err) {
      console.error('Erreur:', err);
      alert('Erreur lors de la suppression');
    }
  };

  const { value, isDebit } = formatAmount();

  return createPortal(
    <>
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          backdropFilter: 'blur(8px)',
          zIndex: 9998,
        }}
        onClick={onClose}
      />
      <div
        style={{
          position: 'fixed',
          top: '5%',
          left: '30%',
          zIndex: 9999,
          width: 'min(90vw, 42rem)',
          maxHeight: '90vh',
          overflowY: 'auto',
          background: 'rgba(15, 23, 42, 0.85)',
          backdropFilter: 'blur(16px)',
          border: '1px solid rgba(71, 85, 105, 0.3)',
          borderRadius: '1rem',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
        }}
        className="animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 border-b border-slate-700 p-6 flex items-center justify-between"
          style={{ background: 'rgba(15, 23, 42, 0.95)', backdropFilter: 'blur(16px)' }}
        >
          <h2 className="text-xl font-display font-bold text-slate-200">
            Détails de la transaction
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Amount & Date */}
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-slate-500 mb-1">Montant</p>
              <p className={`text-3xl font-bold ${isDebit ? 'text-red-400' : 'text-emerald-400'}`}>
                {isDebit ? '-' : '+'}{value}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm text-slate-500 mb-1">Date d'opération</p>
              <p className="text-sm text-slate-300">{formatDate(transaction.date_operation)}</p>
            </div>
          </div>

          {/* Description */}
          <div>
            <p className="text-sm text-slate-500 mb-2">Description</p>
            <div className="glass rounded-lg p-4">
              <p className="text-slate-200 font-medium">{transaction.nature}</p>
              {transaction.details && (
                <p className="text-sm text-slate-400 mt-2">{transaction.details}</p>
              )}
              {transaction.libelle_interbancaire && (
                <p className="text-xs text-slate-600 mt-2">
                  Libellé : {transaction.libelle_interbancaire}
                </p>
              )}
            </div>
          </div>

          {/* Account */}
          {transaction.compte_nom && (
            <div>
              <p className="text-sm text-slate-500 mb-2">Compte</p>
              <div className="glass rounded-lg p-3 flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-primary-500/10 flex items-center justify-center">
                  <Wallet className="w-4 h-4 text-primary-400" />
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-300">{transaction.compte_nom}</p>
                  <p className="text-xs text-slate-600 font-mono">{transaction.compte_iban}</p>
                </div>
              </div>
            </div>
          )}

          {/* Categories */}
          {transaction.categories && transaction.categories.length > 0 && (
            <div>
              <p className="text-sm text-slate-500 mb-2">Catégories</p>
              <div className="flex flex-wrap gap-2">
                {transaction.categories.map((cat, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium"
                    style={{
                      backgroundColor: `${cat.color}20`,
                      color: cat.color,
                      borderWidth: '1px',
                      borderColor: `${cat.color}40`,
                    }}
                  >
                    {cat.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Attachment */}
          <div>
            <p className="text-sm text-slate-500 mb-2">Justificatif</p>
            
            {transaction.justificatif_path ? (
              <div className="glass rounded-lg p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary-500/10 flex items-center justify-center flex-shrink-0">
                    <File className="w-5 h-5 text-primary-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-200 truncate">
                      {transaction.justificatif_filename || 'Justificatif'}
                    </p>
                    <p className="text-xs text-slate-500">Document attaché</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {transaction.justificatif_link && (
                      <a
                        href={transaction.justificatif_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg hover:bg-slate-700 text-slate-400 hover:text-primary-400 transition-colors"
                        title="Ouvrir dans Google Drive"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                    <button
                      onClick={handleDownload}
                      className="p-2 rounded-lg hover:bg-slate-700 text-slate-400 hover:text-primary-400 transition-colors"
                      title="Télécharger"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                    <button
                      onClick={handleDelete}
                      className="p-2 rounded-lg hover:bg-slate-700 text-slate-400 hover:text-red-400 transition-colors"
                      title="Supprimer"
                    >
                      <Trash className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  onChange={handleUpload}
                  className="hidden"
                  accept="image/*,.pdf,.doc,.docx"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg border-2 border-dashed border-slate-700 hover:border-primary-500/50 hover:bg-primary-500/5 transition-all text-slate-400 hover:text-slate-300 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {uploading ? (
                    <>
                      <div className="w-5 h-5 border-2 border-slate-400/30 border-t-slate-400 rounded-full animate-spin" />
                      Envoi en cours...
                    </>
                  ) : (
                    <>
                      <Upload className="w-5 h-5" />
                      Ajouter un justificatif
                    </>
                  )}
                </button>
                <p className="text-xs text-slate-600 mt-2 text-center">
                  Image, PDF, ou document Word
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </>,
    document.body
  );
}
