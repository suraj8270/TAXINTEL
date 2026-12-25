import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Calculator, Sparkles, CheckCircle2 } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import AppShell from '../../components/layout/AppShell';
import InfoTooltip from '../../components/common/InfoTooltip';
import { paiseToINR } from '../../utils/formatCurrency';

export default function BusinessIncomeTaxPage() {
  const { isAuthenticated, guestRemaining, incrementGuestCalcCount } = useAuth();
  const { showToast } = useNotification();

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const { register, handleSubmit } = useForm({
    defaultValues: {
      taxYear: '2026-27',
      regime: 'new',
      digitalTurnover: 8500000,
      cashTurnover: 500000,
      actualNetProfit: 950000,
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
        message: 'Sign in for unlimited Business Tax simulations and saved history.',
      });
      return;
    }

    setLoading(true);
    try {
      const endpoint = isAuthenticated
        ? '/business/income-tax/calculate'
        : '/public/calculate/business-tax';

      const { data } = await api.post(endpoint, values);
      setResult(data.result || data);

      if (!isAuthenticated) {
        incrementGuestCalcCount();
      } else {
        showToast({
          type: 'success',
          title: 'Business Tax Saved',
          message: 'Presumptive vs. actual books comparison recorded.',
        });
      }
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Calculation Error',
        message: err.response?.data?.message || 'Unable to compute business tax.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell
      pageTitle={
        <>
          Business Presumptive Tax (Sec 58 / 44AD vs. Actual Books)
          <InfoTooltip termKey="44ad" />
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
              DIGITAL (6%) • CASH (8%) • ACTUAL BOOKS
              <InfoTooltip termKey="44ad" />
            </span>
            <h2 className="text-lg font-bold text-cloud mt-0.5">Turnover &amp; Profit Inputs</h2>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-cloud-muted mb-1">
                Tax Year
                <InfoTooltip
                  title="Tax Year (FY / TY)"
                  whatIsIt="The financial/tax year for which business turnover, presumptive slabs, and tax rules apply."
                  whereToGet="Select TY 2026–27, FY 2025–26, or FY 2024–25."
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
                Regime
                <InfoTooltip
                  title="Tax Regime"
                  whatIsIt="New Regime (115BAC) or Old Regime slab computation on business profit."
                  whereToGet="Select based on taxpayer election and deduction eligibility."
                />
              </label>
              <select
                {...register('regime')}
                className="w-full px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-xs text-cloud"
              >
                <option value="new">New Regime</option>
                <option value="old">Old Regime</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-cloud-muted mb-1">
                Digital Turnover (₹)
                <InfoTooltip termKey="44ad" />
              </label>
              <input
                type="number"
                {...register('digitalTurnover')}
                className="w-full px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-sm font-mono text-cloud"
              />
            </div>
            <div>
              <label className="block text-xs text-cloud-muted mb-1">
                Cash Turnover (₹)
                <InfoTooltip termKey="44ad" />
              </label>
              <input
                type="number"
                {...register('cashTurnover')}
                className="w-full px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-sm font-mono text-cloud"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-cloud-muted mb-1">
              Actual Net Profit (₹)
              <InfoTooltip
                title="Actual Net Profit"
                whatIsIt="Net profit derived from maintained books of accounts after deducting allowable business expenses."
                whereToGet="Profit & Loss statement from your accounting books or ledger."
              />
            </label>
            <input
              type="number"
              {...register('actualNetProfit')}
              className="w-full px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-sm font-mono text-cloud"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-cloud-muted mb-1">
                Section 80C (₹)
                <InfoTooltip termKey="80c" />
              </label>
              <input
                type="number"
                {...register('section80C')}
                className="w-full px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-xs font-mono text-cloud"
              />
            </div>
            <div>
              <label className="block text-xs text-cloud-muted mb-1">
                Section 80D (₹)
                <InfoTooltip termKey="80d" />
              </label>
              <input
                type="number"
                {...register('section80D')}
                className="w-full px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-xs font-mono text-cloud"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl gloss-btn-primary text-sm flex items-center justify-center gap-2"
          >
            <Calculator className="w-4 h-4" />
            {loading ? 'Calculating...' : 'Compare Presumptive vs. Books'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-6">
          {!result ? (
            <div className="rounded-2xl bg-graphite-light border border-dashed border-graphite-lighter p-12 text-center">
              <Sparkles className="w-8 h-8 text-sunshine mx-auto mb-3" />
              <h3 className="text-base font-bold text-cloud">
                MSME &amp; Business Tax Simulator
                <InfoTooltip termKey="44ad" />
              </h3>
              <p className="text-xs text-cloud-muted max-w-md mx-auto mt-1">
                Compare digital/cash presumptive profit against actual accounting books.
              </p>
            </div>
          ) : (
            <>
              <div className="rounded-2xl bg-graphite-light border border-sunshine/40 p-5 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-sunshine shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-bold text-cloud">
                    Recommended Basis:{' '}
                    {String(result.recommendedBasis || 'presumptive_44ad').toUpperCase()}
                  </p>
                  <p className="text-cloud-muted mt-0.5">{result.eligibility?.reason}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-2xl bg-graphite-light border border-sunshine/50 p-5">
                  <span className="text-[11px] font-mono uppercase text-sunshine">
                    PRESUMPTIVE TAX
                    <InfoTooltip termKey="44ad" />
                  </span>
                  <p className="text-2xl font-bold font-mono text-cloud mt-1">
                    {paiseToINR(result.presumptive?.totalTaxPayablePaise || 0)}
                  </p>
                  <p className="text-xs text-cloud-muted mt-1 font-mono">
                    Presumptive Profit: {paiseToINR(result.presumptive?.presumptiveProfitPaise || 0)}
                  </p>
                </div>

                <div className="rounded-2xl bg-graphite-light border border-graphite-lighter p-5">
                  <span className="text-[11px] font-mono uppercase text-cloud-subtle">
                    ACTUAL BOOKS TAX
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