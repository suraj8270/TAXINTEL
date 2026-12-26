import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Receipt,
  ShoppingBag,
  ArrowLeftRight,
  Calculator,
  Building2,
  ArrowRight,
  FileSpreadsheet,
  CalendarClock,
  Scale,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import AppShell from '../../components/layout/AppShell';
import { paiseToINR } from '../../utils/formatCurrency';
import { exportInvoicesToExcel } from '../../utils/invoiceExcel';

export default function BusinessDashboardPage() {
  const { dbUser } = useAuth();
  const { showToast } = useNotification();
  const [summary, setSummary] = useState(null);
  const [salesInvoices, setSalesInvoices] = useState([]);
  const [purchaseInvoices, setPurchaseInvoices] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadDashboard = async () => {
      setLoading(true);
      try {
        const [dashRes, salesRes, purRes] = await Promise.all([
          api.get('/business/dashboard'),
          api.get('/business/sales-invoices').catch(() => ({ data: { invoices: [] } })),
          api.get('/business/purchase-invoices').catch(() => ({ data: { invoices: [] } })),
        ]);
        setSummary(dashRes.data.summary || null);
        setSalesInvoices(salesRes.data?.invoices || []);
        setPurchaseInvoices(purRes.data?.invoices || []);
      } catch {
        setSummary(null);
      } finally {
        setLoading(false);
      }
    };
    loadDashboard();
  }, []);

  const handleExportWorkbook = () => {
    exportInvoicesToExcel({
      salesInvoices,
      purchaseInvoices,
      fileName: `TaxIntel-Business-GST-Register-${new Date().toISOString().slice(0, 10)}.xls`,
    });
    showToast({
      type: 'success',
      title: 'GST Excel Exported',
      message: `${salesInvoices.length} sales & ${purchaseInvoices.length} purchase vouchers sorted by number.`,
    });
  };

  const totalSalesTurnoverPaise = salesInvoices.reduce((s, x) => s + (x.taxableValuePaise || 0), 0);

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
              {' • '}
              Taxable Sales Turnover:{' '}
              <strong className="text-sunshine font-mono">
                {paiseToINR(totalSalesTurnoverPaise)}
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportWorkbook}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl gloss-btn-primary text-xs"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" /> Export GST Excel
            </button>
            <Link
              to="/business/profile"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl gloss-btn-secondary text-xs font-semibold text-cloud"
            >
              <Building2 className="w-3.5 h-3.5 text-sunshine" /> Entity Profile
            </Link>
          </div>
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
            <span className="text-[10px] uppercase text-sunshine">Net Cash GST (Rule 88A)</span>
            <p className="text-xl font-bold font-mono text-sunshine mt-1">
              {loading ? '...' : paiseToINR(summary?.estimatedNetGstPaise ?? 0)}
            </p>
          </div>
        </div>

        {/* Business Compliance Due Dates Strip */}
        <div className="rounded-2xl gloss-card p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2 font-bold text-sunshine">
            <CalendarClock className="w-4 h-4" />
            <span>Monthly GST &amp; Tax Due Dates</span>
          </div>
          <div className="flex flex-wrap gap-3 font-mono text-[11px]">
            <span className="px-2.5 py-1 rounded-lg bg-black/30 border border-white/10 text-cloud">
              GSTR-1: <strong className="text-sunshine">11th</strong>
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-black/30 border border-white/10 text-cloud">
              GSTR-2B Match: <strong className="text-sunshine">14th</strong>
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-black/30 border border-white/10 text-cloud">
              GSTR-3B &amp; Payment: <strong className="text-sunshine">20th</strong>
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-black/30 border border-white/10 text-cloud">
              TDS Deposit: <strong className="text-sunshine">7th</strong>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Link
            to="/business/sales-invoices"
            className="rounded-2xl gloss-card p-5 flex flex-col justify-between hover:-translate-y-0.5"
          >
            <div>
              <Receipt className="w-5 h-5 text-sunshine mb-3" />
              <h3 className="text-sm font-bold text-cloud">Sales Invoices &amp; PDF Scan</h3>
              <p className="text-xs text-cloud-muted mt-1">
                12-point PDF verification &amp; Excel register sorted by invoice number ({salesInvoices.length} saved).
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
              <h3 className="text-sm font-bold text-cloud">Purchase &amp; Sec 17(5)</h3>
              <p className="text-xs text-cloud-muted mt-1">
                Inward vouchers &amp; blocked credit tagging ({purchaseInvoices.length} saved).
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
              <h3 className="text-sm font-bold text-cloud">ITC Set-Off Engine (Rule 88A)</h3>
              <p className="text-xs text-cloud-muted mt-1">
                Cross-utilization &amp; net cash GST liability using saved invoices.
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
                6% digital &amp; 8% cash presumptive profit vs. regular books.
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-sunshine">
              Open 44AD Calc <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          <Link
            to="/business/tax-calculator"
            className="rounded-2xl gloss-card-gold p-5 flex flex-col justify-between hover:-translate-y-0.5"
          >
            <div>
              <Scale className="w-5 h-5 text-sunshine mb-3" />
              <h3 className="text-sm font-bold text-cloud">5-Head Tax Calc &amp; Comparer</h3>
              <p className="text-xs text-cloud-muted mt-1">
                Complete Tax Calculator &amp; Old vs. New Regime Comparer with custom deductions.
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-sunshine">
              Open Calculator <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          <Link
            to="/reports"
            className="rounded-2xl gloss-card p-5 flex flex-col justify-between hover:-translate-y-0.5"
          >
            <div>
              <FileSpreadsheet className="w-5 h-5 text-sunshine mb-3" />
              <h3 className="text-sm font-bold text-cloud">Consolidated GST Reports</h3>
              <p className="text-xs text-cloud-muted mt-1">
                Download multi-sheet Excel workbooks, CSV audit logs, or print statements.
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-sunshine">
              Open Reports <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
