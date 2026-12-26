import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Calculator,
  Briefcase,
  CalendarClock,
  Receipt,
  ShoppingBag,
  ArrowLeftRight,
  Building2,
  ShieldCheck,
  History,
  FileSpreadsheet,
  Repeat,
  LogOut,
  Menu,
  X,
  MessageSquare,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import GuestQuotaBanner from '../common/GuestQuotaBanner';
import TaxIntelLogo from '../common/TaxIntelLogo';


const ROLE_NAV = {
  individual: [
    { label: 'Dashboard', to: '/individual/dashboard', icon: LayoutDashboard },
    { label: 'Income Tax', to: '/individual/income-tax', icon: Calculator },
    { label: 'Freelancer 44ADA', to: '/individual/freelancer', icon: Briefcase },
    { label: 'Advance Tax', to: '/individual/advance-tax', icon: CalendarClock },
    { label: 'Ask a CA', to: '/find-ca', icon: MessageSquare },
    { label: 'History', to: '/history', icon: History },
    { label: 'Report', to: '/reports', icon: FileSpreadsheet },
  ],
  business: [
    { label: 'Dashboard', to: '/business/dashboard', icon: LayoutDashboard },
    { label: 'Sales Invoices', to: '/business/sales-invoices', icon: Receipt },
    { label: 'Purchase & 17(5)', to: '/business/purchase-invoices', icon: ShoppingBag },
    { label: 'ITC Set-Off', to: '/business/itc-engine', icon: ArrowLeftRight },
    { label: 'Sec 58 / 44AD Tax', to: '/business/income-tax', icon: Building2 },
    { label: 'Tax Calculator', to: '/business/tax-calculator', icon: Calculator },
    { label: 'Business Profile', to: '/business/profile', icon: Building2 },
    { label: 'Ask a CA', to: '/find-ca', icon: MessageSquare },
    { label: 'History', to: '/history', icon: History },
    { label: 'Report', to: '/reports', icon: FileSpreadsheet },
  ],
  ca: [
    { label: 'Review', to: '/ca/dashboard', icon: ShieldCheck },
    { label: 'Calculation', to: '/ca/calculators', icon: Calculator },
    { label: 'History', to: '/history', icon: History },
    { label: 'Report', to: '/reports', icon: FileSpreadsheet },
  ],
  guest: [
    { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
    { label: 'Income Tax Calc', to: '/calculator/income-tax', icon: Calculator },
    { label: 'Freelancer 44ADA', to: '/calculator/freelancer', icon: Briefcase },
    { label: 'Business Tax', to: '/calculator/business-tax', icon: Building2 },
    { label: 'GST & Excel', to: '/calculator/gst', icon: Receipt },
    { label: 'Advance Tax', to: '/calculator/advance-tax', icon: CalendarClock },
    { label: 'ITC Set-Off', to: '/calculator/itc-engine', icon: ArrowLeftRight },
  ],
};

export default function AppShell({ pageTitle, children }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, dbUser, signOutUser, logout, updateWorkspaceRole } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [switchingRole, setSwitchingRole] = useState(false);

  const activeRole = isAuthenticated ? dbUser?.role || 'individual' : 'guest';
  const navItems = ROLE_NAV[activeRole] || ROLE_NAV.individual;

  const handleQuickRoleSwitch = async (nextRole) => {
    if (!isAuthenticated || nextRole === activeRole || switchingRole) return;
    setSwitchingRole(true);
    try {
      await updateWorkspaceRole(nextRole);
      const dest =
        nextRole === 'business'
          ? '/business/dashboard'
          : nextRole === 'ca'
          ? '/ca/dashboard'
          : '/individual/dashboard';
      navigate(dest);
    } catch {
      navigate('/select-workspace');
    } finally {
      setSwitchingRole(false);
    }
  };

  const handleLogout = async (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (signingOut) return;
    setSigningOut(true);
    setMobileOpen(false);

    try {
      const signOutFn = typeof signOutUser === 'function' ? signOutUser : logout;
      if (typeof signOutFn === 'function') {
        await signOutFn();
      }
    } catch {
      // Proceed with local cleanup even if provider signOut fails
    } finally {
      try {
        localStorage.removeItem('taxintel_guest_runs');
        sessionStorage.clear();
      } catch {
        // Ignore storage restrictions
      }
      setSigningOut(false);
      navigate('/login', { replace: true });
    }
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2">
          <Link to="/" className="group">
            <TaxIntelLogo
              variant="compact"
              markSize={36}
              subtitle={activeRole === 'ca' ? 'CA PORTAL' : `${activeRole.toUpperCase()} SUITE`}
            />
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-cloud-muted hover:text-cloud"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition ${
                  isActive || (item.to === '/dashboard' && pathname === '/')
                    ? 'gloss-btn-primary text-graphite font-bold shadow-lg shadow-sunshine/25'
                    : 'text-cloud-muted hover:bg-white/[0.07] hover:text-cloud hover:translate-x-0.5'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {(isActive || (item.to === '/dashboard' && pathname === '/')) && (
                  <span className="w-1.5 h-1.5 rounded-full bg-graphite/70 shrink-0" />
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2 pt-4 border-t border-graphite-lighter">
        {isAuthenticated ? (
          <>
            <div className="px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-xs">
              <p className="font-semibold text-cloud truncate">{dbUser?.fullName || 'User'}</p>
              <p className="text-[11px] text-cloud-subtle truncate">{dbUser?.email || ''}</p>
            </div>

            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                navigate('/select-workspace');
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-cloud-muted hover:bg-graphite hover:text-sunshine transition"
            >
              <Repeat className="w-3.5 h-3.5" /> Switch Workspace
            </button>

            <button
              type="button"
              disabled={signingOut}
              onClick={handleLogout}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-red-300 hover:bg-red-500/10 transition disabled:opacity-50"
            >
              <LogOut className="w-3.5 h-3.5" /> {signingOut ? 'Signing Out...' : 'Sign Out'}
            </button>
          </>
        ) : (
          <Link
            to="/login"
            className="block w-full text-center py-2.5 rounded-xl bg-sunshine text-graphite text-xs font-bold hover:bg-sunshine-hover transition"
          >
            Sign In to Workspace
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen text-cloud flex relative">
      {/* Ambient AI Aurora Orbs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden -z-10">
        <div className="animate-aurora absolute -top-28 -left-24 w-[28rem] h-[28rem] rounded-full bg-sunshine/[0.08] blur-[110px]" />
        <div className="animate-aurora-delayed absolute top-1/4 -right-28 w-[26rem] h-[26rem] rounded-full bg-indigo-500/[0.09] blur-[110px]" />
        <div className="animate-aurora absolute -bottom-28 left-1/3 w-[28rem] h-[28rem] rounded-full bg-emerald-500/[0.065] blur-[110px]" />
      </div>

      {/* Desktop Sidebar (sticky so nav & controls stay visible while scrolling) */}
      <aside className="hidden lg:block w-64 shrink-0 gloss-chrome border-r lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] gloss-chrome border-r z-10">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 px-4 sm:px-6 border-b gloss-chrome flex items-center justify-between gap-3 sticky top-0 z-20 relative">
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-sunshine/45 to-transparent" />
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl gloss-btn-secondary text-cloud-muted hover:text-cloud"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h1 className="text-sm sm:text-base font-bold text-cloud truncate">
              {pageTitle || 'TaxIntel'}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full ai-status-pill text-[10px] font-mono uppercase text-cloud tracking-wider">
              <span className="ai-pulse-dot" />
              FY 2026–27 LIVE
            </span>
            {isAuthenticated ? (
              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Quick Switch Workspace"
                  value={activeRole}
                  disabled={switchingRole}
                  onChange={(e) => handleQuickRoleSwitch(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl gloss-input text-[11px] font-mono uppercase text-sunshine font-semibold cursor-pointer disabled:opacity-60"
                >
                  <option value="individual" className="bg-graphite text-cloud">Individual</option>
                  <option value="business" className="bg-graphite text-cloud">Business</option>
                  <option value="ca" className="bg-graphite text-cloud">CA Portal</option>
                </select>
                <button
                  type="button"
                  onClick={() => navigate('/select-workspace')}
                  title="All Workspaces"
                  className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl gloss-btn-secondary text-[11px] font-semibold text-cloud-muted hover:text-sunshine"
                >
                  <Repeat className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Switch</span>
                </button>
              </div>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3 py-1.5 rounded-xl gloss-btn-secondary text-[11px] font-semibold text-cloud hover:text-sunshine"
                >
                  Sign In
                </Link>
                <span className="hidden sm:inline-block text-[11px] font-mono uppercase px-3 py-1 rounded-full gloss-card-gold text-sunshine font-semibold tracking-wider">
                  {activeRole}
                </span>
              </>
            )}
          </div>
        </header>

        <main key={pathname} className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto page-fade-in">
          <GuestQuotaBanner />
          {children}
        </main>
      </div>
    </div>
  );
}