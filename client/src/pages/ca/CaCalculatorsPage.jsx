import { useState } from 'react';
import {
  Calculator,
  Briefcase,
  Building2,
  CalendarClock,
  Receipt,
  ArrowLeftRight,
  Home,
  Percent,
  TrendingDown,
  ClipboardCheck,
  CheckCircle2,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import { useNotification } from '../../context/NotificationContext';
import AppShell from '../../components/layout/AppShell';
import InfoTooltip from '../../components/common/InfoTooltip';
import IncomeTaxCalculatorPanel from '../../components/tax/IncomeTaxCalculatorPanel';
import { paiseToINR, formatINR } from '../../utils/formatCurrency';
import { INDIAN_STATES } from '../../utils/gstStates';
import {
  FINANCIAL_YEAR_OPTIONS,
  HRA_CITY_OPTIONS,
  RESIDENTIAL_STATUS_OPTIONS,
  computeClientHraBreakdown,
} from '../../utils/taxConstants';

const TAX_TABS = [
  { id: 'income_tax', label: '5-Head Tax & Comparer', icon: Calculator },
  { id: 'freelancer', label: 'Freelancer 44ADA', icon: Briefcase },
  { id: 'business', label: 'Business 44AD / 58', icon: Building2 },
  { id: 'advance_tax', label: 'Advance Tax & 234B/C', icon: CalendarClock },
  { id: 'hra', label: 'HRA Rule 2A', icon: Home },
  { id: 'tds', label: 'TDS (194 Series)', icon: Percent },
  { id: 'depreciation', label: 'Depreciation (Sec 32)', icon: TrendingDown },
  { id: 'audit', label: 'Tax Audit (44AB)', icon: ClipboardCheck },
];

const GST_TABS = [
  { id: 'gst', label: 'GST Line Split', icon: Receipt },
  { id: 'itc', label: 'ITC Set-Off (Rule 88A)', icon: ArrowLeftRight },
];

const TDS_SECTIONS = [
  { code: '194C_IND', label: '194C — Contractor (Individual / HUF)', rate: 1, threshold: 30000, form: '26Q', note: 'Single payment > ₹30,000 or aggregate > ₹1,00,000/FY.' },
  { code: '194C_OTH', label: '194C — Contractor (Company / Firm)', rate: 2, threshold: 30000, form: '26Q', note: 'Single payment > ₹30,000 or aggregate > ₹1,00,000/FY.' },
  { code: '194J_PROF', label: '194J — Professional Fees (CA/Legal/Consult.)', rate: 10, threshold: 50000, form: '26Q', note: 'Aggregate > ₹50,000/FY (₹30,000 prior to FY 2025–26).' },
  { code: '194J_TECH', label: '194J — Technical Services / Call Centre', rate: 2, threshold: 50000, form: '26Q', note: 'Fees for technical services (FTS) at 2%.' },
  { code: '194I_LAND', label: '194I — Rent (Land / Building / Furniture)', rate: 10, threshold: 600000, form: '26Q', note: 'Monthly rent > ₹50,000 (₹6,00,000/FY annualized from FY 2025–26).' },
  { code: '194I_PM', label: '194I — Rent (Plant & Machinery)', rate: 2, threshold: 600000, form: '26Q', note: 'Plant/machinery hire charges at 2%.' },
  { code: '194H', label: '194H — Commission or Brokerage', rate: 2, threshold: 20000, form: '26Q', note: 'Rate reduced to 2% from Oct 2024; threshold ₹20,000.' },
  { code: '194A', label: '194A — Interest (Other than Securities)', rate: 10, threshold: 10000, form: '26Q', note: 'Non-bank ₹10,000; Banks ₹50,000 (₹1L senior).' },
  { code: '194Q', label: '194Q — Purchase of Goods (> ₹50L)', rate: 0.1, threshold: 5000000, form: '26Q', note: '0.1% on amount exceeding ₹50,00,000 in FY.' },
  { code: '194O', label: '194O — E-Commerce Operator Payout', rate: 0.1, threshold: 500000, form: '26Q', note: '0.1% on gross amount of sales through platform.' },
  { code: '194IA', label: '194IA — Purchase of Immovable Property', rate: 1, threshold: 5000000, form: '26QB', note: '1% if consideration/stamp duty ≥ ₹50,00,000.' },
];

const DEP_BLOCKS = [
  { code: 'computers', label: 'Computers, Laptops & Software (40%)', rate: 40 },
  { code: 'pm_general', label: 'Plant & Machinery — General (15%)', rate: 15 },
  { code: 'vehicles', label: 'Motor Cars / Vehicles — Business (15%)', rate: 15 },
  { code: 'vehicles_hire', label: 'Commercial Vehicles on Hire (30%)', rate: 30 },
  { code: 'furniture', label: 'Furniture & Fittings (10%)', rate: 10 },
  { code: 'building_comm', label: 'Buildings — Commercial / Office (10%)', rate: 10 },
  { code: 'building_res', label: 'Buildings — Residential (5%)', rate: 5 },
  { code: 'intangibles', label: 'Intangible Assets (Patents/Goodwill*) (25%)', rate: 25 },
];

export default function CaCalculatorsPage() {
  const { showToast } = useNotification();
  const [activeTab, setActiveTab] = useState('income_tax');
  const [loading, setLoading] = useState(false);
  const [output, setOutput] = useState(null);

  const [freeForm, setFreeForm] = useState({
    taxYear: '2026-27',
    regime: 'new',
    residentialStatus: 'resident',
    grossReceipts: 4500000,
    actualExpenses: 1200000,
    digitalReceiptShare: 95,
    otherIncome: 0,
    section80C: 150000,
    section80D: 25000,
  });

  const [bizForm, setBizForm] = useState({
    taxYear: '2026-27',
    regime: 'new',
    residentialStatus: 'resident',
    digitalTurnover: 8500000,
    cashTurnover: 500000,
    actualNetProfit: 950000,
    otherIncome: 0,
    section80C: 150000,
    section80D: 25000,
  });

  const [advForm, setAdvForm] = useState({
    taxYear: '2026-27',
    estimatedAnnualTax: 320000,
    tdsTcsAlreadyPaid: 60000,
    isPresumptive: false,
    isSeniorCitizen: false,
    hasBusinessOrProfessionIncome: true,
    q1Paid: 0,
    q2Paid: 0,
    q3Paid: 0,
    q4Paid: 0,
  });

  const [gstForm, setGstForm] = useState({
    taxableValue: 100000,
    gstRate: 18,
    supplierStateCode: '29',
    placeOfSupplyStateCode: '27',
    isSezSupply: false,
    isReverseCharge: false,
  });

  const [itcForm, setItcForm] = useState({
    outputIgst: 50000,
    outputCgst: 36000,
    outputSgst: 36000,
    inputIgst: 65000,
    inputCgst: 20000,
    inputSgst: 20000,
  });

  const [hraForm, setHraForm] = useState({
    basicSalary: 600000,
    hraReceived: 240000,
    rentPaid: 220000,
    hraCity: 'bengaluru',
  });

  const [tdsForm, setTdsForm] = useState({
    sectionCode: '194J_PROF',
    paymentAmount: 150000,
    hasPan: true,
    isMarchPayment: false,
  });

  const [depForm, setDepForm] = useState({
    blockCode: 'computers',
    openingWdv: 200000,
    additionsMore180: 120000,
    additionsLess180: 80000,
    saleProceeds: 25000,
  });

  const [auditForm, setAuditForm] = useState({
    entityKind: 'business', // 'business' | 'profession'
    turnoverOrReceipts: 18000000,
    cashReceiptsPct: 3,
    cashPaymentsPct: 2,
    optedOutPresumptive: false,
    declaredProfitPct: 7,
    totalIncomeFor234F: 900000,
    taxPayableFor234A: 45000,
    monthsLate: 0,
  });

  const hraResult = computeClientHraBreakdown(hraForm);

  // Instant TDS calculation (statutory: strictly '>' for 194C/J/I/H/A/Q/O; '>=' for 194IA)
  const tdsRule = TDS_SECTIONS.find((s) => s.code === tdsForm.sectionCode) || TDS_SECTIONS[0];
  const tdsAmountInput = Math.max(0, Number(tdsForm.paymentAmount) || 0);
  const tdsThresholdMet =
    tdsForm.sectionCode === '194IA'
      ? tdsAmountInput >= tdsRule.threshold
      : tdsAmountInput > tdsRule.threshold;
  const tdsTaxableBase =
    tdsForm.sectionCode === '194Q'
      ? Math.max(0, tdsAmountInput - tdsRule.threshold)
      : tdsAmountInput;
  const appliedTdsRate = tdsForm.hasPan ? tdsRule.rate : Math.max(20, tdsRule.rate);
  const tdsDeducted = tdsThresholdMet ? Math.round((tdsTaxableBase * appliedTdsRate) / 100) : 0;
  const netVendorPayable = Math.max(0, tdsAmountInput - tdsDeducted);

  // Instant WDV Depreciation calculation (Income-tax Act Sec 32)
  const depBlock = DEP_BLOCKS.find((b) => b.code === depForm.blockCode) || DEP_BLOCKS[0];
  const openWdv = Math.max(0, Number(depForm.openingWdv) || 0);
  const addFull = Math.max(0, Number(depForm.additionsMore180) || 0);
  const addHalf = Math.max(0, Number(depForm.additionsLess180) || 0);
  const disposals = Math.max(0, Number(depForm.saleProceeds) || 0);
  const netBlockBeforeDep = Math.max(0, openWdv + addFull + addHalf - disposals);
  const halfRateBase = Math.min(addHalf, netBlockBeforeDep);
  const fullRateBase = Math.max(0, netBlockBeforeDep - halfRateBase);
  const depFull = Math.round((fullRateBase * depBlock.rate) / 100);
  const depHalf = Math.round((halfRateBase * (depBlock.rate / 2)) / 100);
  const totalDepreciation = depFull + depHalf;
  const closingWdv = Math.max(0, netBlockBeforeDep - totalDepreciation);
  const shortTermCapGainOnBlock = Math.max(0, disposals - (openWdv + addFull + addHalf));

  // Instant Tax Audit (Sec 44AB) & Late Fee (234F / 234A)
  const turnover = Math.max(0, Number(auditForm.turnoverOrReceipts) || 0);
  const digitalEligible44AB =
    Number(auditForm.cashReceiptsPct) <= 5 && Number(auditForm.cashPaymentsPct) <= 5;
  let auditMandatory = false;
  let auditReason = '';
  let applicableLimit = 0;

  if (auditForm.entityKind === 'profession') {
    applicableLimit = Number(auditForm.cashReceiptsPct) <= 5 ? 7500000 : 5000000;
    if (turnover > applicableLimit) {
      auditMandatory = true;
      auditReason = `Gross professional receipts exceed ₹${(applicableLimit / 100000).toFixed(0)}L limit under Sec 44AB(b).`;
    } else if (auditForm.optedOutPresumptive && Number(auditForm.declaredProfitPct) < 50) {
      auditMandatory = true;
      auditReason = 'Declared profit below 50% presumptive floor (Sec 44ADA(4) / Sec 44AB(d)) triggers tax audit.';
    } else {
      auditReason = `Within ₹${(applicableLimit / 100000).toFixed(0)}L threshold; Tax Audit NOT mandatory.`;
    }
  } else {
    applicableLimit = digitalEligible44AB ? 100000000 : 10000000;
    if (turnover > applicableLimit) {
      auditMandatory = true;
      auditReason = `Business turnover exceeds ₹${(applicableLimit / 10000000).toFixed(0)} Cr limit (${digitalEligible44AB ? '≤5% cash receipts & payments' : '>5% cash transactions'}) under Sec 44AB(a).`;
    } else if (auditForm.optedOutPresumptive) {
      auditMandatory = true;
      auditReason = 'Opting out of Sec 44AD within 5-year lock-in period with income above basic exemption triggers Tax Audit u/s 44AB(e).';
    } else {
      auditReason = `Within ₹${(applicableLimit / 10000000).toFixed(0)} Cr threshold; Tax Audit NOT mandatory.`;
    }
  }

  const fee234F =
    Number(auditForm.monthsLate) <= 0
      ? 0
      : Number(auditForm.totalIncomeFor234F) <= 500000
      ? 1000
      : 5000;
  const interest234A =
    Number(auditForm.monthsLate) > 0
      ? Math.round(
          Math.floor(Math.max(0, Number(auditForm.taxPayableFor234A)) / 100) *
            100 *
            0.01 *
            Number(auditForm.monthsLate)
        )
      : 0;

  const runEngine = async (type) => {
    setLoading(true);
    setOutput(null);
    try {
      if (type === 'freelancer') {
        const { data } = await api.post('/individual/freelancer/calculate', freeForm);
        setOutput({ type, data: data.result || data });
      } else if (type === 'business') {
        const { data } = await api.post('/business/income-tax/calculate', bizForm);
        setOutput({ type, data: data.result || data });
      } else if (type === 'advance_tax') {
        const { data } = await api.post('/individual/advance-tax/calculate', advForm);
        setOutput({ type, data: data.schedule || data });
      } else if (type === 'gst') {
        const { data } = await api.post('/public/calculate/gst', gstForm);
        setOutput({ type, data: data.breakdown || data });
      } else if (type === 'itc') {
        const { data } = await api.post('/business/itc-offset/calculate', {
          ...itcForm,
          useSavedLedger: false,
        });
        setOutput({ type, data: data.ledger || data });
      }
      showToast({
        type: 'success',
        title: 'CA Computation Complete',
        message: 'Verified statutory result computed.',
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Calculation Error',
        message: getApiErrorMessage(err, 'Unable to run simulation.'),
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell
      pageTitle={
        <>
          CA Statutory Multi-Engine Workbench (10 Engines)
          <InfoTooltip
            title="CA 10-Engine Advisory Suite"
            whatIsIt="Includes 5-Head Income Tax & Comparer, 44ADA, 44AD/Sec 58, Advance Tax (234B/C), GST Split, Rule 88A ITC Set-Off, HRA Rule 2A, TDS 194 Series, WDV Depreciation (Sec 32), and Tax Audit (Sec 44AB) + 234F/234A."
            whereToGet="Pick any statutory engine tab below for instant client advisory computations."
          />
        </>
      }
    >
      <div className="space-y-6">
        {/* Grouped 10-Engine Workbench Switcher */}
        <div className="rounded-2xl gloss-card p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-mono uppercase tracking-wider text-sunshine font-bold px-2 shrink-0">
              Income Tax &amp; Advisory
            </span>
            {TAX_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setOutput(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold transition ${
                    active ? 'gloss-btn-primary' : 'gloss-btn-secondary text-cloud-muted hover:text-cloud'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
          <div className="border-t border-white/[0.08] pt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-300 font-bold px-2 shrink-0">
              GST &amp; ITC Compliance
            </span>
            {GST_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setOutput(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold transition ${
                    active ? 'gloss-btn-primary' : 'gloss-btn-secondary text-cloud-muted hover:text-cloud'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* TAB 1: Full 5-Head Tax Calculator & Comparer */}
        {activeTab === 'income_tax' && (
          <IncomeTaxCalculatorPanel defaultMode="compare" saveEndpoint="/individual/calculate" />
        )}

        {/* TAB 7: Instant HRA (Rule 2A) */}
        {activeTab === 'hra' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 rounded-2xl gloss-card p-6 space-y-4">
              <div>
                <span className="text-[11px] font-mono uppercase text-sunshine">SEC 10(13A) • RULE 2A EXEMPTION</span>
                <h2 className="text-lg font-bold text-cloud mt-0.5">City-Based HRA Calculator</h2>
              </div>
              <div>
                <label className="block text-xs text-cloud-muted mb-1">City of Residence</label>
                <select value={hraForm.hraCity} onChange={(e) => setHraForm((p) => ({ ...p, hraCity: e.target.value }))} className="w-full px-3 py-2 rounded-xl gloss-input text-xs text-cloud">
                  <optgroup label="Metro Cities — 50% Cap" className="bg-graphite text-sunshine">
                    {HRA_CITY_OPTIONS.filter((c) => c.isMetro).map((c) => (
                      <option key={c.value} value={c.value} className="bg-graphite text-cloud">{c.label}</option>
                    ))}
                  </optgroup>
                  <optgroup label="Other Cities — 40% Cap" className="bg-graphite text-sunshine">
                    {HRA_CITY_OPTIONS.filter((c) => !c.isMetro).map((c) => (
                      <option key={c.value} value={c.value} className="bg-graphite text-cloud">{c.label}</option>
                    ))}
                  </optgroup>
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div><label className="block text-[11px] text-cloud-muted mb-1">Basic + DA (₹)</label><input type="number" value={hraForm.basicSalary} onChange={(e) => setHraForm((p) => ({ ...p, basicSalary: e.target.value }))} className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs font-mono text-cloud" /></div>
                <div><label className="block text-[11px] text-cloud-muted mb-1">HRA Recv (₹)</label><input type="number" value={hraForm.hraReceived} onChange={(e) => setHraForm((p) => ({ ...p, hraReceived: e.target.value }))} className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs font-mono text-cloud" /></div>
                <div><label className="block text-[11px] text-cloud-muted mb-1">Rent Paid (₹)</label><input type="number" value={hraForm.rentPaid} onChange={(e) => setHraForm((p) => ({ ...p, rentPaid: e.target.value }))} className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs font-mono text-cloud" /></div>
              </div>
            </div>
            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-2xl gloss-card-gold p-5"><span className="text-[10px] font-mono uppercase text-sunshine">Exempt HRA</span><p className="text-2xl font-bold font-mono text-sunshine mt-1">{formatINR(hraResult.exemptAmount)}</p></div>
                <div className="rounded-2xl gloss-card p-5"><span className="text-[10px] font-mono uppercase text-cloud-subtle">Taxable HRA</span><p className="text-2xl font-bold font-mono text-cloud mt-1">{formatINR(hraResult.taxableHra)}</p></div>
              </div>
              <div className="rounded-2xl gloss-card p-5 space-y-2 text-xs font-mono">
                <div className="flex justify-between p-2.5 rounded-xl bg-black/25"><span className="text-cloud-muted">1. Actual HRA Received</span><span className="font-bold text-cloud">{formatINR(hraResult.actualHra)}</span></div>
                <div className="flex justify-between p-2.5 rounded-xl bg-black/25"><span className="text-cloud-muted">2. Rent Paid − 10% of Basic</span><span className="font-bold text-cloud">{formatINR(hraResult.rentMinus10Pct)}</span></div>
                <div className="flex justify-between p-2.5 rounded-xl bg-black/25"><span className="text-cloud-muted">3. {hraResult.ratePct}% of Basic ({hraResult.city.label})</span><span className="font-bold text-cloud">{formatINR(hraResult.salaryCap)}</span></div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 8: TDS Deduction Calculator */}
        {activeTab === 'tds' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 rounded-2xl gloss-card p-6 space-y-4">
              <div>
                <span className="text-[11px] font-mono uppercase text-sunshine">SEC 194 SERIES &amp; SEC 206AA</span>
                <h2 className="text-lg font-bold text-cloud mt-0.5">TDS Deduction Calculator</h2>
              </div>
              <div>
                <label className="block text-xs text-cloud-muted mb-1">Nature of Payment / Section</label>
                <select value={tdsForm.sectionCode} onChange={(e) => setTdsForm((p) => ({ ...p, sectionCode: e.target.value }))} className="w-full px-3 py-2 rounded-xl gloss-input text-xs text-cloud">
                  {TDS_SECTIONS.map((s) => (
                    <option key={s.code} value={s.code} className="bg-graphite text-cloud">{s.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-cloud-muted mb-1">Gross Invoice / Payment Amount (₹)</label>
                <input type="number" value={tdsForm.paymentAmount} onChange={(e) => setTdsForm((p) => ({ ...p, paymentAmount: e.target.value }))} className="w-full px-3 py-2 rounded-xl gloss-input text-sm font-mono text-cloud" />
              </div>
              <div className="flex flex-wrap gap-4 text-xs text-cloud-muted">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={tdsForm.hasPan} onChange={(e) => setTdsForm((p) => ({ ...p, hasPan: e.target.checked }))} className="accent-sunshine" />
                  <span>Deductee PAN Furnished</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={tdsForm.isMarchPayment} onChange={(e) => setTdsForm((p) => ({ ...p, isMarchPayment: e.target.checked }))} className="accent-sunshine" />
                  <span>March Credit/Payment</span>
                </label>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-2xl gloss-card-gold p-5">
                  <span className="text-[10px] font-mono uppercase text-sunshine">TDS to Deduct ({appliedTdsRate}%)</span>
                  <p className="text-2xl font-bold font-mono text-sunshine mt-1">{formatINR(tdsDeducted)}</p>
                </div>
                <div className="rounded-2xl gloss-card p-5">
                  <span className="text-[10px] font-mono uppercase text-cloud-subtle">Net Payable to Vendor</span>
                  <p className="text-2xl font-bold font-mono text-cloud mt-1">{formatINR(netVendorPayable)}</p>
                </div>
                <div className="rounded-2xl gloss-card p-5">
                  <span className="text-[10px] font-mono uppercase text-cloud-subtle">Deposit Due Date</span>
                  <p className="text-lg font-bold font-mono text-emerald-300 mt-1">
                    {tdsForm.isMarchPayment ? '30 April' : '7th Next Month'}
                  </p>
                  <p className="text-[10px] text-cloud-subtle font-mono">Return: Form {tdsRule.form}</p>
                </div>
              </div>
              <div className="rounded-2xl gloss-card p-5 text-xs space-y-1.5">
                <p className="font-bold text-cloud">{tdsRule.label}</p>
                <p className="text-cloud-muted">{tdsRule.note}</p>
                {!tdsThresholdMet && (
                  <p className="text-emerald-300 font-semibold">Below threshold ({formatINR(tdsRule.threshold)}) — no TDS deduction required.</p>
                )}
                {!tdsForm.hasPan && tdsThresholdMet && (
                  <p className="text-amber-300 font-semibold">Sec 206AA triggered: Higher 20% TDS applied because PAN is missing.</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 9: WDV Depreciation Schedule (Sec 32) */}
        {activeTab === 'depreciation' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 rounded-2xl gloss-card p-6 space-y-4">
              <div>
                <span className="text-[11px] font-mono uppercase text-sunshine">SEC 32 • BLOCK OF ASSETS (WDV)</span>
                <h2 className="text-lg font-bold text-cloud mt-0.5">Depreciation Schedule</h2>
              </div>
              <div>
                <label className="block text-xs text-cloud-muted mb-1">Asset Block &amp; Rate</label>
                <select value={depForm.blockCode} onChange={(e) => setDepForm((p) => ({ ...p, blockCode: e.target.value }))} className="w-full px-3 py-2 rounded-xl gloss-input text-xs text-cloud">
                  {DEP_BLOCKS.map((b) => (
                    <option key={b.code} value={b.code} className="bg-graphite text-cloud">{b.label}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-[11px] text-cloud-muted mb-1">Opening WDV (₹)</label><input type="number" value={depForm.openingWdv} onChange={(e) => setDepForm((p) => ({ ...p, openingWdv: e.target.value }))} className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs font-mono text-cloud" /></div>
                <div><label className="block text-[11px] text-cloud-muted mb-1">Sale / Disposal (₹)</label><input type="number" value={depForm.saleProceeds} onChange={(e) => setDepForm((p) => ({ ...p, saleProceeds: e.target.value }))} className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs font-mono text-cloud" /></div>
                <div><label className="block text-[11px] text-cloud-muted mb-1">Additions ≥180 Days (Full)</label><input type="number" value={depForm.additionsMore180} onChange={(e) => setDepForm((p) => ({ ...p, additionsMore180: e.target.value }))} className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs font-mono text-cloud" /></div>
                <div><label className="block text-[11px] text-cloud-muted mb-1">Additions &lt;180 Days (Half)</label><input type="number" value={depForm.additionsLess180} onChange={(e) => setDepForm((p) => ({ ...p, additionsLess180: e.target.value }))} className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs font-mono text-cloud" /></div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-2xl gloss-card-gold p-5">
                  <span className="text-[10px] font-mono uppercase text-sunshine">Total Depreciation Allowed</span>
                  <p className="text-2xl font-bold font-mono text-sunshine mt-1">{formatINR(totalDepreciation)}</p>
                </div>
                <div className="rounded-2xl gloss-card p-5">
                  <span className="text-[10px] font-mono uppercase text-cloud-subtle">Closing WDV</span>
                  <p className="text-2xl font-bold font-mono text-cloud mt-1">{formatINR(closingWdv)}</p>
                </div>
              </div>
              <div className="rounded-2xl gloss-card p-5 text-xs font-mono space-y-2">
                <div className="flex justify-between p-2.5 rounded-xl bg-black/25"><span className="text-cloud-muted">Full-Rate Base ({depBlock.rate}%)</span><span>{formatINR(fullRateBase)} → <strong>{formatINR(depFull)}</strong></span></div>
                <div className="flex justify-between p-2.5 rounded-xl bg-black/25"><span className="text-cloud-muted">Half-Rate Base ({depBlock.rate / 2}% — &lt;180 days)</span><span>{formatINR(halfRateBase)} → <strong>{formatINR(depHalf)}</strong></span></div>
                {shortTermCapGainOnBlock > 0 && (
                  <div className="flex justify-between p-2.5 rounded-xl bg-amber-950/40 border border-amber-400/40 text-amber-200">
                    <span>Sec 50 Short-Term Capital Gain</span>
                    <span className="font-bold">{formatINR(shortTermCapGainOnBlock)}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 10: Tax Audit Check (Sec 44AB) & Late Fees (234F / 234A) */}
        {activeTab === 'audit' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 rounded-2xl gloss-card p-6 space-y-4">
              <div>
                <span className="text-[11px] font-mono uppercase text-sunshine">SEC 44AB • 234F • 234A</span>
                <h2 className="text-lg font-bold text-cloud mt-0.5">Tax Audit &amp; Late Fee Check</h2>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-cloud-muted mb-1">Entity Category</label>
                  <select value={auditForm.entityKind} onChange={(e) => setAuditForm((p) => ({ ...p, entityKind: e.target.value }))} className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs text-cloud">
                    <option value="business" className="bg-graphite text-cloud">Business (₹1Cr / ₹10Cr)</option>
                    <option value="profession" className="bg-graphite text-cloud">Profession (₹50L / ₹75L)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-cloud-muted mb-1">Turnover / Receipts (₹)</label>
                  <input type="number" value={auditForm.turnoverOrReceipts} onChange={(e) => setAuditForm((p) => ({ ...p, turnoverOrReceipts: e.target.value }))} className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs font-mono text-cloud" />
                </div>
                <div>
                  <label className="block text-[11px] text-cloud-muted mb-1">Cash Receipts %</label>
                  <input type="number" value={auditForm.cashReceiptsPct} onChange={(e) => setAuditForm((p) => ({ ...p, cashReceiptsPct: e.target.value }))} className="w-full px-2.5 py-1.5 rounded-xl gloss-input text-xs font-mono text-cloud" />
                </div>
                <div>
                  <label className="block text-[11px] text-cloud-muted mb-1">Cash Payments %</label>
                  <input type="number" value={auditForm.cashPaymentsPct} onChange={(e) => setAuditForm((p) => ({ ...p, cashPaymentsPct: e.target.value }))} className="w-full px-2.5 py-1.5 rounded-xl gloss-input text-xs font-mono text-cloud" />
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-cloud-muted cursor-pointer">
                <input type="checkbox" checked={auditForm.optedOutPresumptive} onChange={(e) => setAuditForm((p) => ({ ...p, optedOutPresumptive: e.target.checked }))} className="accent-sunshine" />
                <span>Opted out of Presumptive (44AD / 44ADA)</span>
              </label>
              {auditForm.optedOutPresumptive && auditForm.entityKind === 'profession' && (
                <div>
                  <label className="block text-[11px] text-cloud-muted mb-1">
                    Declared Net Profit % (Audit if &lt; 50%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={auditForm.declaredProfitPct}
                    onChange={(e) => setAuditForm((p) => ({ ...p, declaredProfitPct: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-xl gloss-input text-xs font-mono text-cloud"
                  />
                </div>
              )}
              <div className="border-t border-white/10 pt-3 grid grid-cols-3 gap-2">
                <div><label className="block text-[10px] text-cloud-muted mb-0.5">Total Income</label><input type="number" value={auditForm.totalIncomeFor234F} onChange={(e) => setAuditForm((p) => ({ ...p, totalIncomeFor234F: e.target.value }))} className="w-full px-2 py-1.5 rounded-lg gloss-input text-[11px] font-mono text-cloud" /></div>
                <div><label className="block text-[10px] text-cloud-muted mb-0.5">Tax Unpaid</label><input type="number" value={auditForm.taxPayableFor234A} onChange={(e) => setAuditForm((p) => ({ ...p, taxPayableFor234A: e.target.value }))} className="w-full px-2 py-1.5 rounded-lg gloss-input text-[11px] font-mono text-cloud" /></div>
                <div><label className="block text-[10px] text-cloud-muted mb-0.5">Months Late</label><input type="number" min={0} value={auditForm.monthsLate} onChange={(e) => setAuditForm((p) => ({ ...p, monthsLate: e.target.value }))} className="w-full px-2 py-1.5 rounded-lg gloss-input text-[11px] font-mono text-cloud" /></div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-4">
              <div className={`rounded-2xl p-5 border flex items-start gap-3 ${auditMandatory ? 'bg-red-950/35 border-red-500/45' : 'bg-emerald-950/35 border-emerald-500/45'}`}>
                {auditMandatory ? (
                  <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
                )}
                <div className="text-xs">
                  <p className="font-bold text-cloud text-sm">
                    {auditMandatory ? 'Tax Audit MANDATORY (Form 3CB-3CD / 3CA-3CD)' : 'Tax Audit NOT Mandatory'}
                  </p>
                  <p className="text-cloud-muted mt-1">{auditReason}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
                <div className="rounded-2xl gloss-card p-4"><span className="text-[9px] uppercase text-cloud-subtle block">Form 3CD Due</span><span className="text-sm font-bold text-sunshine">{auditMandatory ? '30 Sep' : 'N/A'}</span></div>
                <div className="rounded-2xl gloss-card p-4"><span className="text-[9px] uppercase text-cloud-subtle block">ITR Due Date</span><span className="text-sm font-bold text-cloud">{auditMandatory ? '31 Oct' : '31 Jul'}</span></div>
                <div className="rounded-2xl gloss-card p-4"><span className="text-[9px] uppercase text-amber-300 block">Late Fee (234F)</span><span className="text-sm font-bold text-amber-200">{formatINR(fee234F)}</span></div>
                <div className="rounded-2xl gloss-card p-4"><span className="text-[9px] uppercase text-amber-300 block">Interest (234A)</span><span className="text-sm font-bold text-amber-200">{formatINR(interest234A)}</span></div>
              </div>
            </div>
          </div>
        )}

        {/* TABS 2–6: Server-Backed Engines */}
        {['freelancer', 'business', 'advance_tax', 'gst', 'itc'].includes(activeTab) && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 rounded-2xl gloss-card p-6 space-y-4 h-fit">
              {activeTab === 'freelancer' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div><label className="block text-xs text-cloud-muted mb-1">Financial Year (PY)</label><select value={freeForm.taxYear} onChange={(e) => setFreeForm((p) => ({ ...p, taxYear: e.target.value }))} className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs font-semibold text-sunshine">{FINANCIAL_YEAR_OPTIONS.map((o) => (<option key={o.value} value={o.value} className="bg-graphite text-cloud">{o.label}</option>))}</select></div>
                    <div><label className="block text-xs text-cloud-muted mb-1">Regime</label><select value={freeForm.regime} onChange={(e) => setFreeForm((p) => ({ ...p, regime: e.target.value }))} className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs text-cloud"><option value="new" className="bg-graphite text-cloud">New Regime</option><option value="old" className="bg-graphite text-cloud">Old Regime</option></select></div>
                  </div>
                  <div><label className="block text-xs text-cloud-muted mb-1">Residential Status</label><select value={freeForm.residentialStatus} onChange={(e) => setFreeForm((p) => ({ ...p, residentialStatus: e.target.value }))} className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs text-cloud">{RESIDENTIAL_STATUS_OPTIONS.map((o) => (<option key={o.value} value={o.value} className="bg-graphite text-cloud">{o.label}</option>))}</select></div>
                  <div className="grid grid-cols-3 gap-2">
                    <div><label className="block text-[10px] text-cloud-muted mb-1">Gross Receipts</label><input type="number" value={freeForm.grossReceipts} onChange={(e) => setFreeForm((p) => ({ ...p, grossReceipts: e.target.value }))} className="w-full px-2 py-1.5 rounded-xl gloss-input text-xs font-mono text-cloud" /></div>
                    <div><label className="block text-[10px] text-cloud-muted mb-1">Expenses</label><input type="number" value={freeForm.actualExpenses} onChange={(e) => setFreeForm((p) => ({ ...p, actualExpenses: e.target.value }))} className="w-full px-2 py-1.5 rounded-xl gloss-input text-xs font-mono text-cloud" /></div>
                    <div><label className="block text-[10px] text-cloud-muted mb-1">Digital %</label><input type="number" min={0} max={100} value={freeForm.digitalReceiptShare} onChange={(e) => setFreeForm((p) => ({ ...p, digitalReceiptShare: e.target.value }))} className="w-full px-2 py-1.5 rounded-xl gloss-input text-xs font-mono text-cloud" /></div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div><label className="block text-[10px] text-cloud-muted mb-1">Other Income</label><input type="number" value={freeForm.otherIncome} onChange={(e) => setFreeForm((p) => ({ ...p, otherIncome: e.target.value }))} className="w-full px-2 py-1.5 rounded-xl gloss-input text-xs font-mono text-cloud" /></div>
                    <div><label className="block text-[10px] text-cloud-muted mb-1">80C</label><input type="number" value={freeForm.section80C} onChange={(e) => setFreeForm((p) => ({ ...p, section80C: e.target.value }))} className="w-full px-2 py-1.5 rounded-xl gloss-input text-xs font-mono text-cloud" /></div>
                    <div><label className="block text-[10px] text-cloud-muted mb-1">80D</label><input type="number" value={freeForm.section80D} onChange={(e) => setFreeForm((p) => ({ ...p, section80D: e.target.value }))} className="w-full px-2 py-1.5 rounded-xl gloss-input text-xs font-mono text-cloud" /></div>
                  </div>
                </>
              )}

              {activeTab === 'business' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div><label className="block text-xs text-cloud-muted mb-1">Financial Year (PY)</label><select value={bizForm.taxYear} onChange={(e) => setBizForm((p) => ({ ...p, taxYear: e.target.value }))} className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs font-semibold text-sunshine">{FINANCIAL_YEAR_OPTIONS.map((o) => (<option key={o.value} value={o.value} className="bg-graphite text-cloud">{o.label}</option>))}</select></div>
                    <div><label className="block text-xs text-cloud-muted mb-1">Regime</label><select value={bizForm.regime} onChange={(e) => setBizForm((p) => ({ ...p, regime: e.target.value }))} className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs text-cloud"><option value="new" className="bg-graphite text-cloud">New Regime</option><option value="old" className="bg-graphite text-cloud">Old Regime</option></select></div>
                  </div>
                  <div><label className="block text-xs text-cloud-muted mb-1">Residential Status</label><select value={bizForm.residentialStatus} onChange={(e) => setBizForm((p) => ({ ...p, residentialStatus: e.target.value }))} className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs text-cloud">{RESIDENTIAL_STATUS_OPTIONS.map((o) => (<option key={o.value} value={o.value} className="bg-graphite text-cloud">{o.label}</option>))}</select></div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><label className="block text-xs text-cloud-muted mb-1">Digital Turnover</label><input type="number" value={bizForm.digitalTurnover} onChange={(e) => setBizForm((p) => ({ ...p, digitalTurnover: e.target.value }))} className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs font-mono text-cloud" /></div>
                    <div><label className="block text-xs text-cloud-muted mb-1">Cash Turnover</label><input type="number" value={bizForm.cashTurnover} onChange={(e) => setBizForm((p) => ({ ...p, cashTurnover: e.target.value }))} className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs font-mono text-cloud" /></div>
                    <div><label className="block text-xs text-cloud-muted mb-1">Actual Net Profit</label><input type="number" value={bizForm.actualNetProfit} onChange={(e) => setBizForm((p) => ({ ...p, actualNetProfit: e.target.value }))} className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs font-mono text-cloud" /></div>
                    <div><label className="block text-xs text-cloud-muted mb-1">Other Income</label><input type="number" value={bizForm.otherIncome} onChange={(e) => setBizForm((p) => ({ ...p, otherIncome: e.target.value }))} className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs font-mono text-cloud" /></div>
                  </div>
                </>
              )}

              {activeTab === 'advance_tax' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div><label className="block text-xs text-cloud-muted mb-1">Financial Year (PY)</label><select value={advForm.taxYear} onChange={(e) => setAdvForm((p) => ({ ...p, taxYear: e.target.value }))} className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs font-semibold text-sunshine">{FINANCIAL_YEAR_OPTIONS.map((o) => (<option key={o.value} value={o.value} className="bg-graphite text-cloud">{o.label}</option>))}</select></div>
                    <div><label className="block text-xs text-cloud-muted mb-1">Est. Annual Tax</label><input type="number" value={advForm.estimatedAnnualTax} onChange={(e) => setAdvForm((p) => ({ ...p, estimatedAnnualTax: e.target.value }))} className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs font-mono text-cloud" /></div>
                  </div>
                  <div><label className="block text-xs text-cloud-muted mb-1">TDS / TCS Already Paid</label><input type="number" value={advForm.tdsTcsAlreadyPaid} onChange={(e) => setAdvForm((p) => ({ ...p, tdsTcsAlreadyPaid: e.target.value }))} className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs font-mono text-cloud" /></div>
                  <div className="flex flex-wrap gap-3 text-[11px] text-cloud-muted">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={advForm.isPresumptive} onChange={(e) => setAdvForm((p) => ({ ...p, isPresumptive: e.target.checked }))} className="accent-sunshine" /><span>Presumptive (100% Mar 15)</span></label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={advForm.isSeniorCitizen} onChange={(e) => setAdvForm((p) => ({ ...p, isSeniorCitizen: e.target.checked }))} className="accent-sunshine" /><span>Senior 60+</span></label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={advForm.hasBusinessOrProfessionIncome} onChange={(e) => setAdvForm((p) => ({ ...p, hasBusinessOrProfessionIncome: e.target.checked }))} className="accent-sunshine" /><span>Has Business Income</span></label>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div><label className="block text-[10px] text-cloud-muted mb-0.5">Q1 Paid (Jun 15)</label><input type="number" value={advForm.q1Paid} onChange={(e) => setAdvForm((p) => ({ ...p, q1Paid: e.target.value }))} className="w-full px-2 py-1.5 rounded-lg gloss-input text-xs font-mono text-cloud" /></div>
                    <div><label className="block text-[10px] text-cloud-muted mb-0.5">Q2 Paid (Sep 15)</label><input type="number" value={advForm.q2Paid} onChange={(e) => setAdvForm((p) => ({ ...p, q2Paid: e.target.value }))} className="w-full px-2 py-1.5 rounded-lg gloss-input text-xs font-mono text-cloud" /></div>
                    <div><label className="block text-[10px] text-cloud-muted mb-0.5">Q3 Paid (Dec 15)</label><input type="number" value={advForm.q3Paid} onChange={(e) => setAdvForm((p) => ({ ...p, q3Paid: e.target.value }))} className="w-full px-2 py-1.5 rounded-lg gloss-input text-xs font-mono text-cloud" /></div>
                    <div><label className="block text-[10px] text-cloud-muted mb-0.5">Q4 Paid (Mar 15)</label><input type="number" value={advForm.q4Paid} onChange={(e) => setAdvForm((p) => ({ ...p, q4Paid: e.target.value }))} className="w-full px-2 py-1.5 rounded-lg gloss-input text-xs font-mono text-cloud" /></div>
                  </div>
                </>
              )}

              {activeTab === 'gst' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div><label className="block text-xs text-cloud-muted mb-1">Taxable Value (₹)</label><input type="number" value={gstForm.taxableValue} onChange={(e) => setGstForm((p) => ({ ...p, taxableValue: e.target.value }))} className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs font-mono text-cloud" /></div>
                    <div><label className="block text-xs text-cloud-muted mb-1">GST Rate</label><select value={gstForm.gstRate} onChange={(e) => setGstForm((p) => ({ ...p, gstRate: Number(e.target.value) }))} className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs font-semibold text-sunshine">{[0, 5, 12, 18, 28].map((r) => (<option key={r} value={r} className="bg-graphite text-cloud">{r}%</option>))}</select></div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><label className="block text-xs text-cloud-muted mb-1">Supplier State</label><select value={gstForm.supplierStateCode} onChange={(e) => setGstForm((p) => ({ ...p, supplierStateCode: e.target.value }))} className="w-full px-2 py-2 rounded-xl gloss-input text-xs text-cloud">{INDIAN_STATES.map((s) => (<option key={s.code} value={s.code} className="bg-graphite text-cloud">{s.name}</option>))}</select></div>
                    <div><label className="block text-xs text-cloud-muted mb-1">Place of Supply</label><select value={gstForm.placeOfSupplyStateCode} onChange={(e) => setGstForm((p) => ({ ...p, placeOfSupplyStateCode: e.target.value }))} className="w-full px-2 py-2 rounded-xl gloss-input text-xs text-cloud">{INDIAN_STATES.map((s) => (<option key={s.code} value={s.code} className="bg-graphite text-cloud">{s.name}</option>))}</select></div>
                  </div>
                  <div className="flex gap-4 text-xs text-cloud-muted">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={gstForm.isSezSupply} onChange={(e) => setGstForm((p) => ({ ...p, isSezSupply: e.target.checked }))} className="accent-sunshine" /><span>SEZ Supply</span></label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={gstForm.isReverseCharge} onChange={(e) => setGstForm((p) => ({ ...p, isReverseCharge: e.target.checked }))} className="accent-sunshine" /><span>Reverse Charge</span></label>
                  </div>
                </>
              )}

              {activeTab === 'itc' && (
                <>
                  <div><span className="text-[11px] font-mono uppercase text-cloud-muted block mb-1.5">Output GST Liability (₹)</span><div className="grid grid-cols-3 gap-2"><div><label className="block text-[10px] text-cloud-subtle">IGST</label><input type="number" value={itcForm.outputIgst} onChange={(e) => setItcForm((p) => ({ ...p, outputIgst: e.target.value }))} className="w-full px-2 py-1.5 rounded-lg gloss-input text-xs font-mono text-cloud" /></div><div><label className="block text-[10px] text-cloud-subtle">CGST</label><input type="number" value={itcForm.outputCgst} onChange={(e) => setItcForm((p) => ({ ...p, outputCgst: e.target.value }))} className="w-full px-2 py-1.5 rounded-lg gloss-input text-xs font-mono text-cloud" /></div><div><label className="block text-[10px] text-cloud-subtle">SGST</label><input type="number" value={itcForm.outputSgst} onChange={(e) => setItcForm((p) => ({ ...p, outputSgst: e.target.value }))} className="w-full px-2 py-1.5 rounded-lg gloss-input text-xs font-mono text-cloud" /></div></div></div>
                  <div><span className="text-[11px] font-mono uppercase text-sunshine block mb-1.5">Eligible Input ITC (₹)</span><div className="grid grid-cols-3 gap-2"><div><label className="block text-[10px] text-cloud-subtle">IGST ITC</label><input type="number" value={itcForm.inputIgst} onChange={(e) => setItcForm((p) => ({ ...p, inputIgst: e.target.value }))} className="w-full px-2 py-1.5 rounded-lg gloss-input text-xs font-mono text-cloud" /></div><div><label className="block text-[10px] text-cloud-subtle">CGST ITC</label><input type="number" value={itcForm.inputCgst} onChange={(e) => setItcForm((p) => ({ ...p, inputCgst: e.target.value }))} className="w-full px-2 py-1.5 rounded-lg gloss-input text-xs font-mono text-cloud" /></div><div><label className="block text-[10px] text-cloud-subtle">SGST ITC</label><input type="number" value={itcForm.inputSgst} onChange={(e) => setItcForm((p) => ({ ...p, inputSgst: e.target.value }))} className="w-full px-2 py-1.5 rounded-lg gloss-input text-xs font-mono text-cloud" /></div></div></div>
                </>
              )}

              <button type="button" disabled={loading} onClick={() => runEngine(activeTab)} className="w-full py-3 rounded-xl gloss-btn-primary text-sm">
                {loading ? 'Running Statutory Engine...' : 'Run Statutory Computation'}
              </button>
            </div>

            <div className="lg:col-span-7">
              {!output ? (
                <div className="rounded-2xl gloss-card p-12 text-center text-xs text-cloud-muted">
                  <Sparkles className="w-8 h-8 text-sunshine mx-auto mb-3" />
                  Configure client inputs on the left and click &ldquo;Run Statutory Computation&rdquo;.
                </div>
              ) : (
                <div className="rounded-2xl gloss-card-gold p-6 space-y-4 text-xs">
                  <div className="flex items-center gap-2 text-sunshine font-bold">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Verified CA Output ({output.type.replace('_', ' ').toUpperCase()})</span>
                  </div>

                  {(output.type === 'freelancer' || output.type === 'business') && (
                    <div className="space-y-3">
                      <p className="text-cloud-muted">{output.data?.eligibility?.reason}</p>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="p-4 rounded-xl bg-black/30 border border-sunshine/40"><span className="text-[10px] uppercase text-sunshine">Presumptive Tax</span><p className="text-2xl font-bold font-mono text-cloud mt-1">{paiseToINR(output.data?.presumptive?.totalTaxPayablePaise || 0)}</p><p className="text-[11px] font-mono text-cloud-subtle mt-1">Profit: {paiseToINR(output.data?.presumptive?.presumptiveProfitPaise ?? output.data?.presumptive?.deemedProfitPaise ?? 0)}</p></div>
                        <div className="p-4 rounded-xl bg-black/30 border border-white/10"><span className="text-[10px] uppercase text-cloud-subtle">Actual Books Tax</span><p className="text-2xl font-bold font-mono text-cloud mt-1">{paiseToINR(output.data?.actualBooks?.totalTaxPayablePaise || 0)}</p><p className="text-[11px] font-mono text-cloud-subtle mt-1">Profit: {paiseToINR(output.data?.actualBooks?.netProfitPaise || 0)}</p></div>
                      </div>
                    </div>
                  )}

                  {output.type === 'advance_tax' && (
                    <div className="space-y-3">
                      {output.data?.isExemptSenior && (<p className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-emerald-200 font-semibold">Exempt under Section 207(2): Senior citizen without business/profession income.</p>)}
                      <div className="grid grid-cols-3 gap-3 font-mono">
                        <div className="p-3 rounded-xl bg-black/30"><span className="text-[10px] text-cloud-subtle block">Net Liability</span><span className="text-base font-bold text-cloud">{paiseToINR(output.data?.netAdvanceTaxPayablePaise || 0)}</span></div>
                        <div className="p-3 rounded-xl bg-black/30"><span className="text-[10px] text-amber-300 block">Interest 234B</span><span className="text-base font-bold text-amber-200">{paiseToINR(output.data?.interest234BPaise || 0)}</span></div>
                        <div className="p-3 rounded-xl bg-black/30"><span className="text-[10px] text-amber-300 block">Interest 234C</span><span className="text-base font-bold text-amber-200">{paiseToINR(output.data?.interest234CPaise || 0)}</span></div>
                      </div>
                      <div className="divide-y divide-white/10">
                        {(output.data?.installments || []).map((q) => (
                          <div key={q.quarter} className="py-2 flex justify-between font-mono"><span className="text-cloud">{q.quarter} • Due {q.dueDate}</span><span className="font-bold text-sunshine">{paiseToINR(q.cumulativeDuePaise || 0)}</span></div>
                        ))}
                      </div>
                    </div>
                  )}

                  {output.type === 'gst' && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
                        <div className="p-3 rounded-xl bg-black/30"><span className="text-[10px] text-cloud-subtle block">CGST</span><span className="font-bold text-cloud">{paiseToINR(output.data?.cgstPaise || 0, true)}</span></div>
                        <div className="p-3 rounded-xl bg-black/30"><span className="text-[10px] text-cloud-subtle block">{output.data?.localTaxLabel || 'SGST'}</span><span className="font-bold text-cloud">{paiseToINR(output.data?.sgstOrUtgstPaise ?? output.data?.sgstPaise ?? 0, true)}</span></div>
                        <div className="p-3 rounded-xl bg-black/30"><span className="text-[10px] text-cloud-subtle block">IGST</span><span className="font-bold text-cloud">{paiseToINR(output.data?.igstPaise || 0, true)}</span></div>
                        <div className="p-3 rounded-xl bg-sunshine/15 border border-sunshine/40"><span className="text-[10px] text-sunshine block">Total</span><span className="font-bold text-sunshine">{paiseToINR(output.data?.totalInvoiceValuePaise || 0, true)}</span></div>
                      </div>
                      {output.data?.legalRuleExplanation && (<p className="text-cloud-muted">{output.data.legalRuleExplanation}</p>)}
                    </div>
                  )}

                  {output.type === 'itc' && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
                        <div className="p-3 rounded-xl bg-black/30"><span className="text-[10px] text-cloud-subtle block">Cash IGST</span><span className="font-bold text-cloud">{paiseToINR(output.data?.cashPayableIgstPaise || 0)}</span></div>
                        <div className="p-3 rounded-xl bg-black/30"><span className="text-[10px] text-cloud-subtle block">Cash CGST</span><span className="font-bold text-cloud">{paiseToINR(output.data?.cashPayableCgstPaise || 0)}</span></div>
                        <div className="p-3 rounded-xl bg-black/30"><span className="text-[10px] text-cloud-subtle block">Cash SGST</span><span className="font-bold text-cloud">{paiseToINR(output.data?.cashPayableSgstPaise || 0)}</span></div>
                        <div className="p-3 rounded-xl bg-sunshine/15 border border-sunshine/40"><span className="text-[10px] text-sunshine block">Total Cash</span><span className="font-bold text-sunshine">{paiseToINR(output.data?.totalCashPayablePaise || 0)}</span></div>
                      </div>
                      {output.data?.utilized && (
                        <div className="rounded-xl bg-black/25 p-3 space-y-1 font-mono text-[11px]">
                          <span className="text-[10px] uppercase text-sunshine font-bold block mb-1">Rule 88A Cross-Utilization Matrix</span>
                          <div className="grid grid-cols-2 gap-1.5 text-cloud-muted">
                            <span>IGST → IGST: {paiseToINR(output.data.utilized.igstToIgst)}</span>
                            <span>IGST → CGST: {paiseToINR(output.data.utilized.igstToCgst)}</span>
                            <span>IGST → SGST: {paiseToINR(output.data.utilized.igstToSgst)}</span>
                            <span>CGST → CGST: {paiseToINR(output.data.utilized.cgstToCgst)}</span>
                            <span>CGST → IGST: {paiseToINR(output.data.utilized.cgstToIgst)}</span>
                            <span>SGST → SGST: {paiseToINR(output.data.utilized.sgstToSgst)}</span>
                            <span>SGST → IGST: {paiseToINR(output.data.utilized.sgstToIgst)}</span>
                            <span className="text-emerald-300 font-bold">Carried-Fwd ITC: {paiseToINR(output.data?.remainingItcPaise || 0)}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
