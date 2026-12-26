import { useState } from 'react';
import { Briefcase, Sparkles, CheckCircle2, Plus, Trash2, Calculator } from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import AppShell from '../../components/layout/AppShell';
import InfoTooltip from '../../components/common/InfoTooltip';
import IncomeTaxCalculatorPanel from '../../components/tax/IncomeTaxCalculatorPanel';
import { paiseToINR } from '../../utils/formatCurrency';
import {
  COMMON_OTHER_SECTIONS,
  FINANCIAL_YEAR_OPTIONS,
  RESIDENTIAL_STATUS_OPTIONS,
} from '../../utils/taxConstants';

export default function FreelancerTaxPage() {
  const { isAuthenticated, guestRemaining, incrementGuestCalcCount } = useAuth();
  const { showToast } = useNotification();

  const [activeTab, setActiveTab] = useState('44ada'); // '44ada' | 'full_tax'
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    taxYear: '2026-27',
    regime: 'new',
    residentialStatus: 'resident',
    grossReceipts: 4200000,
    actualExpenses: 1100000,
    digitalReceiptShare: 95,
    salaryIncome: 0,
    housePropertyIncome: 0,
    capitalGainsIncome: 0,
    otherIncome: 0,
    tdsDeducted194J: 0,
    section80C: 150000,
    section80D: 25000,
  });

  const [otherDeductions, setOtherDeductions] = useState([]);

  const updateField = (k, v) => setForm((prev) => ({ ...prev, [k]: v }));
  const addDeduction = () =>
    setOtherDeductions((prev) => [...prev, { id: `${Date.now()}-${prev.length}`, section: '', amount: '' }]);
  const updateDeduction = (id, field, val) =>
    setOtherDeductions((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: val } : r)));
  const removeDeduction = (id) =>
    setOtherDeductions((prev) => prev.filter((r) => r.id !== id));

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!isAuthenticated && guestRemaining <= 0) {
      showToast({
        type: 'warning',
        title: 'Guest Limit Reached',
        message: 'Sign in for unlimited 44ADA simulations and saved history.',
      });
      return;
    }

    setLoading(true);
    try {
      const endpoint = isAuthenticated
        ? '/individual/freelancer/calculate'
        : '/public/calculate/freelancer';

      const payload = {
        ...form,
        otherDeductions: otherDeductions
          .filter((d) => Number(d.amount) > 0)
          .map((d) => ({ section: d.section || 'Other', amount: Number(d.amount) })),
      };

      const { data } = await api.post(endpoint, payload);
      setResult(data.result || data);

      if (!isAuthenticated) {
        incrementGuestCalcCount();
      } else {
        showToast({
          type: 'success',
          title: 'Section 44ADA Saved',
          message: 'Freelancer presumptive vs. actual books comparison recorded.',
        });
      }
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Calculation Error',
        message: getApiErrorMessage(err, 'Unable to compute Section 44ADA tax.'),
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell
      pageTitle={
        <>
          Freelancer Workspace — Sec 44ADA &amp; Full Tax Calculator
          <InfoTooltip termKey="44ada" />
        </>
      }
    >
      <div className="space-y-5">
        <div className="inline-flex rounded-xl p-1 bg-black/35 border border-white/10">
          <button
            type="button"
            onClick={() => setActiveTab('44ada')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
              activeTab === '44ada' ? 'gloss-btn-primary' : 'text-cloud-muted hover:text-cloud'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" /> Section 44ADA Presumptive
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('full_tax')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
              activeTab === 'full_tax' ? 'gloss-btn-primary' : 'text-cloud-muted hover:text-cloud'
            }`}
          >
            <Calculator className="w-3.5 h-3.5" /> 5-Head Tax Calculator &amp; Comparer
          </button>
        </div>

        {activeTab === 'full_tax' ? (
          <IncomeTaxCalculatorPanel defaultMode="calculator" saveEndpoint="/individual/calculate" />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={onSubmit} className="lg:col-span-5 rounded-2xl gloss-card p-6 space-y-4 h-fit">
              <div>
                <span className="text-[11px] font-mono uppercase text-sunshine">
                  50% DEEMED PROFIT • ₹50L / ₹75L DIGITAL CAP
                  <InfoTooltip termKey="44ada" />
                </span>
                <h2 className="text-lg font-bold text-cloud mt-0.5">Receipts, All 5 Heads &amp; Deductions</h2>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-cloud-muted mb-1">Financial Year (PY)</label>
                  <select
                    value={form.taxYear}
                    onChange={(e) => updateField('taxYear', e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs font-semibold text-sunshine"
                  >
                    {FINANCIAL_YEAR_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value} className="bg-graphite text-cloud">
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-cloud-muted mb-1">Tax Regime</label>
                  <select
                    value={form.regime}
                    onChange={(e) => updateField('regime', e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs text-cloud"
                  >
                    <option value="new" className="bg-graphite text-cloud">New Regime (115BAC / Sec 202)</option>
                    <option value="old" className="bg-graphite text-cloud">Old Regime</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs text-cloud-muted mb-1">
                  Residential Status
                  <InfoTooltip
                    title="Residential Status & Sec 44ADA"
                    whatIsIt="ROR and RNOR qualify for Section 44ADA / Sec 58 presumptive taxation and Sec 87A/156 rebate. NRI (Non-Resident) is disqualified from presumptive taxation."
                    whereToGet="Based on days stayed in India during the Financial Year (Previous Year)."
                  />
                </label>
                <select
                  value={form.residentialStatus}
                  onChange={(e) => updateField('residentialStatus', e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs text-cloud"
                >
                  {RESIDENTIAL_STATUS_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value} className="bg-graphite text-cloud">
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] text-cloud-muted mb-1">Gross Receipts (₹)</label>
                  <input
                    type="number"
                    value={form.grossReceipts}
                    onChange={(e) => updateField('grossReceipts', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl gloss-input text-xs font-mono text-cloud"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-cloud-muted mb-1">Actual Expenses</label>
                  <input
                    type="number"
                    value={form.actualExpenses}
                    onChange={(e) => updateField('actualExpenses', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl gloss-input text-xs font-mono text-cloud"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-cloud-muted mb-1">Digital %</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={form.digitalReceiptShare}
                    onChange={(e) => updateField('digitalReceiptShare', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl gloss-input text-xs font-mono text-cloud"
                  />
                </div>
              </div>

              {/* Additional 4 Income Heads */}
              <div className="border-t border-white/10 pt-3 space-y-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-sunshine">
                  Other Income Heads (₹)
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] text-cloud-muted mb-0.5">Salary Income</label>
                    <input
                      type="number"
                      value={form.salaryIncome}
                      onChange={(e) => updateField('salaryIncome', e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl gloss-input text-xs font-mono text-cloud"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-cloud-muted mb-0.5">House Property</label>
                    <input
                      type="number"
                      placeholder="0 or -ve loss"
                      value={form.housePropertyIncome}
                      onChange={(e) => updateField('housePropertyIncome', e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl gloss-input text-xs font-mono text-cloud"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-cloud-muted mb-0.5">
                      Capital Gains
                      <InfoTooltip
                        title="Capital Gains (Normal vs Special Rate)"
                        whatIsIt="Quick combined input taxed at slab rate here. For exact STCG 111A (20%) & LTCG 112A (12.5% above ₹1.25L), use the 5-Head Tax Calculator & Comparer tab above."
                        whereToGet="Broker annual Capital Gains statement or AIS."
                      />
                    </label>
                    <input
                      type="number"
                      value={form.capitalGainsIncome}
                      onChange={(e) => updateField('capitalGainsIncome', e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl gloss-input text-xs font-mono text-cloud"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-cloud-muted mb-0.5">Other Sources</label>
                    <input
                      type="number"
                      value={form.otherIncome}
                      onChange={(e) => updateField('otherIncome', e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl gloss-input text-xs font-mono text-cloud"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] text-cloud-muted mb-1">80C (₹)</label>
                  <input
                    type="number"
                    value={form.section80C}
                    onChange={(e) => updateField('section80C', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl gloss-input text-xs font-mono text-cloud"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-cloud-muted mb-1">80D (₹)</label>
                  <input
                    type="number"
                    value={form.section80D}
                    onChange={(e) => updateField('section80D', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl gloss-input text-xs font-mono text-cloud"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-cloud-muted mb-1">TDS 194J (₹)</label>
                  <input
                    type="number"
                    value={form.tdsDeducted194J}
                    onChange={(e) => updateField('tdsDeducted194J', e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl gloss-input text-xs font-mono text-cloud"
                  />
                </div>
              </div>

              {/* Dynamic Other Deductions */}
              <div className="rounded-xl bg-black/25 border border-white/10 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-cloud-muted">Other Deductions</span>
                  <button
                    type="button"
                    onClick={addDeduction}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg gloss-btn-secondary text-[10px] font-bold text-sunshine"
                  >
                    <Plus className="w-3 h-3" /> Add Section
                  </button>
                </div>
                <datalist id="freelancer-other-sections">
                  {COMMON_OTHER_SECTIONS.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
                {otherDeductions.map((row) => (
                  <div key={row.id} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      list="freelancer-other-sections"
                      placeholder="Section (e.g., 80G)"
                      value={row.section}
                      onChange={(e) => updateDeduction(row.id, 'section', e.target.value)}
                      className="flex-1 min-w-0 px-2 py-1 rounded-lg gloss-input text-[11px] text-cloud"
                    />
                    <input
                      type="number"
                      placeholder="₹"
                      value={row.amount}
                      onChange={(e) => updateDeduction(row.id, 'amount', e.target.value)}
                      className="w-24 px-2 py-1 rounded-lg gloss-input text-[11px] font-mono text-cloud"
                    />
                    <button
                      type="button"
                      onClick={() => removeDeduction(row.id)}
                      className="p-1 text-cloud-subtle hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl gloss-btn-primary text-sm flex items-center justify-center gap-2"
              >
                <Briefcase className="w-4 h-4" />
                {loading ? 'Calculating...' : 'Compute Section 44ADA Tax'}
              </button>
            </form>

            <div className="lg:col-span-7 space-y-5">
              {!result ? (
                <div className="rounded-2xl gloss-card p-12 text-center">
                  <Sparkles className="w-8 h-8 text-sunshine mx-auto mb-3" />
                  <h3 className="text-base font-bold text-cloud">
                    Section 44ADA Presumptive Simulator
                  </h3>
                  <p className="text-xs text-cloud-muted max-w-md mx-auto mt-1">
                    Compare 50% presumptive profit against actual books across all 5 heads of income
                    and check digital receipt thresholds.
                  </p>
                </div>
              ) : (
                <>
                  <div className="rounded-2xl gloss-card-gold p-5 flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-sunshine shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <p className="font-bold text-cloud">
                        Recommended Basis:{' '}
                        {String(result.recommendedBasis || 'presumptive_44ada').toUpperCase()} • FY{' '}
                        {result.financialYear || result.taxYear}
                      </p>
                      <p className="text-cloud-muted mt-0.5">{result.eligibility?.reason}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="rounded-2xl gloss-card-gold p-5 space-y-1">
                      <span className="text-[11px] font-mono uppercase text-sunshine">
                        44ADA PRESUMPTIVE (50%)
                      </span>
                      <p className="text-2xl font-bold font-mono text-cloud mt-1">
                        {paiseToINR(result.presumptive?.totalTaxPayablePaise || 0)}
                      </p>
                      <p className="text-xs text-cloud-muted font-mono">
                        Deemed Profit: {paiseToINR(result.presumptive?.deemedProfitPaise || 0)}
                      </p>
                      <p className="text-[11px] text-cloud-subtle font-mono">
                        Taxable: {paiseToINR(result.presumptive?.taxableIncomePaise || 0)}
                      </p>
                    </div>

                    <div className="rounded-2xl gloss-card p-5 space-y-1">
                      <span className="text-[11px] font-mono uppercase text-cloud-subtle">
                        ACTUAL BOOKS BASIS
                      </span>
                      <p className="text-2xl font-bold font-mono text-cloud mt-1">
                        {paiseToINR(result.actualBooks?.totalTaxPayablePaise || 0)}
                      </p>
                      <p className="text-xs text-cloud-muted font-mono">
                        Net Profit: {paiseToINR(result.actualBooks?.netProfitPaise || 0)}
                      </p>
                      <p className="text-[11px] text-cloud-subtle font-mono">
                        Taxable: {paiseToINR(result.actualBooks?.taxableIncomePaise || 0)}
                      </p>
                    </div>
                  </div>

                  {result.taxComputation && (
                    <div className="rounded-2xl gloss-card p-5 text-xs space-y-2">
                      <span className="text-[11px] font-mono uppercase text-sunshine font-bold">
                        Old vs. New Regime Comparison (Active Basis)
                      </span>
                      <div className="grid grid-cols-2 gap-3 font-mono">
                        <div className="p-3 rounded-xl bg-black/25 border border-white/10">
                          <span className="text-[10px] text-cloud-subtle block">New Regime</span>
                          <span className="text-base font-bold text-sunshine">
                            {paiseToINR(result.taxComputation.newRegime?.totalTaxPayablePaise || 0)}
                          </span>
                        </div>
                        <div className="p-3 rounded-xl bg-black/25 border border-white/10">
                          <span className="text-[10px] text-cloud-subtle block">Old Regime</span>
                          <span className="text-base font-bold text-cloud">
                            {paiseToINR(result.taxComputation.oldRegime?.totalTaxPayablePaise || 0)}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Freelancer Essential Tracker: GST ₹20L Registration Bar & TDS Refund Estimator */}
                  {(() => {
                    const receipts = Number(form.grossReceipts) || 0;
                    const gstLimit = 2000000;
                    const pct = Math.min(100, Math.round((receipts / gstLimit) * 100));
                    const activeTax =
                      ((result.recommendedBasis === 'actual_books'
                        ? result.actualBooks?.totalTaxPayablePaise
                        : result.presumptive?.totalTaxPayablePaise) || 0) / 100;
                    const tdsCredit = Math.max(0, Number(form.tdsDeducted194J) || 0);
                    const netDiff = activeTax - tdsCredit;

                    return (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                        <div className="rounded-2xl gloss-card p-4 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-mono uppercase text-sunshine">
                              GST ₹20L Threshold Monitor
                            </span>
                            <span className="font-mono font-bold text-cloud">{pct}%</span>
                          </div>
                          <div className="h-2 rounded-full bg-black/40 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                receipts > gstLimit ? 'bg-red-400' : 'bg-sunshine'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <p className="text-[11px] text-cloud-muted">
                            {receipts > gstLimit
                              ? 'Mandatory GST registration triggered (> ₹20L). File LUT for 0% foreign exports!'
                              : `₹${(gstLimit - receipts).toLocaleString('en-IN')} remaining before mandatory GST registration (₹10L special states).`}
                          </p>
                        </div>

                        <div className="rounded-2xl gloss-card p-4 space-y-1.5 font-mono">
                          <span className="text-[10px] uppercase text-sunshine block">
                            TDS Credit (194J) Settlement
                          </span>
                          <p
                            className={`text-xl font-bold ${
                              netDiff < 0 ? 'text-emerald-300' : 'text-cloud'
                            }`}
                          >
                            {netDiff < 0
                              ? `Refund ₹${Math.round(Math.abs(netDiff)).toLocaleString('en-IN')}`
                              : `Payable ₹${Math.round(netDiff).toLocaleString('en-IN')}`}
                          </p>
                          <p className="text-[11px] text-cloud-muted">
                            Tax ₹{Math.round(activeTax).toLocaleString('en-IN')} − TDS ₹
                            {tdsCredit.toLocaleString('en-IN')}
                          </p>
                        </div>
                      </div>
                    );
                  })()}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
