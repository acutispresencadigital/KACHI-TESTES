import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Package } from 'lucide-react';
import { useAuth } from './lib/firebase';
import { ThemeProvider } from './lib/theme';
import { Layout } from './components/Layout';
import { TrialGate } from './components/TrialGate';
import LandingPage from './pages/Landing';
import AuthPage from './pages/Auth';
import DashboardPage from './pages/Dashboard';
import ProductsPage from './pages/Products';
import SalesPage from './pages/Sales';
import ExpensesPage from './pages/Expenses';
import SuppliersPage from './pages/Suppliers';
import ReceivablesPage from './pages/Receivables';
import CashFlowPage from './pages/CashFlow';
import DisparadorPage from './pages/Disparador';
import AnalyticsPage from './pages/Analytics';
import SettingsPage from './pages/Settings';

function AuthGate() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-main)]">
        <div className="flex flex-col items-center gap-5">
          <div className="w-14 h-14 rounded-2xl bg-[#facc15] flex items-center justify-center shadow-xl shadow-yellow-400/20">
            <Package size={28} className="text-[#07070f]" />
          </div>
          <div className="w-40 h-1 bg-[var(--border)] rounded-full overflow-hidden">
            <div className="h-full w-1/3 bg-[#3b82f6] rounded-full animate-progress" />
          </div>
        </div>
      </div>
    );
  }

  // Visitante (não logado): site público (landing + login/cadastro)
  if (!user) {
    return (
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/entrar" element={<AuthPage initialMode="login" />} />
        <Route path="/cadastro" element={<AuthPage initialMode="register" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    );
  }

  // Usuário logado: app (com verificação de trial)
  return (
    <TrialGate>
      <Layout>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/produtos" element={<ProductsPage />} />
          <Route path="/vendas" element={<SalesPage />} />
          <Route path="/gastos" element={<ExpensesPage />} />
          <Route path="/fornecedores" element={<SuppliersPage />} />
          <Route path="/contas-a-receber" element={<ReceivablesPage />} />
          <Route path="/fluxo-de-caixa" element={<CashFlowPage />} />
          <Route path="/disparador" element={<DisparadorPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/configuracoes" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </TrialGate>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <Router>
        <Routes>
          {/* Rota pública — não exige login */}
          {/* Tudo mais exige autenticação */}
          <Route path="/*" element={<AuthGate />} />
        </Routes>
      </Router>
    </ThemeProvider>
  );
}
