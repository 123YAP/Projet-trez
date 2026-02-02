import { useState, useEffect } from 'react';
import { 
  Upload, 
  ListChecks, 
  Tags, 
  BarChart3, 
  FileText, 
  Calendar,
  FolderOpen,
  Receipt,
  LogOut,
  User
} from 'lucide-react';
import { ImportReleve } from './components/ImportReleve';
import { TransactionList } from './components/TransactionList';
import { CategorizeView } from './components/CategorizeView';
import { CategoriesManager } from './components/CategoriesManager';
import InvoiceList from './components/InvoiceList';
import InvoiceCreate from './components/InvoiceCreate';
import ExpenseReportList from './components/ExpenseReportList';
import ExpenseReportCreate from './components/ExpenseReportCreate';
import ScheduledPaymentList from './components/ScheduledPaymentList';
import ScheduledPaymentCreate from './components/ScheduledPaymentCreate';
import StatisticsView from './components/StatisticsView';
import LoginPage from './components/LoginPage';
import type { View } from './types';

import { API_BASE } from './config';

const navItems = [
  { id: 'import' as View, label: 'Import', icon: Upload },
  { id: 'transactions' as View, label: 'Transactions', icon: ListChecks },
  { id: 'categorize' as View, label: 'Catégoriser', icon: Tags },
  { id: 'categories' as View, label: 'Catégories', icon: FolderOpen },
  { id: 'invoices' as View, label: 'Factures', icon: Receipt },
  { id: 'expense-reports' as View, label: 'Notes de frais', icon: FileText },
  { id: 'scheduled-payments' as View, label: 'Paiements à venir', icon: Calendar },
  { id: 'statistics' as View, label: 'Statistiques', icon: BarChart3 },
];

function App() {
  const [currentView, setCurrentView] = useState<View>('import');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [username, setUsername] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Vérifier l'authentification au chargement
  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem('auth_token');
      
      if (!token) {
        setIsLoading(false);
        return;
      }

      try {
        const response = await fetch(`${API_BASE}/api/auth/verify`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });

        if (response.ok) {
          const data = await response.json();
          setIsAuthenticated(true);
          setUsername(data.username);
          setRole(data.role);
        } else {
          // Token invalide, le supprimer
          localStorage.removeItem('auth_token');
          localStorage.removeItem('auth_username');
          localStorage.removeItem('auth_role');
        }
      } catch (error) {
        console.error('Erreur vérification auth:', error);
      }

      setIsLoading(false);
    };

    checkAuth();
  }, []);

  const handleLogin = (token: string, user: string, userRole: string) => {
    setIsAuthenticated(true);
    setUsername(user);
    setRole(userRole);
  };

  const handleLogout = () => {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_username');
    localStorage.removeItem('auth_role');
    setIsAuthenticated(false);
    setUsername(null);
    setRole(null);
  };

  const handleNavigate = (view: View) => {
    setCurrentView(view);
  };

  // Écran de chargement
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0d1025]">
        <div className="flex flex-col items-center gap-4">
          <img src="/LogoTreso.png" alt="AECS" className="w-20 h-20 animate-pulse" />
          <div className="w-8 h-8 border-2 border-[#273177] border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  // Page de connexion
  if (!isAuthenticated) {
    return <LoginPage onLogin={handleLogin} />;
  }

  // Application principale
  return (
    <div className="min-h-screen bg-[#1a1f3d]">
      {/* Background gradient - Bleu BDE */}
      <div className="fixed inset-0 bg-gradient-to-br from-[#0d1025] via-[#1a1f3d] to-[#273177]" />
      <div className="fixed inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-[#273177]/30 via-transparent to-transparent" />
      <div className="fixed inset-0 bg-[radial-gradient(ellipse_at_bottom_left,_var(--tw-gradient-stops))] from-[#3a4a9e]/20 via-transparent to-transparent" />
      
      <div className="relative flex">
        {/* Sidebar */}
        <aside className="fixed left-0 top-0 h-screen w-64 glass border-r border-[#273177]/50 p-6 flex flex-col">
          {/* Logo */}
          <div className="flex items-center justify-center mb-8">
            <img 
              src="/LogoTreso.png" 
              alt="BDE Trésorerie" 
              className="w-32 h-32 object-contain"
            />
          </div>

          {/* Navigation */}
          <nav className="space-y-1 flex-1">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-3 px-3">
              Menu
            </p>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentView === item.id || 
                (currentView === 'invoice-create' && item.id === 'invoices') ||
                (currentView === 'expense-report-create' && item.id === 'expense-reports') ||
                (currentView === 'scheduled-payment-create' && item.id === 'scheduled-payments');
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavigate(item.id)}
                  className={`
                    w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium
                    transition-all duration-200
                    ${isActive 
                      ? 'bg-primary-500/10 text-primary-400 shadow-lg shadow-primary-500/5' 
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                    }
                  `}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-primary-400' : ''}`} />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* User info & Logout */}
          <div className="pt-4 border-t border-slate-700/50">
            <div className="flex items-center gap-3 px-3 py-2 mb-3">
              <div className="w-8 h-8 bg-[#273177]/50 rounded-full flex items-center justify-center">
                <User className="w-4 h-4 text-slate-300" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-200 truncate">{username}</p>
                <p className="text-xs text-slate-500 capitalize">{role}</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 text-sm text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Déconnexion
            </button>
          </div>

          {/* Footer */}
          <div className="pt-4 border-t border-slate-800/50 mt-4">
            <p className="text-xs text-slate-600 text-center">
              v2.0.0 • AECS 2025
            </p>
          </div>
        </aside>

        {/* Main content */}
        <main className="ml-64 flex-1 p-8 min-h-screen">
          <div className="max-w-6xl mx-auto">
            {currentView === 'import' && <ImportReleve />}
            {currentView === 'transactions' && <TransactionList />}
            {currentView === 'categorize' && <CategorizeView />}
            {currentView === 'categories' && <CategoriesManager />}
            {currentView === 'invoices' && (
              <InvoiceList onCreateNew={() => handleNavigate('invoice-create')} />
            )}
            {currentView === 'invoice-create' && (
              <InvoiceCreate 
                onBack={() => handleNavigate('invoices')} 
                onCreated={() => handleNavigate('invoices')}
              />
            )}
            {currentView === 'expense-reports' && (
              <ExpenseReportList onCreateNew={() => handleNavigate('expense-report-create')} />
            )}
            {currentView === 'expense-report-create' && (
              <ExpenseReportCreate 
                onBack={() => handleNavigate('expense-reports')} 
                onCreated={() => handleNavigate('expense-reports')}
              />
            )}
            {currentView === 'scheduled-payments' && (
              <ScheduledPaymentList onCreateNew={() => handleNavigate('scheduled-payment-create')} />
            )}
            {currentView === 'scheduled-payment-create' && (
              <ScheduledPaymentCreate 
                onBack={() => handleNavigate('scheduled-payments')} 
                onCreated={() => handleNavigate('scheduled-payments')}
              />
            )}
            {currentView === 'statistics' && <StatisticsView />}
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;
