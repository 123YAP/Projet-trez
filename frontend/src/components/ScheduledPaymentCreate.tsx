import { useState, useEffect } from 'react';
import { 
  ArrowLeft, 
  Calendar, 
  Save, 
  Repeat,
  AlertCircle,
  DollarSign
} from 'lucide-react';
import type { BankAccount, Category, PaymentType, PaymentPriority, RecurrenceType } from '../types';

interface ScheduledPaymentCreateProps {
  onBack: () => void;
  onCreated: () => void;
}

import { API_BASE } from '../config';

export default function ScheduledPaymentCreate({ onBack, onCreated }: ScheduledPaymentCreateProps) {
  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState<number>(0);
  const [paymentType, setPaymentType] = useState<PaymentType>('expense');
  const [counterpartName, setCounterpartName] = useState('');
  const [counterpartIban, setCounterpartIban] = useState('');
  const [dueDate, setDueDate] = useState(new Date().toISOString().split('T')[0]);
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurrenceType, setRecurrenceType] = useState<RecurrenceType | ''>('');
  const [recurrenceEndDate, setRecurrenceEndDate] = useState('');
  const [category, setCategory] = useState('');
  const [selectedBankAccount, setSelectedBankAccount] = useState('AECS');
  const [notes, setNotes] = useState('');
  const [priority, setPriority] = useState<PaymentPriority>('normal');

  // Data
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Charger les comptes bancaires
    fetch(`${API_BASE}/api/bank-accounts`)
      .then(res => res.json())
      .then(data => {
        console.log('Comptes bancaires chargés:', data);
        setBankAccounts(data.accounts || []);
        if (data.accounts?.length > 0) {
          setSelectedBankAccount(data.accounts[0].key);
        }
      })
      .catch(err => console.error('Erreur chargement comptes:', err));

    // Charger les catégories
    fetch(`${API_BASE}/api/categories?type=${paymentType === 'expense' ? 'depense' : 'recette'}`)
      .then(res => res.json())
      .then(data => setCategories(data.categories || []))
      .catch(err => console.error('Erreur chargement catégories:', err));
  }, []);

  // Recharger les catégories quand le type change
  useEffect(() => {
    fetch(`${API_BASE}/api/categories?type=${paymentType === 'expense' ? 'depense' : 'recette'}`)
      .then(res => res.json())
      .then(data => setCategories(data.categories || []))
      .catch(err => console.error('Erreur chargement catégories:', err));
  }, [paymentType]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError('Le titre est requis');
      return;
    }
    if (amount <= 0) {
      setError('Le montant doit être positif');
      return;
    }
    if (!dueDate) {
      setError("La date d'échéance est requise");
      return;
    }
    if (isRecurring && !recurrenceType) {
      setError('Sélectionnez un type de récurrence');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch(`${API_BASE}/api/scheduled-payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || undefined,
          amount,
          payment_type: paymentType,
          counterpart_name: counterpartName.trim() || undefined,
          counterpart_iban: counterpartIban.trim() || undefined,
          due_date: dueDate,
          is_recurring: isRecurring,
          recurrence_type: isRecurring ? recurrenceType : undefined,
          recurrence_end_date: isRecurring && recurrenceEndDate ? recurrenceEndDate : undefined,
          category: category || undefined,
          bank_account: selectedBankAccount,
          notes: notes.trim() || undefined,
          priority,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.detail || 'Erreur lors de la création');
      }

      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la création');
    }

    setLoading(false);
  };

  const cardClass = "bg-slate-900/30 backdrop-blur-sm border border-[#273177]/30 rounded-2xl p-6";
  const labelClass = "block text-sm font-medium text-slate-300 mb-2";
  const inputClass = "w-full bg-slate-800/50 border border-slate-600/50 rounded-xl px-4 py-3 text-slate-100 placeholder-slate-500 focus:border-[#273177] focus:ring-1 focus:ring-[#273177] focus:outline-none transition-colors";

  return (
    <div className="p-6 max-w-3xl mx-auto animate-fade-in">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <button
          onClick={onBack}
          className="p-2 hover:bg-slate-800/50 rounded-xl transition-colors"
        >
          <ArrowLeft className="w-6 h-6 text-slate-400" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-slate-100 flex items-center gap-3">
            <Calendar className="w-7 h-7 text-[#273177]" />
            Nouvelle échéance
          </h1>
          <p className="text-slate-400 mt-1">Créez un paiement à venir ou une échéance récurrente</p>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="mb-6 p-4 bg-red-500/10 border border-red-500/30 rounded-xl flex items-center gap-3 text-red-400">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Informations de base */}
        <div className={cardClass}>
          <h2 className="text-lg font-semibold text-slate-100 mb-4 flex items-center gap-3">
            <span className="w-8 h-8 bg-[#273177]/30 text-[#5a6bc9] rounded-lg flex items-center justify-center text-sm font-bold border border-[#273177]/50">1</span>
            Informations générales
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className={labelClass}>Titre *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={inputClass}
                placeholder="Ex: Loyer local, Cotisation annuelle..."
                required
              />
            </div>

            <div className="md:col-span-2">
              <label className={labelClass}>Description</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className={`${inputClass} resize-none`}
                rows={2}
                placeholder="Détails supplémentaires..."
              />
            </div>

            <div>
              <label className={labelClass}>Type *</label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentType('expense')}
                  className={`flex-1 py-3 px-4 rounded-xl font-medium transition-colors ${
                    paymentType === 'expense'
                      ? 'bg-red-500/20 text-red-400 border border-red-500/50'
                      : 'bg-slate-800/50 text-slate-400 border border-slate-600/50 hover:bg-slate-700/50'
                  }`}
                >
                  Dépense
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentType('income')}
                  className={`flex-1 py-3 px-4 rounded-xl font-medium transition-colors ${
                    paymentType === 'income'
                      ? 'bg-green-500/20 text-green-400 border border-green-500/50'
                      : 'bg-slate-800/50 text-slate-400 border border-slate-600/50 hover:bg-slate-700/50'
                  }`}
                >
                  Recette
                </button>
              </div>
            </div>

            <div>
              <label className={labelClass}>Montant (€) *</label>
              <div className="relative">
                <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                <input
                  type="number"
                  value={amount || ''}
                  onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
                  className={`${inputClass} pl-12`}
                  placeholder="0.00"
                  step="0.01"
                  min="0"
                  required
                />
              </div>
            </div>

            <div>
              <label className={labelClass}>Catégorie</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={inputClass}
              >
                <option value="">-- Sélectionner --</option>
                {categories.map(cat => (
                  <option key={cat.id} value={cat.name}>{cat.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelClass}>Priorité</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as PaymentPriority)}
                className={inputClass}
              >
                <option value="low">Basse</option>
                <option value="normal">Normale</option>
                <option value="high">Haute</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>
        </div>

        {/* Échéance */}
        <div className={cardClass}>
          <h2 className="text-lg font-semibold text-slate-100 mb-4 flex items-center gap-3">
            <span className="w-8 h-8 bg-[#273177]/30 text-[#5a6bc9] rounded-lg flex items-center justify-center text-sm font-bold border border-[#273177]/50">2</span>
            Échéance
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Date d'échéance *</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={inputClass}
                required
              />
            </div>

            <div>
              <label className={labelClass}>Compte bancaire</label>
              <select
                value={selectedBankAccount}
                onChange={(e) => setSelectedBankAccount(e.target.value)}
                className={inputClass}
              >
                {bankAccounts.length === 0 ? (
                  <option value="AECS">AECS (Compte principal)</option>
                ) : (
                  bankAccounts.map(acc => (
                    <option key={acc.key} value={acc.key}>{acc.name}</option>
                  ))
                )}
              </select>
            </div>
          </div>

          {/* Récurrence */}
          <div className="mt-6 p-4 bg-slate-800/30 rounded-xl">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="w-5 h-5 rounded border-slate-600 bg-slate-800 text-[#273177] focus:ring-[#273177]"
              />
              <Repeat className="w-5 h-5 text-slate-400" />
              <span className="text-slate-200 font-medium">Paiement récurrent</span>
            </label>

            {isRecurring && (
              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Fréquence *</label>
                  <select
                    value={recurrenceType}
                    onChange={(e) => setRecurrenceType(e.target.value as RecurrenceType)}
                    className={inputClass}
                    required={isRecurring}
                  >
                    <option value="">-- Sélectionner --</option>
                    <option value="weekly">Hebdomadaire</option>
                    <option value="monthly">Mensuel</option>
                    <option value="quarterly">Trimestriel</option>
                    <option value="yearly">Annuel</option>
                  </select>
                </div>

                <div>
                  <label className={labelClass}>Date de fin (optionnel)</label>
                  <input
                    type="date"
                    value={recurrenceEndDate}
                    onChange={(e) => setRecurrenceEndDate(e.target.value)}
                    className={inputClass}
                    min={dueDate}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bénéficiaire / Payeur */}
        <div className={cardClass}>
          <h2 className="text-lg font-semibold text-slate-100 mb-4 flex items-center gap-3">
            <span className="w-8 h-8 bg-[#273177]/30 text-[#5a6bc9] rounded-lg flex items-center justify-center text-sm font-bold border border-[#273177]/50">3</span>
            {paymentType === 'expense' ? 'Bénéficiaire' : 'Payeur'}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Nom</label>
              <input
                type="text"
                value={counterpartName}
                onChange={(e) => setCounterpartName(e.target.value)}
                className={inputClass}
                placeholder="Nom du bénéficiaire ou payeur"
              />
            </div>

            <div>
              <label className={labelClass}>IBAN</label>
              <input
                type="text"
                value={counterpartIban}
                onChange={(e) => setCounterpartIban(e.target.value)}
                className={inputClass}
                placeholder="FR76 XXXX XXXX XXXX XXXX"
              />
            </div>
          </div>
        </div>

        {/* Notes */}
        <div className={cardClass}>
          <h2 className="text-lg font-semibold text-slate-100 mb-4 flex items-center gap-3">
            <span className="w-8 h-8 bg-[#273177]/30 text-[#5a6bc9] rounded-lg flex items-center justify-center text-sm font-bold border border-[#273177]/50">4</span>
            Notes
          </h2>

          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className={`${inputClass} resize-none`}
            rows={3}
            placeholder="Notes ou informations complémentaires..."
          />
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-4">
          <button
            type="button"
            onClick={onBack}
            className="px-6 py-3 bg-slate-800/50 text-slate-300 rounded-xl hover:bg-slate-700/50 transition-colors"
          >
            Annuler
          </button>
          <button
            type="submit"
            disabled={loading}
            className="flex items-center gap-2 px-6 py-3 bg-[#273177] hover:bg-[#3a4a9e] text-white rounded-xl font-medium transition-all shadow-lg hover:shadow-[#273177]/25 disabled:opacity-50"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <Save className="w-5 h-5" />
            )}
            Créer l'échéance
          </button>
        </div>
      </form>
    </div>
  );
}
