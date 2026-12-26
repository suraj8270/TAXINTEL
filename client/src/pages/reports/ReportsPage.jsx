import { useEffect, useState } from 'react';
import { FileSpreadsheet, Download, Printer } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import AppShell from '../../components/layout/AppShell';
import InfoTooltip from '../../components/common/InfoTooltip';
import { paiseToINR } from '../../utils/formatCurrency';
import { exportInvoicesToExcel } from '../../utils/invoiceExcel';

export default function ReportsPage() {
  const { isAuthenticated, dbUser, waitForRoleSync } = useAuth();
  const activeWorkspace = dbUser?.role || 'individual';
  const workspaceLabel =
    activeWorkspace === 'ca'
      ? 'CA Portal'
      : activeWorkspace === 'business'
      ? 'Business'
      : 'Individual';
  const { showToast } = useNotification();

  const [report, setReport] = useState({
    totalCalculations: 0,
    totalOutputGstPaise: 0,
    eligibleItcPaise: 0,
    netGstPayablePaise: 0,
  });
  const [historyRows, setHistoryRows] = useState([]);
  const [salesInvoices, setSalesInvoices] = useState([]);
  const [purchaseInvoices, setPurchaseInvoices] = useState([]);

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    Promise.resolve(typeof waitForRoleSync === 'function' ? waitForRoleSync() : null)
      .then(() =>
        Promise.all([
          api.get('/reports/summary', { params: { workspace: activeWorkspace } }),
          api.get('/history', { params: { taxYear: 'all', workspace: activeWorkspace } }),
          api.get('/business/sales-invoices').catch(() => ({ data: { invoices: [] } })),
          api.get('/business/purchase-invoices').catch(() => ({ data: { invoices: [] } })),
        ])
      )
      .then(([repRes, histRes, salesRes, purRes]) => {
        if (!active) return;
        if (repRes.data?.report) {
          setReport(repRes.data.report);
        }
        setHistoryRows(histRes.data?.history || []);
        setSalesInvoices(salesRes.data?.invoices || []);
        setPurchaseInvoices(purRes.data?.invoices || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAuthenticated, activeWorkspace, waitForRoleSync]);

  const handleExportExcelWorkbook = () => {
    exportInvoicesToExcel({
      salesInvoices,
      purchaseInvoices,
      fileName: `TaxIntel-Consolidated-GST-Workbook-${new Date().toISOString().slice(0, 10)}.xls`,
    });
    showToast({
      type: 'success',
      title: 'Excel Workbook Exported',
      message: `Included ${salesInvoices.length} sales & ${purchaseInvoices.length} purchase invoices sorted by invoice number.`,
    });
  };

  const handleExportCsv = () => {
    const headers = ['Date', 'Tax Year', 'Engine', 'Summary', 'Net Tax (INR)', 'Review Status'];
    const rows = historyRows.map((r) => [
      r.createdAt ? new Date(r.createdAt).toISOString().slice(0, 10) : '',
      r.taxYear || '',
      r.engineType || '',
      `"${String(r.summary || '').replace(/"/g, '""')}"`,
      ((r.netTaxPayablePaise || 0) / 100).toFixed(2),
      r.reviewStatus || 'pending',
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `taxintel-audit-report-${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast({
      type: 'success',
      title: 'CSV Exported',
      message: 'Statutory summary and calculation records downloaded.',
    });
  };

  return (
    <AppShell
      pageTitle={
        <>
          Consolidated Tax &amp; GST Audit Report
          <InfoTooltip
            title="Consolidated Audit Report"
            whatIsIt="Aggregates saved income tax simulations, output GST liability, eligible ITC, and net cash GST payable for Excel/CSV export or printing."
            whereToGet="Computed directly from your stored calculations and GST sales/purchase ledgers using Rule 88A set-off."
          />
        </>
      }
    >
      <div className="space-y-6">
        <div className="rounded-2xl gloss-card p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-sunshine" />
            <div>
              <h2 className="text-sm font-bold text-cloud">
                {workspaceLabel} Audit Summary
              </h2>
              <p className="text-xs text-cloud-muted">
                Export multi-sheet Excel workbooks sorted by invoice number, CSV logs, or print statements.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportExcelWorkbook}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl gloss-btn-primary text-xs"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" /> Export GST Excel (.xls)
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl gloss-btn-secondary text-xs font-bold text-cloud"
            >
              <Download className="w-3.5 h-3.5 text-sunshine" /> Export CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl gloss-btn-secondary text-xs font-bold text-cloud"
            >
              <Printer className="w-3.5 h-3.5 text-sunshine" /> Print Report
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl gloss-card p-5">
            <span className="text-[11px] font-mono uppercase text-cloud-subtle">
              Saved Computations
            </span>
            <p className="text-2xl font-bold font-mono text-cloud mt-1">
              {report.totalCalculations ?? 0}
            </p>
          </div>

          <div className="rounded-2xl gloss-card p-5">
            <span className="text-[11px] font-mono uppercase text-cloud-subtle">
              Total Output GST
              <InfoTooltip termKey="gst_split" />
            </span>
            <p className="text-2xl font-bold font-mono text-cloud mt-1">
              {paiseToINR(report.totalOutputGstPaise ?? 0)}
            </p>
          </div>

          <div className="rounded-2xl gloss-card p-5">
            <span className="text-[11px] font-mono uppercase text-cloud-subtle">
              Eligible Input ITC
              <InfoTooltip termKey="17_5" />
            </span>
            <p className="text-2xl font-bold font-mono text-sunshine mt-1">
              {paiseToINR(report.eligibleItcPaise ?? 0)}
            </p>
          </div>

          <div className="rounded-2xl gloss-card-gold p-5">
            <span className="text-[11px] font-mono uppercase text-sunshine">
              Net GST Payable (Rule 88A)
              <InfoTooltip termKey="gst_split" />
            </span>
            <p className="text-2xl font-bold font-mono text-cloud mt-1">
              {paiseToINR(report.netGstPayablePaise ?? 0)}
            </p>
          </div>
        </div>

        <div className="rounded-2xl gloss-card p-6">
          <h3 className="text-sm font-bold text-cloud mb-4">Audit Ledger Entries</h3>
          {historyRows.length === 0 ? (
            <p className="text-xs text-cloud-muted">No audit entries recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-[11px] font-mono uppercase text-cloud-subtle">
                    <th className="py-2 pr-4">Year</th>
                    <th className="py-2 pr-4">Engine</th>
                    <th className="py-2 pr-4">Summary</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 text-right">Net Liability</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {historyRows.map((row) => (
                    <tr key={row._id} className="hover:bg-white/[0.03]">
                      <td className="py-2.5 pr-4 font-mono text-cloud-muted">{row.taxYear}</td>
                      <td className="py-2.5 pr-4 font-mono uppercase text-sunshine">
                        {row.engineType}
                      </td>
                      <td className="py-2.5 pr-4 text-cloud">{row.summary}</td>
                      <td className="py-2.5 pr-4 font-mono uppercase text-cloud-muted">
                        {row.reviewStatus || 'pending'}
                      </td>
                      <td className="py-2.5 text-right font-mono font-bold text-cloud">
                        {paiseToINR(row.netTaxPayablePaise || 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
