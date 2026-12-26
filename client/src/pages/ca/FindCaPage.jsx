import { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  MessageSquare,
  Send,
  CheckCircle2,
  XCircle,
  Clock,
  Sparkles,
  FileText,
  X,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import AppShell from '../../components/layout/AppShell';
import InfoTooltip from '../../components/common/InfoTooltip';
import { paiseToINR } from '../../utils/formatCurrency';

export default function FindCaPage() {
  const { dbUser } = useAuth();
  const { showToast } = useNotification();

  const activeWorkspace = dbUser?.role || 'individual';
  const defaultSenderType = activeWorkspace === 'business' ? 'Business' : 'Freelancer';

  const [cas, setCas] = useState([]);
  const [myCalcs, setMyCalcs] = useState([]);
  const [sentRequests, setSentRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedCa, setSelectedCa] = useState(null);
  const [senderType, setSenderType] = useState(defaultSenderType);
  const [calculationId, setCalculationId] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [casRes, reqRes, histRes] = await Promise.all([
        api.get('/cas'),
        api.get('/ca-requests/mine'),
        api.get('/history', { params: { taxYear: 'all', workspace: activeWorkspace } }).catch(() => ({
          data: { history: [] },
        })),
      ]);
      setCas(casRes.data?.cas || []);
      setSentRequests(reqRes.data?.requests || []);
      setMyCalcs(histRes.data?.history || []);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Unable to Load CAs',
        message: getApiErrorMessage(err, 'Could not load Chartered Accountant profiles.'),
      });
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openComposer = (ca) => {
    setSelectedCa(ca);
    setSenderType(defaultSenderType);
    setCalculationId('');
    setMessage('');
  };

  const handleSendRequest = async (e) => {
    e.preventDefault();
    if (!selectedCa) return;
    if (message.trim().length < 3) {
      showToast({
        type: 'warning',
        title: 'Message Required',
        message: 'Please write a short question or note for the CA.',
      });
      return;
    }

    setSending(true);
    try {
      const { data } = await api.post('/ca-requests', {
        caId: selectedCa._id,
        senderType,
        calculationId: calculationId || undefined,
        message: message.trim(),
      });
      if (data?.request) {
        setSentRequests((prev) => [data.request, ...prev]);
      }
      showToast({
        type: 'success',
        title: 'Request Sent to CA',
        message: `Your message was sent privately to ${selectedCa.fullName}.`,
      });
      setSelectedCa(null);
      setMessage('');
      setCalculationId('');
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Send Failed',
        message: getApiErrorMessage(err, 'Could not send request to the CA.'),
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <AppShell
      pageTitle={
        <>
          Ask a Chartered Accountant (CA) for Review &amp; Message
          <InfoTooltip
            title="Private CA Consultation & Review"
            whatIsIt="Browse CA profiles, optionally attach one of your saved tax calculations, and send a private review request or question directly to that CA."
            whereToGet="Only you and the selected CA can view your message, attached calculation, and reply."
          />
        </>
      }
    >
      <div className="space-y-6">
        {/* Intro Banner */}
        <div className="rounded-2xl gloss-card-gold p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-[11px] font-mono uppercase text-sunshine font-bold">
              {activeWorkspace === 'business' ? 'BUSINESS' : 'INDIVIDUAL / FREELANCER'} → CA DIRECTORY
            </span>
            <h2 className="text-xl font-bold text-cloud">Choose a CA to Review Your Taxes</h2>
            <p className="text-xs text-cloud-muted max-w-2xl">
              Select a Chartered Accountant profile below, attach any saved calculation if needed,
              and send a private question or review request. Only the CA you choose will see it.
            </p>
          </div>
          <span className="px-3 py-1.5 rounded-full ai-status-pill text-[11px] font-mono text-sunshine">
            {cas.length} CA Profile{cas.length === 1 ? '' : 's'} Available
          </span>
        </div>

        {/* CA Profiles Directory */}
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-cloud">Available Chartered Accountant Profiles</h3>

          {loading ? (
            <p className="text-xs font-mono text-cloud-muted py-8 text-center">
              Loading CA profiles...
            </p>
          ) : cas.length === 0 ? (
            <div className="rounded-2xl gloss-card p-10 text-center text-xs text-cloud-muted">
              <Sparkles className="w-7 h-7 text-sunshine mx-auto mb-2" />
              No Chartered Accountant profiles are available yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {cas.map((ca) => {
                const initials = String(ca.fullName || 'CA')
                  .split(/\s+/)
                  .map((w) => w[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase();

                return (
                  <div
                    key={ca._id}
                    className="rounded-2xl gloss-card p-5 flex flex-col justify-between gap-4 hover:-translate-y-0.5 transition"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-300 via-sunshine to-amber-500 text-graphite font-extrabold text-sm flex items-center justify-center shrink-0 shadow-lg shadow-sunshine/25">
                            {initials}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-cloud truncate">
                              {ca.fullName}
                              {ca.isSelf && (
                                <span className="ml-1.5 text-[10px] font-mono text-sunshine">(You)</span>
                              )}
                            </p>
                            <p className="text-[11px] font-mono text-cloud-subtle truncate">
                              {ca.email}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-mono uppercase text-emerald-300">
                          <ShieldCheck className="w-3 h-3" /> CA
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {(ca.specializations || []).map((tag) => (
                          <span
                            key={tag}
                            className="text-[10px] font-mono px-2 py-0.5 rounded-lg bg-black/35 border border-white/10 text-cloud-muted"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openComposer(ca)}
                      className="w-full py-2.5 rounded-xl gloss-btn-primary text-xs inline-flex items-center justify-center gap-1.5"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Ask for Review / Message
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Compose Modal */}
        {selectedCa && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
            <form
              onSubmit={handleSendRequest}
              className="max-w-lg w-full rounded-3xl gloss-card-gold p-6 space-y-4 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[10px] font-mono uppercase text-sunshine font-bold">
                    Private Message to CA
                  </span>
                  <h3 className="text-base font-bold text-cloud mt-0.5">
                    {selectedCa.fullName}
                  </h3>
                  <p className="text-[11px] font-mono text-cloud-subtle">{selectedCa.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCa(null)}
                  className="p-1.5 rounded-lg text-cloud-subtle hover:text-cloud hover:bg-white/10"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-cloud-muted mb-1">Sending As</label>
                  <select
                    value={senderType}
                    onChange={(e) => setSenderType(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl gloss-input text-xs text-cloud"
                  >
                    <option value="Freelancer" className="bg-graphite text-cloud">Freelancer</option>
                    <option value="Business" className="bg-graphite text-cloud">Business</option>
                    <option value="Individual" className="bg-graphite text-cloud">Individual</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-cloud-muted mb-1">
                    Attach Calculation (Optional)
                  </label>
                  <select
                    value={calculationId}
                    onChange={(e) => setCalculationId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl gloss-input text-xs text-cloud"
                  >
                    <option value="" className="bg-graphite text-cloud">General Question (None)</option>
                    {myCalcs.map((c) => (
                      <option key={c._id} value={c._id} className="bg-graphite text-cloud">
                        FY {c.taxYear} • {c.summary} ({paiseToINR(c.netTaxPayablePaise || 0)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs text-cloud-muted mb-1">
                  Your Message / Question for the CA
                </label>
                <textarea
                  required
                  rows={4}
                  maxLength={1500}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Describe what you'd like the CA to review or ask any tax/GST question..."
                  className="w-full px-3 py-2.5 rounded-xl gloss-input text-xs text-cloud resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedCa(null)}
                  className="px-4 py-2 rounded-xl gloss-btn-secondary text-xs font-semibold text-cloud-muted hover:text-cloud"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sending}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl gloss-btn-primary text-xs disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  {sending ? 'Sending...' : 'Send Request to CA'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* My Sent Requests & CA Replies */}
        <div className="rounded-2xl gloss-card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-sunshine" />
              <h3 className="text-sm font-bold text-cloud">My Sent Requests &amp; CA Replies</h3>
            </div>
            <span className="text-[11px] font-mono text-cloud-subtle">
              {sentRequests.length} request{sentRequests.length === 1 ? '' : 's'}
            </span>
          </div>

          {sentRequests.length === 0 ? (
            <div className="rounded-xl bg-black/25 border border-dashed border-white/15 p-8 text-center text-xs text-cloud-muted">
              You haven&apos;t sent any review requests or questions yet. Pick a CA above to get started.
            </div>
          ) : (
            <div className="space-y-3">
              {sentRequests.map((req) => {
                const st = req.status || 'pending';
                const badgeClass =
                  st === 'approved'
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                    : st === 'rejected'
                    ? 'bg-red-500/20 text-red-300 border-red-500/40'
                    : st === 'replied'
                    ? 'bg-indigo-500/20 text-indigo-200 border-indigo-400/40'
                    : 'bg-amber-500/20 text-amber-200 border-amber-500/40';
                const StatusIcon =
                  st === 'approved'
                    ? CheckCircle2
                    : st === 'rejected'
                    ? XCircle
                    : st === 'replied'
                    ? MessageSquare
                    : Clock;

                return (
                  <div
                    key={req._id}
                    className="rounded-xl bg-black/25 border border-white/10 p-4 space-y-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-cloud">To: {req.caName}</span>
                        <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-white/10 text-cloud-muted">
                          Sent as: {req.senderType}
                        </span>
                        <span className="text-[10px] font-mono text-cloud-subtle">
                          {req.createdAt ? new Date(req.createdAt).toLocaleString('en-IN') : ''}
                        </span>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-mono uppercase ${badgeClass}`}
                      >
                        <StatusIcon className="w-3 h-3" /> {st}
                      </span>
                    </div>

                    {req.calculationSummary && (
                      <p className="text-[11px] font-mono text-sunshine">
                        Attached: FY {req.taxYear} • {req.calculationSummary} ({paiseToINR(req.amountPaise || 0)})
                      </p>
                    )}

                    <p className="text-cloud leading-relaxed">
                      <span className="text-cloud-subtle font-semibold">Your message: </span>
                      {req.message}
                    </p>

                    {req.caReply && (
                      <div className="rounded-lg bg-emerald-950/35 border border-emerald-500/35 p-3 text-emerald-200">
                        <span className="font-bold text-emerald-300">CA Reply: </span>
                        {req.caReply}
                      </div>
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
