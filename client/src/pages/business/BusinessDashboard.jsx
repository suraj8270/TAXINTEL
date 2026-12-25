import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Receipt, ShoppingBag, ArrowLeftRight, Building2, ArrowUpRight } from 'lucide-react';
import api from '../../services/api';
import { useNotification } from '../../context/NotificationContext';
import AppShell from '../../components/layout/AppShell';
import StatCard from '../../components/common/StatCard';
import { paiseToINR } from '../../utils/formatCurrency';

export default function BusinessDashboard() {
  const navigate = useNavigate();
  const { showToast } = useNotification();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadSummary = async () => {
      setLoading(true);
      try {
        const { data } = await api.get('/business/dashboard');
        setSummary(data.summary);
      } catch (err) {
        showToast({
          type: 'error',
          title: 'Business Dashboard Error',
          message: err.response?.data?.message || 'Unable to load business summary.',
        });
      } finally {
        setLoading(false);
      }
    };
    loadSummary();
  }, []);

  return (
    <AppShell pageTitle="Business & GST Ledger Dashboard">
      {summary?.businessProfile && (
        <div className="mb-6 rounded-2xl bg-graphite-light border border-graphite-lighter p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <span className="font-bold text-cloud">{summary.businessProfile.legalName}</span>
            <span className="ml-3 font-mono text-cloud-muted">
              GSTIN: {summary.businessProfile.gstin || 'Pending / Unregistered'}
            </span>
          </div>
          <span className="font-mono uppercase text-[10px] px-2.5 py-1 rounded bg-sunshine-soft text-sunshine font-semibold">
            {summary.businessProfile.registrationType} • State {summary.businessProfile.stateCode}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard
          label="Total Output GST"
          value={loading ? '...' : paiseToINR(summary?.totalOutputGstPaise || 0)}
          subtext="CGST + SGST + IGST on sales"
          icon={Receipt}
          highlight
        />
        <StatCard
          label="Eligible Input ITC"
          value={loading ? '...' : paiseToINR(summary?.eligibleItcPaise || 0)}
          subtext={`${summary?.blockedItcCount || 0} Sec 17(5) blocked items`}
          icon={ShoppingBag}
        />
        <StatCard
          label="Est. Net GST Payable"
          value={loading ? '...' : paiseToINR(summary?.estimatedNetGstPaise || 0)}
          subtext="After statutory ITC offset"
          icon={ArrowLeftRight}
        />
        <StatCard
          label="Pending CA Review"
          value={loading ? '...' : summary?.pendingReviewsCount ?? 0}
          subtext="Sales & purchase vouchers"
          icon={Building2}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="rounded-2xl bg-graphite-light border border-graphite-lighter p-6 flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-mono uppercase text-sunshine">SECTION 58 / 44AD</span>
            <h3 className="text-base font-bold text-cloud mt-1">MSME Business Income Tax</h3>
            <p className="text-xs text-cloud-muted mt-1.5">
              Compute 6% digital / 8% cash presumptive profit up to ₹2 Cr / ₹3 Cr and compare tax regimes.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/business/income-tax')}
            className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-sunshine hover:underline"
          >
            Open Business Tax <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-2xl bg-graphite-light border border-graphite-lighter p-6 flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-mono uppercase text-sunshine">OUTWARD SUPPLIES</span>
            <h3 className="text-base font-bold text-cloud mt-1">Sales Invoices &amp; GST</h3>
            <p className="text-xs text-cloud-muted mt-1.5">
              Record intra-state CGST/SGST or inter-state/SEZ IGST invoices with GSTIN checksum validation.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/business/sales')}
            className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-sunshine hover:underline"
          >
            Manage Sales Invoices <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-2xl bg-graphite-light border border-graphite-lighter p-6 flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-mono uppercase text-sunshine">ITC LEDGER</span>
            <h3 className="text-base font-bold text-cloud mt-1">Purchases &amp; ITC Set-Off</h3>
            <p className="text-xs text-cloud-muted mt-1.5">
              Filter Section 17(5) blocked credits and compute IGST/CGST/SGST set-off liability.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/business/itc-engine')}
            className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-sunshine hover:underline"
          >
            Open ITC Engine <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </AppShell>
  );
}