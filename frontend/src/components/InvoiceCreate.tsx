import { useState, useEffect, useRef } from 'react';
import { InvoiceLine, BankAccount } from '../types';
import SignatureCanvas, { SignatureCanvasRef } from './SignatureCanvas';

interface InvoiceCreateProps {
  onBack: () => void;
  onCreated: () => void;
}

import { API_BASE } from '../config';

export default function InvoiceCreate({ onBack, onCreated }: InvoiceCreateProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Comptes bancaires
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [selectedBankAccount, setSelectedBankAccount] = useState('AECS');
  
  // Client
  const [clientName, setClientName] = useState('');
  const [clientAddress, setClientAddress] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  
  // Dates
  const [dateEmission, setDateEmission] = useState(new Date().toISOString().split('T')[0]);
  const [dateEcheance, setDateEcheance] = useState('');
  
  // Lignes
  const [lines, setLines] = useState<InvoiceLine[]>([
    { description: '', quantity: 1, unit_price: 0 }
  ]);
  
  // Notes
  const [notes, setNotes] = useState('');
  
  // Signature
  const signatureRef = useRef<SignatureCanvasRef>(null);
  const [signatureData, setSignatureData] = useState<string | null>(null);
  const SIGNER_OPTIONS = [
    'Antoine Kerneis - Vice Trésorier',
    'Alexia Gibault - Trésorière',
  ] as const;
  const [signerName, setSignerName] = useState<string>(SIGNER_OPTIONS[0]);
  
  // Charger les comptes bancaires
  useEffect(() => {
    fetch(`${API_BASE}/api/bank-accounts`)
      .then(res => res.json())
      .then(data => setBankAccounts(data.accounts || []))
      .catch(err => console.error('Erreur chargement comptes:', err));
  }, []);
  
  const addLine = () => {
    setLines([...lines, { description: '', quantity: 1, unit_price: 0 }]);
  };
  
  const updateLine = (index: number, field: keyof InvoiceLine, value: string | number) => {
    const newLines = [...lines];
    newLines[index] = { ...newLines[index], [field]: value };
    setLines(newLines);
  };
  
  const removeLine = (index: number) => {
    if (lines.length > 1) {
      setLines(lines.filter((_, i) => i !== index));
    }
  };
  
  const calculateTotal = () => {
    return lines.reduce((sum, line) => sum + (line.quantity * line.unit_price), 0);
  };
  
  const formatCurrency = (amount: number) => 
    new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(amount);
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    
    if (!clientName.trim()) {
      setError('Le nom du client est obligatoire');
      return;
    }
    
    if (!lines.some(l => l.description.trim() && l.unit_price > 0)) {
      setError('Ajoutez au moins une ligne avec une description et un prix');
      return;
    }
    
    setLoading(true);
    
    try {
      const res = await fetch(`${API_BASE}/api/invoices`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date_emission: dateEmission,
          date_echeance: dateEcheance || undefined,
          client_name: clientName,
          client_address: clientAddress || undefined,
          client_email: clientEmail || undefined,
          lines: lines.filter(l => l.description.trim()),
          bank_account: selectedBankAccount,
          notes: notes || undefined,
          signature_image: signatureData || undefined,
          signer_name: signerName || undefined,
        }),
      });
      
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.detail || 'Erreur lors de la création');
      }
      
      const data = await res.json();
      
      // Télécharger le PDF automatiquement
      const pdfRes = await fetch(`${API_BASE}/api/invoices/${data.id}/pdf`);
      const blob = await pdfRes.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${data.number}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
      
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la création');
    }
    
    setLoading(false);
  };

  // Style classes
  const cardClass = "glass rounded-2xl p-6 border border-slate-700/50";
  const labelClass = "block text-sm font-medium text-slate-300 mb-1";
  const inputClass = "w-full px-4 py-2.5 rounded-xl bg-slate-800/50 border border-slate-600/50 text-slate-100 placeholder-slate-500 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 outline-none transition-all";
  const textareaClass = "w-full px-4 py-2.5 rounded-xl bg-slate-800/50 border border-slate-600/50 text-slate-100 placeholder-slate-500 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 outline-none transition-all resize-none";

  // Trouver le compte sélectionné (avec protection si bankAccounts pas encore chargé)
  const selectedAccount = Array.isArray(bankAccounts) 
    ? bankAccounts.find(a => a.key === selectedBankAccount) 
    : undefined;
  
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
          <h1 className="text-2xl font-bold text-slate-100">Nouvelle facture</h1>
          <p className="text-slate-400">Créez une facture professionnelle AECS</p>
        </div>
      </div>
      
      {error && (
        <div className="mb-6 p-4 bg-red-900/30 border border-red-500/50 rounded-xl text-red-400">
          {error}
        </div>
      )}
      
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Compte bancaire / Branche */}
        <div className={cardClass}>
          <h2 className="text-lg font-semibold text-slate-100 mb-4 flex items-center gap-3">
            <span className="w-8 h-8 bg-indigo-500/20 text-indigo-400 rounded-lg flex items-center justify-center text-sm font-bold border border-indigo-500/30">1</span>
            Branche AECS
          </h2>
          <div>
            <label className={labelClass}>Compte bancaire destinataire *</label>
            <select
              value={selectedBankAccount}
              onChange={(e) => setSelectedBankAccount(e.target.value)}
              className={inputClass}
            >
              {Array.isArray(bankAccounts) && bankAccounts.map((account) => (
                <option key={account.key} value={account.key}>
                  {account.name}
                </option>
              ))}
            </select>
            {selectedAccount && (
              <p className="mt-2 text-sm text-slate-500 font-mono">
                IBAN: {selectedAccount.iban}
              </p>
            )}
          </div>
        </div>
        
        {/* Client */}
        <div className={cardClass}>
          <h2 className="text-lg font-semibold text-slate-100 mb-4 flex items-center gap-3">
            <span className="w-8 h-8 bg-emerald-500/20 text-emerald-400 rounded-lg flex items-center justify-center text-sm font-bold border border-emerald-500/30">2</span>
            Client
          </h2>
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className={labelClass}>Nom / Société *</label>
              <input
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                required
                placeholder="Nom du client ou de l'entreprise"
                className={inputClass}
              />
            </div>
            <div className="col-span-2">
              <label className={labelClass}>Adresse</label>
              <textarea
                value={clientAddress}
                onChange={(e) => setClientAddress(e.target.value)}
                rows={2}
                placeholder="Adresse complète"
                className={textareaClass}
              />
            </div>
            <div className="col-span-2">
              <label className={labelClass}>Email</label>
              <input
                type="email"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="email@exemple.com"
                className={inputClass}
              />
            </div>
          </div>
        </div>
        
        {/* Dates */}
        <div className={cardClass}>
          <h2 className="text-lg font-semibold text-slate-100 mb-4 flex items-center gap-3">
            <span className="w-8 h-8 bg-violet-500/20 text-violet-400 rounded-lg flex items-center justify-center text-sm font-bold border border-violet-500/30">3</span>
            Dates
          </h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Date d'émission *</label>
              <input
                type="date"
                value={dateEmission}
                onChange={(e) => setDateEmission(e.target.value)}
                required
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Date d'échéance</label>
              <input
                type="date"
                value={dateEcheance}
                onChange={(e) => setDateEcheance(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
        </div>
        
        {/* Lignes */}
        <div className={cardClass}>
          <h2 className="text-lg font-semibold text-slate-100 mb-4 flex items-center gap-3">
            <span className="w-8 h-8 bg-amber-500/20 text-amber-400 rounded-lg flex items-center justify-center text-sm font-bold border border-amber-500/30">4</span>
            Prestations
          </h2>
          
          <div className="space-y-4">
            {/* Header */}
            <div className="hidden md:flex gap-3 text-xs font-medium text-slate-500 uppercase tracking-wider px-1">
              <div className="flex-1">Description</div>
              <div className="w-24 text-center">Qté</div>
              <div className="w-32 text-right">Prix unit. €</div>
              <div className="w-28 text-right">Total</div>
              <div className="w-10"></div>
            </div>
            
            {lines.map((line, index) => (
              <div key={index} className="flex gap-3 items-start">
                <div className="flex-1">
                  <input
                    type="text"
                    value={line.description}
                    onChange={(e) => updateLine(index, 'description', e.target.value)}
                    placeholder="Description de la prestation"
                    className={inputClass}
                  />
                </div>
                <div className="w-24">
                  <input
                    type="number"
                    value={line.quantity}
                    onChange={(e) => updateLine(index, 'quantity', parseFloat(e.target.value) || 0)}
                    min="0"
                    step="1"
                    className={`${inputClass} text-center`}
                  />
                </div>
                <div className="w-32">
                  <input
                    type="number"
                    value={line.unit_price || ''}
                    onChange={(e) => updateLine(index, 'unit_price', parseFloat(e.target.value) || 0)}
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    className={`${inputClass} text-right`}
                  />
                </div>
                <div className="w-28 py-2.5 text-right font-medium text-slate-300">
                  {formatCurrency(line.quantity * line.unit_price)}
                </div>
                <button
                  type="button"
                  onClick={() => removeLine(index)}
                  disabled={lines.length === 1}
                  className="p-2.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors disabled:opacity-30"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            ))}
          </div>
          
          <button
            type="button"
            onClick={addLine}
            className="mt-4 px-4 py-2 text-amber-400 hover:bg-amber-500/10 rounded-lg font-medium transition-colors"
          >
            + Ajouter une ligne
          </button>
          
          {/* Total */}
          <div className="mt-6 pt-4 border-t border-slate-700/50 flex justify-end">
            <div className="text-right">
              <div className="text-sm text-slate-500">Total HT</div>
              <div className="text-2xl font-bold text-emerald-400">{formatCurrency(calculateTotal())}</div>
              <div className="text-xs text-slate-500 mt-1">Association non assujettie à la TVA</div>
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
            placeholder="Informations complémentaires..."
            className={textareaClass}
          />
        </div>
        
        {/* Signature */}
        <div className={cardClass}>
          <h2 className="text-lg font-semibold text-slate-100 mb-4 flex items-center gap-3">
            <span className="w-8 h-8 bg-rose-500/20 text-rose-400 rounded-lg flex items-center justify-center text-sm font-bold border border-rose-500/30">6</span>
            Signature
          </h2>
          <div className="mb-4">
            <label className="block text-sm font-medium text-slate-400 mb-2">Nom du signataire sur la facture</label>
            <select
              value={signerName}
              onChange={(e) => setSignerName(e.target.value)}
              className="w-full max-w-md px-4 py-2.5 rounded-xl bg-slate-800/50 border border-slate-600/50 text-slate-100 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/30 outline-none transition-all"
            >
              {SIGNER_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </div>
          <p className="text-sm text-slate-400 mb-4">
            Dessinez votre signature ci-dessous. Elle apparaîtra sur la facture PDF.
          </p>
          <SignatureCanvas
            ref={signatureRef}
            width={400}
            height={150}
            onSignatureChange={setSignatureData}
          />
        </div>
        
        {/* Résumé */}
        <div className="glass rounded-2xl p-4 border border-primary-500/30 bg-primary-500/5">
          <div className="flex items-center justify-between">
            <div className="text-slate-300">
              <span className="font-medium">Facture pour:</span> {clientName || '—'}
            </div>
            <div className="text-right">
              <div className="text-sm text-slate-400">Montant total</div>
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
            {loading ? 'Création...' : 'Créer la facture & Télécharger PDF'}
          </button>
        </div>
      </form>
    </div>
  );
}
