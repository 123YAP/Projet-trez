export interface Category {
  id: number;
  name: string;
  type: 'recette' | 'depense';
  color: string;
  icon: string;
  is_default?: boolean;
}

export interface Transaction {
  id?: number;
  date_operation: string;
  date_valeur: string | null;
  nature: string;
  debit: number | null;
  credit: number | null;
  devise: string;
  libelle_interbancaire: string | null;
  details: string | null;
  category_id: number | null;  // Deprecated - kept for backward compatibility
  category_ids?: string;  // Comma-separated list of category IDs
  category: Category | null;  // Deprecated - first category for backward compat
  categories?: Category[];  // Array of categories (new multi-category support)
  justificatif_path: string | null;  // Google Drive file ID
  justificatif_link?: string | null;  // Google Drive link
  justificatif_filename?: string | null;  // Original filename
  compte_iban: string | null;
  compte_nom: string | null;
  hash_unique?: string;
  montant?: number;
}

export interface Compte {
  iban: string;
  nom: string | null;
  nb_transactions: number;
  total_credits: number;
  total_debits: number;
  solde: number;
}

export interface ImportResult {
  success: boolean;
  filename: string;
  compte: {
    iban: string | null;
    nom: string | null;
  };
  stats: {
    total_parsed: number;
    imported: number;
    duplicates: number;
    errors: number;
  };
  transactions: Transaction[];
}

export interface TransactionFilters {
  compte: string | null;
  category_id: number | null;
  type_operation: 'debit' | 'credit' | null;
  date_debut: string | null;
  date_fin: string | null;
  montant_min: number | null;
  montant_max: number | null;
  search: string;
  non_categorise_only: boolean;
}

export type View = 'import' | 'transactions' | 'categorize' | 'categories' | 'invoices' | 'invoice-create' | 'category-stats' | 'expense-reports' | 'expense-report-create' | 'scheduled-payments' | 'scheduled-payment-create' | 'statistics';

// ===== FACTURES =====

export interface InvoiceLine {
  description: string;
  quantity: number;
  unit_price: number;
  total?: number;
}

export interface Invoice {
  id: number;
  number: string;
  date_emission: string;
  date_echeance: string | null;
  client_name: string;
  client_address: string | null;
  client_email: string | null;
  client_siret: string | null;
  emitter_name: string;
  emitter_address: string | null;
  emitter_siret: string | null;
  lines: InvoiceLine[];
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  total: number;
  payment_method: string | null;
  payment_reference: string | null;
  is_paid: boolean;
  paid_date: string | null;
  notes: string | null;
  pdf_path: string | null;
  created_at: string;
}

export interface InvoiceCreate {
  number?: string;
  date_emission: string;
  date_echeance?: string;
  client_name: string;
  client_address?: string;
  client_email?: string;
  client_siret?: string;
  emitter_name?: string;
  emitter_address?: string;
  emitter_siret?: string;
  lines: InvoiceLine[];
  tax_rate?: number;
  payment_method?: string;
  payment_reference?: string;
  bank_account?: string;
  notes?: string;
}

export interface BankAccount {
  key: string;
  name: string;
  iban: string;
  bic: string;
}

// ===== NOTES DE FRAIS =====

export interface ExpenseLine {
  date: string;
  description: string;
  amount: number;
  category?: string;
  justificatif_filename?: string;
}

export interface ExpenseReport {
  id: number;
  number: string;
  requester_name: string;
  requester_email: string | null;
  requester_iban: string | null;
  requester_bic: string | null;
  date_submitted: string;
  date_validated: string | null;
  date_reimbursed: string | null;
  expenses: ExpenseLine[];
  total: number;
  status: 'pending' | 'validated' | 'reimbursed' | 'rejected';
  rejection_reason: string | null;
  notes: string | null;
  bank_account: string;
  pdf_path: string | null;
  created_at: string;
  expenses_count?: number;
}

export interface ExpenseReportCreate {
  number?: string;
  requester_name: string;
  requester_email?: string;
  requester_iban?: string;
  requester_bic?: string;
  date_submitted: string;
  expenses: ExpenseLine[];
  bank_account?: string;
  notes?: string;
}

// ===== PAIEMENTS À VENIR =====

export type PaymentType = 'expense' | 'income';
export type PaymentStatus = 'pending' | 'paid' | 'cancelled' | 'overdue';
export type PaymentPriority = 'low' | 'normal' | 'high' | 'urgent';
export type RecurrenceType = 'weekly' | 'monthly' | 'quarterly' | 'yearly';

export interface ScheduledPayment {
  id: number;
  title: string;
  description: string | null;
  amount: number;
  payment_type: PaymentType;
  counterpart_name: string | null;
  counterpart_iban: string | null;
  due_date: string;
  is_recurring: boolean;
  recurrence_type: RecurrenceType | null;
  recurrence_end_date: string | null;
  category: string | null;
  bank_account: string;
  status: PaymentStatus;
  paid_date: string | null;
  paid_amount: number | null;
  notes: string | null;
  priority: PaymentPriority;
  created_at: string;
}

export interface ScheduledPaymentCreate {
  title: string;
  description?: string;
  amount: number;
  payment_type: PaymentType;
  counterpart_name?: string;
  counterpart_iban?: string;
  due_date: string;
  is_recurring?: boolean;
  recurrence_type?: RecurrenceType;
  recurrence_end_date?: string;
  category?: string;
  bank_account?: string;
  notes?: string;
  priority?: PaymentPriority;
}

export interface ScheduledPaymentSummary {
  total_pending_expenses: number;
  total_pending_income: number;
  net_pending: number;
  count: number;
  overdue_count: number;
}
