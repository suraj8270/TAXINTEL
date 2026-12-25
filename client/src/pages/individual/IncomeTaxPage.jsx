import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Calculator, Sparkles, CheckCircle2 } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import AppShell from '../../components/layout/AppShell';
import InfoTooltip from '../../components/common/InfoTooltip';
import { paiseToINR } from '../../utils/formatCurrency';

export default function IncomeTaxPage() {
  const { isAuthenticated, guestRemaining, incrementGuestCalcCount } = useAuth();
  const { showToast } = useNotification();

  const [calculation, setCalculation] = useState(null);
  const [loading, setLoading] = useState(false);

  const { register, handleSubmit } = useForm({
    defaultValues: {
      taxYear: '2026-27',
      regime: 'new',
      ageGroup: 'general',
      residentialStatus: 'resident',
      salaryIncome: 1200000,
      otherIncome: 40000,
      basicSalary: 0,
      hraReceived: 0,
      rentPaid: 0,
      isMetro: true,
      section80C: 150000,
      section80D: 25000,
      nps80CCD1B: 50000,
      homeLoanInterest24B: 0,
    },
  });

  const onSubmit = async (values) => {
    if (!isAuthenticated && guestRemaining <= 0) {
      showToast({
        type: 'warning',
        title: 'Guest Limit Reached',
        message: 'Sign in for unlimited Income Tax simulations and saved history.',
      });
      return;
    }

    setLoading(true);
    try {
      const endpoint = isAuthenticated
        ? '/individual/calculate'
        : '/public/calculate/income-tax';

      const { data } = await api.post(endpoint, values);
      setCalculation(data.calculation || data);

      if (!isAuthenticated) {
        incrementGuestCalcCount();
      } else {
        showToast({
          type: 'success',
          title: 'Income Tax Saved',
          message: 'Old vs. New regime computation recorded to history.',
        });
      }
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Calculation Error',
        message: err.response?.data?.message || 'Unable to compute income tax.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell
      pageTitle={
        <>
          Income Tax Simulator (Old vs. New Regime)
          <InfoTooltip
            title="Old vs. New Tax Regime"
            whatIsIt="Compares slab tax under the default New Regime (115BAC) against the Old Regime with deductions like 80C, 80D, NPS, and home loan interest."
            whereToGet="Salary slips, Form 16, bank interest statements, and investment/insurance receipts."
          />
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
              SLABS • REBATE • SURCHARGE • CESS
              <InfoTooltip
                title="Tax Computation Components"
                whatIsIt="Slab tax adjusted for applicable rebate, surcharge (for high income), and 4% health & education cess."
                whereToGet="Derived automatically from your income, deductions, and selected tax year."
              />
            </span>
            <h2 className="text-lg font-bold text-cloud mt-0.5">Income &amp; Deductions</h2>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-cloud-muted mb-1">
                Tax Year
                <InfoTooltip
                  title="Tax Year (FY / TY)"
                  whatIsIt="The financial/tax year for which slabs, standard deduction, and rebates apply."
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
                Preferred Regime
                <InfoTooltip
                  title="Preferred Regime"
                  whatIsIt="Selects your primary regime view while still computing both Old and New regimes for comparison."
                  whereToGet="Choose New Regime (115BAC) or Old Regime."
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
                Gross Salary (₹)
                <InfoTooltip
                  title="Gross Salary Income"
                  whatIsIt="Total salary, allowances, and taxable perquisites before deductions."
                  whereToGet="Employer salary slips or Form 16 Part B."
                />
              </label>
              <input
                type="number"
                {...register('salaryIncome')}
                className="w-full px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-sm font-mono text-cloud"
              />
            </div>
            <div>
              <label className="block text-xs text-cloud-muted mb-1">
                Other Income (₹)
                <InfoTooltip
                  title="Income from Other Sources"
                  whatIsIt="Interest from savings/FDs, dividends, or other miscellaneous taxable income."
                  whereToGet="Bank interest certificates, passbooks, and AIS on the e-filing portal."
                />
              </label>
              <input
                type="number"
                {...register('otherIncome')}
                className="w-full px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-sm font-mono text-cloud"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-cloud-muted mb-1">
                Age Group
                <InfoTooltip
                  title="Age Group (Old Regime Slabs & 80D)"
                  whatIsIt="Determines Old Regime basic exemption limit (₹2.5L general, ₹3L senior 60–79, ₹5L super senior 80+) and Section 80D cap (₹25k vs ₹50k)."
                  whereToGet="Select taxpayer age category as of the end of the financial year."
                />
              </label>
              <select
                {...register('ageGroup')}
                className="w-full px-3 py-2 rounded-xl gloss-input text-xs text-cloud"
              >
                <option value="general" className="bg-graphite text-cloud">Below 60 (General)</option>
                <option value="senior_60_79" className="bg-graphite text-cloud">Senior (60–79)</option>
                <option value="super_senior_80_plus" className="bg-graphite text-cloud">Super Senior (80+)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-cloud-muted mb-1">
                Residential Status
                <InfoTooltip
                  title="Residential Status (Sec 87A / 156)"
                  whatIsIt="Tax rebate under Section 87A / Section 156 is available only to Resident individuals. Non-residents do not receive rebate."
                  whereToGet="Based on number of days stayed in India during the tax year."
                />
              </label>
              <select
                {...register('residentialStatus')}
                className="w-full px-3 py-2 rounded-xl gloss-input text-xs text-cloud"
              >
                <option value="resident" className="bg-graphite text-cloud">Resident</option>
                <option value="non_resident" className="bg-graphite text-cloud">Non-Resident (NRI)</option>
              </select>
            </div>
          </div>

          <div className="border-t border-white/10 pt-3 space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-sunshine">
              Old Regime Deductions
              <InfoTooltip termKey="80c" />
            </h3>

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

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-cloud-muted mb-1">
                  NPS 80CCD(1B) (₹)
                  <InfoTooltip
                    title="Section 80CCD(1B) — Self NPS Contribution"
                    whatIsIt="Additional deduction up to ₹50,000 for contributions to a Tier-I National Pension System (NPS) account under eligible regimes."
                    whereToGet="NPS CRA statement / PRAN contribution receipt."
                  />
                </label>
                <input
                  type="number"
                  {...register('nps80CCD1B')}
                  className="w-full px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-xs font-mono text-cloud"
                />
              </div>
              <div>
                <label className="block text-xs text-cloud-muted mb-1">
                  Home Loan Sec 24(b) (₹)
                  <InfoTooltip
                    title="Section 24(b) — Home Loan Interest"
                    whatIsIt="Deduction for interest paid on a home loan for a house property."
                    whereToGet="Annual interest certificate from your bank or housing finance lender."
                  />
                </label>
                <input
                  type="number"
                  {...register('homeLoanInterest24B')}
                  className="w-full px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-xs font-mono text-cloud"
                />
              </div>
            </div>

            <div className="border-t border-white/10 pt-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-cloud-muted">
                  HRA Exemption — Sec 10(13A)
                  <InfoTooltip
                    title="House Rent Allowance (HRA) Exemption"
                    whatIsIt="Old Regime exemption equal to the minimum of: actual HRA received, rent paid minus 10% of basic salary, or 50% (metro) / 40% (non-metro) of basic salary."
                    whereToGet="Salary slips / Form 16 Part B and rent receipts or lease agreement."
                  />
                </span>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-cloud-muted cursor-pointer">
                  <input type="checkbox" {...register('isMetro')} className="accent-sunshine" />
                  <span>Metro City</span>
                </label>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] text-cloud-muted mb-0.5">Basic (₹)</label>
                  <input
                    type="number"
                    {...register('basicSalary')}
                    className="w-full px-2.5 py-1.5 rounded-xl gloss-input text-xs font-mono text-cloud"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-cloud-muted mb-0.5">HRA Recv (₹)</label>
                  <input
                    type="number"
                    {...register('hraReceived')}
                    className="w-full px-2.5 py-1.5 rounded-xl gloss-input text-xs font-mono text-cloud"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-cloud-muted mb-0.5">Rent Paid (₹)</label>
                  <input
                    type="number"
                    {...register('rentPaid')}
                    className="w-full px-2.5 py-1.5 rounded-xl gloss-input text-xs font-mono text-cloud"
                  />
                </div>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl gloss-btn-primary text-sm flex items-center justify-center gap-2"
          >
            <Calculator className="w-4 h-4" />
            {loading ? 'Calculating...' : 'Compare Old vs. New Regime'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-6">
          {!calculation ? (
            <div className="rounded-2xl bg-graphite-light border border-dashed border-graphite-lighter p-12 text-center">
              <Sparkles className="w-8 h-8 text-sunshine mx-auto mb-3" />
              <h3 className="text-base font-bold text-cloud">Income Tax Comparison Ready</h3>
              <p className="text-xs text-cloud-muted max-w-md mx-auto mt-1">
                Enter your income and deductions on the left to compare New Regime vs. Old Regime tax.
              </p>
            </div>
          ) : (
            <>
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-2xl gloss-card-gold p-5">
                  <span className="text-[11px] font-mono uppercase text-sunshine">
                    NEW REGIME TAX
                  </span>
                  <p className="text-2xl font-bold font-mono text-cloud mt-1">
                    {paiseToINR(calculation.newRegime?.totalTaxPayablePaise || 0)}
                  </p>
                  <p className="text-xs text-cloud-muted mt-1 font-mono">
                    Taxable Income: {paiseToINR(calculation.newRegime?.taxableIncomePaise || 0)}
                  </p>
                  <p className="text-[11px] text-cloud-subtle mt-1 font-mono">
                    Rebate: {paiseToINR(calculation.newRegime?.rebatePaise || 0)} • Relief:{' '}
                    {paiseToINR(calculation.newRegime?.marginalReliefPaise || 0)} • Cess:{' '}
                    {paiseToINR(calculation.newRegime?.cessPaise || 0)}
                  </p>
                </div>

                <div className="rounded-2xl gloss-card p-5">
                  <span className="text-[11px] font-mono uppercase text-cloud-subtle">
                    OLD REGIME TAX
                  </span>
                  <p className="text-2xl font-bold font-mono text-cloud mt-1">
                    {paiseToINR(calculation.oldRegime?.totalTaxPayablePaise || 0)}
                  </p>
                  <p className="text-xs text-cloud-muted mt-1 font-mono">
                    Taxable Income: {paiseToINR(calculation.oldRegime?.taxableIncomePaise || 0)}
                  </p>
                  <p className="text-[11px] text-cloud-subtle mt-1 font-mono">
                    HRA: {paiseToINR(calculation.oldRegime?.hraExemptionPaise || 0)} • Rebate:{' '}
                    {paiseToINR(calculation.oldRegime?.rebatePaise || 0)} • Surcharge:{' '}
                    {paiseToINR(calculation.oldRegime?.surchargePaise || 0)} • Cess:{' '}
                    {paiseToINR(calculation.oldRegime?.cessPaise || 0)}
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