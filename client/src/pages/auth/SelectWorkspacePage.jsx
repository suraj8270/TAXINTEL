import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Building2, ShieldCheck, ArrowRight, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import TaxIntelLogo from '../../components/common/TaxIntelLogo';

const WORKSPACES = [
  {
    role: 'individual',
    title: 'Individual & Freelancer',
    description:
      'Old vs. New tax regime comparison, Section 44ADA presumptive income & Advance Tax 234B/234C.',
    route: '/individual/dashboard',
    icon: User,
  },
  {
    role: 'business',
    title: 'Business & GST Ledger',
    description:
      'Sales/Purchase GST invoices, Section 17(5) blocked ITC checks, set-off ledger & Sec 58 / 44AD tax.',
    route: '/business/dashboard',
    icon: Building2,
  },
  {
    role: 'ca',
    title: 'Chartered Accountant (CA)',
    description:
      'Multi-client review queue, statutory tax/GST calculators, audit history & CSV/Print reports.',
    route: '/ca/dashboard',
    icon: ShieldCheck,
  },
];

export default function SelectWorkspacePage() {
  const navigate = useNavigate();
  const { dbUser, canAccessCa, selectRole, updateWorkspaceRole, signOutUser } = useAuth();
  const { showToast } = useNotification();
  const [selectingRole, setSelectingRole] = useState('');

  const visibleWorkspaces = canAccessCa
    ? WORKSPACES
    : WORKSPACES.filter((ws) => ws.role !== 'ca');

  const handleSelect = async (workspace) => {
    if (selectingRole) return;
    setSelectingRole(workspace.role);
    try {
      const switchFn = typeof selectRole === 'function' ? selectRole : updateWorkspaceRole;
      await switchFn(workspace.role);
      showToast({
        type: 'success',
        title: 'Workspace Switched',
        message: `Entering ${workspace.title} workspace.`,
      });
      navigate(workspace.route, { replace: true });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Switch Failed',
        message: err?.message || 'Unable to switch workspace.',
      });
    } finally {
      setSelectingRole('');
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen text-cloud flex flex-col justify-between p-6">
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <TaxIntelLogo variant="compact" markSize={36} subtitle="WORKSPACE HUB" />

        <button
          type="button"
          onClick={handleSignOut}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-graphite-light border border-graphite-lighter text-xs font-semibold text-cloud-muted hover:text-red-300 transition"
        >
          <LogOut className="w-3.5 h-3.5" /> Sign Out
        </button>
      </div>

      <div className="max-w-5xl w-full mx-auto my-10 space-y-6">
        <div>
          <span className="text-[11px] font-mono uppercase text-sunshine">
            WORKSPACE SELECTION
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-cloud mt-1">
            Choose your workspace, {dbUser?.fullName || 'Taxpayer'}
          </h1>
          <p className="text-xs sm:text-sm text-cloud-muted mt-1">
            {canAccessCa
              ? 'CA accounts can switch freely across Individual, Business, and CA workspaces.'
              : 'You can switch freely between Individual and Business workspaces anytime.'}
          </p>
        </div>

        <div className={`grid grid-cols-1 ${visibleWorkspaces.length === 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'} gap-5`}>
          {visibleWorkspaces.map((ws) => {
            const Icon = ws.icon;
            const isCurrent = dbUser?.role === ws.role;
            const isBusy = selectingRole === ws.role;

            return (
              <button
                key={ws.role}
                type="button"
                disabled={Boolean(selectingRole)}
                onClick={() => handleSelect(ws)}
                className={`text-left rounded-2xl p-6 flex flex-col justify-between hover:-translate-y-0.5 ${
                  isCurrent ? 'gloss-card-gold' : 'gloss-card'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-10 h-10 rounded-xl bg-graphite border border-graphite-lighter flex items-center justify-center text-sunshine">
                      <Icon className="w-5 h-5" />
                    </div>
                    {isCurrent && (
                      <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-sunshine/15 text-sunshine">
                        Active
                      </span>
                    )}
                  </div>
                  <h2 className="text-base font-bold text-cloud">{ws.title}</h2>
                  <p className="text-xs text-cloud-muted mt-1.5 leading-relaxed">
                    {ws.description}
                  </p>
                </div>

                <span className="mt-6 inline-flex items-center gap-1.5 text-xs font-bold text-sunshine">
                  {isBusy ? 'Entering...' : 'Enter Workspace'}
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="max-w-5xl w-full mx-auto text-[11px] font-mono text-cloud-subtle">
        FY 2026–27 (AY 2027–28) • FY 2025–26 • FY 2024–25
      </div>
    </div>
  );
}