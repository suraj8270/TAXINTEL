import { useCallback, useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import {
  ShoppingBag,
  ShieldAlert,
  CheckCircle2,
  Sparkles,
  FileSpreadsheet,
  ArrowUpDown,
  Trash2,
  AlertTriangle,
  XCircle,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import AppShell from '../../components/layout/AppShell';
import InfoTooltip from '../../components/common/InfoTooltip';
import { paiseToINR } from '../../utils/formatCurrency';
import { INDIAN_STATES } from '../../utils/gstStates';
import {
  analyzeInvoiceSequence,
  sortInvoicesByNumber,
  validateInvoiceData,
} from '../../utils/invoiceValidator';
import { exportInvoicesToExcel } from '../../utils/invoiceExcel';

const EXPENSE_CATEGORIES = [
  { value: 'general_business', label: 'General Business / Raw Material / Services' },
  { value: 'capital_goods', label: 'Plant, Machinery & Office Equipment (Capital Goods)' },
  { value: 'motor_vehicle_personal', label: 'Motor Vehicle / Personal Transport (Sec 17(5))' },
  { value: 'food_catering', label: 'Food, Beverages & Catering (Sec 17(5))' },
  { value: 'club_fitness', label: 'Club, Health & Fitness Membership (Sec 17(5))' },
  { value: 'employee_travel_ltc', label: 'Employee LTC / Personal Consumption (Sec 17(5))' },
  { value: 'immovable_construction', label: 'Works Contract / Immovable Property (Sec 17(5))' },
  { value: 'lost_stolen_free_samples', label: 'Lost / Stolen / Free Samples (Sec 17(5))' },
];

export default function PurchaseInvoicesPage() {
  const { isAuthenticated, guestRemaining, incrementGuestCalcCount } = useAuth();
  const { showToast } = useNotification();

  const [invoices, setInvoices] = useState([]);
  const [guestRows, setGuestRows] = useState([]);
  const [latestEntry, setLatestEntry] = useState(null);
  const [verification, setVerification] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [sortDir, setSortDir] = useState('asc');

  const { register, handleSubmit, reset } = useForm({
    defaultValues: {
      invoiceNumber: 'PUR-2026-001',
      invoiceDate: new Date().toISOString().slice(0, 10),
      supplierName: 'Karnataka Cloud & Hardware',
      supplierGstin: '',
      taxPeriod: '2026-27',
      supplierStateCode: '29',
      placeOfSupplyStateCode: '29',
      expenseCategory: 'general_business',
      isBlocked17_5: false,
      taxableValue: 60000,
      gstRate: 18,
    },
  });

  const activeLedger = isAuthenticated ? invoices : guestRows;
  const sortedLedger = useMemo(
    () => sortInvoicesByNumber(activeLedger, sortDir),
    [activeLedger, sortDir]
  );
  const sequenceInfo = useMemo(() => analyzeInvoiceSequence(activeLedger), [activeLedger]);

  const loadPurchases = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const { data } = await api.get('/business/purchase-invoices');
      setInvoices(data.invoices || []);
    } catch {
      setInvoices([]);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadPurchases();
  }, [loadPurchases]);

  const onSubmit = async (values) => {
    if (!isAuthenticated && guestRemaining <= 0) {
      showToast({
        type: 'warning',
        title: 'Guest Limit Reached',
        message: 'Sign in to save purchase invoices and track Section 17(5) ITC.',
      });
      return;
    }

    const scan = validateInvoiceData(values, activeLedger, { mode: 'purchase' });
    setVerification(scan);
    if (scan.errors.length > 0) {
      showToast({
        type: 'error',
        title: `Validation Error (${scan.errors.length})`,
        message: scan.errors[0].detail,
      });
      return;
    }

    setSubmitting(true);
    try {
      if (!isAuthenticated) {
        const { data } = await api.post('/public/calculate/gst', values);
        const breakdown = data.breakdown || data;
        const blocked =
          Boolean(values.isBlocked17_5) ||
          !['general_business', 'capital_goods'].includes(values.expenseCategory);
        const unregistered = !values.supplierGstin || values.supplierGstin.trim().length !== 15;
        const entry = {
          ...values,
          ...breakdown,
          _id: `local-pur-${Date.now()}`,
          sgstPaise: breakdown.sgstOrUtgstPaise ?? breakdown.sgstPaise ?? 0,
          itcStatus: blocked ? 'blocked_17_5' : unregistered ? 'ineligible' : 'eligible',
          blockedReason: blocked
            ? 'Blocked under GST Section 17(5).'
            : unregistered
            ? 'Ineligible u/s 16(2): Valid 15-char supplier GSTIN required.'
            : '',
          verificationStatus: scan.status,
          verificationNotes: scan.notes,
        };
        setLatestEntry(entry);
        setGuestRows((prev) => sortInvoicesByNumber([...prev, entry], 'asc'));
        incrementGuestCalcCount();
        showToast({
          type: 'success',
          title: 'ITC Preview Added',
          message: 'Sorted by voucher number in the Excel register.',
        });
      } else {
        const { data } = await api.post('/business/purchase-invoices', {
          ...values,
          verificationStatus: scan.status,
          verificationNotes: scan.notes,
        });
        setLatestEntry(data.invoice || data);
        await loadPurchases();
        reset({
          ...values,
          invoiceNumber: `PUR-2026-${String(invoices.length + 2).padStart(3, '0')}`,
        });
        showToast({
          type: 'success',
          title: 'Purchase Voucher Saved',
          message: 'Input Tax Credit evaluated u/s 16 & 17(5) and sorted in register.',
        });
      }
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Purchase Invoice Error',
        message: getApiErrorMessage(err, 'Unable to record purchase invoice.'),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (inv) => {
    if (!isAuthenticated) {
      setGuestRows((prev) => prev.filter((x) => x._id !== inv._id));
      return;
    }
    try {
      await api.delete(`/business/purchase-invoices/${inv._id}`);
      await loadPurchases();
      showToast({ type: 'success', title: 'Deleted', message: `Removed ${inv.invoiceNumber}.` });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Delete Failed',
        message: getApiErrorMessage(err, 'Could not delete purchase voucher.'),
      });
    }
  };

  const handleExportExcel = () => {
    if (!sortedLedger.length) {
      showToast({ type: 'warning', title: 'No Vouchers', message: 'Record a purchase voucher first.' });
      return;
    }
    exportInvoicesToExcel({
      purchaseInvoices: sortedLedger,
      primarySheet: 'purchase',
      fileName: `TaxIntel-Purchase-Register-${new Date().toISOString().slice(0, 10)}.xls`,
    });
    showToast({
      type: 'success',
      title: 'Excel Workbook Exported',
      message: `${sortedLedger.length} voucher(s) sorted by voucher number with live SUM formulas.`,
    });
  };

  return (
    <AppShell
      pageTitle={
        <>
          Purchase Vouchers &amp; Section 17(5) Blocked ITC
          <InfoTooltip termKey="17_5" />
        </>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-4">
          <form onSubmit={handleSubmit(onSubmit)} className="rounded-2xl gloss-card p-6 space-y-3.5">
            <div>
              <span className="text-[11px] font-mono uppercase text-sunshine">
                INPUT TAX CREDIT • SEC 16 &amp; 17(5) FILTER
                <InfoTooltip termKey="17_5" />
              </span>
              <h2 className="text-lg font-bold text-cloud mt-0.5">Record Purchase Voucher</h2>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-cloud-muted mb-1">Voucher Number *</label>
                <input
                  type="text"
                  {...register('invoiceNumber')}
                  className="w-full px-3 py-2 rounded-xl gloss-input text-xs font-mono text-cloud"
                />
              </div>
              <div>
                <label className="block text-xs text-cloud-muted mb-1">Voucher Date</label>
                <input
                  type="date"
                  {...register('invoiceDate')}
                  className="w-full px-3 py-2 rounded-xl gloss-input text-xs font-mono text-cloud"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-cloud-muted mb-1">Supplier Name</label>
                <input
                  type="text"
                  {...register('supplierName')}
                  className="w-full px-3 py-2 rounded-xl gloss-input text-xs text-cloud"
                />
              </div>
              <div>
                <label className="block text-xs text-cloud-muted mb-1">
                  Supplier GSTIN (Req. for ITC)
                </label>
                <input
                  type="text"
                  maxLength={15}
                  placeholder="29ABCDE1234F1Z5"
                  {...register('supplierGstin')}
                  className="w-full px-3 py-2 rounded-xl gloss-input text-xs font-mono uppercase text-cloud"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-cloud-muted mb-1">
                Expense / ITC Category
                <InfoTooltip termKey="17_5" />
              </label>
              <select
                {...register('expenseCategory')}
                className="w-full px-3 py-2 rounded-xl gloss-input text-xs text-cloud"
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value} className="bg-graphite text-cloud">
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-cloud-muted mb-1">Supplier State</label>
                <select
                  {...register('supplierStateCode')}
                  className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs text-cloud"
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st.code} value={st.code} className="bg-graphite text-cloud">
                      {st.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-cloud-muted mb-1">Place of Supply</label>
                <select
                  {...register('placeOfSupplyStateCode')}
                  className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs text-cloud"
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st.code} value={st.code} className="bg-graphite text-cloud">
                      {st.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-cloud-muted mb-1">Taxable Value (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  {...register('taxableValue')}
                  className="w-full px-3 py-2 rounded-xl gloss-input text-sm font-mono text-cloud"
                />
              </div>
              <div>
                <label className="block text-xs text-cloud-muted mb-1">GST Rate (%)</label>
                <select
                  {...register('gstRate')}
                  className="w-full px-3 py-2 rounded-xl gloss-input text-xs font-semibold text-sunshine"
                >
                  {[0, 5, 12, 18, 28].map((r) => (
                    <option key={r} value={r} className="bg-graphite text-cloud">
                      {r}%
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-cloud-muted cursor-pointer">
              <input type="checkbox" {...register('isBlocked17_5')} className="accent-sunshine" />
              <span>Mark explicitly as Blocked under Section 17(5)</span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl gloss-btn-primary text-sm flex items-center justify-center gap-2"
            >
              <ShoppingBag className="w-4 h-4" />
              {submitting ? 'Saving...' : isAuthenticated ? 'Save Purchase Voucher' : 'Preview ITC'}
            </button>
          </form>

          {verification && verification.status !== 'verified' && (
            <div className="rounded-2xl bg-amber-950/35 border border-amber-400/40 p-4 space-y-1.5 text-[11px]">
              {verification.checks
                .filter((c) => c.level !== 'pass')
                .map((c) => (
                  <div key={c.id} className="flex items-start gap-2">
                    {c.level === 'error' ? (
                      <XCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                    )}
                    <span className="text-cloud-muted">{c.detail}</span>
                  </div>
                ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 space-y-5">
          {latestEntry && (
            <div
              className={`rounded-2xl p-5 space-y-2 text-xs ${
                latestEntry.itcStatus !== 'eligible'
                  ? 'bg-red-950/35 border border-red-500/45'
                  : 'gloss-card-gold'
              }`}
            >
              <div className="flex items-center gap-2 font-bold">
                {latestEntry.itcStatus !== 'eligible' ? (
                  <>
                    <ShieldAlert className="w-4 h-4 text-red-400" />
                    <span className="text-red-300">
                      {latestEntry.itcStatus === 'blocked_17_5'
                        ? 'Blocked ITC under Section 17(5)'
                        : 'Ineligible ITC under Section 16(2)'}
                    </span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-sunshine" />
                    <span className="text-sunshine">Eligible Input Tax Credit</span>
                  </>
                )}
              </div>
              <p className="font-mono text-cloud">
                Total GST: {paiseToINR(latestEntry.totalGstPaise || 0, true)} • Invoice Total:{' '}
                {paiseToINR(latestEntry.totalInvoiceValuePaise || 0, true)}
              </p>
              {latestEntry.blockedReason && (
                <p className="text-red-200/90">{latestEntry.blockedReason}</p>
              )}
            </div>
          )}

          <div className="rounded-2xl gloss-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-sunshine" />
                <div>
                  <h3 className="text-sm font-bold text-cloud">
                    Purchase Excel Register (Sorted by Voucher #)
                  </h3>
                  <p className="text-[11px] text-cloud-muted">{sortedLedger.length} voucher(s)</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl gloss-btn-secondary text-[11px] font-semibold text-cloud"
                >
                  <ArrowUpDown className="w-3.5 h-3.5 text-sunshine" />
                  Voucher # {sortDir === 'asc' ? '↑' : '↓'}
                </button>
                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl gloss-btn-primary text-[11px]"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" /> Export Excel (.xls)
                </button>
              </div>
            </div>

            {sequenceInfo.missingNumbers.length > 0 && (
              <p className="rounded-xl bg-amber-950/35 border border-amber-400/40 px-3 py-2 text-[11px] text-amber-200">
                Missing voucher number(s) in sequence:{' '}
                <span className="font-mono font-semibold">{sequenceInfo.missingNumbers.join(', ')}</span>
              </p>
            )}

            {sortedLedger.length === 0 ? (
              <div className="rounded-xl bg-black/25 border border-dashed border-white/15 p-8 text-center text-xs text-cloud-muted">
                <Sparkles className="w-6 h-6 text-sunshine mx-auto mb-2" />
                No purchase vouchers recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-white/10">
                <table className="w-full text-left text-[11px] min-w-[580px]">
                  <thead>
                    <tr className="bg-black/45 border-b border-sunshine/30 font-mono uppercase text-[10px] text-sunshine">
                      <th className="py-2 px-2.5 text-center">#</th>
                      <th className="py-2 px-2.5">Voucher No.</th>
                      <th className="py-2 px-2.5">Supplier</th>
                      <th className="py-2 px-2.5 text-center">ITC</th>
                      <th className="py-2 px-2.5 text-right">Taxable</th>
                      <th className="py-2 px-2.5 text-right">Total GST</th>
                      <th className="py-2 px-2 text-center">Del</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {sortedLedger.map((inv, idx) => {
                      const st = String(inv.itcStatus || 'eligible').toLowerCase();
                      const badge =
                        st === 'eligible'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : st === 'ineligible'
                          ? 'bg-amber-500/20 text-amber-200'
                          : 'bg-red-500/20 text-red-300';
                      return (
                        <tr key={inv._id || inv.invoiceNumber} className="hover:bg-white/[0.04]">
                          <td className="py-2 px-2.5 text-center font-mono text-cloud-subtle">
                            {idx + 1}
                          </td>
                          <td className="py-2 px-2.5 font-mono font-bold text-sunshine">
                            {inv.invoiceNumber}
                          </td>
                          <td className="py-2 px-2.5 text-cloud">
                            <span className="font-medium block truncate max-w-[140px]">
                              {inv.supplierName}
                            </span>
                            {inv.supplierGstin && (
                              <span className="font-mono text-[9px] text-cloud-subtle">
                                {inv.supplierGstin}
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-2.5 text-center">
                            <span className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded-full ${badge}`}>
                              {st === 'blocked_17_5' ? '17(5) BLK' : st}
                            </span>
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono text-cloud">
                            {paiseToINR(inv.taxableValuePaise || 0, true)}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono font-bold text-sunshine">
                            {paiseToINR(inv.totalGstPaise || 0, true)}
                          </td>
                          <td className="py-2 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => handleDelete(inv)}
                              className="p-1 rounded-lg text-cloud-subtle hover:text-red-400 hover:bg-red-500/10"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
