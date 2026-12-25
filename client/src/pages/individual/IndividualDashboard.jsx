import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { IndianRupee, Calculator, Briefcase, CalendarClock, ArrowUpRight } from 'lucide-react';
import api from '../../services/api';
import { useNotification } from '../../context/NotificationContext';
import AppShell from '../../components/layout/AppShell';
import StatCard from '../../components/common/StatCard';
import { paiseToINR } from '../../utils/formatCurrency';

export default function IndividualDashboard() {
  const navigate = useNavigate();
  const { showToast } = useNotification();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadDashboard = async () => {
      setLoading(true);
      try {
        const { data } = await api.get('/individual/dashboard');
        setSummary(data.summary);
      } catch (err) {
        showToast({
          type: 'error',
          title: 'Dashboard Load Error',
          message: err.response?.data?.message || 'Unable to load individual summary.',
        });
      } finally {
        setLoading(false);
      }
    };
    loadDashboard();
  }, []);

  return (
    <AppShell pageTitle="Individual Taxpayer Dashboard">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard
          label="Latest Gross Income"
          value={loading ? '...' : paiseToINR(summary?.latestGrossIncomePaise || 0)}
          subtext={summary?.latestTaxYear ? `Tax Year ${summary.latestTaxYear}` : 'No saved run yet'}
          icon={IndianRupee}
          highlight
        />
        <StatCard
          label="Recommended Regime"
          value={loading ? '...' : (summary?.recommendedRegime || 'NEW').toUpperCase()}
          subtext="Lowest net tax liability"
          icon={Calculator}
        />
        <StatCard
          label="Est. Annual Tax"
          value={loading ? '...' : paiseToINR(summary?.recommendedTaxPaise || 0)}
          subtext="After rebate & cess"
          icon={Briefcase}
        />
        <StatCard
          label="Saved Computations"
          value={loading ? '...' : summary?.savedCalculationsCount ?? 0}
          subtext="Synced to cloud history"
          icon={CalendarClock}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="rounded-2xl bg-graphite-light border border-graphite-lighter p-6 flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-mono uppercase text-sunshine">SALARY &amp; SLABS</span>
            <h3 className="text-base font-bold text-cloud mt-1">Income Tax Calculator</h3>
            <p className="text-xs text-cloud-muted mt-1.5">
              Compare Old vs. New Regime across FY 2024–25, FY 2025–26, and TY 2026–27.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/individual/income-tax')}
            className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-sunshine hover:underline"
          >
            Open Calculator <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-2xl bg-graphite-light border border-graphite-lighter p-6 flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-mono uppercase text-sunshine">SECTION 44ADA</span>
            <h3 className="text-base font-bold text-cloud mt-1">Freelancer Presumptive Tax</h3>
            <p className="text-xs text-cloud-muted mt-1.5">
              Evaluate 50% presumptive receipts up to ₹50L / ₹75L and compare against actual books.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/individual/freelancer')}
            className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-sunshine hover:underline"
          >
            Open 44ADA Engine <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-2xl bg-graphite-light border border-graphite-lighter p-6 flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-mono uppercase text-sunshine">SEC 208 / 234B / 234C</span>
            <h3 className="text-base font-bold text-cloud mt-1">Advance Tax Schedule</h3>
            <p className="text-xs text-cloud-muted mt-1.5">
              Track quarterly 15% / 45% / 75% / 100% installments and estimate interest shortfalls.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/individual/advance-tax')}
            className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-sunshine hover:underline"
          >
            Open Advance Tax <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </AppShell>
  );
}