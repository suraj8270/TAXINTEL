import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { CalendarClock, Sparkles, CheckCircle2 } from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import AppShell from '../../components/layout/AppShell';
import InfoTooltip from '../../components/common/InfoTooltip';
import { paiseToINR } from '../../utils/formatCurrency';

export default function AdvanceTaxPage() {
  const { isAuthenticated, guestRemaining, incrementGuestCalcCount } = useAuth();
  const { showToast } = useNotification();

  const [schedule, setSchedule] = useState(null);
  const [loading, setLoading] = useState(false);

  const { register, handleSubmit } = useForm({
    defaultValues: {
      taxYear: '2026-27',
      estimatedAnnualTax: 240000,
      tdsTcsAlreadyPaid: 60000,
      isPresumptive: false,
      isSeniorCitizen: false,
      hasBusinessOrProfessionIncome: true,
      q1Paid: 0,
      q2Paid: 0,
      q3Paid: 0,
      q4Paid: 0,
    },
  });

  const onSubmit = async (values) => {
    if (!isAuthenticated && guestRemaining <= 0) {
      showToast({
        type: 'warning',
        title: 'Guest Limit Reached',
        message: 'Sign in for unlimited Advance Tax simulations and saved history.',
      });
      return;
    }

    setLoading(true);
    try {
      const endpoint = isAuthenticated
        ? '/individual/advance-tax/calculate'
        : '/public/calculate/advance-tax';

      const { data } = await api.post(endpoint, values);
      setSchedule(data.schedule || data.result || data);

      if (!isAuthenticated) {
        incrementGuestCalcCount();
      } else {
        showToast({
          type: 'success',
          title: 'Advance Tax Schedule Saved',
          message: 'Quarterly installments & 234B/234C interest recorded.',
        });
      }
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Advance Tax Error',
        message: getApiErrorMessage(err, 'Unable to compute advance tax schedule.'),
      });
    } finally {
      setLoading(false);
    }
  };

  const installments = schedule?.installments || schedule?.quarters || [];

  return (
    <AppShell
      pageTitle={
        <>
          Advance Tax Installment Schedule &amp; Sections 234B / 234C
          <InfoTooltip termKey="234b_234c" />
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
              QUARTERLY SCHEDULE • SEC 234B &amp; 234C
              <InfoTooltip termKey="234b_234c" />
            </span>
            <h2 className="text-lg font-bold text-cloud mt-0.5">Tax Liability &amp; Credits</h2>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-cloud-muted mb-1">
                Financial Year (PY)
                <InfoTooltip
                  title="Financial Year (FY) / Previous Year (PY)"
                  whatIsIt="The 12-month period (1 April – 31 March) for which advance tax installments are scheduled. Also called Previous Year."
                  whereToGet="Select FY 2026–27 (AY 2027–28), FY 2025–26, or FY 2024–25."
                />
              </label>
              <select
                {...register('taxYear')}
                className="w-full px-3 py-2 rounded-xl gloss-input text-xs font-semibold text-sunshine"
              >
                <option value="2026-27" className="bg-graphite text-cloud">FY 2026–27 (AY 2027–28)</option>
                <option value="2025-26" className="bg-graphite text-cloud">FY 2025–26 (AY 2026–27)</option>
                <option value="2024-25" className="bg-graphite text-cloud">FY 2024–25 (AY 2025–26)</option>
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-4 pb-1.5 text-xs text-cloud-muted">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  {...register('isPresumptive')}
                  className="accent-sunshine"
                />
                <span>
                  44AD / 44ADA Presumptive
                  <InfoTooltip termKey="44ad" />
                </span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  {...register('isSeniorCitizen')}
                  className="accent-sunshine"
                />
                <span>Senior Citizen (60+)</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  {...register('hasBusinessOrProfessionIncome')}
                  className="accent-sunshine"
                />
                <span>Has Business/Prof. Income</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-cloud-muted mb-1">
                Est. Annual Tax (₹)
                <InfoTooltip
                  title="Estimated Annual Tax"
                  whatIsIt="Projected total income tax liability for the full financial/tax year."
                  whereToGet="Income Tax / 44ADA / 44AD tax computation output."
                />
              </label>
              <input
                type="number"
                {...register('estimatedAnnualTax')}
                className="w-full px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-sm font-mono text-cloud"
              />
            </div>
            <div>
              <label className="block text-xs text-cloud-muted mb-1">
                TDS / TCS Credit (₹)
                <InfoTooltip termKey="tds_tcs" />
              </label>
              <input
                type="number"
                {...register('tdsTcsAlreadyPaid')}
                className="w-full px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-sm font-mono text-cloud"
              />
            </div>
          </div>

          <div className="border-t border-graphite-lighter pt-3 space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-sunshine">
              Advance Tax Already Paid (₹)
              <InfoTooltip
                title="Advance Tax Challans Paid"
                whatIsIt="Amounts already deposited via Challan 280 for each due-date installment."
                whereToGet="Income Tax e-filing portal payment receipts / challan counterfoils and Form 26AS."
              />
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-cloud-muted mb-1">By Jun 15 (₹)</label>
                <input
                  type="number"
                  {...register('q1Paid')}
                  className="w-full px-2.5 py-1.5 rounded-xl bg-graphite border border-graphite-lighter text-xs font-mono text-cloud"
                />
              </div>
              <div>
                <label className="block text-[11px] text-cloud-muted mb-1">By Sep 15 (₹)</label>
                <input
                  type="number"
                  {...register('q2Paid')}
                  className="w-full px-2.5 py-1.5 rounded-xl bg-graphite border border-graphite-lighter text-xs font-mono text-cloud"
                />
              </div>
              <div>
                <label className="block text-[11px] text-cloud-muted mb-1">By Dec 15 (₹)</label>
                <input
                  type="number"
                  {...register('q3Paid')}
                  className="w-full px-2.5 py-1.5 rounded-xl bg-graphite border border-graphite-lighter text-xs font-mono text-cloud"
                />
              </div>
              <div>
                <label className="block text-[11px] text-cloud-muted mb-1">By Mar 15 (₹)</label>
                <input
                  type="number"
                  {...register('q4Paid')}
                  className="w-full px-2.5 py-1.5 rounded-xl bg-graphite border border-graphite-lighter text-xs font-mono text-cloud"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl gloss-btn-primary text-sm flex items-center justify-center gap-2"
          >
            <CalendarClock className="w-4 h-4" />
            {loading ? 'Calculating...' : 'Compute Advance Tax & Interest'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-6">
          {!schedule ? (
            <div className="rounded-2xl bg-graphite-light border border-dashed border-graphite-lighter p-12 text-center">
              <Sparkles className="w-8 h-8 text-sunshine mx-auto mb-3" />
              <h3 className="text-base font-bold text-cloud">
                Advance Tax &amp; Interest Planner
                <InfoTooltip termKey="234b_234c" />
              </h3>
              <p className="text-xs text-cloud-muted max-w-md mx-auto mt-1">
                Calculate due installments and estimate Section 234B / 234C interest exposure.
              </p>
            </div>
          ) : (
            <>
              {schedule.isExemptSenior && (
                <div className="rounded-2xl bg-emerald-950/40 border border-emerald-500/40 p-4 text-xs text-emerald-200 font-semibold">
                  Exempt from Advance Tax under Section 207(2): Resident senior citizen (60+) without business or profession income.
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div className="p-4 rounded-2xl bg-graphite-light border border-graphite-lighter">
                  <span className="text-[10px] uppercase text-cloud-subtle">
                    Net Advance Liability
                    <InfoTooltip termKey="tds_tcs" />
                  </span>
                  <p className="text-xl font-bold font-mono text-cloud mt-1">
                    {paiseToINR(schedule.netAdvanceTaxPayablePaise ?? 0)}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-graphite-light border border-amber-500/30">
                  <span className="text-[10px] uppercase text-amber-400">
                    Interest u/s 234B
                    <InfoTooltip termKey="234b_234c" />
                  </span>
                  <p className="text-xl font-bold font-mono text-amber-300 mt-1">
                    {paiseToINR(schedule.interest234BPaise ?? 0)}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-graphite-light border border-amber-500/30">
                  <span className="text-[10px] uppercase text-amber-400">
                    Interest u/s 234C
                    <InfoTooltip termKey="234b_234c" />
                  </span>
                  <p className="text-xl font-bold font-mono text-amber-300 mt-1">
                    {paiseToINR(schedule.interest234CPaise ?? 0)}
                  </p>
                </div>
              </div>

              {installments.length > 0 && (
                <div className="rounded-2xl bg-graphite-light border border-graphite-lighter p-6 space-y-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-sunshine" />
                    <h3 className="text-sm font-bold text-cloud">Quarterly Due Schedule</h3>
                  </div>
                  <div className="divide-y divide-graphite-lighter/70 text-xs">
                    {installments.map((q, idx) => (
                      <div key={q.dueDate || idx} className="py-2.5 flex items-center justify-between">
                        <div>
                          <span className="font-mono font-semibold text-cloud">
                            {q.quarter || `Q${idx + 1}`}
                          </span>
                          <span className="ml-2 text-cloud-muted">{q.dueDate || ''}</span>
                        </div>
                        <span className="font-mono font-bold text-sunshine">
                          {paiseToINR(q.cumulativeDuePaise ?? q.amountDuePaise ?? 0)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}