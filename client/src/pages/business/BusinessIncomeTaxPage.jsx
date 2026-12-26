import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Calculator, Sparkles, CheckCircle2, Building2 } from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import AppShell from '../../components/layout/AppShell';
import InfoTooltip from '../../components/common/InfoTooltip';
import IncomeTaxCalculatorPanel from '../../components/tax/IncomeTaxCalculatorPanel';
import { paiseToINR } from '../../utils/formatCurrency';
import { FINANCIAL_YEAR_OPTIONS, RESIDENTIAL_STATUS_OPTIONS } from '../../utils/taxConstants';

export default function BusinessIncomeTaxPage() {
  const { isAuthenticated, guestRemaining, incrementGuestCalcCount } = useAuth();
  const { showToast } = useNotification();

  const [activeTab, setActiveTab] = useState('44ad'); // '44ad' | 'full_tax'
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const { register, handleSubmit } = useForm({
    defaultValues: {
      taxYear: '2026-27',
      regime: 'new',
      residentialStatus: 'resident',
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
        message: getApiErrorMessage(err, 'Unable to compute business tax.'),
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell
      pageTitle={
        <>
          Business Presumptive Tax (Sec 58 / 44AD) &amp; Tax Calculator
          <InfoTooltip termKey="44ad" />
        </>
      }
    >
      <div className="space-y-5">
        <div className="inline-flex rounded-xl p-1 bg-black/35 border border-white/10">
          <button
            type="button"
            onClick={() => setActiveTab('44ad')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
              activeTab === '44ad' ? 'gloss-btn-primary' : 'text-cloud-muted hover:text-cloud'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" /> Sec 58 / 44AD Presumptive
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
          <IncomeTaxCalculatorPanel defaultMode="compare" saveEndpoint="/individual/calculate" />
        ) : (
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
                  <label className="block text-xs text-cloud-muted mb-1">Financial Year (PY)</label>
                  <select
                    {...register('taxYear')}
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
                  <label className="block text-xs text-cloud-muted mb-1">Regime</label>
                  <select
                    {...register('regime')}
                    className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs text-cloud"
                  >
                    <option value="new" className="bg-graphite text-cloud">New Regime</option>
                    <option value="old" className="bg-graphite text-cloud">Old Regime</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs text-cloud-muted mb-1">Residential Status</label>
                <select
                  {...register('residentialStatus')}
                  className="w-full px-2.5 py-2 rounded-xl gloss-input text-xs text-cloud"
                >
                  {RESIDENTIAL_STATUS_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value} className="bg-graphite text-cloud">
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-cloud-muted mb-1">Digital Turnover (₹)</label>
                  <input
                    type="number"
                    {...register('digitalTurnover')}
                    className="w-full px-3 py-2 rounded-xl gloss-input text-sm font-mono text-cloud"
                  />
                </div>
                <div>
                  <label className="block text-xs text-cloud-muted mb-1">Cash Turnover (₹)</label>
                  <input
                    type="number"
                    {...register('cashTurnover')}
                    className="w-full px-3 py-2 rounded-xl gloss-input text-sm font-mono text-cloud"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-cloud-muted mb-1">Actual Net Profit (₹)</label>
                  <input
                    type="number"
                    {...register('actualNetProfit')}
                    className="w-full px-3 py-2 rounded-xl gloss-input text-sm font-mono text-cloud"
                  />
                </div>
                <div>
                  <label className="block text-xs text-cloud-muted mb-1">Other Income (₹)</label>
                  <input
                    type="number"
                    {...register('otherIncome')}
                    className="w-full px-3 py-2 rounded-xl gloss-input text-sm font-mono text-cloud"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-cloud-muted mb-1">Section 80C (₹)</label>
                  <input
                    type="number"
                    {...register('section80C')}
                    className="w-full px-3 py-2 rounded-xl gloss-input text-xs font-mono text-cloud"
                  />
                </div>
                <div>
                  <label className="block text-xs text-cloud-muted mb-1">Section 80D (₹)</label>
                  <input
                    type="number"
                    {...register('section80D')}
                    className="w-full px-3 py-2 rounded-xl gloss-input text-xs font-mono text-cloud"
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
                <div className="rounded-2xl gloss-card p-12 text-center">
                  <Sparkles className="w-8 h-8 text-sunshine mx-auto mb-3" />
                  <h3 className="text-base font-bold text-cloud">MSME &amp; Business Tax Simulator</h3>
                  <p className="text-xs text-cloud-muted max-w-md mx-auto mt-1">
                    Compare digital/cash presumptive profit against actual accounting books.
                  </p>
                </div>
              ) : (
                <>
                  <div className="rounded-2xl gloss-card-gold p-5 flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-sunshine shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <p className="font-bold text-cloud">
                        Recommended Basis:{' '}
                        {String(result.recommendedBasis || 'presumptive_44ad').toUpperCase()} • FY{' '}
                        {result.financialYear || result.taxYear}
                      </p>
                      <p className="text-cloud-muted mt-0.5">{result.eligibility?.reason}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="rounded-2xl gloss-card-gold p-5">
                      <span className="text-[11px] font-mono uppercase text-sunshine">
                        PRESUMPTIVE TAX
                      </span>
                      <p className="text-2xl font-bold font-mono text-cloud mt-1">
                        {paiseToINR(result.presumptive?.totalTaxPayablePaise || 0)}
                      </p>
                      <p className="text-xs text-cloud-muted mt-1 font-mono">
                        Presumptive Profit: {paiseToINR(result.presumptive?.presumptiveProfitPaise || 0)}
                      </p>
                    </div>

                    <div className="rounded-2xl gloss-card p-5">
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
        )}
      </div>
    </AppShell>
  );
}
