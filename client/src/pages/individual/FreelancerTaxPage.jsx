import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Briefcase, Sparkles, CheckCircle2 } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import AppShell from '../../components/layout/AppShell';
import InfoTooltip from '../../components/common/InfoTooltip';
import { paiseToINR } from '../../utils/formatCurrency';

export default function FreelancerTaxPage() {
  const { isAuthenticated, guestRemaining, incrementGuestCalcCount } = useAuth();
  const { showToast } = useNotification();

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const { register, handleSubmit } = useForm({
    defaultValues: {
      taxYear: '2026-27',
      professionCategory: 'specified_44ada',
      grossReceipts: 4200000,
      actualExpenses: 1100000,
      digitalReceiptShare: 95,
      regime: 'new',
      otherIncome: 0,
      section80C: 150000,
      section80D: 25000,
    },
  });

  const onSubmit = async (values) => {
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

      const { data } = await api.post(endpoint, values);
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
        message: err.response?.data?.message || 'Unable to compute Section 44ADA tax.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell
      pageTitle={
        <>
          Freelancer &amp; Consultant Presumptive Tax (Section 44ADA)
          <InfoTooltip termKey="44ada" />
        </>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="lg:col-span-5 rounded-2xl gloss-card p-6 space-y-4 h-fit"
        >
          <div>
            <span className="text-[11px] font-mono uppercase text-sunshine">
              50% DEEMED PROFIT • ₹50L / ₹75L DIGITAL CAP
              <InfoTooltip termKey="44ada" />
            </span>
            <h2 className="text-lg font-bold text-cloud mt-0.5">Receipts &amp; Expense Inputs</h2>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-cloud-muted mb-1">
                Tax Year
                <InfoTooltip
                  title="Tax Year (FY / TY)"
                  whatIsIt="The financial/tax year for which income, deductions, and slabs are evaluated."
                  whereToGet="Select the applicable assessment/tax period (e.g., TY 2026–27, FY 2025–26, FY 2024–25)."
                />
              </label>
              <select
                {...register('taxYear')}
                className="w-full px-3 py-2 rounded-xl bg-graphite border border-sunshine/50 text-xs font-semibold text-sunshine"
              >
                <option value="2026-27">TY 2026–27</option>
                <option value="2025-26">FY 2025–26</option>
                <option value="2024-25">FY 2024–25</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-cloud-muted mb-1">
                Tax Regime
                <InfoTooltip
                  title="New vs. Old Tax Regime"
                  whatIsIt="New Regime (115BAC) uses revised slabs with limited deductions; Old Regime allows chapter VI-A deductions like 80C/80D."
                  whereToGet="Choose based on your income structure, deductions, and filing option."
                />
              </label>
              <select
                {...register('regime')}
                className="w-full px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-xs text-cloud"
              >
                <option value="new">New Regime (115BAC)</option>
                <option value="old">Old Regime</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-cloud-muted mb-1">
                Gross Receipts (₹)
                <InfoTooltip
                  title="Gross Professional Receipts"
                  whatIsIt="Total professional/consultancy fees earned before deducting expenses or TDS."
                  whereToGet="Client invoices, bank statements, AIS, and Form 26AS receipts."
                />
              </label>
              <input
                type="number"
                {...register('grossReceipts')}
                className="w-full px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-sm font-mono text-cloud"
              />
            </div>
            <div>
              <label className="block text-xs text-cloud-muted mb-1">
                Actual Expenses (₹)
                <InfoTooltip
                  title="Actual Business / Professional Expenses"
                  whatIsIt="Total business/work expenses incurred to compare against the 50% Section 44ADA presumptive profit."
                  whereToGet="Expense ledger, invoices/receipts for software, equipment, rent, internet, and travel."
                />
              </label>
              <input
                type="number"
                {...register('actualExpenses')}
                className="w-full px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-sm font-mono text-cloud"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] text-cloud-muted mb-1">
                Digital %
                <InfoTooltip termKey="44ada" />
              </label>
              <input
                type="number"
                min={0}
                max={100}
                {...register('digitalReceiptShare')}
                className="w-full px-2.5 py-1.5 rounded-xl bg-graphite border border-graphite-lighter text-xs font-mono text-cloud"
              />
            </div>
            <div>
              <label className="block text-[11px] text-cloud-muted mb-1">
                80C (₹)
                <InfoTooltip termKey="80c" />
              </label>
              <input
                type="number"
                {...register('section80C')}
                className="w-full px-2.5 py-1.5 rounded-xl bg-graphite border border-graphite-lighter text-xs font-mono text-cloud"
              />
            </div>
            <div>
              <label className="block text-[11px] text-cloud-muted mb-1">
                80D (₹)
                <InfoTooltip termKey="80d" />
              </label>
              <input
                type="number"
                {...register('section80D')}
                className="w-full px-2.5 py-1.5 rounded-xl bg-graphite border border-graphite-lighter text-xs font-mono text-cloud"
              />
            </div>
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

        <div className="lg:col-span-7 space-y-6">
          {!result ? (
            <div className="rounded-2xl bg-graphite-light border border-dashed border-graphite-lighter p-12 text-center">
              <Sparkles className="w-8 h-8 text-sunshine mx-auto mb-3" />
              <h3 className="text-base font-bold text-cloud">
                Section 44ADA Presumptive Simulator
                <InfoTooltip termKey="44ada" />
              </h3>
              <p className="text-xs text-cloud-muted max-w-md mx-auto mt-1">
                Compare 50% presumptive taxable income against actual books and check receipt
                thresholds.
              </p>
            </div>
          ) : (
            <>
              <div className="rounded-2xl gloss-card-gold p-5 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-sunshine shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-bold text-cloud">
                    Recommended Basis:{' '}
                    {String(result.recommendedBasis || 'presumptive_44ada').toUpperCase()}
                  </p>
                  <p className="text-cloud-muted mt-0.5">{result.eligibility?.reason}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-2xl bg-graphite-light border border-sunshine/50 p-5">
                  <span className="text-[11px] font-mono uppercase text-sunshine">
                    44ADA PRESUMPTIVE (50%)
                    <InfoTooltip termKey="44ada" />
                  </span>
                  <p className="text-2xl font-bold font-mono text-cloud mt-1">
                    {paiseToINR(result.presumptive?.totalTaxPayablePaise || 0)}
                  </p>
                  <p className="text-xs text-cloud-muted mt-1 font-mono">
                    Deemed Profit: {paiseToINR(result.presumptive?.deemedProfitPaise || 0)}
                  </p>
                </div>

                <div className="rounded-2xl bg-graphite-light border border-graphite-lighter p-5">
                  <span className="text-[11px] font-mono uppercase text-cloud-subtle">
                    ACTUAL BOOKS BASIS
                    <InfoTooltip
                      title="Actual Books Basis"
                      whatIsIt="Tax calculation based on net profit after deducting recorded business expenses from gross receipts."
                      whereToGet="Accounting books, bank statements, and expense vouchers."
                    />
                  </span>
                  <p className="text-2xl font-bold font-mono text-cloud mt-1">
                    {paiseToINR(result.actualBooks?.totalTaxPayablePaise || 0)}
                  </p>
                  <p className="text-xs text-cloud-muted mt-1 font-mono">
                    Net Profit: {paiseToINR(result.actualBooks?.netProfitPaise || 0)}
                  </p>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}