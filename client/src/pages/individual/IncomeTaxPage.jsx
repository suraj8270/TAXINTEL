import AppShell from '../../components/layout/AppShell';
import InfoTooltip from '../../components/common/InfoTooltip';
import IncomeTaxCalculatorPanel from '../../components/tax/IncomeTaxCalculatorPanel';

export default function IncomeTaxPage() {
  return (
    <AppShell
      pageTitle={
        <>
          Income Tax Calculator &amp; Old vs. New Regime Comparer
          <InfoTooltip
            title="Tax Calculator & Regime Comparer"
            whatIsIt="Switch between single-regime slab-by-slab Tax Calculator and side-by-side Old vs. New Regime Comparer across all 5 heads of income, ROR/RNOR/NRI status, HRA city rules, and custom deductions."
            whereToGet="Salary slips, Form 16, rental receipts, P&L statements, Capital Gains reports, and Chapter VI-A receipts."
          />
        </>
      }
    >
      <IncomeTaxCalculatorPanel defaultMode="compare" saveEndpoint="/individual/calculate" />
    </AppShell>
  );
}
