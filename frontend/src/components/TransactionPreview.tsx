import { useState } from 'react';
import { ChevronDown, ChevronUp, TrendingDown, TrendingUp } from 'lucide-react';
import type { Transaction } from '../types';

interface Props {
  transactions: Transaction[];
  maxVisible?: number;
}

export function TransactionPreview({ transactions = [], maxVisible = 10 }: Props) {
  const [expanded, setExpanded] = useState(false);
  
  // Protection contre undefined
  const safeTransactions = transactions || [];
  
  const visibleTransactions = expanded 
    ? safeTransactions 
    : safeTransactions.slice(0, maxVisible);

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
    // Dans le CSV SG: debit contient le montant si c'est une dépense, credit si c'est une recette
    const debitValue = toNumber(tx.debit);
    const creditValue = toNumber(tx.credit);
    
    // Si debit > 0, c'est un paiement (débit)
    // Si credit > 0, c'est un encaissement (crédit)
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
    }).format(date);
  };

  return (
    <div className="glass rounded-xl overflow-hidden">
      <div className="p-4 border-b border-slate-800/50">
        <h3 className="font-medium text-slate-200">
          Aperçu des transactions ({safeTransactions.length})
        </h3>
      </div>
      
      <div className="divide-y divide-slate-800/30">
        {visibleTransactions.map((tx, index) => {
          const { value, isDebit } = formatAmount(tx);
          
          return (
            <div
              key={tx.hash_unique || index}
              className="p-4 hover:bg-slate-800/30 transition-colors"
              style={{ animationDelay: `${index * 30}ms` }}
            >
              <div className="flex items-start gap-4">
                {/* Icon */}
                <div className={`
                  w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0
                  ${isDebit 
                    ? 'bg-red-500/10 text-red-400' 
                    : 'bg-emerald-500/10 text-emerald-400'
                  }
                `}>
                  {isDebit ? (
                    <TrendingDown className="w-4 h-4" />
                  ) : (
                    <TrendingUp className="w-4 h-4" />
                  )}
                </div>
                
                {/* Content */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-200 truncate">
                    {tx.nature}
                  </p>
                  {tx.details && (
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {tx.details}
                    </p>
                  )}
                </div>
                
                {/* Amount & Date */}
                <div className="text-right flex-shrink-0">
                  <p className={`text-sm font-medium ${isDebit ? 'text-red-400' : 'text-emerald-400'}`}>
                    {isDebit ? '-' : '+'}{value}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {formatDate(tx.date_operation)}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      
      {safeTransactions.length > maxVisible && (
        <button
          onClick={() => setExpanded(!expanded)}
          className="w-full p-3 flex items-center justify-center gap-2 text-sm text-slate-400 hover:text-slate-300 hover:bg-slate-800/30 transition-colors border-t border-slate-800/50"
        >
          {expanded ? (
            <>
              Voir moins <ChevronUp className="w-4 h-4" />
            </>
          ) : (
            <>
              Voir les {safeTransactions.length - maxVisible} autres <ChevronDown className="w-4 h-4" />
            </>
          )}
        </button>
      )}
    </div>
  );
}
