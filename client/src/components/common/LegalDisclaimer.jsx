import { ShieldAlert } from 'lucide-react';

export default function LegalDisclaimer() {
  return (
    <footer className="mt-10 pt-5 border-t border-graphite-lighter flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[11px] text-cloud-subtle">
      <div className="flex items-center gap-2">
        <ShieldAlert className="w-4 h-4 text-sunshine shrink-0" />
        <span>
          <strong>Educational Estimation Notice:</strong> TaxIntel estimates liability for Tax Year
          2026–27 (Income-tax Act, 2025 &amp; CGST/IGST Acts) for academic and planning purposes
          only. Consult a qualified Chartered Accountant before statutory filing.
        </span>
      </div>
      <span className="font-mono shrink-0">CSE • Acharya Institute of Technology</span>
    </footer>
  );
}