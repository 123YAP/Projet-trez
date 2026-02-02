import { useState, useEffect, useRef } from 'react';
import { ExpenseLine, BankAccount, Category } from '../types';

interface ExpenseReportCreateProps {
  onBack: () => void;
  onCreated: () => void;
}

interface ExpenseWithFile extends ExpenseLine {
  file?: File;
  filePreview?: string;
}

import { API_BASE } from '../config';

export default function ExpenseReportCreate({ onBack, onCreated }: ExpenseReportCreateProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Demandeur
  const [requesterName, setRequesterName] = useState('');
  const [requesterEmail, setRequesterEmail] = useState('');
  const [requesterIban, setRequesterIban] = useState('');
  const [requesterBic, setRequesterBic] = useState('');
  
  // Date
  const [dateSubmitted, setDateSubmitted] = useState(new Date().toISOString().split('T')[0]);
  
  // Dépenses avec fichiers
  const [expenses, setExpenses] = useState<ExpenseWithFile[]>([
    { date: new Date().toISOString().split('T')[0], description: '', amount: 0, category: '' }
  ]);
  
  // Refs pour les inputs file
  const fileInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  
  // Notes
  const [notes, setNotes] = useState('');
  
  // Compte bancaire association
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [selectedBankAccount, setSelectedBankAccount] = useState('AECS');
  
  // Catégories
  const [categories, setCategories] = useState<Category[]>([]);

  useEffect(() => {
    // Charger les comptes bancaires
    fetch(`${API_BASE}/api/bank-accounts`)
      .then(res => res.json())
      .then(data => setBankAccounts(data.accounts || []))
      .catch(err => console.error('Erreur chargement comptes:', err));
    
    // Charger les catégories (type dépense)
    fetch(`${API_BASE}/api/categories?type=depense`)
      .then(res => res.json())
      .then(data => setCategories(data.categories || []))
      .catch(err => console.error('Erreur chargement catégories:', err));
  }, []);

  const addExpense = () => {
    setExpenses([...expenses, {
      date: new Date().toISOString().split('T')[0],
      description: '',
      amount: 0,
      category: '',
    }]);
  };

  const updateExpense = (index: number, field: keyof ExpenseLine, value: string | number) => {
    const newExpenses = [...expenses];
    newExpenses[index] = { ...newExpenses[index], [field]: value };
    setExpenses(newExpenses);
  };

  const removeExpense = (index: number) => {
    if (expenses.length > 1) {
      // Nettoyer le preview si existant
      if (expenses[index].filePreview) {
        URL.revokeObjectURL(expenses[index].filePreview!);
      }
      setExpenses(expenses.filter((_, i) => i !== index));
    }
  };

  const handleFileChange = (index: number, file: File | null) => {
    const newExpenses = [...expenses];
    
    // Nettoyer l'ancien preview
    if (newExpenses[index].filePreview) {
      URL.revokeObjectURL(newExpenses[index].filePreview!);
    }
    
    if (file) {
      newExpenses[index].file = file;
      // Créer un preview pour les images
      if (file.type.startsWith('image/')) {
        newExpenses[index].filePreview = URL.createObjectURL(file);
      } else {
        newExpenses[index].filePreview = undefined;
      }
      newExpenses[index].justificatif_filename = file.name;
    } else {
      newExpenses[index].file = undefined;
      newExpenses[index].filePreview = undefined;
      newExpenses[index].justificatif_filename = undefined;
    }
    
    setExpenses(newExpenses);
  };

  const removeFile = (index: number) => {
    handleFileChange(index, null);
    if (fileInputRefs.current[index]) {
      fileInputRefs.current[index]!.value = '';
    }
  };

  const calculateTotal = () => {
    return expenses.reduce((sum, exp) => sum + (exp.amount || 0), 0);
  };

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(amount);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!requesterName.trim()) {
      setError('Le nom du demandeur est obligatoire');
      return;
    }

    const validExpenses = expenses.filter(exp => exp.description.trim() && exp.amount > 0);
    if (validExpenses.length === 0) {
      setError('Ajoutez au moins une dépense avec une description et un montant');
      return;
    }

    setLoading(true);

    try {
      // Utiliser FormData pour envoyer les fichiers
      const formData = new FormData();
      
      // Données JSON de la note de frais
      const reportData = {
        requester_name: requesterName,
        requester_email: requesterEmail || undefined,
        requester_iban: requesterIban || undefined,
        requester_bic: requesterBic || undefined,
        date_submitted: dateSubmitted,
        expenses: validExpenses.map(exp => ({
          date: exp.date,
          description: exp.description,
          amount: exp.amount,
          category: exp.category || undefined,
          justificatif_filename: exp.file?.name || undefined,
        })),
        bank_account: selectedBankAccount,
        notes: notes || undefined,
      };
      
      formData.append('data', JSON.stringify(reportData));
      
      // Ajouter les fichiers
      validExpenses.forEach((exp, index) => {
        if (exp.file) {
          formData.append(`file_${index}`, exp.file);
        }
      });

      const res = await fetch(`${API_BASE}/api/expense-reports/with-files`, {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.detail || 'Erreur lors de la création');
      }

      const data = await res.json();
      
      // Télécharger le PDF automatiquement
      // On essaie d'utiliser le lien retourné par l'API s'il existe
      if (data.pdf_link) {
        // Si c'est un lien direct (Google Drive), on peut soit l'ouvrir, soit essayer de le télécharger
        window.open(data.pdf_link, '_blank');
      } else {
        // Sinon on passe par l'endpoint de téléchargement
        const pdfRes = await fetch(`${API_BASE}/api/expense-reports/${data.id}/pdf`);
        const blob = await pdfRes.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${data.number}.pdf`;
        a.click();
        window.URL.revokeObjectURL(url);
      }

      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la création');
    }

    setLoading(false);
  };

  const cardClass = "glass rounded-2xl p-6 border border-slate-700/50";
  const labelClass = "block text-sm font-medium text-slate-300 mb-1";
  const inputClass = "w-full px-4 py-2.5 rounded-xl bg-slate-800/50 border border-slate-600/50 text-slate-100 placeholder-slate-500 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 outline-none transition-all";
  const textareaClass = "w-full px-4 py-2.5 rounded-xl bg-slate-800/50 border border-slate-600/50 text-slate-100 placeholder-slate-500 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 outline-none transition-all resize-none";

  return (
    <div className="p-6 max-w-4xl mx-auto">
      {/* En-tête */}
      <div className="flex items-center gap-4 mb-8">
        <button
          onClick={onBack}
          className="p-2 hover:bg-slate-800/50 rounded-lg transition-colors"
        >
          <svg className="w-6 h-6 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Nouvelle note de frais</h1>
          <p className="text-slate-400">Demande de remboursement de dépenses</p>
        </div>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-900/30 border border-red-500/50 rounded-xl text-red-400">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Branche AECS */}
        <div className={cardClass}>
          <h2 className="text-lg font-semibold text-slate-100 mb-4 flex items-center gap-3">
            <span className="w-8 h-8 bg-indigo-500/20 text-indigo-400 rounded-lg flex items-center justify-center text-sm font-bold border border-indigo-500/30">1</span>
            Branche AECS
          </h2>
          <div>
            <label className={labelClass}>Compte à débiter pour le remboursement *</label>
            <select
              value={selectedBankAccount}
              onChange={(e) => setSelectedBankAccount(e.target.value)}
              className={inputClass}
            >
              {bankAccounts.map((account) => (
                <option key={account.key} value={account.key}>
                  {account.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Demandeur */}
        <div className={cardClass}>
          <h2 className="text-lg font-semibold text-slate-100 mb-4 flex items-center gap-3">
            <span className="w-8 h-8 bg-emerald-500/20 text-emerald-400 rounded-lg flex items-center justify-center text-sm font-bold border border-emerald-500/30">2</span>
            Demandeur
          </h2>
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 md:col-span-1">
              <label className={labelClass}>Nom complet *</label>
              <input
                type="text"
                value={requesterName}
                onChange={(e) => setRequesterName(e.target.value)}
                required
                placeholder="Prénom Nom"
                className={inputClass}
              />
            </div>
            <div className="col-span-2 md:col-span-1">
              <label className={labelClass}>Email</label>
              <input
                type="email"
                value={requesterEmail}
                onChange={(e) => setRequesterEmail(e.target.value)}
                placeholder="email@exemple.com"
                className={inputClass}
              />
            </div>
            <div className="col-span-2 md:col-span-1">
              <label className={labelClass}>IBAN (pour remboursement)</label>
              <input
                type="text"
                value={requesterIban}
                onChange={(e) => setRequesterIban(e.target.value)}
                placeholder="FR76 XXXX XXXX XXXX XXXX XXXX XXX"
                className={inputClass}
              />
            </div>
            <div className="col-span-2 md:col-span-1">
              <label className={labelClass}>BIC</label>
              <input
                type="text"
                value={requesterBic}
                onChange={(e) => setRequesterBic(e.target.value)}
                placeholder="XXXXXXXX"
                className={inputClass}
              />
            </div>
          </div>
        </div>

        {/* Date de soumission */}
        <div className={cardClass}>
          <h2 className="text-lg font-semibold text-slate-100 mb-4 flex items-center gap-3">
            <span className="w-8 h-8 bg-violet-500/20 text-violet-400 rounded-lg flex items-center justify-center text-sm font-bold border border-violet-500/30">3</span>
            Date de soumission
          </h2>
          <input
            type="date"
            value={dateSubmitted}
            onChange={(e) => setDateSubmitted(e.target.value)}
            required
            className={inputClass}
            style={{ maxWidth: '200px' }}
          />
        </div>

        {/* Dépenses */}
        <div className={cardClass}>
          <h2 className="text-lg font-semibold text-slate-100 mb-4 flex items-center gap-3">
            <span className="w-8 h-8 bg-amber-500/20 text-amber-400 rounded-lg flex items-center justify-center text-sm font-bold border border-amber-500/30">4</span>
            Dépenses
          </h2>

          <div className="space-y-4">
            {expenses.map((expense, index) => (
              <div key={index} className="p-4 bg-slate-800/30 rounded-xl border border-slate-700/30">
                {/* Ligne principale */}
                <div className="flex gap-3 items-start flex-wrap md:flex-nowrap mb-3">
                  <div className="w-32">
                    <label className="block text-xs text-slate-500 mb-1">Date</label>
                    <input
                      type="date"
                      value={expense.date}
                      onChange={(e) => updateExpense(index, 'date', e.target.value)}
                      className={`${inputClass} text-sm`}
                    />
                  </div>
                  <div className="flex-1 min-w-[200px]">
                    <label className="block text-xs text-slate-500 mb-1">Description</label>
                    <input
                      type="text"
                      value={expense.description}
                      onChange={(e) => updateExpense(index, 'description', e.target.value)}
                      placeholder="Description de la dépense"
                      className={inputClass}
                    />
                  </div>
                  <div className="w-36">
                    <label className="block text-xs text-slate-500 mb-1">Catégorie</label>
                    <select
                      value={expense.category || ''}
                      onChange={(e) => updateExpense(index, 'category', e.target.value)}
                      className={`${inputClass} text-sm`}
                    >
                      <option value="">— Aucune —</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.name}>
                          {cat.icon} {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="w-28">
                    <label className="block text-xs text-slate-500 mb-1">Montant €</label>
                    <input
                      type="number"
                      value={expense.amount || ''}
                      onChange={(e) => updateExpense(index, 'amount', parseFloat(e.target.value) || 0)}
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                      className={`${inputClass} text-right`}
                    />
                  </div>
                  <div className="pt-6">
                    <button
                      type="button"
                      onClick={() => removeExpense(index)}
                      disabled={expenses.length === 1}
                      className="p-2.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors disabled:opacity-30"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                </div>
                
                {/* Justificatif */}
                <div className="flex items-center gap-3 pt-3 border-t border-slate-700/30">
                  <div className="flex-1">
                    <label className="block text-xs text-slate-500 mb-1">
                      📎 Justificatif (image ou PDF)
                    </label>
                    <input
                      type="file"
                      ref={(el) => { fileInputRefs.current[index] = el; }}
                      onChange={(e) => handleFileChange(index, e.target.files?.[0] || null)}
                      accept="image/*,.pdf,.doc,.docx"
                      className="hidden"
                      id={`file-${index}`}
                    />
                    
                    {expense.file ? (
                      <div className="flex items-center gap-3">
                        {expense.filePreview && (
                          <img 
                            src={expense.filePreview} 
                            alt="Preview" 
                            className="w-12 h-12 object-cover rounded-lg border border-slate-600"
                          />
                        )}
                        {!expense.filePreview && (
                          <div className="w-12 h-12 bg-slate-700/50 rounded-lg flex items-center justify-center">
                            <svg className="w-6 h-6 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-slate-300 truncate">{expense.file.name}</p>
                          <p className="text-xs text-slate-500">
                            {(expense.file.size / 1024).toFixed(1)} Ko
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFile(index)}
                          className="p-2 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                    ) : (
                      <label
                        htmlFor={`file-${index}`}
                        className="flex items-center gap-2 px-4 py-2 bg-slate-700/30 hover:bg-slate-700/50 rounded-lg cursor-pointer transition-colors text-sm text-slate-400 hover:text-slate-300"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        Ajouter un justificatif
                      </label>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={addExpense}
            className="mt-4 px-4 py-2 text-amber-400 hover:bg-amber-500/10 rounded-lg font-medium transition-colors"
          >
            + Ajouter une dépense
          </button>

          {/* Total */}
          <div className="mt-6 pt-4 border-t border-slate-700/50 flex justify-end">
            <div className="text-right">
              <div className="text-sm text-slate-500">Total à rembourser</div>
              <div className="text-2xl font-bold text-emerald-400">{formatCurrency(calculateTotal())}</div>
            </div>
          </div>
        </div>

        {/* Notes */}
        <div className={cardClass}>
          <h2 className="text-lg font-semibold text-slate-100 mb-4 flex items-center gap-3">
            <span className="w-8 h-8 bg-slate-600/30 text-slate-400 rounded-lg flex items-center justify-center text-sm font-bold border border-slate-600/50">5</span>
            Notes (optionnel)
          </h2>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="Contexte, justification, informations complémentaires..."
            className={textareaClass}
          />
        </div>

        {/* Résumé */}
        <div className="glass rounded-2xl p-4 border border-primary-500/30 bg-primary-500/5">
          <div className="flex items-center justify-between">
            <div className="text-slate-300">
              <span className="font-medium">Demandeur:</span> {requesterName || '—'}
              <span className="mx-3 text-slate-600">|</span>
              <span className="font-medium">Dépenses:</span> {expenses.filter(e => e.description).length}
            </div>
            <div className="text-right">
              <div className="text-sm text-slate-400">Total à rembourser</div>
              <div className="text-xl font-bold text-primary-400">{formatCurrency(calculateTotal())}</div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-4 pt-4">
          <button
            type="button"
            onClick={onBack}
            className="px-6 py-3 text-slate-400 hover:bg-slate-800/50 rounded-xl font-medium transition-colors"
          >
            Annuler
          </button>
          <button
            type="submit"
            disabled={loading}
            className="px-8 py-3 bg-gradient-to-r from-primary-500 to-accent-500 text-white rounded-xl font-semibold shadow-lg shadow-primary-500/20 hover:shadow-xl hover:shadow-primary-500/30 transition-all disabled:opacity-50"
          >
            {loading ? 'Création...' : 'Créer & Télécharger PDF'}
          </button>
        </div>
      </form>
    </div>
  );
}
