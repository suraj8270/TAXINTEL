import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import MouseGlow from './components/common/MouseGlow';
import SelectWorkspacePage from './pages/auth/SelectWorkspacePage';

const HomeDashboardPage = lazy(() => import('./pages/dashboard/HomeDashboardPage'));
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'));

const IndividualDashboardPage = lazy(() => import('./pages/individual/IndividualDashboardPage'));
const IncomeTaxPage = lazy(() => import('./pages/individual/IncomeTaxPage'));
const FreelancerTaxPage = lazy(() => import('./pages/individual/FreelancerTaxPage'));
const AdvanceTaxPage = lazy(() => import('./pages/individual/AdvanceTaxPage'));

const BusinessDashboardPage = lazy(() => import('./pages/business/BusinessDashboardPage'));
const BusinessIncomeTaxPage = lazy(() => import('./pages/business/BusinessIncomeTaxPage'));
const SalesInvoicesPage = lazy(() => import('./pages/business/SalesInvoicesPage'));
const PurchaseInvoicesPage = lazy(() => import('./pages/business/PurchaseInvoicesPage'));
const ItcEnginePage = lazy(() => import('./pages/business/ItcEnginePage'));
const BusinessProfilePage = lazy(() => import('./pages/business/BusinessProfilePage'));

const CaDashboardPage = lazy(() => import('./pages/ca/CaDashboardPage'));
const CaCalculatorsPage = lazy(() => import('./pages/ca/CaCalculatorsPage'));
const FindCaPage = lazy(() => import('./pages/ca/FindCaPage'));
const HistoryPage = lazy(() => import('./pages/history/HistoryPage'));
const ReportsPage = lazy(() => import('./pages/reports/ReportsPage'));

function WorkspacePreloader() {
  const { isAuthenticated } = useAuth();
  useEffect(() => {
    if (!isAuthenticated) return;
    const id = setTimeout(() => {
      import('./pages/individual/IndividualDashboardPage');
      import('./pages/business/BusinessDashboardPage');
      import('./pages/ca/CaDashboardPage');
      import('./pages/ca/FindCaPage');
    }, 300);
    return () => clearTimeout(id);
  }, [isAuthenticated]);
  return null;
}

function RouteFallback() {
  return (
    <div className="min-h-screen bg-graphite text-cloud flex items-center justify-center text-xs font-mono">
      Loading module...
    </div>
  );
}

function RoleGuard({ allowedRoles, children }) {
  const { loading, isAuthenticated, dbUser } = useAuth();

  if (loading) return <RouteFallback />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;

  if (allowedRoles && dbUser?.role && !allowedRoles.includes(dbUser.role)) {
    return <Navigate to="/select-workspace" replace />;
  }

  return children;
}

function AuthOnlyGuard({ children }) {
  const { loading, isAuthenticated } = useAuth();

  if (loading) return <RouteFallback />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;

  return children;
}

export default function App() {
  return (
    <NotificationProvider>
      <AuthProvider>
        <WorkspacePreloader />
        <BrowserRouter>
          <MouseGlow />
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              {/* Default Dashboard Home (opens first without forcing login) */}
              <Route path="/" element={<HomeDashboardPage />} />
              <Route path="/dashboard" element={<HomeDashboardPage />} />

              {/* Public / Auth */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route
                path="/select-workspace"
                element={
                  <AuthOnlyGuard>
                    <SelectWorkspacePage />
                  </AuthOnlyGuard>
                }
              />

              {/* Guest-accessible calculators */}
              <Route path="/calculator/income-tax" element={<IncomeTaxPage />} />
              <Route path="/calculator/freelancer" element={<FreelancerTaxPage />} />
              <Route path="/calculator/business-tax" element={<BusinessIncomeTaxPage />} />
              <Route path="/calculator/gst" element={<SalesInvoicesPage />} />
              <Route path="/calculator/advance-tax" element={<AdvanceTaxPage />} />
              <Route path="/calculator/itc-engine" element={<ItcEnginePage />} />

              {/* Individual Workspace */}
              <Route
                path="/individual/dashboard"
                element={
                  <RoleGuard allowedRoles={['individual']}>
                    <IndividualDashboardPage />
                  </RoleGuard>
                }
              />
              <Route
                path="/individual/income-tax"
                element={
                  <RoleGuard allowedRoles={['individual']}>
                    <IncomeTaxPage />
                  </RoleGuard>
                }
              />
              <Route
                path="/individual/freelancer"
                element={
                  <RoleGuard allowedRoles={['individual']}>
                    <FreelancerTaxPage />
                  </RoleGuard>
                }
              />
              <Route
                path="/individual/advance-tax"
                element={
                  <RoleGuard allowedRoles={['individual']}>
                    <AdvanceTaxPage />
                  </RoleGuard>
                }
              />

              {/* Business Workspace */}
              <Route
                path="/business/dashboard"
                element={
                  <RoleGuard allowedRoles={['business']}>
                    <BusinessDashboardPage />
                  </RoleGuard>
                }
              />
              <Route
                path="/business/income-tax"
                element={
                  <RoleGuard allowedRoles={['business']}>
                    <BusinessIncomeTaxPage />
                  </RoleGuard>
                }
              />
              <Route
                path="/business/tax-calculator"
                element={
                  <RoleGuard allowedRoles={['business']}>
                    <IncomeTaxPage />
                  </RoleGuard>
                }
              />
              <Route
                path="/business/sales-invoices"
                element={
                  <RoleGuard allowedRoles={['business']}>
                    <SalesInvoicesPage />
                  </RoleGuard>
                }
              />
              <Route
                path="/business/purchase-invoices"
                element={
                  <RoleGuard allowedRoles={['business']}>
                    <PurchaseInvoicesPage />
                  </RoleGuard>
                }
              />
              <Route
                path="/business/itc-engine"
                element={
                  <RoleGuard allowedRoles={['business']}>
                    <ItcEnginePage />
                  </RoleGuard>
                }
              />
              <Route
                path="/business/profile"
                element={
                  <RoleGuard allowedRoles={['business']}>
                    <BusinessProfilePage />
                  </RoleGuard>
                }
              />

              {/* CA Workspace */}
              <Route
                path="/ca/dashboard"
                element={
                  <RoleGuard allowedRoles={['ca']}>
                    <CaDashboardPage />
                  </RoleGuard>
                }
              />
              <Route
                path="/ca/calculators"
                element={
                  <RoleGuard allowedRoles={['ca']}>
                    <CaCalculatorsPage />
                  </RoleGuard>
                }
              />

              {/* Shared Authenticated History & Reports */}
              <Route
                path="/find-ca"
                element={
                  <AuthOnlyGuard>
                    <FindCaPage />
                  </AuthOnlyGuard>
                }
              />
              <Route
                path="/history"
                element={
                  <AuthOnlyGuard>
                    <HistoryPage />
                  </AuthOnlyGuard>
                }
              />
              <Route
                path="/reports"
                element={
                  <AuthOnlyGuard>
                    <ReportsPage />
                  </AuthOnlyGuard>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </NotificationProvider>
  );
}