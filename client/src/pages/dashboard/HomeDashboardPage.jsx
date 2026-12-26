import { Link, Navigate } from 'react-router-dom';
import {
  Calculator,
  Briefcase,
  Building2,
  Receipt,
  CalendarClock,
  ArrowLeftRight,
  ArrowRight,
  ShieldCheck,
  FileSpreadsheet,
  Sparkles,
  LogIn,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import AppShell from '../../components/layout/AppShell';
import InfoTooltip from '../../components/common/InfoTooltip';

const MODULES = [
  {
    title: 'Income Tax Simulator',
    badge: 'Old vs New',
    to: '/calculator/income-tax',
    icon: Calculator,
    highlight: true,
    description:
      'Compare TY 2026–27, FY 2025–26 & FY 2024–25 slabs with HRA, 80C/80D/NPS, rebates, marginal relief, surcharge & 4% cess.',
    cta: 'Calculate Income Tax',
  },
  {
    title: 'GST Invoice Scanner & Excel',
    badge: 'PDF + .xls',
    to: '/calculator/gst',
    icon: Receipt,
    highlight: true,
    description:
      'Upload PDF tax invoices for 12-point verification (Mod-36 GSTIN checksum, math check) & export Excel sorted by invoice #.',
    cta: 'Open Invoice Register',
  },
  {
    title: 'Freelancer Tax (Sec 44ADA)',
    badge: '50% Deemed',
    to: '/calculator/freelancer',
    icon: Briefcase,
    description:
      'Evaluate 50% presumptive profit against actual expense books with exact ₹50L / ₹75L digital receipt limits.',
    cta: 'Open 44ADA Engine',
  },
  {
    title: 'Business Tax (Sec 58 / 44AD)',
    badge: '6% / 8%',
    to: '/calculator/business-tax',
    icon: Building2,
    description:
      'Compute 6% digital & 8% cash presumptive profit vs. regular books with ₹2 Cr / ₹3 Cr turnover eligibility checks.',
    cta: 'Open Business Calc',
  },
  {
    title: 'Advance Tax & 234B / 234C',
    badge: 'Quarterly',
    to: '/calculator/advance-tax',
    icon: CalendarClock,
    description:
      'Schedule 15% / 45% / 75% / 100% installments with Rule 119A rounding, senior exemptions & safe harbors.',
    cta: 'Open Schedule',
  },
  {
    title: 'GST ITC Set-Off (Rule 88A)',
    badge: 'Sec 49(5)',
    to: '/calculator/itc-engine',
    icon: ArrowLeftRight,
    description:
      'Compute statutory IGST → CGST / SGST utilization with strict CGST ↔ SGST prohibition and net cash liability.',
    cta: 'Run ITC Set-Off',
  },
];

export default function HomeDashboardPage() {
  const { loading, isAuthenticated, dbUser, guestRemaining, maxFreeGuestRuns } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen text-cloud flex items-center justify-center text-xs font-mono">
        Loading TaxIntel dashboard...
      </div>
    );
  }

  // Authenticated users go directly to their workspace dashboard
  if (isAuthenticated && dbUser?.role) {
    const roleHome =
      dbUser.role === 'business'
        ? '/business/dashboard'
        : dbUser.role === 'ca'
        ? '/ca/dashboard'
        : '/individual/dashboard';
    return <Navigate to={roleHome} replace />;
  }

  return (
    <AppShell
      pageTitle={
        <>
          TaxIntel Overview Dashboard
          <InfoTooltip
            title="TaxIntel Platform"
            whatIsIt="Unified Indian Income Tax & GST compliance suite covering Old vs New Regime, Section 44ADA/44AD/58, Advance Tax, GST invoicing with PDF verification, and Rule 88A ITC set-off."
            whereToGet="Use any calculator immediately as a guest, or sign in to save history, business ledgers, and CA reviews."
          />
        </>
      }
    >
      <div className="space-y-6">
        {/* Showstopping AI Hero Banner */}
        <div className="rounded-3xl gloss-card-gold p-6 sm:p-8 flex flex-col xl:flex-row xl:items-center justify-between gap-7">
          <div className="space-y-3 max-w-2xl">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full ai-status-pill text-[11px] font-mono uppercase tracking-wider text-sunshine">
              <span className="ai-pulse-dot" />
              <Sparkles className="w-3.5 h-3.5" />
              FY 2026–27 • Intelligent Indian Tax &amp; GST Suite
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold ai-gradient-text tracking-tight leading-tight">
              Smarter Tax &amp; GST Intelligence Dashboard
            </h2>
            <div className="ai-shimmer-line w-48" />
            <p className="text-xs sm:text-sm text-cloud-muted leading-relaxed">
              Run 5-head income tax comparisons with ROR/RNOR/NRI &amp; city-based HRA rules, verify
              uploaded GST PDF invoices with 12-point math &amp; Mod-36 checksum audits, and export
              invoice-number-sorted Excel registers in one place.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/calculator/income-tax"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl gloss-btn-primary text-xs"
              >
                <Calculator className="w-4 h-4" /> Launch 5-Head Calculator
              </Link>
              <Link
                to="/calculator/gst"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl gloss-btn-secondary text-xs font-bold text-cloud"
              >
                <Receipt className="w-4 h-4 text-sunshine" /> Scan PDF Invoice
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl gloss-btn-secondary text-xs font-bold text-cloud"
              >
                <LogIn className="w-4 h-4 text-emerald-300" /> Sign In
              </Link>
            </div>
          </div>

          {/* Right-side AI Quick Metrics Console */}
          <div className="grid grid-cols-2 gap-3 shrink-0 w-full xl:w-80 text-xs">
            <div className="rounded-2xl bg-black/40 border border-white/10 p-3.5 hover:border-sunshine/40 transition">
              <span className="text-[9px] font-mono uppercase text-cloud-subtle block">Zero-Tax (New)</span>
              <span className="text-lg font-extrabold font-mono text-sunshine ai-kpi-glow">₹12.75L</span>
              <span className="text-[10px] text-cloud-muted block">Salaried gross cap</span>
            </div>
            <div className="rounded-2xl bg-black/40 border border-white/10 p-3.5 hover:border-emerald-400/40 transition">
              <span className="text-[9px] font-mono uppercase text-cloud-subtle block">CA Workbench</span>
              <span className="text-lg font-extrabold font-mono text-emerald-300">10 Engines</span>
              <span className="text-[10px] text-cloud-muted block">TDS, WDV, 44AB &amp; more</span>
            </div>
            <div className="rounded-2xl bg-black/40 border border-white/10 p-3.5 hover:border-indigo-400/40 transition">
              <span className="text-[9px] font-mono uppercase text-cloud-subtle block">PDF Audit Scan</span>
              <span className="text-lg font-extrabold font-mono text-indigo-300">12-Point</span>
              <span className="text-[10px] text-cloud-muted block">Mod-36 &amp; math check</span>
            </div>
            <div className="rounded-2xl bg-black/40 border border-white/10 p-3.5 hover:border-sunshine/40 transition">
              <span className="text-[9px] font-mono uppercase text-cloud-subtle block">Excel Output</span>
              <span className="text-lg font-extrabold font-mono text-cloud">Sorted #</span>
              <span className="text-[10px] text-cloud-muted block">Live =SUM() formulas</span>
            </div>
          </div>
        </div>

        {/* KPI Highlight Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="rounded-2xl gloss-card p-5">
            <span className="text-[10px] font-mono uppercase text-cloud-subtle">
              Default Financial Year
            </span>
            <p className="text-2xl font-bold font-mono text-cloud mt-1">FY 2026–27</p>
            <p className="text-[11px] text-cloud-muted mt-1">AY 2027–28 • Also FY 25–26 &amp; 24–25</p>
          </div>

          <div className="rounded-2xl gloss-card-gold p-5">
            <span className="text-[10px] font-mono uppercase text-sunshine">
              Zero-Tax Rebate Limit
              <InfoTooltip
                title="Section 156 / 87A Zero-Tax Rebate"
                whatIsIt="Under the New Tax Regime for TY 2026–27 (and FY 2025–26), resident individuals with taxable income up to ₹12,00,000 receive a rebate up to ₹60,000 — resulting in ₹0 tax."
                whereToGet="Salaried taxpayers also claim the ₹75,000 standard deduction, making gross salary up to ₹12,75,000 effectively tax-free."
              />
            </span>
            <p className="text-2xl font-bold font-mono text-sunshine ai-kpi-glow mt-1">₹12,00,000</p>
            <p className="text-[11px] text-cloud-muted mt-1">₹12.75L gross for salaried (New)</p>
          </div>

          <div className="rounded-2xl gloss-card p-5">
            <span className="text-[10px] font-mono uppercase text-cloud-subtle">
              PDF &amp; Invoice Checks
            </span>
            <p className="text-2xl font-bold font-mono text-emerald-300 mt-1">12-Point</p>
            <p className="text-[11px] text-cloud-muted mt-1">Mod-36 GSTIN, math &amp; gap scan</p>
          </div>

          <div className="rounded-2xl gloss-card p-5">
            <span className="text-[10px] font-mono uppercase text-cloud-subtle">
              Free Guest Simulations
            </span>
            <p className="text-2xl font-bold font-mono text-cloud mt-1">
              {guestRemaining} <span className="text-sm text-cloud-subtle">/ {maxFreeGuestRuns}</span>
            </p>
            <p className="text-[11px] text-cloud-muted mt-1">Sign in for unlimited &amp; cloud DB</p>
          </div>
        </div>

        {/* Module Launcher Grid */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-cloud">Tax &amp; GST Engines</h3>
            <span className="text-[11px] font-mono text-cloud-subtle">
              Click any card to open instantly
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <Link
                  key={mod.to}
                  to={mod.to}
                  className={`group rounded-2xl p-5 flex flex-col justify-between hover:-translate-y-1 ${
                    mod.highlight ? 'gloss-card-gold' : 'gloss-card'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center transition group-hover:scale-105 ${
                          mod.highlight
                            ? 'bg-gradient-to-br from-amber-300 via-sunshine to-amber-500 text-graphite shadow-lg shadow-sunshine/35'
                            : 'bg-black/45 border border-white/15 text-sunshine group-hover:border-sunshine/50'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-mono uppercase px-2.5 py-0.5 rounded-full ai-status-pill text-sunshine">
                        {mod.badge}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-cloud group-hover:text-sunshine transition-colors">
                      {mod.title}
                    </h4>
                    <p className="text-xs text-cloud-muted mt-1.5 leading-relaxed">
                      {mod.description}
                    </p>
                  </div>

                  <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-sunshine">
                    {mod.cta} <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Statutory Feature Highlights Footer Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="rounded-2xl gloss-card p-4 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-cloud">Verified Statutory Math</p>
              <p className="text-[11px] text-cloud-muted mt-0.5">
                All 21 engine unit tests passing — rebate &amp; surcharge marginal relief, HRA, Rule
                119A &amp; Rule 88A verified.
              </p>
            </div>
          </div>

          <div className="rounded-2xl gloss-card p-4 flex items-start gap-3">
            <FileSpreadsheet className="w-5 h-5 text-sunshine shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-cloud">Sorted Excel Register</p>
              <p className="text-[11px] text-cloud-muted mt-0.5">
                Export multi-sheet `.xls` workbooks ordered naturally by invoice number (`INV-2`
                before `INV-10`) with live `=SUM()` formulas.
              </p>
            </div>
          </div>

          <div className="rounded-2xl gloss-card p-4 flex items-start gap-3">
            <Receipt className="w-5 h-5 text-indigo-300 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-cloud">Workspaces for Everyone</p>
              <p className="text-[11px] text-cloud-muted mt-0.5">
                Sign in to unlock dedicated Individual, Business Owner GST Ledger, and Chartered
                Accountant (CA) review portals.
              </p>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
