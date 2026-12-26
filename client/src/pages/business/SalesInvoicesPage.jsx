import { useCallback, useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';
import {
  Receipt,
  FileUp,
  Pencil,
  CheckCircle2,
  Sparkles,
  Calculator,
  AlertTriangle,
  XCircle,
  ShieldCheck,
  FileSpreadsheet,
  Download,
  ArrowUpDown,
  Trash2,
  ScanSearch,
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
  extractStructuredLinesFromPdf,
  parseInvoiceTextToDraft,
  sortInvoicesByNumber,
  validateInvoiceData,
} from '../../utils/invoiceValidator';
import { exportInvoicesToCsv, exportInvoicesToExcel } from '../../utils/invoiceExcel';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

function suggestNextInvoiceNumber(existingInvoices = []) {
  if (!existingInvoices.length) return 'INV-2026-001';
  const sorted = sortInvoicesByNumber(existingInvoices, 'asc');
  const last = String(sorted[sorted.length - 1]?.invoiceNumber || '');
  const m = last.match(/^(.*?)(\d+)$/);
  if (!m) return `INV-2026-${String(existingInvoices.length + 1).padStart(3, '0')}`;
  const nextNum = String(Number(m[2]) + 1).padStart(m[2].length, '0');
  return `${m[1]}${nextNum}`;
}

export default function SalesInvoicesPage() {
  const { isAuthenticated, guestRemaining, incrementGuestCalcCount } = useAuth();
  const { showToast } = useNotification();

  const [invoices, setInvoices] = useState([]);
  const [guestExcelRows, setGuestExcelRows] = useState([]);
  const [previewCalc, setPreviewCalc] = useState(null);
  const [scannedDraft, setScannedDraft] = useState(null);
  const [verification, setVerification] = useState(null);
  const [isEditingScanned, setIsEditingScanned] = useState(false);
  const [scanningPdf, setScanningPdf] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [sortDir, setSortDir] = useState('asc');
  const [autoFeedExcel, setAutoFeedExcel] = useState(false);

  const { register, handleSubmit, reset, setValue, getValues, watch } = useForm({
    defaultValues: {
      invoiceNumber: 'INV-2026-001',
      invoiceDate: new Date().toISOString().slice(0, 10),
      customerName: 'Bengaluru Tech Solutions',
      customerGstin: '',
      hsnSac: '998314',
      taxPeriod: '2026-27',
      supplierStateCode: '29',
      placeOfSupplyStateCode: '29',
      taxableValue: 100000,
      gstRate: 18,
      isSezSupply: false,
      isReverseCharge: false,
    },
  });

  const watchedSupplierState = watch('supplierStateCode');
  const watchedPosState = watch('placeOfSupplyStateCode');
  const watchedSez = watch('isSezSupply');

  const activeLedger = isAuthenticated ? invoices : guestExcelRows;

  const sortedLedger = useMemo(
    () => sortInvoicesByNumber(activeLedger, sortDir),
    [activeLedger, sortDir]
  );

  const sequenceInfo = useMemo(
    () => analyzeInvoiceSequence(activeLedger),
    [activeLedger]
  );

  const ledgerTotals = useMemo(
    () =>
      sortedLedger.reduce(
        (acc, inv) => ({
          taxable: acc.taxable + (inv.taxableValuePaise || 0),
          cgst: acc.cgst + (inv.cgstPaise || 0),
          sgst: acc.sgst + (inv.sgstPaise || inv.sgstOrUtgstPaise || 0),
          igst: acc.igst + (inv.igstPaise || 0),
          gst: acc.gst + (inv.totalGstPaise || 0),
          total: acc.total + (inv.totalInvoiceValuePaise || 0),
        }),
        { taxable: 0, cgst: 0, sgst: 0, igst: 0, gst: 0, total: 0 }
      ),
    [sortedLedger]
  );

  const loadInvoices = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const { data } = await api.get('/business/sales-invoices');
      setInvoices(data.invoices || []);
    } catch {
      setInvoices([]);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const handlePdfUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      showToast({
        type: 'error',
        title: 'Invalid File Type',
        message: 'Please upload a valid .pdf GST Tax Invoice file.',
      });
      e.target.value = '';
      return;
    }

    setScanningPdf(true);
    try {
      const buffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
      const lines = await extractStructuredLinesFromPdf(pdf);
      const extracted = parseInvoiceTextToDraft(lines, getValues());

      const report = validateInvoiceData(extracted, activeLedger, {
        mode: 'sales',
        fromPdf: true,
      });

      setScannedDraft({
        ...extracted,
        fileName: file.name,
        fileSizeKb: Math.max(1, Math.round(file.size / 1024)),
      });
      setVerification(report);
      setIsEditingScanned(true);

      const currentKeys = getValues();
      Object.entries(extracted).forEach(([key, val]) => {
        if (key in currentKeys && val !== '' && val !== null && val !== undefined) {
          setValue(key, val);
        }
      });

      if (extracted.taxableValue > 0 && [0, 5, 12, 18, 28].includes(Number(extracted.gstRate))) {
        try {
          const { data } = await api.post('/public/calculate/gst', {
            taxableValue: extracted.taxableValue,
            gstRate: extracted.gstRate,
            supplierStateCode: extracted.supplierStateCode,
            placeOfSupplyStateCode: extracted.placeOfSupplyStateCode,
            isSezSupply: extracted.isSezSupply,
            isReverseCharge: extracted.isReverseCharge,
          });
          setPreviewCalc(data.breakdown || data);
        } catch {
          // Validation report already highlights invalid state/rate
        }
      }

      showToast({
        type:
          report.status === 'error'
            ? 'error'
            : report.status === 'warning'
            ? 'warning'
            : 'success',
        title:
          report.status === 'error'
            ? `PDF Issues Found (Score ${report.score}%)`
            : report.status === 'warning'
            ? `PDF Scanned — Review Warnings (${report.score}%)`
            : `PDF Verified Cleanly (${report.score}%)`,
        message:
          report.errors.length > 0
            ? report.errors[0].detail
            : report.warnings.length > 0
            ? `${report.warnings.length} item(s) flagged for review before feeding into Excel.`
            : 'All statutory GST fields & math checks passed.',
      });
    } catch (err) {
      const failReport = {
        status: 'error',
        score: 0,
        checks: [
          {
            id: 'pdf_read',
            label: 'PDF Parser',
            level: 'error',
            detail: err?.message || 'Unable to parse PDF structure (file may be password-protected or corrupted).',
          },
        ],
        errors: [{ detail: 'Could not read PDF file.' }],
        warnings: [],
        notes: ['[ERROR] Could not read PDF file.'],
      };
      setVerification(failReport);
      showToast({
        type: 'error',
        title: 'PDF Scan Issue',
        message: err?.message || 'Could not read embedded PDF text. Enter fields manually below.',
      });
    } finally {
      setScanningPdf(false);
      e.target.value = '';
    }
  };

  const handleDraftFieldChange = (field, rawVal) => {
    const nextVal =
      field === 'taxableValue' || field === 'gstRate' ? Number(rawVal || 0) : rawVal;

    setValue(field, nextVal);
    const updated = {
      ...(scannedDraft || getValues()),
      [field]: nextVal,
    };
    setScannedDraft(updated);
    setVerification(
      validateInvoiceData(updated, activeLedger, {
        mode: 'sales',
        fromPdf: Boolean(scannedDraft?.fileName),
      })
    );
  };

  const handleScanCurrentForm = () => {
    const vals = getValues();
    const merged = {
      ...vals,
      printedAmounts: scannedDraft?.printedAmounts,
      hasReadableText: scannedDraft?.hasReadableText,
      looksLikeInvoice: scannedDraft?.looksLikeInvoice,
      rawLinesCount: scannedDraft?.rawLinesCount,
    };
    const report = validateInvoiceData(merged, activeLedger, {
      mode: 'sales',
      fromPdf: Boolean(scannedDraft?.fileName),
    });
    setVerification(report);
    showToast({
      type: report.status === 'error' ? 'error' : report.status === 'warning' ? 'warning' : 'success',
      title: `Data Scan: ${report.status.toUpperCase()} (${report.score}%)`,
      message: `${report.errors.length} error(s), ${report.warnings.length} warning(s) detected.`,
    });
  };

  const handlePreviewOnly = async () => {
    const vals = getValues();
    handleScanCurrentForm();
    try {
      const { data } = await api.post('/public/calculate/gst', vals);
      setPreviewCalc(data.breakdown || data);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Preview Error',
        message: getApiErrorMessage(err, 'Unable to preview GST.'),
      });
    }
  };

  const onSubmit = async (values) => {
    if (!isAuthenticated && guestRemaining <= 0) {
      showToast({
        type: 'warning',
        title: 'Guest Limit Reached',
        message: 'Sign in to save sales invoices permanently to your database ledger.',
      });
      return;
    }

    const scan = validateInvoiceData(
      {
        ...values,
        printedAmounts: scannedDraft?.printedAmounts,
        hasReadableText: scannedDraft?.hasReadableText,
        looksLikeInvoice: scannedDraft?.looksLikeInvoice,
        rawLinesCount: scannedDraft?.rawLinesCount,
      },
      activeLedger,
      { mode: 'sales', fromPdf: Boolean(scannedDraft?.fileName) }
    );
    setVerification(scan);

    if (scan.errors.length > 0) {
      showToast({
        type: 'error',
        title: `Blocked: ${scan.errors.length} Error(s) Found`,
        message: scan.errors[0].detail,
      });
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...values,
        sourceType: scannedDraft?.fileName ? 'pdf_upload' : 'manual',
        verificationStatus: scan.status,
        verificationNotes: scan.notes,
      };

      let nextList = activeLedger;
      if (!isAuthenticated) {
        const { data } = await api.post('/public/calculate/gst', values);
        const breakdown = data.breakdown || data;
        const row = {
          ...payload,
          ...breakdown,
          _id: `local-${Date.now()}`,
          sgstPaise: breakdown.sgstOrUtgstPaise ?? breakdown.sgstPaise ?? 0,
        };
        setPreviewCalc(breakdown);
        nextList = sortInvoicesByNumber([...guestExcelRows, row], 'asc');
        setGuestExcelRows(nextList);
        incrementGuestCalcCount();
        showToast({
          type: 'success',
          title: 'Added to Excel Register',
          message: `Invoice ${values.invoiceNumber} sorted by number in the Excel sheet.`,
        });
      } else {
        const { data } = await api.post('/business/sales-invoices', payload);
        const saved = data.invoice || data;
        setPreviewCalc(saved);
        const refreshedRes = await api.get('/business/sales-invoices');
        nextList = refreshedRes.data?.invoices || [];
        setInvoices(nextList);
        showToast({
          type: 'success',
          title: 'Saved & Fed to Excel Register',
          message: `Invoice ${saved.invoiceNumber} verified (${scan.score}%) and sorted by number.`,
        });
      }

      if (autoFeedExcel) {
        exportInvoicesToExcel({
          salesInvoices: nextList,
          primarySheet: 'sales',
          fileName: `TaxIntel-Sales-Register-${new Date().toISOString().slice(0, 10)}.xls`,
        });
      }

      const nextNo = suggestNextInvoiceNumber(nextList);
      setScannedDraft(null);
      setIsEditingScanned(false);
      reset({
        ...values,
        invoiceNumber: nextNo,
        customerGstin: '',
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Save Error',
        message: getApiErrorMessage(err, 'Unable to save sales invoice.'),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (inv) => {
    if (!isAuthenticated) {
      setGuestExcelRows((prev) => prev.filter((x) => x._id !== inv._id));
      return;
    }
    try {
      await api.delete(`/business/sales-invoices/${inv._id}`);
      await loadInvoices();
      showToast({
        type: 'success',
        title: 'Invoice Deleted',
        message: `Removed ${inv.invoiceNumber} from ledger & Excel register.`,
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Delete Failed',
        message: getApiErrorMessage(err, 'Unable to delete invoice.'),
      });
    }
  };

  const handleExportExcel = () => {
    if (sortedLedger.length === 0) {
      showToast({
        type: 'warning',
        title: 'No Invoices to Export',
        message: 'Add or scan at least one sales invoice first.',
      });
      return;
    }
    exportInvoicesToExcel({
      salesInvoices: sortedLedger,
      primarySheet: 'sales',
      fileName: `TaxIntel-Sales-Register-${new Date().toISOString().slice(0, 10)}.xls`,
    });
    showToast({
      type: 'success',
      title: 'Excel Workbook Downloaded',
      message: `${sortedLedger.length} invoice(s) fed in strict invoice-number order with live SUM formulas.`,
    });
  };

  const handleExportCsv = () => {
    if (sortedLedger.length === 0) {
      showToast({ type: 'warning', title: 'Empty Register', message: 'Add invoices before exporting.' });
      return;
    }
    exportInvoicesToCsv(sortedLedger, 'sales');
    showToast({ type: 'success', title: 'CSV Downloaded', message: 'Sorted by invoice number (UTF-8).' });
  };

  const isInterStatePreview =
    Boolean(watchedSez) || String(watchedSupplierState) !== String(watchedPosState);

  return (
    <AppShell
      pageTitle={
        <>
          Sales Invoices, PDF Verification &amp; Excel Register
          <InfoTooltip termKey="gst_split" />
        </>
      }
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: PDF Scanner + Verification Scorecard + Form */}
          <div className="lg:col-span-5 space-y-4">
            {/* Glossy PDF Scanner Card */}
            <div className="rounded-2xl gloss-card-gold p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileUp className="w-4 h-4 text-sunshine" />
                  <h2 className="text-sm font-bold text-cloud">
                    PDF Invoice Scanner &amp; Validator
                    <InfoTooltip
                      title="Thorough PDF Invoice Scanner"
                      whatIsIt="Reconstructs lines by X/Y coordinates from PDF invoices, checks GSTIN Mod-36 checksum, state codes, duplicate numbers, and cross-checks PDF printed GST totals against statutory math."
                      whereToGet="Upload a text-based PDF tax invoice. Scanned image-only PDFs are flagged immediately."
                    />
                  </h2>
                </div>
                <label className="px-3.5 py-1.5 rounded-xl gloss-btn-primary text-xs cursor-pointer shrink-0">
                  {scanningPdf ? 'Scanning...' : 'Upload PDF'}
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={handlePdfUpload}
                    className="hidden"
                  />
                </label>
              </div>

              <p className="text-[11px] text-cloud-muted">
                Checks GSTIN format &amp; Mod-36 checksum, duplicate invoice #, state prefix match,
                tax head (IGST vs CGST/SGST), and ₹ math accuracy.
              </p>

              {scannedDraft && (
                <div className="rounded-xl bg-black/30 border border-white/10 p-3.5 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-sunshine truncate">
                      {scannedDraft.fileName} ({scannedDraft.fileSizeKb} KB)
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsEditingScanned((prev) => !prev)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-cloud hover:text-sunshine shrink-0"
                    >
                      <Pencil className="w-3 h-3" />
                      {isEditingScanned ? 'Hide' : 'Quick Edit'}
                    </button>
                  </div>

                  {isEditingScanned && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div>
                        <label className="block text-[10px] text-cloud-muted mb-0.5">Invoice #</label>
                        <input
                          type="text"
                          value={scannedDraft.invoiceNumber || ''}
                          onChange={(e) => handleDraftFieldChange('invoiceNumber', e.target.value)}
                          className="w-full px-2 py-1 rounded-lg gloss-input text-xs font-mono text-cloud"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-cloud-muted mb-0.5">Taxable (₹)</label>
                        <input
                          type="number"
                          value={scannedDraft.taxableValue ?? 0}
                          onChange={(e) => handleDraftFieldChange('taxableValue', e.target.value)}
                          className="w-full px-2 py-1 rounded-lg gloss-input text-xs font-mono text-cloud"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-cloud-muted mb-0.5">Customer GSTIN</label>
                        <input
                          type="text"
                          maxLength={15}
                          value={scannedDraft.customerGstin || ''}
                          onChange={(e) =>
                            handleDraftFieldChange('customerGstin', e.target.value.toUpperCase())
                          }
                          className="w-full px-2 py-1 rounded-lg gloss-input text-xs font-mono uppercase text-cloud"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-cloud-muted mb-0.5">Date</label>
                        <input
                          type="text"
                          value={scannedDraft.invoiceDate || ''}
                          onChange={(e) => handleDraftFieldChange('invoiceDate', e.target.value)}
                          className="w-full px-2 py-1 rounded-lg gloss-input text-xs font-mono text-cloud"
                        />
                      </div>
                    </div>
                  )}

                  {scannedDraft.printedAmounts &&
                    (scannedDraft.printedAmounts.grandTotal ||
                      scannedDraft.printedAmounts.totalGst) && (
                      <div className="flex flex-wrap gap-2 pt-1 border-t border-white/10 text-[10px] font-mono text-cloud-muted">
                        <span>PDF Taxable: ₹{scannedDraft.printedAmounts.taxableValue ?? '—'}</span>
                        <span>PDF GST: ₹{scannedDraft.printedAmounts.totalGst ?? '—'}</span>
                        <span>PDF Total: ₹{scannedDraft.printedAmounts.grandTotal ?? '—'}</span>
                      </div>
                    )}
                </div>
              )}
            </div>

            {/* Thorough Verification Scorecard */}
            {verification && (
              <div
                className={`rounded-2xl p-4 space-y-3 text-xs border backdrop-blur-xl ${
                  verification.status === 'error'
                    ? 'bg-red-950/40 border-red-500/45 shadow-lg shadow-red-950/30'
                    : verification.status === 'warning'
                    ? 'bg-amber-950/35 border-amber-400/45 shadow-lg shadow-amber-950/25'
                    : 'bg-emerald-950/35 border-emerald-400/45 shadow-lg shadow-emerald-950/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold">
                    {verification.status === 'error' ? (
                      <XCircle className="w-4 h-4 text-red-400" />
                    ) : verification.status === 'warning' ? (
                      <AlertTriangle className="w-4 h-4 text-amber-300" />
                    ) : (
                      <ShieldCheck className="w-4 h-4 text-emerald-300" />
                    )}
                    <span className="text-cloud">
                      {verification.status === 'error'
                        ? 'Data Errors Detected'
                        : verification.status === 'warning'
                        ? 'Verified With Warnings'
                        : 'All Checks Passed'}
                    </span>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-mono text-[11px] font-bold ${
                      verification.status === 'error'
                        ? 'bg-red-500/20 text-red-300'
                        : verification.status === 'warning'
                        ? 'bg-amber-500/20 text-amber-200'
                        : 'bg-emerald-500/20 text-emerald-200'
                    }`}
                  >
                    {verification.score}%
                  </span>
                </div>

                <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
                  {verification.checks.map((c) => (
                    <div
                      key={`${c.id}-${c.label}`}
                      className="flex items-start gap-2 rounded-lg bg-black/25 px-2.5 py-1.5"
                    >
                      {c.level === 'error' ? (
                        <XCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                      ) : c.level === 'warning' ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <span className="font-semibold text-cloud">{c.label}: </span>
                        <span className="text-cloud-muted">{c.detail}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Invoice Form */}
            <form onSubmit={handleSubmit(onSubmit)} className="rounded-2xl gloss-card p-6 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-cloud">Create Sales Invoice</h2>
                <span
                  className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded-full ${
                    isInterStatePreview
                      ? 'bg-indigo-500/20 text-indigo-200 border border-indigo-400/30'
                      : 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                  }`}
                >
                  {isInterStatePreview ? 'IGST (Inter-State)' : 'CGST + SGST/UTGST'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-cloud-muted mb-1">Invoice Number *</label>
                  <input
                    type="text"
                    {...register('invoiceNumber')}
                    className="w-full px-3 py-2 rounded-xl gloss-input text-xs font-mono text-cloud"
                  />
                </div>
                <div>
                  <label className="block text-xs text-cloud-muted mb-1">Invoice Date</label>
                  <input
                    type="date"
                    {...register('invoiceDate')}
                    className="w-full px-3 py-2 rounded-xl gloss-input text-xs font-mono text-cloud"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-cloud-muted mb-1">Customer Name</label>
                  <input
                    type="text"
                    {...register('customerName')}
                    className="w-full px-3 py-2 rounded-xl gloss-input text-xs text-cloud"
                  />
                </div>
                <div>
                  <label className="block text-xs text-cloud-muted mb-1">Customer GSTIN</label>
                  <input
                    type="text"
                    maxLength={15}
                    placeholder="29ABCDE1234F1Z5"
                    {...register('customerGstin')}
                    className="w-full px-3 py-2 rounded-xl gloss-input text-xs font-mono uppercase text-cloud"
                  />
                </div>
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

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs text-cloud-muted mb-1">Taxable (₹) *</label>
                  <input
                    type="number"
                    step="0.01"
                    {...register('taxableValue')}
                    className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs font-mono text-cloud"
                  />
                </div>
                <div>
                  <label className="block text-xs text-cloud-muted mb-1">GST Rate</label>
                  <select
                    {...register('gstRate')}
                    className="w-full px-2 py-2 rounded-xl gloss-input text-xs font-semibold text-sunshine"
                  >
                    {[0, 5, 12, 18, 28].map((r) => (
                      <option key={r} value={r} className="bg-graphite text-cloud">
                        {r}%
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-cloud-muted mb-1">HSN / SAC</label>
                  <input
                    type="text"
                    placeholder="998314"
                    {...register('hsnSac')}
                    className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs font-mono text-cloud"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-[11px] text-cloud-muted pt-0.5">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" {...register('isSezSupply')} className="accent-sunshine" />
                  <span>SEZ Supply (IGST)</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" {...register('isReverseCharge')} className="accent-sunshine" />
                  <span>Reverse Charge</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-sunshine">
                  <input
                    type="checkbox"
                    checked={autoFeedExcel}
                    onChange={(e) => setAutoFeedExcel(e.target.checked)}
                    className="accent-sunshine"
                  />
                  <span>Auto-download Excel on Save</span>
                </label>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleScanCurrentForm}
                  className="py-2.5 px-2 rounded-xl gloss-btn-secondary text-[11px] font-bold text-cloud flex items-center justify-center gap-1"
                >
                  <ScanSearch className="w-3.5 h-3.5 text-sunshine" /> Verify
                </button>
                <button
                  type="button"
                  onClick={handlePreviewOnly}
                  className="py-2.5 px-2 rounded-xl gloss-btn-secondary text-[11px] font-bold text-cloud flex items-center justify-center gap-1"
                >
                  <Calculator className="w-3.5 h-3.5 text-sunshine" /> Preview
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="py-2.5 px-2 rounded-xl gloss-btn-primary text-[11px] flex items-center justify-center gap-1"
                >
                  <Receipt className="w-3.5 h-3.5" />
                  {submitting ? 'Saving...' : 'Save & Feed'}
                </button>
              </div>
            </form>
          </div>

          {/* Right Column: Live GST Breakdown + Excel Register Table */}
          <div className="lg:col-span-7 space-y-5">
            {previewCalc && (
              <div className="rounded-2xl gloss-card-gold p-5 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sunshine font-bold">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      GST Breakdown ({String(previewCalc.supplyType || 'intra_state').toUpperCase()})
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-cloud-muted">
                    Rate: {previewCalc.gstRate}%
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-xl bg-black/30 border border-white/10">
                    <span className="text-[10px] uppercase text-cloud-subtle">CGST</span>
                    <p className="font-mono font-bold text-cloud mt-0.5">
                      {paiseToINR(previewCalc.cgstPaise || 0, true)}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-black/30 border border-white/10">
                    <span className="text-[10px] uppercase text-cloud-subtle">
                      {previewCalc.localTaxLabel || 'SGST'}
                    </span>
                    <p className="font-mono font-bold text-cloud mt-0.5">
                      {paiseToINR(previewCalc.sgstOrUtgstPaise ?? previewCalc.sgstPaise ?? 0, true)}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-black/30 border border-white/10">
                    <span className="text-[10px] uppercase text-cloud-subtle">IGST</span>
                    <p className="font-mono font-bold text-cloud mt-0.5">
                      {paiseToINR(previewCalc.igstPaise || 0, true)}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-sunshine/10 border border-sunshine/45">
                    <span className="text-[10px] uppercase text-sunshine">Total Value</span>
                    <p className="font-mono font-bold text-sunshine mt-0.5">
                      {paiseToINR(previewCalc.totalInvoiceValuePaise || 0, true)}
                    </p>
                  </div>
                </div>
                {previewCalc.legalRuleExplanation && (
                  <p className="text-[11px] text-cloud-muted">{previewCalc.legalRuleExplanation}</p>
                )}
              </div>
            )}

            {/* Excel-Style Sorted Invoice Register */}
            <div className="rounded-2xl gloss-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <FileSpreadsheet className="w-5 h-5 text-sunshine" />
                  <div>
                    <h3 className="text-sm font-bold text-cloud">
                      Tax Invoice Excel Register (Sorted by Invoice #)
                    </h3>
                    <p className="text-[11px] text-cloud-muted">
                      {sortedLedger.length} invoice(s) • Natural numeric order (e.g. INV-2 before INV-10)
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl gloss-btn-secondary text-[11px] font-semibold text-cloud"
                  >
                    <ArrowUpDown className="w-3.5 h-3.5 text-sunshine" />
                    Inv # {sortDir === 'asc' ? '↑' : '↓'}
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl gloss-btn-secondary text-[11px] font-semibold text-cloud"
                  >
                    <Download className="w-3.5 h-3.5 text-sunshine" /> CSV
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

              {(sequenceInfo.duplicates.length > 0 || sequenceInfo.missingNumbers.length > 0) && (
                <div className="rounded-xl bg-amber-950/35 border border-amber-400/40 px-3.5 py-2.5 text-[11px] space-y-1">
                  {sequenceInfo.duplicates.length > 0 && (
                    <p className="text-red-300 font-semibold">
                      Duplicate invoice number(s) found: {sequenceInfo.duplicates.join(', ')}
                    </p>
                  )}
                  {sequenceInfo.missingNumbers.length > 0 && (
                    <p className="text-amber-200">
                      Sequence gap detected — missing invoice number(s):{' '}
                      <span className="font-mono font-semibold">
                        {sequenceInfo.missingNumbers.join(', ')}
                      </span>
                    </p>
                  )}
                </div>
              )}

              {sortedLedger.length === 0 ? (
                <div className="rounded-xl bg-black/25 border border-dashed border-white/15 p-10 text-center text-xs text-cloud-muted">
                  <Sparkles className="w-6 h-6 text-sunshine mx-auto mb-2" />
                  No sales invoices yet. Upload a PDF or save an invoice to auto-feed it into this
                  Excel register sorted by invoice number.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-white/10">
                  <table className="w-full text-left text-[11px] min-w-[720px]">
                    <thead>
                      <tr className="bg-black/45 border-b border-sunshine/30 font-mono uppercase text-[10px] text-sunshine">
                        <th className="py-2.5 px-2.5 text-center">#</th>
                        <th className="py-2.5 px-2.5">Invoice No.</th>
                        <th className="py-2.5 px-2.5">Customer</th>
                        <th className="py-2.5 px-2.5 text-center">POS</th>
                        <th className="py-2.5 px-2.5 text-right">Taxable (₹)</th>
                        <th className="py-2.5 px-2.5 text-right">CGST</th>
                        <th className="py-2.5 px-2.5 text-right">SGST/UT</th>
                        <th className="py-2.5 px-2.5 text-right">IGST</th>
                        <th className="py-2.5 px-2.5 text-right">Total (₹)</th>
                        <th className="py-2.5 px-2.5 text-center">Status</th>
                        <th className="py-2.5 px-2 text-center">Del</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {sortedLedger.map((inv, idx) => {
                        const st = inv.verificationStatus || 'verified';
                        const badgeClass =
                          st === 'error'
                            ? 'bg-red-500/20 text-red-300'
                            : st === 'warning'
                            ? 'bg-amber-500/20 text-amber-200'
                            : 'bg-emerald-500/20 text-emerald-300';
                        return (
                          <tr
                            key={inv._id || inv.invoiceNumber}
                            className="hover:bg-white/[0.04] transition-colors"
                          >
                            <td className="py-2 px-2.5 text-center font-mono text-cloud-subtle">
                              {idx + 1}
                            </td>
                            <td className="py-2 px-2.5 font-mono font-bold text-sunshine">
                              {inv.invoiceNumber}
                              {inv.invoiceDate && (
                                <span className="block text-[9px] font-normal text-cloud-subtle">
                                  {inv.invoiceDate}
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-2.5 text-cloud">
                              <span className="font-medium block truncate max-w-[140px]">
                                {inv.customerName}
                              </span>
                              {inv.customerGstin && (
                                <span className="font-mono text-[9px] text-cloud-subtle">
                                  {inv.customerGstin}
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-2.5 text-center font-mono text-cloud-muted">
                              {inv.placeOfSupplyStateCode || '—'}
                            </td>
                            <td className="py-2 px-2.5 text-right font-mono text-cloud">
                              {paiseToINR(inv.taxableValuePaise || 0, true)}
                            </td>
                            <td className="py-2 px-2.5 text-right font-mono text-cloud-muted">
                              {paiseToINR(inv.cgstPaise || 0, true)}
                            </td>
                            <td className="py-2 px-2.5 text-right font-mono text-cloud-muted">
                              {paiseToINR(inv.sgstPaise ?? inv.sgstOrUtgstPaise ?? 0, true)}
                            </td>
                            <td className="py-2 px-2.5 text-right font-mono text-cloud-muted">
                              {paiseToINR(inv.igstPaise || 0, true)}
                            </td>
                            <td className="py-2 px-2.5 text-right font-mono font-bold text-sunshine">
                              {paiseToINR(inv.totalInvoiceValuePaise || 0, true)}
                            </td>
                            <td className="py-2 px-2.5 text-center">
                              <span
                                className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded-full ${badgeClass}`}
                              >
                                {st}
                              </span>
                            </td>
                            <td className="py-2 px-2 text-center">
                              <button
                                type="button"
                                onClick={() => handleDelete(inv)}
                                title="Delete invoice"
                                className="p-1 rounded-lg text-cloud-subtle hover:text-red-400 hover:bg-red-500/10 transition"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="bg-sunshine/10 border-t-2 border-sunshine/40 font-mono font-bold text-[11px] text-cloud">
                        <td colSpan={4} className="py-2.5 px-2.5 text-sunshine">
                          TOTAL ({sortedLedger.length} Invoices)
                        </td>
                        <td className="py-2.5 px-2.5 text-right">
                          {paiseToINR(ledgerTotals.taxable, true)}
                        </td>
                        <td className="py-2.5 px-2.5 text-right">
                          {paiseToINR(ledgerTotals.cgst, true)}
                        </td>
                        <td className="py-2.5 px-2.5 text-right">
                          {paiseToINR(ledgerTotals.sgst, true)}
                        </td>
                        <td className="py-2.5 px-2.5 text-right">
                          {paiseToINR(ledgerTotals.igst, true)}
                        </td>
                        <td className="py-2.5 px-2.5 text-right text-sunshine">
                          {paiseToINR(ledgerTotals.total, true)}
                        </td>
                        <td colSpan={2} />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
