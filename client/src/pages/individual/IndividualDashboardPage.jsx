import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calculator, Briefcase, CalendarClock, ArrowRight, History } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import AppShell from '../../components/layout/AppShell';
import { paiseToINR } from '../../utils/formatCurrency';

export default function IndividualDashboardPage() {
  const { dbUser } = useAuth();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadDashboard = async () => {
      setLoading(true);
      try {
        const { data } = await api.get('/individual/dashboard');
        setSummary(data.summary || null);
      } catch {
        setSummary(null);
      } finally {
        setLoading(false);
      }
    };
    loadDashboard();
  }, []);

  return (
    <AppShell pageTitle="Individual Taxpayer & Freelancer Workspace">
      <div className="space-y-6">
        <div className="rounded-2xl gloss-card-gold p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-mono uppercase text-sunshine">
              INDIVIDUAL &amp; 44ADA WORKSPACE
            </span>
            <h2 className="text-xl font-bold text-cloud mt-1">
              Welcome back, {dbUser?.fullName || 'Taxpayer'}
            </h2>
            <p className="text-xs text-cloud-muted mt-1">
              Compare Old vs. New Regime slabs, simulate Section 44ADA presumptive income, and
              schedule Advance Tax installments.
            </p>
          </div>

          <Link
            to="/history"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl gloss-btn-secondary text-xs font-semibold text-cloud"
          >
            <History className="w-3.5 h-3.5 text-sunshine" /> View Audit History
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="p-4 rounded-2xl gloss-card">
            <span className="text-[10px] uppercase text-cloud-subtle">Active Financial Year</span>
            <p className="text-xl font-bold font-mono text-cloud mt-1">
              {loading ? '...' : `FY ${summary?.latestTaxYear || '2026-27'}`}
            </p>
          </div>
          <div className="p-4 rounded-2xl gloss-card">
            <span className="text-[10px] uppercase text-cloud-subtle">Latest Gross Income</span>
            <p className="text-xl font-bold font-mono text-cloud mt-1">
              {loading ? '...' : paiseToINR(summary?.latestGrossIncomePaise ?? 0)}
            </p>
          </div>
          <div className="p-4 rounded-2xl gloss-card-gold">
            <span className="text-[10px] uppercase text-sunshine">Latest Computed Tax</span>
            <p className="text-xl font-bold font-mono text-sunshine mt-1">
              {loading ? '...' : paiseToINR(summary?.recommendedTaxPaise ?? 0)}
            </p>
          </div>
          <div className="p-4 rounded-2xl gloss-card">
            <span className="text-[10px] uppercase text-cloud-subtle">Saved Simulations</span>
            <p className="text-xl font-bold font-mono text-cloud mt-1">
              {loading ? '...' : summary?.savedCalculationsCount ?? 0}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Link
            to="/individual/income-tax"
            className="rounded-2xl gloss-card hover:-translate-y-0.5 p-5 flex flex-col justify-between"
          >
            <div>
              <Calculator className="w-5 h-5 text-sunshine mb-3" />
              <h3 className="text-sm font-bold text-cloud">Income Tax Simulator</h3>
              <p className="text-xs text-cloud-muted mt-1">
                Salary, other income, 80C/80D/NPS deductions &amp; Old vs. New regime comparison.
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-sunshine">
              Open Calculator <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          <Link
            to="/individual/freelancer"
            className="rounded-2xl gloss-card hover:-translate-y-0.5 p-5 flex flex-col justify-between"
          >
            <div>
              <Briefcase className="w-5 h-5 text-sunshine mb-3" />
              <h3 className="text-sm font-bold text-cloud">Freelancer Presumptive (44ADA)</h3>
              <p className="text-xs text-cloud-muted mt-1">
                Evaluate 50% presumptive receipts against actual expense books and eligibility caps.
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-sunshine">
              Open 44ADA Tool <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          <Link
            to="/individual/advance-tax"
            className="rounded-2xl gloss-card hover:-translate-y-0.5 p-5 flex flex-col justify-between"
          >
            <div>
              <CalendarClock className="w-5 h-5 text-sunshine mb-3" />
              <h3 className="text-sm font-bold text-cloud">Advance Tax &amp; 234B/234C</h3>
              <p className="text-xs text-cloud-muted mt-1">
                Quarterly 15% / 45% / 75% / 100% installment schedule and shortfall interest.
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-sunshine">
              Open Schedule <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        </div>
      </div>
    </AppShell>
  );
}