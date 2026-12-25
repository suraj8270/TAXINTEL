import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Calculator,
  Briefcase,
  Receipt,
  FileSpreadsheet,
  ArrowLeftRight,
  Building2,
  Users,
  UserPlus,
  History,
  FileDown,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const ROLE_NAV_ITEMS = {
  individual: [
    { label: 'Dashboard', to: '/individual/dashboard', icon: LayoutDashboard },
    { label: 'Income Tax Calculator', to: '/individual/income-tax', icon: Calculator },
    { label: 'Freelancer Tax (44ADA)', to: '/individual/freelancer', icon: Briefcase },
    { label: 'CA Invite Code', to: '/individual/ca-invite', icon: UserPlus },
    { label: 'Calculation History', to: '/history', icon: History },
    { label: 'Reports (PDF / Excel)', to: '/reports', icon: FileDown },
  ],
  business: [
    { label: 'Business Dashboard', to: '/business/dashboard', icon: LayoutDashboard },
    { label: 'Sales Invoices (GST)', to: '/business/sales', icon: Receipt },
    { label: 'Purchase & ITC', to: '/business/purchases', icon: FileSpreadsheet },
    { label: 'ITC Offset Engine', to: '/business/itc-engine', icon: ArrowLeftRight },
    { label: 'Presumptive Tax (44AD)', to: '/business/presumptive', icon: Building2 },
    { label: 'CA Invite Code', to: '/business/ca-invite', icon: UserPlus },
    { label: 'Calculation History', to: '/history', icon: History },
    { label: 'Reports (PDF / Excel)', to: '/reports', icon: FileDown },
  ],
  ca: [
    { label: 'CA Workspace', to: '/ca/dashboard', icon: LayoutDashboard },
    { label: 'Client Directory', to: '/ca/clients', icon: Users },
    { label: 'Redeem Invite Code', to: '/ca/redeem', icon: UserPlus },
    { label: 'Audit & History', to: '/history', icon: History },
    { label: 'Client Reports', to: '/reports', icon: FileDown },
  ],
};

export default function CollapsibleSidebar({
  collapsed,
  setCollapsed,
  mobileOpen,
  setMobileOpen,
}) {
  const { dbUser } = useAuth();
  const navItems = ROLE_NAV_ITEMS[dbUser?.role] || ROLE_NAV_ITEMS.individual;

  const renderLinks = (isMobile = false) => (
    <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={() => isMobile && setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? 'bg-sunshine text-graphite font-semibold shadow-md shadow-sunshine/15'
                  : 'text-cloud-muted hover:text-cloud hover:bg-graphite-light'
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col bg-graphite-dark border-r border-graphite-lighter transition-all duration-300 shrink-0 ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-graphite-lighter">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-9 h-9 rounded-xl bg-sunshine text-graphite font-extrabold flex items-center justify-center text-base shrink-0">
              TI
            </div>
            {!collapsed && (
              <div className="truncate">
                <span className="font-bold text-base tracking-tight text-cloud block">
                  TaxIntel
                </span>
                <span className="text-[10px] font-mono uppercase text-sunshine">
                  TY 2026–27
                </span>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            className="p-1.5 rounded-lg text-cloud-subtle hover:text-cloud hover:bg-graphite-light"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {renderLinks(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-graphite-dark border-r border-graphite-lighter flex flex-col h-full">
            <div className="h-16 px-4 flex items-center justify-between border-b border-graphite-lighter">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-sunshine text-graphite font-extrabold flex items-center justify-center">
                  TI
                </div>
                <span className="font-bold text-base text-cloud">TaxIntel</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-lg text-cloud-subtle hover:text-cloud"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderLinks(true)}
          </aside>
        </div>
      )}
    </>
  );
}