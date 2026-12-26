import { useEffect, useState } from 'react';
import { History, Filter, Sparkles, Send } from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import AppShell from '../../components/layout/AppShell';
import InfoTooltip from '../../components/common/InfoTooltip';
import { paiseToINR } from '../../utils/formatCurrency';

export default function HistoryPage() {
  const { isAuthenticated, canAccessCa, dbUser, waitForRoleSync } = useAuth();
  const { showToast } = useNotification();
  const activeWorkspace = dbUser?.role || 'individual';
  const workspaceLabel =
    activeWorkspace === 'ca'
      ? 'CA Portal'
      : activeWorkspace === 'business'
      ? 'Business'
      : 'Individual';
  const [items, setItems] = useState([]);
  const [taxYear, setTaxYear] = useState('all');
  const [loading, setLoading] = useState(false);
  const [submittingId, setSubmittingId] = useState('');

  const handleSubmitForReview = async (id) => {
    setSubmittingId(id);
    try {
      await api.post(`/history/${id}/submit-review`);
      setItems((prev) =>
        prev.map((row) =>
          row._id === id
            ? { ...row, submittedForReview: true, reviewStatus: 'pending' }
            : row
        )
      );
      showToast({
        type: 'success',
        title: 'Sent to Review Queue',
        message: 'This computation now appears in your Review Queue.',
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Submit Failed',
        message: getApiErrorMessage(err, 'Could not send calculation to review queue.'),
      });
    } finally {
      setSubmittingId('');
    }
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    setLoading(true);
    Promise.resolve(typeof waitForRoleSync === 'function' ? waitForRoleSync() : null)
      .then(() => api.get('/history', { params: { taxYear, workspace: activeWorkspace } }))
      .then(({ data }) => {
        if (active) setItems(data.history || []);
      })
      .catch(() => {
        if (active) setItems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated, taxYear, activeWorkspace, waitForRoleSync]);

  return (
    <AppShell
      pageTitle={
        <>
          Statutory Calculation History &amp; Audit Trail
          <InfoTooltip
            title="Calculation Audit Trail"
            whatIsIt="Immutable log of saved Income Tax, Section 44ADA, Business 44AD/Sec 58, and Advance Tax simulations with CA verification status."
            whereToGet="Automatically recorded whenever you run a calculation while signed in."
          />
        </>
      }
    >
      <div className="space-y-6">
        <div className="rounded-2xl gloss-card p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <History className="w-5 h-5 text-sunshine" />
            <div>
              <h2 className="text-sm font-bold text-cloud">
                {workspaceLabel} Saved Computations
              </h2>
              <p className="text-xs text-cloud-muted">
                Separate private history for your {workspaceLabel} workspace — filter by Financial Year.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-cloud-muted" />
            <select
              value={taxYear}
              onChange={(e) => setTaxYear(e.target.value)}
              className="px-3 py-2 rounded-xl gloss-input text-xs font-semibold text-sunshine"
            >
              <option value="all" className="bg-graphite text-cloud">All Financial Years</option>
              <option value="2026-27" className="bg-graphite text-cloud">FY 2026–27 (AY 2027–28)</option>
              <option value="2025-26" className="bg-graphite text-cloud">FY 2025–26 (AY 2026–27)</option>
              <option value="2024-25" className="bg-graphite text-cloud">FY 2024–25 (AY 2025–26)</option>
            </select>
          </div>
        </div>

        <div className="rounded-2xl gloss-card p-6">
          {loading ? (
            <p className="text-xs font-mono text-cloud-muted text-center py-8">
              Loading calculation history...
            </p>
          ) : items.length === 0 ? (
            <div className="rounded-xl bg-graphite border border-dashed border-graphite-lighter p-10 text-center text-xs text-cloud-muted">
              <Sparkles className="w-6 h-6 text-sunshine mx-auto mb-2" />
              No saved calculations found for the selected filter.
            </div>
          ) : (
            <div className="divide-y divide-graphite-lighter/70 text-xs">
              {items.map((item) => {
                const inReview = Boolean(item.submittedForReview);
                const status = item.reviewStatus || 'pending';
                const badgeClass =
                  !inReview
                    ? 'bg-white/5 text-cloud-muted border-white/10'
                    : status === 'approved'
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : status === 'rejected'
                      ? 'bg-red-500/15 text-red-300 border-red-500/30'
                      : 'bg-amber-500/15 text-amber-300 border-amber-500/30';

                return (
                  <div
                    key={item._id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-cloud">{item.summary}</span>
                        <span
                          className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded border ${badgeClass}`}
                        >
                          {inReview ? status : 'history only'}
                        </span>
                      </div>
                      <p className="text-[11px] font-mono text-cloud-muted">
                        Engine: {String(item.engineType || '').toUpperCase()} • Year: {item.taxYear}{' '}
                        • {item.createdAt ? new Date(item.createdAt).toLocaleString('en-IN') : ''}
                      </p>
                      {item.reviewRemarks && (
                        <p className="text-[11px] text-sunshine">
                          CA Remarks: {item.reviewRemarks}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {canAccessCa && !inReview && (
                        <button
                          type="button"
                          disabled={submittingId === item._id}
                          onClick={() => handleSubmitForReview(item._id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg gloss-btn-secondary text-[10px] font-bold text-sunshine disabled:opacity-50"
                        >
                          <Send className="w-3 h-3" />
                          {submittingId === item._id ? 'Sending...' : 'Send to Review'}
                        </button>
                      )}
                      <div className="text-left sm:text-right font-mono">
                        <span className="block text-[10px] uppercase text-cloud-subtle">
                          Net Tax / Liability
                        </span>
                        <span className="text-sm font-bold text-sunshine">
                          {paiseToINR(item.netTaxPayablePaise || 0)}
                        </span>
                      </div>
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