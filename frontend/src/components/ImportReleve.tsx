import { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { 
  Upload, 
  FileSpreadsheet, 
  CheckCircle2, 
  AlertCircle,
  ArrowRight,
  Loader2
} from 'lucide-react';
import type { ImportResult, Transaction } from '../types';
import { TransactionPreview } from './TransactionPreview';

import { API_BASE } from '../config';

export function ImportReleve() {
  const [isUploading, setIsUploading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (!file) return;

    setIsUploading(true);
    setError(null);
    setResult(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch(`${API_BASE}/api/import/csv`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.detail || 'Erreur lors de l\'import');
      }

      const data: ImportResult = await response.json();
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inconnue');
    } finally {
      setIsUploading(false);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'text/csv': ['.csv'],
    },
    maxFiles: 1,
  });

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-display font-bold mb-2">
          <span className="gradient-text">Import de relevé</span>
        </h1>
        <p className="text-slate-400">
          Glisse ton relevé CSV Société Générale pour l'importer automatiquement
        </p>
      </div>

      {/* Dropzone */}
      {!result && (
        <div
          {...getRootProps()}
          className={`
            relative overflow-hidden rounded-2xl border-2 border-dashed p-12
            transition-all duration-300 cursor-pointer group
            ${isDragActive 
              ? 'border-primary-500 bg-primary-500/10' 
              : 'border-slate-700 hover:border-slate-600 bg-slate-900/30'
            }
            ${isUploading ? 'pointer-events-none opacity-70' : ''}
          `}
        >
          <input {...getInputProps()} />
          
          {/* Background decoration */}
          <div className="absolute inset-0 bg-gradient-to-br from-primary-500/5 to-accent-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
          
          <div className="relative flex flex-col items-center text-center">
            {isUploading ? (
              <>
                <Loader2 className="w-16 h-16 text-primary-400 animate-spin mb-4" />
                <p className="text-lg font-medium text-slate-200">Analyse en cours...</p>
                <p className="text-sm text-slate-500 mt-1">Parsing des transactions</p>
              </>
            ) : (
              <>
                <div className={`
                  w-20 h-20 rounded-2xl mb-6 flex items-center justify-center
                  transition-all duration-300
                  ${isDragActive 
                    ? 'bg-primary-500/20 scale-110' 
                    : 'bg-slate-800 group-hover:bg-slate-700'
                  }
                `}>
                  {isDragActive ? (
                    <FileSpreadsheet className="w-10 h-10 text-primary-400" />
                  ) : (
                    <Upload className="w-10 h-10 text-slate-400 group-hover:text-slate-300" />
                  )}
                </div>
                
                <p className="text-lg font-medium text-slate-200 mb-1">
                  {isDragActive ? 'Dépose le fichier ici' : 'Glisse ton relevé CSV ici'}
                </p>
                <p className="text-sm text-slate-500">
                  ou <span className="text-primary-400">clique pour parcourir</span>
                </p>
                
                <div className="mt-6 flex items-center gap-2 text-xs text-slate-600">
                  <FileSpreadsheet className="w-4 h-4" />
                  Format accepté : CSV Société Générale
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="mt-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 flex items-start gap-3 animate-slide-up">
          <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-red-400">Erreur d'import</p>
            <p className="text-sm text-red-400/70 mt-1">{error}</p>
          </div>
        </div>
      )}

      {/* Result */}
      {result && (
        <div className="space-y-6 animate-slide-up">
          {/* Success banner */}
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="flex-1">
              <p className="font-medium text-emerald-400">Import réussi !</p>
              <p className="text-sm text-emerald-400/70">
                {result.stats.imported} transactions importées depuis {result.filename}
              </p>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-4 gap-4">
            {[
              { label: 'Parsées', value: result.stats.total_parsed, color: 'text-slate-300' },
              { label: 'Importées', value: result.stats.imported, color: 'text-emerald-400' },
              { label: 'Doublons', value: result.stats.duplicates, color: 'text-amber-400' },
              { label: 'Erreurs', value: result.stats.errors, color: 'text-red-400' },
            ].map((stat) => (
              <div key={stat.label} className="glass rounded-xl p-4 text-center">
                <p className={`text-2xl font-bold ${stat.color}`}>{stat.value}</p>
                <p className="text-xs text-slate-500 mt-1">{stat.label}</p>
              </div>
            ))}
          </div>

          {/* Account info */}
          {result.compte.iban && (
            <div className="glass rounded-xl p-4">
              <p className="text-sm text-slate-500 mb-1">Compte importé</p>
              <p className="font-mono text-sm text-slate-300">{result.compte.iban}</p>
              {result.compte.nom && (
                <p className="text-sm text-slate-400 mt-1">{result.compte.nom}</p>
              )}
            </div>
          )}

          {/* Preview */}
          <TransactionPreview transactions={result.transactions} />

          {/* Actions */}
          <div className="flex gap-4">
            <button
              onClick={() => setResult(null)}
              className="px-4 py-2.5 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 transition-colors"
            >
              Importer un autre fichier
            </button>
            <button
              className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary-500 text-white hover:bg-primary-600 transition-colors"
            >
              Catégoriser les transactions
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
