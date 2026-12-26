import { useState } from 'react';
import {
  Calculator,
  Sparkles,
  CheckCircle2,
  Plus,
  Trash2,
  Scale,
  Layers,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import InfoTooltip from '../common/InfoTooltip';
import { paiseToINR } from '../../utils/formatCurrency';
import {
  AGE_GROUP_OPTIONS,
  COMMON_OTHER_SECTIONS,
  FINANCIAL_YEAR_OPTIONS,
  HRA_CITY_OPTIONS,
  RESIDENTIAL_STATUS_OPTIONS,
} from '../../utils/taxConstants';

export default function IncomeTaxCalculatorPanel({
  defaultMode = 'compare',
  saveEndpoint = null,
  onResult = null,
}) {
  const { isAuthenticated, guestRemaining, incrementGuestCalcCount } = useAuth();
  const { showToast } = useNotification();

  const [mode, setMode] = useState(defaultMode); // 'compare' | 'calculator'
  const [loading, setLoading] = useState(false);
  const [calculation, setCalculation] = useState(null);

  const [form, setForm] = useState({
    taxYear: '2026-27',
    regime: 'new',
    ageGroup: 'general',
    residentialStatus: 'resident',
    salaryIncome: 1200000,
    housePropertyIncome: 0,
    businessIncome: 0,
    stcg111A: 0,
    ltcg112A: 0,
    otherCapitalGains: 0,
    otherIncome: 40000,
    hraCity: 'bengaluru',
    basicSalary: 0,
    hraReceived: 0,
    rentPaid: 0,
    section80C: 150000,
    section80D: 25000,
    nps80CCD1B: 50000,
    homeLoanInterest24B: 0,
  });

  const [otherDeductions, setOtherDeductions] = useState([]);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const addOtherDeduction = () => {
    setOtherDeductions((prev) => [...prev, { id: `${Date.now()}-${prev.length}`, section: '', amount: '' }]);
  };

  const updateOtherDeduction = (id, field, value) => {
    setOtherDeductions((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const removeOtherDeduction = (id) => {
    setOtherDeductions((prev) => prev.filter((row) => row.id !== id));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isAuthenticated && guestRemaining <= 0) {
      showToast({
        type: 'warning',
        title: 'Guest Limit Reached',
        message: 'Sign in for unlimited Income Tax calculations and saved history.',
      });
      return;
    }

    const selectedCity = HRA_CITY_OPTIONS.find((c) => c.value === form.hraCity);
    const cleanedCustom = otherDeductions
      .filter((d) => Number(d.amount) > 0)
      .map((d) => ({ section: String(d.section || 'Other').trim(), amount: Number(d.amount) }));

    const payload = {
      ...form,
      isMetro: Boolean(selectedCity?.isMetro),
      otherDeductions: cleanedCustom,
    };

    setLoading(true);
    try {
      const endpoint = isAuthenticated
        ? saveEndpoint || '/individual/calculate'
        : '/public/calculate/income-tax';
      const { data } = await api.post(endpoint, payload);
      const calc = data.calculation || data;
      setCalculation(calc);
      if (onResult) onResult(calc);

      if (!isAuthenticated) {
        incrementGuestCalcCount();
      } else {
        showToast({
          type: 'success',
          title: 'Computation Saved',
          message: `FY ${form.taxYear} 5-head income tax computation recorded to history.`,
        });
      }
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Calculation Error',
        message: getApiErrorMessage(err, 'Unable to compute income tax.'),
      });
    } finally {
      setLoading(false);
    }
  };

  const activeRegimeObj =
    calculation && (form.regime === 'old' ? calculation.oldRegime : calculation.newRegime);
  const selectedCityObj =
    HRA_CITY_OPTIONS.find((c) => c.value === form.hraCity) || HRA_CITY_OPTIONS[0];
  const metroCities = HRA_CITY_OPTIONS.filter((c) => c.isMetro);
  const nonMetroCities = HRA_CITY_OPTIONS.filter((c) => !c.isMetro);

  const heads = calculation?.headsBreakdown;

  return (
    <div className="space-y-5">
      {/* Mode Switcher: Tax Calculator vs. Old vs New Comparer */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl p-1 bg-black/35 border border-white/10">
          <button
            type="button"
            onClick={() => setMode('calculator')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
              mode === 'calculator'
                ? 'gloss-btn-primary'
                : 'text-cloud-muted hover:text-cloud'
            }`}
          >
            <Calculator className="w-3.5 h-3.5" /> Tax Calculator
          </button>
          <button
            type="button"
            onClick={() => setMode('compare')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
              mode === 'compare'
                ? 'gloss-btn-primary'
                : 'text-cloud-muted hover:text-cloud'
            }`}
          >
            <Scale className="w-3.5 h-3.5" /> Old vs. New Regime Comparer
          </button>
        </div>

        <span className="text-[11px] font-mono text-cloud-muted">
          All 5 Heads • ROR / RNOR / NRI • Custom Deductions • HRA City Rule 2A
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Complete Input Form */}
        <form onSubmit={handleSubmit} className="lg:col-span-5 rounded-2xl gloss-card p-5 space-y-4 h-fit">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-cloud-muted mb-1">
                Financial Year (PY)
                <InfoTooltip
                  title="Financial Year (FY) / Previous Year (PY)"
                  whatIsIt="The 12-month period (1 April – 31 March) in which income is earned. Also referred to as 'Previous Year' under the Income-tax Act, 1961; returns are filed in the following Assessment Year (AY)."
                  whereToGet="Select FY 2026–27 (AY 2027–28), FY 2025–26, or FY 2024–25."
                />
              </label>
              <select
                value={form.taxYear}
                onChange={(e) => updateField('taxYear', e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs font-semibold text-sunshine"
              >
                {FINANCIAL_YEAR_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-graphite text-cloud">
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-cloud-muted mb-1">
                {mode === 'calculator' ? 'Regime to Calculate' : 'Preferred Regime'}
              </label>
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-cloud-muted mb-1">Age Group</label>
              <select
                value={form.ageGroup}
                onChange={(e) => updateField('ageGroup', e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs text-cloud"
              >
                {AGE_GROUP_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-graphite text-cloud">
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-cloud-muted mb-1">
                Residential Status
                <InfoTooltip
                  title="Residential Status (ROR / RNOR / NRI)"
                  whatIsIt="ROR (Resident & Ordinarily Resident) and RNOR (Resident but Not Ordinarily Resident) qualify for Section 87A/156 rebate and presumptive taxation. NRI (Non-Resident) is excluded from rebate and presumptive schemes."
                  whereToGet="Determined by your number of days stayed in India during the Financial Year (Previous Year)."
                />
              </label>
              <select
                value={form.residentialStatus}
                onChange={(e) => updateField('residentialStatus', e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs text-cloud"
              >
                {RESIDENTIAL_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-graphite text-cloud">
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* ALL 5 HEADS OF INCOME */}
          <div className="border-t border-white/10 pt-3 space-y-2.5">
            <div className="flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-sunshine" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-sunshine">
                Five Heads of Income (₹)
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-cloud-muted mb-1">1. Salaries</label>
                <input
                  type="number"
                  value={form.salaryIncome}
                  onChange={(e) => updateField('salaryIncome', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl gloss-input text-xs font-mono text-cloud"
                />
              </div>
              <div>
                <label className="block text-[11px] text-cloud-muted mb-1">
                  2. House Property
                  <InfoTooltip
                    title="Income from House Property"
                    whatIsIt="Net rental income (after 30% standard deduction & municipal tax) or loss on self-occupied property (enter negative value; Old Regime allows set-off up to ₹2L loss)."
                    whereToGet="Rental receipts, municipal tax bills, and home loan interest certificate."
                  />
                </label>
                <input
                  type="number"
                  placeholder="0 (or -ve loss)"
                  value={form.housePropertyIncome}
                  onChange={(e) => updateField('housePropertyIncome', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl gloss-input text-xs font-mono text-cloud"
                />
              </div>
              <div>
                <label className="block text-[11px] text-cloud-muted mb-1">
                  3. Business / Profession
                  <InfoTooltip
                    title="Profits & Gains from Business or Profession (PGBP)"
                    whatIsIt="Net business profit, freelance income, or presumptive profit (Sec 44AD / 44ADA / Sec 58)."
                    whereToGet="Profit & Loss statement or presumptive 6%/8%/50% computation."
                  />
                </label>
                <input
                  type="number"
                  value={form.businessIncome}
                  onChange={(e) => updateField('businessIncome', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl gloss-input text-xs font-mono text-cloud"
                />
              </div>
              <div>
                <label className="block text-[11px] text-cloud-muted mb-1">5. Other Sources</label>
                <input
                  type="number"
                  value={form.otherIncome}
                  onChange={(e) => updateField('otherIncome', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl gloss-input text-xs font-mono text-cloud"
                />
              </div>
            </div>

            <div className="rounded-xl bg-black/25 border border-white/10 p-3 space-y-2">
              <span className="text-[11px] font-semibold text-cloud-muted block">
                4. Capital Gains (₹)
                <InfoTooltip
                  title="Capital Gains Tax Treatment"
                  whatIsIt="STCG u/s 111A (listed equity/MF) taxed at 20%; LTCG u/s 112A taxed at 12.5% above ₹1.25L annual exemption; Other Capital Gains taxed at normal slab rates."
                  whereToGet="Broker annual Capital Gains statement, AIS, and property/asset sale deeds."
                />
              </span>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] text-cloud-subtle mb-0.5">STCG 111A</label>
                  <input
                    type="number"
                    value={form.stcg111A}
                    onChange={(e) => updateField('stcg111A', e.target.value)}
                    className="w-full px-2 py-1 rounded-lg gloss-input text-[11px] font-mono text-cloud"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-cloud-subtle mb-0.5">LTCG 112A</label>
                  <input
                    type="number"
                    value={form.ltcg112A}
                    onChange={(e) => updateField('ltcg112A', e.target.value)}
                    className="w-full px-2 py-1 rounded-lg gloss-input text-[11px] font-mono text-cloud"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-cloud-subtle mb-0.5">Other CG</label>
                  <input
                    type="number"
                    value={form.otherCapitalGains}
                    onChange={(e) => updateField('otherCapitalGains', e.target.value)}
                    className="w-full px-2 py-1 rounded-lg gloss-input text-[11px] font-mono text-cloud"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* OLD REGIME DEDUCTIONS */}
          <div className="border-t border-white/10 pt-3 space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-sunshine">
              Old Regime Deductions (₹)
              <InfoTooltip termKey="80c" />
            </h3>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-cloud-muted mb-1">
                  Sec 80C (max ₹1.5L)
                </label>
                <input
                  type="number"
                  value={form.section80C}
                  onChange={(e) => updateField('section80C', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl gloss-input text-xs font-mono text-cloud"
                />
              </div>
              <div>
                <label className="block text-[11px] text-cloud-muted mb-1">
                  Sec 80D (Health Ins.)
                </label>
                <input
                  type="number"
                  value={form.section80D}
                  onChange={(e) => updateField('section80D', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl gloss-input text-xs font-mono text-cloud"
                />
              </div>
              <div>
                <label className="block text-[11px] text-cloud-muted mb-1">
                  NPS 80CCD(1B) (max ₹50k)
                </label>
                <input
                  type="number"
                  value={form.nps80CCD1B}
                  onChange={(e) => updateField('nps80CCD1B', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl gloss-input text-xs font-mono text-cloud"
                />
              </div>
              <div>
                <label className="block text-[11px] text-cloud-muted mb-1">
                  Home Loan 24(b) (max ₹2L)
                  <InfoTooltip
                    title="Section 24(b) — Shared ₹2L Cap"
                    whatIsIt="Deduction for interest on a self-occupied home loan under Old Regime. Combined with any negative House Property loss, total set-off is capped at ₹2,00,000 to prevent double counting."
                    whereToGet="Annual interest certificate from your bank or housing finance lender."
                  />
                </label>
                <input
                  type="number"
                  value={form.homeLoanInterest24B}
                  onChange={(e) => updateField('homeLoanInterest24B', e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl gloss-input text-xs font-mono text-cloud"
                />
              </div>
            </div>

            {/* HRA CITY DROPDOWN */}
            <div className="rounded-xl bg-black/25 border border-white/10 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-cloud-muted">
                  HRA Exemption — City (Rule 2A)
                  <InfoTooltip
                    title="City-Based HRA Exemption (Rule 2A)"
                    whatIsIt="Under Rule 2A of the Income-tax Rules, exemption is the minimum of: Actual HRA received, Rent Paid minus 10% of Basic Salary, or 50% of Basic (Mumbai, Delhi, Kolkata, Chennai) / 40% (other cities)."
                    whereToGet="Salary slips / Form 16 Part B and rent receipts / lease agreement."
                  />
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-sunshine/15 text-sunshine">
                  {selectedCityObj.ratePct}% Cap
                </span>
              </div>

              <select
                value={form.hraCity}
                onChange={(e) => updateField('hraCity', e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg gloss-input text-xs text-cloud"
              >
                <optgroup label="Metro Cities — 50% of Basic Salary" className="bg-graphite text-sunshine">
                  {metroCities.map((c) => (
                    <option key={c.value} value={c.value} className="bg-graphite text-cloud">
                      {c.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Other Cities — 40% of Basic Salary" className="bg-graphite text-sunshine">
                  {nonMetroCities.map((c) => (
                    <option key={c.value} value={c.value} className="bg-graphite text-cloud">
                      {c.label}
                    </option>
                  ))}
                </optgroup>
              </select>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] text-cloud-subtle mb-0.5">Basic (₹)</label>
                  <input
                    type="number"
                    value={form.basicSalary}
                    onChange={(e) => updateField('basicSalary', e.target.value)}
                    className="w-full px-2 py-1 rounded-lg gloss-input text-[11px] font-mono text-cloud"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-cloud-subtle mb-0.5">HRA Recv (₹)</label>
                  <input
                    type="number"
                    value={form.hraReceived}
                    onChange={(e) => updateField('hraReceived', e.target.value)}
                    className="w-full px-2 py-1 rounded-lg gloss-input text-[11px] font-mono text-cloud"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-cloud-subtle mb-0.5">Rent Paid (₹)</label>
                  <input
                    type="number"
                    value={form.rentPaid}
                    onChange={(e) => updateField('rentPaid', e.target.value)}
                    className="w-full px-2 py-1 rounded-lg gloss-input text-[11px] font-mono text-cloud"
                  />
                </div>
              </div>
            </div>

            {/* DYNAMIC OTHER DEDUCTIONS */}
            <div className="rounded-xl bg-black/25 border border-white/10 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-cloud-muted">
                  Other Deductions (Custom Sections)
                  <InfoTooltip
                    title="Other Deductions (Chapter VI-A)"
                    whatIsIt="Manually enter any additional eligible deduction section (e.g., 80E, 80G, 80TTA, 80TTB, 80GG, 80DD, 80DDB, 80U) and the eligible amount."
                    whereToGet="Donation receipts, education loan interest certificate, bank interest certificate, or Form 16."
                  />
                </span>
                <button
                  type="button"
                  onClick={addOtherDeduction}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg gloss-btn-secondary text-[10px] font-bold text-sunshine"
                >
                  <Plus className="w-3 h-3" /> Add Section
                </button>
              </div>

              <datalist id="taxintel-other-sections">
                {COMMON_OTHER_SECTIONS.map((sec) => (
                  <option key={sec} value={sec} />
                ))}
              </datalist>

              {otherDeductions.length === 0 ? (
                <p className="text-[10px] text-cloud-subtle">
                  Need 80E, 80G, 80TTA, 80TTB, 80GG, or 80U? Click &ldquo;Add Section&rdquo; above.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {otherDeductions.map((row) => (
                    <div key={row.id} className="flex items-center gap-1.5">
                      <input
                        type="text"
                        list="taxintel-other-sections"
                        placeholder="e.g., 80G"
                        value={row.section}
                        onChange={(e) => updateOtherDeduction(row.id, 'section', e.target.value)}
                        className="flex-1 min-w-0 px-2 py-1 rounded-lg gloss-input text-[11px] text-cloud"
                      />
                      <input
                        type="number"
                        min={0}
                        placeholder="Amount ₹"
                        value={row.amount}
                        onChange={(e) => updateOtherDeduction(row.id, 'amount', e.target.value)}
                        className="w-24 px-2 py-1 rounded-lg gloss-input text-[11px] font-mono text-cloud"
                      />
                      <button
                        type="button"
                        onClick={() => removeOtherDeduction(row.id)}
                        className="p-1 rounded-lg text-cloud-subtle hover:text-red-400 hover:bg-red-500/10"
                        aria-label="Remove deduction"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl gloss-btn-primary text-sm flex items-center justify-center gap-2"
          >
            {mode === 'calculator' ? <Calculator className="w-4 h-4" /> : <Scale className="w-4 h-4" />}
            {loading
              ? 'Calculating...'
              : mode === 'calculator'
              ? `Calculate ${form.regime.toUpperCase()} Regime Tax`
              : 'Compare Old vs. New Regime'}
          </button>
        </form>

        {/* Right: Results Area */}
        <div className="lg:col-span-7 space-y-4">
          {!calculation ? (
            <div className="rounded-2xl gloss-card p-12 text-center">
              <Sparkles className="w-8 h-8 text-sunshine mx-auto mb-3" />
              <h3 className="text-base font-bold text-cloud">
                {mode === 'calculator' ? '5-Head Income Tax Calculator' : 'Old vs. New Regime Comparer'}
              </h3>
              <p className="text-xs text-cloud-muted max-w-md mx-auto mt-1">
                Enter your income across all five heads, choose your residential status
                (ROR / RNOR / NRI), pick your HRA city, and add any custom deductions.
              </p>
            </div>
          ) : (
            <>
              {/* 5-Head Gross Income Summary */}
              {heads && (
                <div className="rounded-2xl gloss-card p-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono uppercase text-sunshine font-bold">
                      FY {calculation.financialYear || calculation.taxYear} (AY {calculation.assessmentYear}) • 5-Head Summary
                    </span>
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-black/35 border border-white/10 text-cloud-muted">
                      {calculation.residentialStatus === 'rnor'
                        ? 'RNOR'
                        : calculation.residentialStatus === 'non_resident'
                        ? 'NRI'
                        : 'ROR'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
                    <div className="p-2.5 rounded-xl bg-black/25 border border-white/5">
                      <span className="text-[9px] uppercase text-cloud-subtle block">Salaries</span>
                      <span className="font-mono font-bold text-cloud">{paiseToINR(heads.salaryPaise)}</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-black/25 border border-white/5">
                      <span className="text-[9px] uppercase text-cloud-subtle block">House Prop.</span>
                      <span className="font-mono font-bold text-cloud">{paiseToINR(heads.housePropertyPaise)}</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-black/25 border border-white/5">
                      <span className="text-[9px] uppercase text-cloud-subtle block">Business/Prof.</span>
                      <span className="font-mono font-bold text-cloud">{paiseToINR(heads.businessIncomePaise)}</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-black/25 border border-white/5">
                      <span className="text-[9px] uppercase text-cloud-subtle block">Capital Gains</span>
                      <span className="font-mono font-bold text-cloud">{paiseToINR(heads.capitalGainsTotalPaise)}</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-black/25 border border-white/5">
                      <span className="text-[9px] uppercase text-cloud-subtle block">Other Sources</span>
                      <span className="font-mono font-bold text-cloud">{paiseToINR(heads.otherIncomePaise)}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Recommendation Banner (Comparer mode) */}
              {mode === 'compare' && (
                <div className="rounded-2xl gloss-card-gold p-5 flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-sunshine shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <p className="font-bold text-cloud">
                      Recommended Regime:{' '}
                      {String(calculation.recommendedRegime || 'new').toUpperCase()} REGIME
                    </p>
                    <p className="text-cloud-muted mt-0.5">
                      Estimated Tax Savings:{' '}
                      <span className="font-mono font-bold text-sunshine">
                        {paiseToINR(calculation.savingsPaise || 0)}
                      </span>
                    </p>
                  </div>
                </div>
              )}

              {/* Regime Cards */}
              {mode === 'compare' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[
                    { key: 'new', title: 'NEW REGIME TAX', data: calculation.newRegime },
                    { key: 'old', title: 'OLD REGIME TAX', data: calculation.oldRegime },
                  ].map(({ key, title, data }) => {
                    const isBest = calculation.recommendedRegime === key;
                    return (
                      <div
                        key={key}
                        className={`rounded-2xl p-5 space-y-2 ${isBest ? 'gloss-card-gold' : 'gloss-card'}`}
                      >
                        <div className="flex items-center justify-between">
                          <span className={`text-[11px] font-mono uppercase ${isBest ? 'text-sunshine' : 'text-cloud-subtle'}`}>
                            {title}
                          </span>
                          {isBest && (
                            <span className="text-[9px] font-mono uppercase px-2 py-0.5 rounded-full bg-sunshine/20 text-sunshine">
                              Best
                            </span>
                          )}
                        </div>
                        <p className="text-2xl font-bold font-mono text-cloud">
                          {paiseToINR(data?.totalTaxPayablePaise || 0)}
                        </p>
                        <div className="space-y-1 pt-1 text-[11px] font-mono text-cloud-muted border-t border-white/10">
                          <div className="flex justify-between"><span>Deductions Applied</span><span>{paiseToINR(data?.deductionsAppliedPaise || 0)}</span></div>
                          <div className="flex justify-between"><span>Taxable Income</span><span>{paiseToINR(data?.taxableIncomePaise || 0)}</span></div>
                          {key === 'old' && (
                            <>
                              <div className="flex justify-between"><span>HRA Exemption ({calculation.hraBreakdown?.percentApplied || 40}%)</span><span>{paiseToINR(data?.hraExemptionPaise || 0)}</span></div>
                              <div className="flex justify-between"><span>Other Deductions</span><span>{paiseToINR(data?.otherOldDeductionsPaise || 0)}</span></div>
                            </>
                          )}
                          {(data?.specialCapGainsTaxPaise || 0) > 0 && (
                            <div className="flex justify-between text-indigo-300"><span>Capital Gains Tax</span><span>{paiseToINR(data.specialCapGainsTaxPaise)}</span></div>
                          )}
                          <div className="flex justify-between"><span>Rebate (87A / 156)</span><span>{paiseToINR(data?.rebatePaise || 0)}</span></div>
                          {(data?.marginalReliefPaise || 0) > 0 && (
                            <div className="flex justify-between text-emerald-300"><span>Marginal Relief</span><span>{paiseToINR(data.marginalReliefPaise)}</span></div>
                          )}
                          <div className="flex justify-between"><span>Surcharge</span><span>{paiseToINR(data?.surchargePaise || 0)}</span></div>
                          <div className="flex justify-between"><span>4% H&amp;E Cess</span><span>{paiseToINR(data?.cessPaise || 0)}</span></div>
                          <div className="flex justify-between text-sunshine font-bold pt-1"><span>Effective Rate</span><span>{data?.effectiveTaxRatePercent ?? 0}%</span></div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                activeRegimeObj && (
                  <div className="rounded-2xl gloss-card-gold p-5 space-y-3 text-xs">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[11px] font-mono uppercase text-sunshine">
                          {form.regime.toUpperCase()} REGIME COMPUTATION
                        </span>
                        <p className="text-3xl font-bold font-mono text-cloud mt-1">
                          {paiseToINR(activeRegimeObj.totalTaxPayablePaise || 0)}
                        </p>
                      </div>
                      <div className="text-right font-mono">
                        <span className="text-[10px] uppercase text-cloud-subtle block">Effective Rate</span>
                        <span className="text-lg font-bold text-sunshine">
                          {activeRegimeObj.effectiveTaxRatePercent ?? 0}%
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-white/10 font-mono text-[11px]">
                      <div className="p-2.5 rounded-xl bg-black/25">
                        <span className="text-[9px] uppercase text-cloud-subtle block">Taxable Income</span>
                        <span className="font-bold text-cloud">{paiseToINR(activeRegimeObj.taxableIncomePaise || 0)}</span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-black/25">
                        <span className="text-[9px] uppercase text-cloud-subtle block">Deductions</span>
                        <span className="font-bold text-cloud">{paiseToINR(activeRegimeObj.deductionsAppliedPaise || 0)}</span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-black/25">
                        <span className="text-[9px] uppercase text-cloud-subtle block">Rebate + Relief</span>
                        <span className="font-bold text-emerald-300">
                          {paiseToINR((activeRegimeObj.rebatePaise || 0) + (activeRegimeObj.marginalReliefPaise || 0))}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-black/25">
                        <span className="text-[9px] uppercase text-cloud-subtle block">Surcharge + Cess</span>
                        <span className="font-bold text-sunshine">
                          {paiseToINR((activeRegimeObj.surchargePaise || 0) + (activeRegimeObj.cessPaise || 0))}
                        </span>
                      </div>
                    </div>
                  </div>
                )
              )}

              {/* Progressive Slab-by-Slab Breakdown Table */}
              {activeRegimeObj?.slabBreakdown && (
                <div className="rounded-2xl gloss-card p-5 space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-sunshine">
                    Slab-by-Slab Tax Breakdown ({form.regime.toUpperCase()} Regime)
                  </h4>
                  <div className="overflow-x-auto rounded-xl border border-white/10">
                    <table className="w-full text-left text-[11px]">
                      <thead>
                        <tr className="bg-black/40 border-b border-white/10 font-mono uppercase text-[10px] text-cloud-subtle">
                          <th className="py-2 px-3">Income Slab</th>
                          <th className="py-2 px-3 text-center">Rate</th>
                          <th className="py-2 px-3 text-right">Taxable in Slab</th>
                          <th className="py-2 px-3 text-right">Tax</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06] font-mono">
                        {activeRegimeObj.slabBreakdown.map((s) => (
                          <tr key={s.label}>
                            <td className="py-2 px-3 text-cloud">{s.label}</td>
                            <td className="py-2 px-3 text-center text-sunshine">{s.ratePercent}%</td>
                            <td className="py-2 px-3 text-right text-cloud-muted">
                              {paiseToINR(s.taxableInSlabPaise || 0)}
                            </td>
                            <td className="py-2 px-3 text-right font-bold text-cloud">
                              {paiseToINR(s.taxPaise || 0)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
