import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Calculator,
  FileSpreadsheet,
  History,
  ArrowRight,
} from 'lucide-react';
import api from '../../services/api';
import { useNotification } from '../../context/NotificationContext';
import AppShell from '../../components/layout/AppShell';
import { paiseToINR } from '../../utils/formatCurrency';

export default function CaDashboardPage() {
  const { showToast } = useNotification();
  const [queue, setQueue] = useState([]);
  const [reportSummary, setReportSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState('');

  const loadWorkspaceData = async () => {
    setLoading(true);
    try {
      const [queueRes, reportRes] = await Promise.all([
        api.get('/ca/queue'),
        api.get('/reports/summary').catch(() => ({ data: null })),
      ]);
      setQueue(queueRes.data?.items || queueRes.data?.queue || []);
      setReportSummary(
        reportRes.data?.report || reportRes.data?.summary || reportRes.data || null
      );
    } catch (err) {
      showToast({
        type: 'error',
        title: 'CA Workspace Error',
        message: err.response?.data?.message || 'Unable to load CA workspace data.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWorkspaceData();
  }, []);

  const handleDecision = async (item, status) => {
    const id = item._id || item.id;
    setActingId(id);
    try {
      await api.post('/ca/review', {
        targetId: id,
        itemType: item.itemType || 'calculation',
        status,
        remarks:
          status === 'approved'
            ? 'Verified and approved by Chartered Accountant.'
            : 'Flagged for revision or supporting documentation.',
      });
      showToast({
        type: 'success',
        title: `Review ${status === 'approved' ? 'Approved' : 'Rejected'}`,
        message: `Updated status for ${item.referenceLabel || item.title || id}.`,
      });
      await loadWorkspaceData();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Review Action Failed',
        message: err.response?.data?.message || 'Could not record review decision.',
      });
    } finally {
      setActingId('');
    }
  };

  return (
    <AppShell pageTitle="Chartered Accountant (CA) Workspace">
      <div className="space-y-6">
        {/* Top CA Navigation Actions: Review, Calculation, History, Report */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <a
            href="#ca-review-queue"
            className="rounded-2xl bg-graphite-light border border-sunshine/40 hover:border-sunshine p-4 transition flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <ShieldCheck className="w-5 h-5 text-sunshine" />
              <span className="text-[11px] font-mono text-sunshine">{queue.length} items</span>
            </div>
            <div className="mt-3">
              <h3 className="text-sm font-bold text-cloud">Client Review Queue</h3>
              <p className="text-xs text-cloud-muted mt-0.5">
                Approve or reject submitted computations.
              </p>
            </div>
          </a>

          <Link
            to="/calculator/income-tax"
            className="rounded-2xl bg-graphite-light border border-graphite-lighter hover:border-sunshine/60 p-4 transition flex flex-col justify-between"
          >
            <Calculator className="w-5 h-5 text-sunshine" />
            <div className="mt-3">
              <h3 className="text-sm font-bold text-cloud">Tax Calculation</h3>
              <p className="text-xs text-cloud-muted mt-0.5">
                Run Income Tax, 44ADA, 44AD &amp; GST checks.
              </p>
            </div>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-sunshine">
              Open Calculator <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          <Link
            to="/history"
            className="rounded-2xl bg-graphite-light border border-graphite-lighter hover:border-sunshine/60 p-4 transition flex flex-col justify-between"
          >
            <History className="w-5 h-5 text-sunshine" />
            <div className="mt-3">
              <h3 className="text-sm font-bold text-cloud">Audit History</h3>
              <p className="text-xs text-cloud-muted mt-0.5">
                Inspect saved tax calculation logs.
              </p>
            </div>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-sunshine">
              View History <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          <Link
            to="/reports"
            className="rounded-2xl bg-graphite-light border border-graphite-lighter hover:border-sunshine/60 p-4 transition flex flex-col justify-between"
          >
            <FileSpreadsheet className="w-5 h-5 text-sunshine" />
            <div className="mt-3">
              <h3 className="text-sm font-bold text-cloud">Audit Report</h3>
              <p className="text-xs text-cloud-muted mt-0.5">
                Export CSV or print consolidated summary.
              </p>
            </div>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-sunshine">
              Open Reports <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        </div>

        {/* Report Snapshot Strip */}
        <div className="rounded-2xl bg-graphite-light border border-graphite-lighter p-5 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-6">
            <div>
              <span className="text-[10px] uppercase text-cloud-subtle block">
                Total Computations
              </span>
              <span className="text-base font-bold font-mono text-cloud">
                {reportSummary?.totalCalculations ?? queue.length}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase text-cloud-subtle block">
                Net GST Payable
              </span>
              <span className="text-base font-bold font-mono text-sunshine">
                {paiseToINR(reportSummary?.netGstPayablePaise ?? 0)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/calculator/income-tax"
              className="px-3 py-1.5 rounded-xl bg-sunshine text-graphite font-bold hover:bg-sunshine-hover transition"
            >
              + New Calculation
            </Link>
            <Link
              to="/reports"
              className="px-3 py-1.5 rounded-xl bg-graphite border border-graphite-lighter font-semibold text-cloud hover:border-sunshine/50 transition"
            >
              Full Report &amp; CSV
            </Link>
          </div>
        </div>

        {/* Review Queue Section */}
        <div
          id="ca-review-queue"
          className="rounded-2xl gloss-card p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-sunshine" />
              <div>
                <h2 className="text-base font-bold text-cloud">
                  Client Computations &amp; Vouchers Review
                </h2>
                <p className="text-xs text-cloud-muted">
                  Review taxpayer filings, verify statutory assumptions, and sign off.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={loadWorkspaceData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-xs font-medium text-cloud-muted hover:text-cloud transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh Queue
            </button>
          </div>

          {loading ? (
            <p className="text-xs text-cloud-muted font-mono py-8 text-center">
              Loading review queue...
            </p>
          ) : queue.length === 0 ? (
            <div className="rounded-xl bg-graphite border border-dashed border-graphite-lighter p-10 text-center text-xs text-cloud-muted">
              No pending client items in the CA review queue right now.
            </div>
          ) : (
            <div className="divide-y divide-graphite-lighter/70">
              {queue.map((item) => {
                const id = item._id || item.id;
                const status = item.reviewStatus || item.status || 'pending';
                const isBusy = actingId === id;

                return (
                  <div
                    key={id}
                    className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-cloud">
                          {item.clientName || item.userEmail || 'Client Account'}
                        </span>
                        <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-graphite border border-graphite-lighter text-sunshine">
                          {item.taxYear || '2026-27'} • {item.category || item.itemType || 'filing'}
                        </span>
                        <span
                          className={`font-mono text-[10px] uppercase px-2 py-0.5 rounded ${
                            status === 'approved'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : status === 'rejected'
                              ? 'bg-red-500/15 text-red-300'
                              : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {status}
                        </span>
                      </div>
                      <p className="text-cloud-muted mt-1">
                        {item.summary || item.referenceLabel || 'Statutory tax computation'}
                      </p>
                      {typeof item.amountPaise === 'number' && (
                        <p className="font-mono text-cloud mt-1">
                          Amount / Liability: {paiseToINR(item.amountPaise)}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDecision(item, 'approved')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-semibold hover:bg-emerald-500/30 transition disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDecision(item, 'rejected')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-red-500/20 border border-red-500/40 text-red-300 font-semibold hover:bg-red-500/30 transition disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}