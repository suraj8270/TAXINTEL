import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Receipt,
  ShoppingBag,
  ArrowLeftRight,
  Calculator,
  Building2,
  ArrowRight,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import AppShell from '../../components/layout/AppShell';
import { paiseToINR } from '../../utils/formatCurrency';

export default function BusinessDashboardPage() {
  const { dbUser } = useAuth();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadDashboard = async () => {
      setLoading(true);
      try {
        const { data } = await api.get('/business/dashboard');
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
    <AppShell pageTitle="Business Owner & GST Ledger Workspace">
      <div className="space-y-6">
        <div className="rounded-2xl gloss-card-gold p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-[11px] font-mono uppercase text-sunshine">
              MSME &amp; GST LEDGER WORKSPACE
            </span>
            <h2 className="text-xl font-bold text-cloud mt-1">
              {summary?.businessProfile?.legalName || dbUser?.fullName || 'Business Entity'}
            </h2>
            <p className="text-xs text-cloud-muted mt-1">
              {summary?.businessProfile?.gstin
                ? `GSTIN: ${summary.businessProfile.gstin}`
                : 'Configure your entity GSTIN and registration details in Business Profile.'}
            </p>
          </div>

          <Link
            to="/business/profile"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-graphite border border-graphite-lighter text-xs font-semibold text-cloud hover:border-sunshine/50 transition"
          >
            <Building2 className="w-3.5 h-3.5 text-sunshine" /> Entity Profile
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="p-4 rounded-2xl gloss-card">
            <span className="text-[10px] uppercase text-cloud-subtle">Total Output GST</span>
            <p className="text-xl font-bold font-mono text-cloud mt-1">
              {loading ? '...' : paiseToINR(summary?.totalOutputGstPaise ?? 0)}
            </p>
          </div>
          <div className="p-4 rounded-2xl gloss-card border-emerald-500/30">
            <span className="text-[10px] uppercase text-emerald-400">Eligible ITC Pool</span>
            <p className="text-xl font-bold font-mono text-emerald-300 mt-1">
              {loading ? '...' : paiseToINR(summary?.eligibleItcPaise ?? 0)}
            </p>
          </div>
          <div className="p-4 rounded-2xl gloss-card border-red-500/30">
            <span className="text-[10px] uppercase text-red-400">Blocked ITC Vouchers</span>
            <p className="text-xl font-bold font-mono text-red-300 mt-1">
              {loading ? '...' : summary?.blockedItcCount ?? 0}
            </p>
          </div>
          <div className="p-4 rounded-2xl gloss-card-gold">
            <span className="text-[10px] uppercase text-sunshine">Estimated Net GST</span>
            <p className="text-xl font-bold font-mono text-sunshine mt-1">
              {loading ? '...' : paiseToINR(summary?.estimatedNetGstPaise ?? 0)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link
            to="/business/sales-invoices"
            className="rounded-2xl gloss-card p-5 flex flex-col justify-between hover:-translate-y-0.5"
          >
            <div>
              <Receipt className="w-5 h-5 text-sunshine mb-3" />
              <h3 className="text-sm font-bold text-cloud">Sales Invoices</h3>
              <p className="text-xs text-cloud-muted mt-1">
                CGST/SGST vs. IGST outward billing ledger.
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-sunshine">
              Manage Sales <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          <Link
            to="/business/purchase-invoices"
            className="rounded-2xl gloss-card p-5 flex flex-col justify-between hover:-translate-y-0.5"
          >
            <div>
              <ShoppingBag className="w-5 h-5 text-sunshine mb-3" />
              <h3 className="text-sm font-bold text-cloud">Purchase &amp; 17(5)</h3>
              <p className="text-xs text-cloud-muted mt-1">
                Inward vouchers &amp; blocked credit tagging.
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-sunshine">
              Manage Purchases <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          <Link
            to="/business/itc-engine"
            className="rounded-2xl gloss-card p-5 flex flex-col justify-between hover:-translate-y-0.5"
          >
            <div>
              <ArrowLeftRight className="w-5 h-5 text-sunshine mb-3" />
              <h3 className="text-sm font-bold text-cloud">ITC Set-Off Engine</h3>
              <p className="text-xs text-cloud-muted mt-1">
                Cross-utilization &amp; net cash GST liability.
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-sunshine">
              Open Set-Off <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          <Link
            to="/business/income-tax"
            className="rounded-2xl gloss-card p-5 flex flex-col justify-between hover:-translate-y-0.5"
          >
            <div>
              <Calculator className="w-5 h-5 text-sunshine mb-3" />
              <h3 className="text-sm font-bold text-cloud">Sec 58 / 44AD Tax</h3>
              <p className="text-xs text-cloud-muted mt-1">
                6% digital &amp; 8% cash presumptive profit.
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-sunshine">
              Open Calculator <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        </div>
      </div>
    </AppShell>
  );
}