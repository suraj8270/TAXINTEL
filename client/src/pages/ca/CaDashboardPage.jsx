import { useCallback, useEffect, useMemo, useState } from 'react';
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
  Search,
  Download,
  Clock,
  MessageSquare,
  Send,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import AppShell from '../../components/layout/AppShell';
import { paiseToINR } from '../../utils/formatCurrency';

export default function CaDashboardPage() {
  const { waitForRoleSync } = useAuth();
  const { showToast } = useNotification();
  const [queue, setQueue] = useState([]);
  const [inboxRequests, setInboxRequests] = useState([]);
  const [inboxFilter, setInboxFilter] = useState('pending'); // 'pending' | 'replied' | 'approved' | 'rejected' | 'all'
  const [replyMap, setReplyMap] = useState({});
  const [replyingId, setReplyingId] = useState('');
  const [reportSummary, setReportSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState('');
  const [lastReviewedId, setLastReviewedId] = useState('');
  const [statusFilter, setStatusFilter] = useState('pending'); // 'pending' | 'approved' | 'rejected' | 'all'
  const [searchQuery, setSearchQuery] = useState('');
  const [remarksMap, setRemarksMap] = useState({});

  const loadWorkspaceData = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      // Wait if optimistic switch to CA role is still saving on backend to avoid false 403 race
      if (typeof waitForRoleSync === 'function') {
        await waitForRoleSync();
      }

      const [queueRes, reportRes, inboxRes] = await Promise.all([
        api.get('/ca/queue'),
        api.get('/reports/summary', { params: { workspace: 'ca' } }).catch(() => ({ data: null })),
        api.get('/ca-requests/inbox').catch(() => ({ data: { requests: [] } })),
      ]);
      setQueue(queueRes.data?.items || queueRes.data?.queue || []);
      setInboxRequests(inboxRes.data?.requests || []);
      setReportSummary(
        reportRes.data?.report || reportRes.data?.summary || reportRes.data || null
      );
    } catch (err) {
      // Retry once silently if backend role sync lagged behind optimistic navigation
      if (err?.response?.status === 403) {
        try {
          await api.put('/auth/role', { role: 'ca' });
          const [queueRes, reportRes, inboxRes] = await Promise.all([
            api.get('/ca/queue'),
            api.get('/reports/summary', { params: { workspace: 'ca' } }).catch(() => ({ data: null })),
            api.get('/ca-requests/inbox').catch(() => ({ data: { requests: [] } })),
          ]);
          setQueue(queueRes.data?.items || queueRes.data?.queue || []);
          setInboxRequests(inboxRes.data?.requests || []);
          setReportSummary(
            reportRes.data?.report || reportRes.data?.summary || reportRes.data || null
          );
          return;
        } catch {
          // fall through to toast below
        }
      }
      showToast({
        type: 'error',
        title: 'CA Workspace Error',
        message: getApiErrorMessage(err, 'Unable to load CA workspace data.'),
      });
    } finally {
      if (!silent) setLoading(false);
    }
  }, [showToast, waitForRoleSync]);

  useEffect(() => {
    loadWorkspaceData();
  }, [loadWorkspaceData]);

  // Updates ONLY the clicked row in-place so the page NEVER refreshes, jumps, or loses scroll position!
  const handleDecision = async (item, status) => {
    const id = item._id || item.id;
    const customRemark = String(remarksMap[id] || '').trim();
    const finalRemark =
      customRemark ||
      (status === 'approved'
        ? 'Verified and approved by Chartered Accountant.'
        : 'Flagged for revision or supporting documentation.');

    setActingId(id);
    try {
      if (typeof waitForRoleSync === 'function') await waitForRoleSync();
      await api.post('/ca/review', {
        targetId: id,
        itemType: item.itemType || 'calculation',
        status,
        remarks: finalRemark,
      });

      setQueue((prev) =>
        prev.map((row) => {
          const rowId = row._id || row.id;
          if (rowId !== id) return row;
          return {
            ...row,
            reviewStatus: status,
            status,
            reviewRemarks: finalRemark,
          };
        })
      );
      setLastReviewedId(id);
      setRemarksMap((prev) => ({ ...prev, [id]: '' }));

      showToast({
        type: 'success',
        title: `Moved to ${status === 'approved' ? 'Approved' : 'Rejected'}`,
        message: `Removed from current queue and moved to the ${status === 'approved' ? 'Approved' : 'Rejected'} section.`,
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Review Action Failed',
        message: getApiErrorMessage(err, 'Could not record review decision.'),
      });
    } finally {
      setActingId('');
    }
  };

  const counts = useMemo(() => {
    return queue.reduce(
      (acc, item) => {
        const st = item.reviewStatus || item.status || 'pending';
        acc.total += 1;
        if (st === 'approved') acc.approved += 1;
        else if (st === 'rejected') acc.rejected += 1;
        else acc.pending += 1;
        return acc;
      },
      { total: 0, pending: 0, approved: 0, rejected: 0 }
    );
  }, [queue]);

  const filteredQueue = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return queue.filter((item) => {
      const st = item.reviewStatus || item.status || 'pending';
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!q) return true;
      return (
        String(item.clientName || '').toLowerCase().includes(q) ||
        String(item.userEmail || '').toLowerCase().includes(q) ||
        String(item.senderType || '').toLowerCase().includes(q) ||
        String(item.summary || '').toLowerCase().includes(q) ||
        String(item.category || '').toLowerCase().includes(q) ||
        String(item.taxYear || '').toLowerCase().includes(q)
      );
    });
  }, [queue, statusFilter, searchQuery]);

  const handleExportQueueCsv = () => {
    const headers = ['Client', 'Email', 'Sent By', 'Financial Year', 'Category', 'Summary', 'Liability (INR)', 'Status', 'Remarks'];
    const rows = filteredQueue.map((r) => [
      `"${String(r.clientName || '').replace(/"/g, '""')}"`,
      `"${String(r.userEmail || '').replace(/"/g, '""')}"`,
      `"${String(r.senderType || r.workspaceRole || 'Individual').replace(/"/g, '""')}"`,
      r.taxYear || '',
      r.category || '',
      `"${String(r.summary || '').replace(/"/g, '""')}"`,
      ((r.amountPaise || 0) / 100).toFixed(2),
      r.reviewStatus || r.status || 'pending',
      `"${String(r.reviewRemarks || '').replace(/"/g, '""')}"`,
    ]);
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((x) => x.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `TaxIntel-CA-Review-Queue-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleInboxRespond = async (reqItem, status) => {
    const id = reqItem._id;
    const replyText = String(replyMap[id] || '').trim();
    if (status === 'replied' && !replyText) {
      showToast({
        type: 'warning',
        title: 'Reply Required',
        message: 'Type a message before sending your reply.',
      });
      return;
    }

    setReplyingId(id);
    try {
      if (typeof waitForRoleSync === 'function') await waitForRoleSync();
      const { data } = await api.post(`/ca-requests/${id}/respond`, {
        status,
        reply: replyText || reqItem.caReply || '',
      });
      const updated = data?.request || { ...reqItem, status, caReply: replyText || reqItem.caReply };
      setInboxRequests((prev) => prev.map((r) => (r._id === id ? updated : r)));
      setReplyMap((prev) => ({ ...prev, [id]: '' }));
      showToast({
        type: 'success',
        title:
          status === 'replied'
            ? 'Reply Sent'
            : `Moved to ${status === 'approved' ? 'Approved' : 'Rejected'}`,
        message: `Response sent privately to ${reqItem.senderName}.`,
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Action Failed',
        message: getApiErrorMessage(err, 'Could not respond to client request.'),
      });
    } finally {
      setReplyingId('');
    }
  };

  const inboxCounts = useMemo(() => {
    return inboxRequests.reduce(
      (acc, r) => {
        const st = r.status || 'pending';
        acc.total += 1;
        if (st === 'approved') acc.approved += 1;
        else if (st === 'rejected') acc.rejected += 1;
        else if (st === 'replied') acc.replied += 1;
        else acc.pending += 1;
        return acc;
      },
      { total: 0, pending: 0, replied: 0, approved: 0, rejected: 0 }
    );
  }, [inboxRequests]);

  const filteredInbox = useMemo(() => {
    if (inboxFilter === 'all') return inboxRequests;
    return inboxRequests.filter((r) => (r.status || 'pending') === inboxFilter);
  }, [inboxRequests, inboxFilter]);

  const renderQueueCard = (item) => {
    const id = item._id || item.id;
    const status = item.reviewStatus || item.status || 'pending';
    const isBusy = actingId === id;
    const wasJustReviewed = lastReviewedId === id;
    const sender =
      item.senderType ||
      (item.category === 'freelancer_44ada'
        ? 'Freelancer'
        : item.category === 'business_44ad' || item.workspaceRole === 'business'
        ? 'Business'
        : item.workspaceRole === 'ca'
        ? 'CA Portal'
        : 'Individual');
    const senderClass =
      sender === 'Freelancer'
        ? 'bg-indigo-500/20 text-indigo-200 border-indigo-400/40'
        : sender === 'Business'
        ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/40'
        : sender === 'CA Portal'
        ? 'bg-sunshine/20 text-sunshine border-sunshine/40'
        : 'bg-white/10 text-cloud border-white/20';

    return (
      <div
        key={id}
        className={`rounded-xl p-4 border transition flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs ${
          wasJustReviewed
            ? 'bg-sunshine/[0.06] border-sunshine/60 shadow-md shadow-sunshine/10'
            : 'bg-black/25 border-white/[0.08] hover:border-white/20'
        }`}
      >
        <div className="space-y-1 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-cloud">
              {item.clientName || item.userEmail || 'Client Account'}
            </span>
            <span
              className={`font-mono text-[10px] uppercase px-2 py-0.5 rounded border font-semibold ${senderClass}`}
            >
              Sent by: {sender}
            </span>
            <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-black/40 border border-white/10 text-sunshine">
              FY {item.taxYear || '2026-27'} • {item.category || item.itemType || 'filing'}
            </span>
            <span
              className={`font-mono text-[10px] uppercase px-2 py-0.5 rounded ${
                status === 'approved'
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : status === 'rejected'
                  ? 'bg-red-500/20 text-red-300'
                  : 'bg-amber-500/20 text-amber-200'
              }`}
            >
              {status}
            </span>
            {wasJustReviewed && (
              <span className="text-[9px] font-mono uppercase px-2 py-0.5 rounded-full bg-sunshine/20 text-sunshine">
                Just Moved
              </span>
            )}
          </div>
          <p className="text-cloud-muted">
            {item.summary || item.referenceLabel || 'Statutory tax computation'}
          </p>
          {typeof item.amountPaise === 'number' && (
            <p className="font-mono text-cloud">
              Amount / Liability: <strong className="text-sunshine">{paiseToINR(item.amountPaise)}</strong>
            </p>
          )}
          {item.reviewRemarks && (
            <p className="text-[11px] text-emerald-300/90 italic">
              Remark: {item.reviewRemarks}
            </p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2 shrink-0">
          <input
            type="text"
            placeholder="Optional CA remark..."
            value={remarksMap[id] || ''}
            onChange={(e) =>
              setRemarksMap((prev) => ({ ...prev, [id]: e.target.value }))
            }
            className="w-full sm:w-44 px-2.5 py-1.5 rounded-lg gloss-input text-[11px] text-cloud"
          />
          <div className="flex items-center gap-2">
            {status !== 'approved' && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleDecision(item, 'approved')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-semibold hover:bg-emerald-500/30 transition disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {status === 'rejected' ? 'Move to Approved' : 'Approve'}
              </button>
            )}
            {status !== 'rejected' && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleDecision(item, 'rejected')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-red-500/20 border border-red-500/40 text-red-300 font-semibold hover:bg-red-500/30 transition disabled:opacity-50"
              >
                <XCircle className="w-3.5 h-3.5" />
                {status === 'approved' ? 'Move to Rejected' : 'Reject'}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <AppShell pageTitle="Chartered Accountant (CA) Workspace">
      <div className="space-y-6">
        {/* Top CA Navigation Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <a
            href="#ca-review-queue"
            className="rounded-2xl gloss-card-gold p-4 flex flex-col justify-between hover:-translate-y-0.5"
          >
            <div className="flex items-center justify-between">
              <ShieldCheck className="w-5 h-5 text-sunshine" />
              <span className="text-[11px] font-mono text-sunshine">{counts.pending} pending</span>
            </div>
            <div className="mt-3">
              <h3 className="text-sm font-bold text-cloud">Client Review Queue</h3>
              <p className="text-xs text-cloud-muted mt-0.5">
                Approve or reject in-place without losing scroll.
              </p>
            </div>
          </a>

          <Link
            to="/ca/calculators"
            className="rounded-2xl gloss-card hover:-translate-y-0.5 p-4 flex flex-col justify-between"
          >
            <Calculator className="w-5 h-5 text-sunshine" />
            <div className="mt-3">
              <h3 className="text-sm font-bold text-cloud">CA Tax Workbench</h3>
              <p className="text-xs text-cloud-muted mt-0.5">
                10 engines: 5-Head Tax, TDS, WDV Dep., Audit 44AB, GST, ITC &amp; HRA.
              </p>
            </div>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-sunshine">
              Open Workbench <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          <Link
            to="/history"
            className="rounded-2xl gloss-card hover:-translate-y-0.5 p-4 flex flex-col justify-between"
          >
            <History className="w-5 h-5 text-sunshine" />
            <div className="mt-3">
              <h3 className="text-sm font-bold text-cloud">Audit History</h3>
              <p className="text-xs text-cloud-muted mt-0.5">
                Inspect all client Financial Year logs.
              </p>
            </div>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-sunshine">
              View History <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          <Link
            to="/reports"
            className="rounded-2xl gloss-card hover:-translate-y-0.5 p-4 flex flex-col justify-between"
          >
            <FileSpreadsheet className="w-5 h-5 text-sunshine" />
            <div className="mt-3">
              <h3 className="text-sm font-bold text-cloud">Audit Report &amp; Excel</h3>
              <p className="text-xs text-cloud-muted mt-0.5">
                Export multi-sheet GST Excel, CSV or print.
              </p>
            </div>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-sunshine">
              Open Reports <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        </div>

        {/* Practice Status KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <div className="rounded-2xl gloss-card p-4">
            <span className="text-[10px] font-mono uppercase text-cloud-subtle">Total Queue</span>
            <p className="text-xl font-bold font-mono text-cloud mt-1">{counts.total}</p>
          </div>
          <div className="rounded-2xl gloss-card p-4">
            <span className="text-[10px] font-mono uppercase text-amber-300 flex items-center gap-1">
              <Clock className="w-3 h-3" /> Pending
            </span>
            <p className="text-xl font-bold font-mono text-amber-200 mt-1">{counts.pending}</p>
          </div>
          <div className="rounded-2xl gloss-card p-4">
            <span className="text-[10px] font-mono uppercase text-emerald-300">Approved</span>
            <p className="text-xl font-bold font-mono text-emerald-200 mt-1">{counts.approved}</p>
          </div>
          <div className="rounded-2xl gloss-card p-4">
            <span className="text-[10px] font-mono uppercase text-red-300">Rejected</span>
            <p className="text-xl font-bold font-mono text-red-200 mt-1">{counts.rejected}</p>
          </div>
          <div className="rounded-2xl gloss-card-gold p-4 col-span-2 lg:col-span-1">
            <span className="text-[10px] font-mono uppercase text-sunshine">Net GST Payable</span>
            <p className="text-xl font-bold font-mono text-sunshine mt-1">
              {paiseToINR(reportSummary?.netGstPayablePaise ?? 0)}
            </p>
          </div>
        </div>

        {/* Review Queue Section */}
        <div id="ca-review-queue" className="rounded-2xl gloss-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-sunshine" />
              <div>
                <h2 className="text-base font-bold text-cloud">
                  Your Computations &amp; Vouchers Review
                </h2>
                <p className="text-xs text-cloud-muted">
                  Only items you explicitly send from History appear here — regular tax calculations stay out of the queue.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportQueueCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl gloss-btn-secondary text-xs font-semibold text-cloud"
              >
                <Download className="w-3.5 h-3.5 text-sunshine" /> Export CSV
              </button>
              <button
                type="button"
                onClick={() => loadWorkspaceData({ silent: true })}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl gloss-btn-secondary text-xs font-semibold text-cloud-muted hover:text-cloud"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Refresh
              </button>
            </div>
          </div>

          {/* Search & Status Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex flex-wrap rounded-xl p-1 bg-black/35 border border-white/10 gap-1">
              {[
                { key: 'pending', label: `Pending (${counts.pending})` },
                { key: 'approved', label: `Approved (${counts.approved})` },
                { key: 'rejected', label: `Rejected (${counts.rejected})` },
                { key: 'all', label: `All (${counts.total})` },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition ${
                    statusFilter === tab.key
                      ? 'gloss-btn-primary'
                      : 'text-cloud-muted hover:text-cloud'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-cloud-subtle absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search Freelancer, Business, FY..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-2 rounded-xl gloss-input text-xs text-cloud"
              />
            </div>
          </div>

          {loading ? (
            <p className="text-xs text-cloud-muted font-mono py-8 text-center">
              Loading review queue...
            </p>
          ) : filteredQueue.length === 0 ? (
            <div className="rounded-xl bg-black/25 border border-dashed border-white/15 p-10 text-center text-xs text-cloud-muted">
              {statusFilter === 'pending' && counts.total > 0
                ? `No pending items left — all reviewed! Check Approved (${counts.approved}) or Rejected (${counts.rejected}).`
                : statusFilter === 'approved'
                ? 'No approved items yet.'
                : statusFilter === 'rejected'
                ? 'No rejected items yet.'
                : 'Review Queue is clean. Regular calculations stay in History — send an item from History only when you want to review/approve it.'}
            </div>
          ) : statusFilter === 'all' ? (
            <div className="space-y-6">
              {[
                { key: 'pending', title: 'Pending Review', color: 'text-amber-300', items: filteredQueue.filter((i) => (i.reviewStatus || i.status || 'pending') === 'pending') },
                { key: 'approved', title: 'Approved', color: 'text-emerald-300', items: filteredQueue.filter((i) => (i.reviewStatus || i.status) === 'approved') },
                { key: 'rejected', title: 'Rejected', color: 'text-red-300', items: filteredQueue.filter((i) => (i.reviewStatus || i.status) === 'rejected') },
              ].map((section) =>
                section.items.length === 0 ? null : (
                  <div key={section.key} className="space-y-2.5">
                    <h3 className={`text-xs font-mono uppercase font-bold tracking-wider ${section.color}`}>
                      {section.title} ({section.items.length})
                    </h3>
                    <div className="space-y-2.5">
                      {section.items.map(renderQueueCard)}
                    </div>
                  </div>
                )
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredQueue.map(renderQueueCard)}
            </div>
          )}
        </div>

        {/* Client Review Requests & Messages Inbox (strictly sent to THIS CA) */}
        <div id="ca-client-inbox" className="rounded-2xl gloss-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <MessageSquare className="w-5 h-5 text-sunshine" />
              <div>
                <h2 className="text-base font-bold text-cloud">
                  Client Review Requests &amp; Messages Inbox
                </h2>
                <p className="text-xs text-cloud-muted">
                  Private requests sent directly to your CA profile by Freelancers, Businesses, and Individuals.
                </p>
              </div>
            </div>
            <span className="text-[11px] font-mono text-sunshine px-3 py-1 rounded-full bg-sunshine/15 border border-sunshine/30">
              {inboxCounts.pending} pending
            </span>
          </div>

          <div className="inline-flex flex-wrap rounded-xl p-1 bg-black/35 border border-white/10 gap-1">
            {[
              { key: 'pending', label: `Pending (${inboxCounts.pending})` },
              { key: 'replied', label: `Replied (${inboxCounts.replied})` },
              { key: 'approved', label: `Approved (${inboxCounts.approved})` },
              { key: 'rejected', label: `Rejected (${inboxCounts.rejected})` },
              { key: 'all', label: `All (${inboxCounts.total})` },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setInboxFilter(tab.key)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition ${
                  inboxFilter === tab.key ? 'gloss-btn-primary' : 'text-cloud-muted hover:text-cloud'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {filteredInbox.length === 0 ? (
            <div className="rounded-xl bg-black/25 border border-dashed border-white/15 p-8 text-center text-xs text-cloud-muted">
              {inboxFilter === 'pending' && inboxCounts.total > 0
                ? `No pending messages left — check Replied (${inboxCounts.replied}), Approved (${inboxCounts.approved}), or Rejected (${inboxCounts.rejected}).`
                : 'No client requests in this section yet.'}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredInbox.map((reqItem) => {
                const st = reqItem.status || 'pending';
                const isBusy = replyingId === reqItem._id;
                const senderClass =
                  reqItem.senderType === 'Freelancer'
                    ? 'bg-indigo-500/20 text-indigo-200 border-indigo-400/40'
                    : reqItem.senderType === 'Business'
                    ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/40'
                    : 'bg-white/10 text-cloud border-white/20';

                return (
                  <div
                    key={reqItem._id}
                    className="rounded-xl bg-black/25 border border-white/10 p-4 space-y-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-cloud">{reqItem.senderName}</span>
                        <span className="text-[11px] font-mono text-cloud-subtle">
                          ({reqItem.senderEmail})
                        </span>
                        <span
                          className={`font-mono text-[10px] uppercase px-2 py-0.5 rounded border font-semibold ${senderClass}`}
                        >
                          Sent by: {reqItem.senderType}
                        </span>
                        <span
                          className={`font-mono text-[10px] uppercase px-2 py-0.5 rounded ${
                            st === 'approved'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : st === 'rejected'
                              ? 'bg-red-500/20 text-red-300'
                              : st === 'replied'
                              ? 'bg-indigo-500/20 text-indigo-200'
                              : 'bg-amber-500/20 text-amber-200'
                          }`}
                        >
                          {st}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-cloud-subtle">
                        {reqItem.createdAt ? new Date(reqItem.createdAt).toLocaleString('en-IN') : ''}
                      </span>
                    </div>

                    {reqItem.calculationSummary && (
                      <p className="text-[11px] font-mono text-sunshine">
                        Attached Calculation: FY {reqItem.taxYear} • {reqItem.calculationSummary} ({paiseToINR(reqItem.amountPaise || 0)})
                      </p>
                    )}

                    <p className="text-cloud leading-relaxed">
                      <span className="text-cloud-subtle font-semibold">Client message: </span>
                      {reqItem.message}
                    </p>

                    {reqItem.caReply && (
                      <p className="text-[11px] text-emerald-300 italic">
                        Your reply: {reqItem.caReply}
                      </p>
                    )}

                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
                      <input
                        type="text"
                        placeholder="Write a reply to the client..."
                        value={replyMap[reqItem._id] || ''}
                        onChange={(e) =>
                          setReplyMap((prev) => ({ ...prev, [reqItem._id]: e.target.value }))
                        }
                        className="flex-1 px-3 py-1.5 rounded-lg gloss-input text-[11px] text-cloud"
                      />
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleInboxRespond(reqItem, 'replied')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl gloss-btn-secondary text-indigo-200 font-semibold disabled:opacity-50"
                        >
                          <Send className="w-3 h-3" /> Reply
                        </button>
                        {st !== 'approved' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleInboxRespond(reqItem, 'approved')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-semibold hover:bg-emerald-500/30 transition disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                          </button>
                        )}
                        {st !== 'rejected' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleInboxRespond(reqItem, 'rejected')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-red-500/20 border border-red-500/40 text-red-300 font-semibold hover:bg-red-500/30 transition disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Reject
                          </button>
                        )}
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
