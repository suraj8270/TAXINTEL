import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { ArrowLeftRight, Sparkles, CheckCircle2 } from 'lucide-react';
import api, { getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import AppShell from '../../components/layout/AppShell';
import InfoTooltip from '../../components/common/InfoTooltip';
import { paiseToINR } from '../../utils/formatCurrency';

export default function ItcEnginePage() {
  const { isAuthenticated, guestRemaining, incrementGuestCalcCount } = useAuth();
  const { showToast } = useNotification();

  const [ledger, setLedger] = useState(null);
  const [loading, setLoading] = useState(false);

  const { register, handleSubmit, getValues } = useForm({
    defaultValues: {
      taxPeriod: '2026-27',
      outputIgst: 45000,
      outputCgst: 36000,
      outputSgst: 36000,
      inputIgst: 20000,
      inputCgst: 25000,
      inputSgst: 25000,
    },
  });

  const runSetOff = async (values, useSavedLedger = false) => {
    if (!isAuthenticated && guestRemaining <= 0) {
      showToast({
        type: 'warning',
        title: 'Guest Limit Reached',
        message: 'Sign in for unlimited ITC set-off simulations.',
      });
      return;
    }

    setLoading(true);
    try {
      const endpoint = isAuthenticated
        ? '/business/itc-offset/calculate'
        : '/public/calculate/itc-offset';

      const { data } = await api.post(endpoint, { ...values, useSavedLedger: isAuthenticated && useSavedLedger });
      setLedger(data.ledger || data);

      if (!isAuthenticated) {
        incrementGuestCalcCount();
      } else {
        showToast({
          type: 'success',
          title: 'ITC Set-Off Computed',
          message: 'Cross-utilization and net cash GST liability calculated.',
        });
      }
    } catch (err) {
      showToast({
        type: 'error',
        title: 'ITC Set-Off Error',
        message: getApiErrorMessage(err, 'Unable to compute ITC set-off.'),
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell
      pageTitle={
        <>
          GST Input Tax Credit (ITC) Set-Off &amp; Cash Liability Engine
          <InfoTooltip termKey="gst_split" />
        </>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSubmit((vals) => runSetOff(vals, false))}
          className="lg:col-span-6 rounded-2xl gloss-card p-6 space-y-4 h-fit"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-[11px] font-mono uppercase text-sunshine">
                IGST → CGST / SGST SET-OFF ORDER
                <InfoTooltip termKey="gst_split" />
              </span>
              <h2 className="text-lg font-bold text-cloud mt-0.5">Output Liability vs. Eligible ITC</h2>
            </div>
            {isAuthenticated && (
              <button
                type="button"
                onClick={() => runSetOff(getValues(), true)}
                className="px-3 py-1.5 rounded-xl bg-graphite border border-sunshine/50 text-xs font-bold text-sunshine hover:bg-sunshine/10 transition"
              >
                Use Saved Invoices
              </button>
            )}
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase text-cloud-muted">
              Output GST Liability (₹)
            </h3>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] text-cloud-muted mb-1">IGST</label>
                <input
                  type="number"
                  {...register('outputIgst')}
                  className="w-full px-2.5 py-2 rounded-xl bg-graphite border border-graphite-lighter text-xs font-mono text-cloud"
                />
              </div>
              <div>
                <label className="block text-[11px] text-cloud-muted mb-1">CGST</label>
                <input
                  type="number"
                  {...register('outputCgst')}
                  className="w-full px-2.5 py-2 rounded-xl bg-graphite border border-graphite-lighter text-xs font-mono text-cloud"
                />
              </div>
              <div>
                <label className="block text-[11px] text-cloud-muted mb-1">SGST</label>
                <input
                  type="number"
                  {...register('outputSgst')}
                  className="w-full px-2.5 py-2 rounded-xl bg-graphite border border-graphite-lighter text-xs font-mono text-cloud"
                />
              </div>
            </div>
          </div>

          <div className="space-y-2 border-t border-graphite-lighter pt-3">
            <h3 className="text-xs font-semibold uppercase text-sunshine">
              Eligible Input Tax Credit (₹)
              <InfoTooltip termKey="17_5" />
            </h3>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] text-cloud-muted mb-1">Input IGST</label>
                <input
                  type="number"
                  {...register('inputIgst')}
                  className="w-full px-2.5 py-2 rounded-xl bg-graphite border border-graphite-lighter text-xs font-mono text-cloud"
                />
              </div>
              <div>
                <label className="block text-[11px] text-cloud-muted mb-1">Input CGST</label>
                <input
                  type="number"
                  {...register('inputCgst')}
                  className="w-full px-2.5 py-2 rounded-xl bg-graphite border border-graphite-lighter text-xs font-mono text-cloud"
                />
              </div>
              <div>
                <label className="block text-[11px] text-cloud-muted mb-1">Input SGST</label>
                <input
                  type="number"
                  {...register('inputSgst')}
                  className="w-full px-2.5 py-2 rounded-xl bg-graphite border border-graphite-lighter text-xs font-mono text-cloud"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl gloss-btn-primary text-sm flex items-center justify-center gap-2"
          >
            <ArrowLeftRight className="w-4 h-4" />
            {loading ? 'Calculating...' : 'Compute ITC Set-Off & Cash Payable'}
          </button>
        </form>

        <div className="lg:col-span-6">
          {!ledger ? (
            <div className="rounded-2xl bg-graphite-light border border-dashed border-graphite-lighter p-12 text-center">
              <Sparkles className="w-8 h-8 text-sunshine mx-auto mb-3" />
              <h3 className="text-base font-bold text-cloud">ITC Set-Off Simulator</h3>
              <p className="text-xs text-cloud-muted max-w-md mx-auto mt-1">
                Compute net cash IGST, CGST, and SGST payable or carry-forward ITC balance.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl gloss-card-gold p-6 space-y-4 text-xs">
              <div className="flex items-center gap-2 text-sunshine font-bold">
                <CheckCircle2 className="w-4 h-4" />
                <span>Net Cash GST &amp; ITC Summary</span>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-graphite border border-sunshine/50">
                  <span className="text-[10px] uppercase text-sunshine">Total Cash GST Payable</span>
                  <p className="text-2xl font-bold font-mono text-cloud mt-1">
                    {paiseToINR(ledger.totalCashPayablePaise ?? 0)}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-graphite border border-graphite-lighter">
                  <span className="text-[10px] uppercase text-cloud-subtle">
                    Carried-Forward ITC
                  </span>
                  <p className="text-2xl font-bold font-mono text-cloud mt-1">
                    {paiseToINR(ledger.remainingItcPaise ?? 0)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-1">
                <div className="p-3 rounded-xl bg-graphite border border-graphite-lighter">
                  <span className="text-[10px] uppercase text-cloud-subtle">Cash IGST</span>
                  <p className="font-mono font-bold text-cloud mt-0.5">
                    {paiseToINR(ledger.cashPayableIgstPaise ?? 0)}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-graphite border border-graphite-lighter">
                  <span className="text-[10px] uppercase text-cloud-subtle">Cash CGST</span>
                  <p className="font-mono font-bold text-cloud mt-0.5">
                    {paiseToINR(ledger.cashPayableCgstPaise ?? 0)}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-graphite border border-graphite-lighter">
                  <span className="text-[10px] uppercase text-cloud-subtle">Cash SGST</span>
                  <p className="font-mono font-bold text-cloud mt-0.5">
                    {paiseToINR(ledger.cashPayableSgstPaise ?? 0)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}