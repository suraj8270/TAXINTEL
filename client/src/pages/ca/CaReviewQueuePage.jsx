import { useEffect, useState } from 'react';
import { CheckCircle2, XCircle, ClipboardCheck, Sparkles } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import AppShell from '../../components/layout/AppShell';
import InfoTooltip from '../../components/common/InfoTooltip';
import { paiseToINR } from '../../utils/formatCurrency';

export default function CaReviewQueuePage() {
  const { isAuthenticated, dbUser } = useAuth();
  const { showToast } = useNotification();

  const [items, setItems] = useState([]);
  const [remarksMap, setRemarksMap] = useState({});
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const loadQueue = async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    try {
      const endpoint = dbUser?.role === 'ca' ? '/ca/review-queue' : '/history';
      const { data } = await api.get(endpoint, { params: { taxYear: 'all' } });
      setItems(data.history || data.items || []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQueue();
  }, [isAuthenticated, dbUser?.role]);

  const handleDecision = async (id, reviewStatus) => {
    setBusyId(id);
    try {
      const reviewRemarks = (remarksMap[id] || '').trim();
      await api.patch(`/ca/review-queue/${id}`, { reviewStatus, reviewRemarks });
      showToast({
        type: 'success',
        title: reviewStatus === 'approved' ? 'Computation Approved' : 'Revision Requested',
        message: `Marked item as ${reviewStatus}.`,
      });
      await loadQueue();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Review Action Failed',
        message: err.response?.data?.message || 'Unable to update review status.',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppShell
      pageTitle={
        <>
          Chartered Accountant Review Queue &amp; Sign-Off
          <InfoTooltip
            title="CA Sign-Off Queue"
            whatIsIt="Allows a Chartered Accountant to audit saved tax simulations, add remarks, and approve or flag items for revision."
            whereToGet="Populated from saved user tax calculations in MongoDB."
          />
        </>
      }
    >
      <div className="space-y-6">
        <div className="rounded-2xl bg-graphite-light border border-graphite-lighter p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <ClipboardCheck className="w-5 h-5 text-sunshine" />
            <div>
              <h2 className="text-sm font-bold text-cloud">
                {dbUser?.role === 'ca' ? 'Pending & Reviewed Filings' : 'Your Filing Review Status'}
              </h2>
              <p className="text-xs text-cloud-muted">
                {dbUser?.role === 'ca'
                  ? 'Verify tax computations, attach remarks, and approve or reject entries.'
                  : 'Track CA verification remarks and sign-off status on your saved calculations.'}
              </p>
            </div>
          </div>
          <span className="text-xs font-mono px-2.5 py-1 rounded-lg bg-graphite border border-graphite-lighter text-sunshine">
            Role: {dbUser?.role || 'user'}
          </span>
        </div>

        <div className="rounded-2xl bg-graphite-light border border-graphite-lighter p-6">
          {loading ? (
            <p className="text-xs font-mono text-cloud-muted text-center py-8">
              Loading review items...
            </p>
          ) : items.length === 0 ? (
            <div className="rounded-xl bg-graphite border border-dashed border-graphite-lighter p-10 text-center text-xs text-cloud-muted">
              <Sparkles className="w-6 h-6 text-sunshine mx-auto mb-2" />
              No tax computations available for review yet.
            </div>
          ) : (
            <div className="divide-y divide-graphite-lighter/70 text-xs">
              {items.map((item) => {
                const status = item.reviewStatus || 'pending';
                const badgeClass =
                  status === 'approved'
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : status === 'rejected'
                      ? 'bg-red-500/15 text-red-300 border-red-500/30'
                      : 'bg-amber-500/15 text-amber-300 border-amber-500/30';

                return (
                  <div key={item._id} className="py-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-cloud">{item.summary}</span>
                          <span
                            className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded border ${badgeClass}`}
                          >
                            {status}
                          </span>
                        </div>
                        <p className="text-[11px] font-mono text-cloud-muted mt-1">
                          Engine: {String(item.engineType || '').toUpperCase()} • Year: {item.taxYear}
                        </p>
                      </div>
                      <span className="font-mono text-sm font-bold text-sunshine">
                        {paiseToINR(item.netTaxPayablePaise || 0)}
                      </span>
                    </div>

                    {dbUser?.role === 'ca' ? (
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                        <input
                          type="text"
                          value={remarksMap[item._id] ?? item.reviewRemarks ?? ''}
                          onChange={(e) =>
                            setRemarksMap((prev) => ({ ...prev, [item._id]: e.target.value }))
                          }
                          placeholder="Add CA audit remark or note..."
                          className="flex-1 px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-xs text-cloud"
                        />
                        <button
                          type="button"
                          disabled={busyId === item._id}
                          onClick={() => handleDecision(item._id, 'approved')}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 text-graphite font-bold text-xs hover:bg-emerald-400 transition"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                        </button>
                        <button
                          type="button"
                          disabled={busyId === item._id}
                          onClick={() => handleDecision(item._id, 'rejected')}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-500/20 border border-red-500/40 text-red-200 font-bold text-xs hover:bg-red-500/30 transition"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject
                        </button>
                      </div>
                    ) : (
                      item.reviewRemarks && (
                        <p className="text-[11px] text-sunshine">
                          CA Remarks: {item.reviewRemarks}
                        </p>
                      )
                    )}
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