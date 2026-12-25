import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Calculator, Briefcase, Building2, Receipt, CheckCircle2 } from 'lucide-react';
import api from '../../services/api';
import { useNotification } from '../../context/NotificationContext';
import AppShell from '../../components/layout/AppShell';
import InfoTooltip from '../../components/common/InfoTooltip';
import { paiseToINR } from '../../utils/formatCurrency';

const TABS = [
  { id: 'income_tax', label: 'Income Tax (Salaried)', icon: Calculator },
  { id: 'freelancer', label: 'Freelancer 44ADA', icon: Briefcase },
  { id: 'business', label: 'Business 44AD / Sec 58', icon: Building2 },
  { id: 'gst', label: 'GST Line Split', icon: Receipt },
];

export default function CaCalculatorsPage() {
  const { showToast } = useNotification();
  const [activeTab, setActiveTab] = useState('income_tax');
  const [output, setOutput] = useState(null);
  const [loading, setLoading] = useState(false);

  const { register, handleSubmit } = useForm({
    defaultValues: {
      taxYear: '2026-27',
      regime: 'new',
      salaryIncome: 1500000,
      otherIncome: 0,
      section80C: 150000,
      section80D: 25000,
      grossReceipts: 4500000,
      actualExpenses: 1200000,
      digitalTurnover: 8500000,
      cashTurnover: 500000,
      actualNetProfit: 950000,
      taxableValue: 100000,
      gstRate: 18,
      supplierStateCode: '29',
      placeOfSupplyStateCode: '29',
    },
  });

  const onRunSimulation = async (values) => {
    setLoading(true);
    setOutput(null);
    try {
      if (activeTab === 'income_tax') {
        const { data } = await api.post('/individual/calculate', values);
        setOutput({ type: 'income_tax', data: data.calculation || data });
      } else if (activeTab === 'freelancer') {
        const { data } = await api.post('/individual/freelancer/calculate', values);
        setOutput({ type: 'freelancer', data: data.result || data });
      } else if (activeTab === 'business') {
        const { data } = await api.post('/business/income-tax/calculate', values);
        setOutput({ type: 'business', data: data.result || data });
      } else {
        const { data } = await api.post('/public/calculate/gst', values);
        setOutput({ type: 'gst', data: data.breakdown || data });
      }
      showToast({
        type: 'success',
        title: 'Simulation Complete',
        message: 'Computation verified and logged for audit review.',
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Calculation Error',
        message: err.response?.data?.message || 'Unable to run simulation.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell
      pageTitle={
        <>
          CA Statutory Multi-Engine Tax &amp; GST Workbench
          <InfoTooltip termKey="gst_split" />
        </>
      }
    >
      <div className="space-y-6">
        <div className="flex flex-wrap gap-2">
          {TABS.map((tab) => {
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
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition ${
                  active
                    ? 'bg-sunshine text-graphite'
                    : 'bg-graphite-light border border-graphite-lighter text-cloud-muted hover:text-cloud'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.id === 'freelancer' && <InfoTooltip termKey="44ada" />}
                {tab.id === 'business' && <InfoTooltip termKey="44ad" />}
                {tab.id === 'gst' && <InfoTooltip termKey="gst_split" />}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSubmit(onRunSimulation)}
            className="lg:col-span-5 rounded-2xl gloss-card p-6 space-y-4 h-fit"
          >
            {activeTab !== 'gst' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-cloud-muted mb-1">
                    Tax Year
                    <InfoTooltip
                      title="Tax Year (FY / TY)"
                      whatIsIt="The financial/tax year for which statutory tax slabs and rules are applied."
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
                      whatIsIt="New Regime (115BAC) or Old Regime slab comparison."
                      whereToGet="Choose based on taxpayer election and deduction eligibility."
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
            )}

            {activeTab === 'income_tax' && (
              <>
                <div>
                  <label className="block text-xs text-cloud-muted mb-1">
                    Gross Salary (₹)
                    <InfoTooltip
                      title="Gross Salary Income"
                      whatIsIt="Total salary earnings before standard deduction or Chapter VI-A deductions."
                      whereToGet="Employer salary slips or Form 16 Part B."
                    />
                  </label>
                  <input
                    type="number"
                    {...register('salaryIncome')}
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
              </>
            )}

            {activeTab === 'freelancer' && (
              <>
                <div>
                  <label className="block text-xs text-cloud-muted mb-1">
                    Gross Receipts (₹)
                    <InfoTooltip termKey="44ada" />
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
                      title="Actual Expenses"
                      whatIsIt="Recorded business/professional expenses used to compare against 50% presumptive profit."
                      whereToGet="Accounting ledger, expense bills, and bank statements."
                    />
                  </label>
                  <input
                    type="number"
                    {...register('actualExpenses')}
                    className="w-full px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-sm font-mono text-cloud"
                  />
                </div>
              </>
            )}

            {activeTab === 'business' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-cloud-muted mb-1">
                      Digital Turnover (₹)
                      <InfoTooltip termKey="44ad" />
                    </label>
                    <input
                      type="number"
                      {...register('digitalTurnover')}
                      className="w-full px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-xs font-mono text-cloud"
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
                      className="w-full px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-xs font-mono text-cloud"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-cloud-muted mb-1">
                    Actual Net Profit (₹)
                    <InfoTooltip
                      title="Actual Net Profit"
                      whatIsIt="Net profit from books of accounts after all allowable expenses."
                      whereToGet="Profit & Loss statement from accounting software or ledger."
                    />
                  </label>
                  <input
                    type="number"
                    {...register('actualNetProfit')}
                    className="w-full px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-sm font-mono text-cloud"
                  />
                </div>
              </>
            )}

            {activeTab === 'gst' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-cloud-muted mb-1">
                      Taxable Value (₹)
                      <InfoTooltip termKey="gst_split" />
                    </label>
                    <input
                      type="number"
                      {...register('taxableValue')}
                      className="w-full px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-sm font-mono text-cloud"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-cloud-muted mb-1">
                      GST Rate (%)
                      <InfoTooltip termKey="gst_split" />
                    </label>
                    <select
                      {...register('gstRate')}
                      className="w-full px-3 py-2 rounded-xl bg-graphite border border-sunshine/50 text-xs font-semibold text-sunshine"
                    >
                      <option value={5}>5%</option>
                      <option value={12}>12%</option>
                      <option value={18}>18%</option>
                      <option value={28}>28%</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-cloud-muted mb-1">
                      Supplier State
                      <InfoTooltip termKey="gst_split" />
                    </label>
                    <input
                      type="text"
                      maxLength={2}
                      {...register('supplierStateCode')}
                      className="w-full px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-xs font-mono text-cloud"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-cloud-muted mb-1">
                      Place of Supply
                      <InfoTooltip termKey="gst_split" />
                    </label>
                    <input
                      type="text"
                      maxLength={2}
                      {...register('placeOfSupplyStateCode')}
                      className="w-full px-3 py-2 rounded-xl bg-graphite border border-graphite-lighter text-xs font-mono text-cloud"
                    />
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-sunshine text-graphite font-bold text-sm hover:bg-sunshine-hover transition"
            >
              {loading ? 'Running...' : 'Run Statutory Simulation'}
            </button>
          </form>

          <div className="lg:col-span-7">
            {!output ? (
              <div className="rounded-2xl bg-graphite-light border border-dashed border-graphite-lighter p-12 text-center text-xs text-cloud-muted">
                Select any statutory engine on the left and run a client computation.
              </div>
            ) : (
              <div className="rounded-2xl bg-graphite-light border border-sunshine/40 p-6 space-y-4 text-xs">
                <div className="flex items-center gap-2 text-sunshine font-bold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Verified Output ({output.type.toUpperCase()})</span>
                </div>

                {output.type === 'income_tax' && (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-graphite border border-graphite-lighter">
                      <span className="text-[10px] uppercase text-sunshine">New Regime Tax</span>
                      <p className="text-xl font-bold font-mono text-cloud mt-1">
                        {paiseToINR(output.data?.newRegime?.totalTaxPayablePaise || 0)}
                      </p>
                    </div>
                    <div className="p-4 rounded-xl bg-graphite border border-graphite-lighter">
                      <span className="text-[10px] uppercase text-cloud-subtle">Old Regime Tax</span>
                      <p className="text-xl font-bold font-mono text-cloud mt-1">
                        {paiseToINR(output.data?.oldRegime?.totalTaxPayablePaise || 0)}
                      </p>
                    </div>
                  </div>
                )}

                {(output.type === 'freelancer' || output.type === 'business') && (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-graphite border border-graphite-lighter">
                      <span className="text-[10px] uppercase text-sunshine">Presumptive Tax</span>
                      <p className="text-xl font-bold font-mono text-cloud mt-1">
                        {paiseToINR(output.data?.presumptive?.totalTaxPayablePaise || 0)}
                      </p>
                    </div>
                    <div className="p-4 rounded-xl bg-graphite border border-graphite-lighter">
                      <span className="text-[10px] uppercase text-cloud-subtle">Actual Books Tax</span>
                      <p className="text-xl font-bold font-mono text-cloud mt-1">
                        {paiseToINR(output.data?.actualBooks?.totalTaxPayablePaise || 0)}
                      </p>
                    </div>
                  </div>
                )}

                {output.type === 'gst' && (
                  <div className="grid grid-cols-3 gap-3">
                    <div className="p-3.5 rounded-xl bg-graphite border border-graphite-lighter">
                      <span className="text-[10px] uppercase text-cloud-subtle">
                        CGST + SGST
                        <InfoTooltip termKey="gst_split" />
                      </span>
                      <p className="font-mono font-bold text-cloud mt-1">
                        {paiseToINR((output.data?.cgstPaise || 0) + (output.data?.sgstPaise || 0))}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-graphite border border-graphite-lighter">
                      <span className="text-[10px] uppercase text-cloud-subtle">
                        IGST
                        <InfoTooltip termKey="gst_split" />
                      </span>
                      <p className="font-mono font-bold text-cloud mt-1">
                        {paiseToINR(output.data?.igstPaise || 0)}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-graphite border border-sunshine/40">
                      <span className="text-[10px] uppercase text-sunshine">Invoice Total</span>
                      <p className="font-mono font-bold text-sunshine mt-1">
                        {paiseToINR(output.data?.totalInvoiceValuePaise || 0)}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}