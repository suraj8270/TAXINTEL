import { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Info, X } from 'lucide-react';

const TERM_GLOSSARY = {
  '80c': {
    title: 'Section 80C (Up to ₹1.5 Lakh)',
    whatIsIt:
      'Deduction on eligible tax-saving investments and expenses (primarily applicable under the Old Tax Regime).',
    whereToGet:
      'EPF via employer/Form 16; PPF, NSC, SSY or 5-yr Tax-Saver FD via bank/post office; ELSS via mutual fund/AMC; life insurance receipts; home loan principal statement; or tuition fee receipts.',
  },
  '80d': {
    title: 'Section 80D (Health Insurance)',
    whatIsIt:
      'Deduction for medical insurance premiums and preventive health check-ups for self, family, and parents (subject to age/regime rules).',
    whereToGet:
      'Health insurance policy premium receipts/certificates from your insurer or employer group health summary.',
  },
  '44ada': {
    title: 'Section 44ADA (Freelancer / Professionals)',
    whatIsIt:
      'Presumptive taxation scheme treating 50% of gross receipts as taxable profit for eligible specified professionals within statutory turnover limits.',
    whereToGet:
      'Client invoices, bank statements, Form 26AS / AIS receipts, and actual expense records if comparing against books.',
  },
  '44ad': {
    title: 'Section 44AD / Sec 58 (Small Business Presumptive)',
    whatIsIt:
      'Presumptive profit calculation for eligible businesses (commonly 6% for digital/banking receipts and 8% for cash receipts, subject to turnover caps).',
    whereToGet:
      'Sales/receipt records, bank statements showing digital vs. cash inflows, and profit-and-loss books for comparison.',
  },
  '17_5': {
    title: 'Section 17(5) (Blocked GST ITC)',
    whatIsIt:
      'Input Tax Credit (ITC) that cannot be claimed/set off under GST rules even if GST was paid on the purchase voucher.',
    whereToGet:
      'Identified from vendor purchase invoices/bills (e.g., certain motor vehicles, food/catering, club/fitness memberships, or personal expenses).',
  },
  '234b_234c': {
    title: 'Sections 234B & 234C (Advance Tax Interest)',
    whatIsIt:
      'Statutory interest calculated when advance tax installments are delayed, underpaid, or short of required thresholds.',
    whereToGet:
      'Computed from estimated annual tax minus TDS/TCS credits (Form 26AS/AIS) and challan payment dates.',
  },
  gst_split: {
    title: 'CGST / SGST vs. IGST',
    whatIsIt:
      'Intra-state supplies split tax equally into CGST and SGST/UTGST; inter-state and SEZ supplies attract IGST based on supplier vs. place-of-supply state codes.',
    whereToGet:
      'GST tax invoice, supplier GSTIN state code (first 2 digits), and place-of-supply state code.',
  },
  tds_tcs: {
    title: 'TDS / TCS Credit',
    whatIsIt:
      'Tax already deducted or collected at source on your behalf and adjusted against your final tax liability.',
    whereToGet:
      'Form 16 (employer), Form 16A (banks/payers), Form 26AS, and AIS on the Income Tax e-filing portal.',
  },
};

export default function InfoTooltip({ termKey, title, whatIsIt, whereToGet }) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0, placedAbove: false });
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);

  const updatePosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    if (!triggerEl) return;

    const rect = triggerEl.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const popWidth = Math.min(320, vw - 24);
    const popHeight = popoverRef.current?.offsetHeight || 170;
    const gap = 8;

    // Horizontal positioning: align with button, clamp inside viewport with 12px margin
    let left = rect.left;
    if (left + popWidth > vw - 12) {
      left = vw - popWidth - 12;
    }
    if (left < 12) {
      left = 12;
    }

    // Vertical positioning: open below unless not enough room, then flip above
    let top = rect.bottom + gap;
    let placedAbove = false;
    if (top + popHeight > vh - 12 && rect.top - popHeight - gap > 12) {
      top = rect.top - popHeight - gap;
      placedAbove = true;
    } else if (top + popHeight > vh - 12) {
      top = Math.max(12, vh - popHeight - 12);
    }

    setCoords({ top, left, placedAbove, width: popWidth });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    // Measure again on next frame once portal content height is settled
    const raf = requestAnimationFrame(updatePosition);
    return () => cancelAnimationFrame(raf);
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (e) => {
      if (
        triggerRef.current?.contains(e.target) ||
        popoverRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const handleReposition = () => updatePosition();

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);

    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, updatePosition]);

  const preset = termKey ? TERM_GLOSSARY[termKey] : null;
  const heading = title || preset?.title || 'Tax Term Info';
  const explanation = whatIsIt || preset?.whatIsIt || '';
  const sourceInfo = whereToGet || preset?.whereToGet || '';

  return (
    <span className="relative inline-flex items-center align-middle ml-1">
      <button
        ref={triggerRef}
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        aria-label={`Info about ${heading}`}
        aria-expanded={open}
        className={`inline-flex items-center justify-center w-4 h-4 rounded-full border transition ${
          open
            ? 'bg-sunshine text-graphite border-sunshine shadow-sm shadow-sunshine/40'
            : 'bg-graphite/90 border-graphite-lighter text-cloud-muted hover:text-sunshine hover:border-sunshine/60'
        }`}
      >
        <Info className="w-2.5 h-2.5" />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label={heading}
            style={{
              position: 'fixed',
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: `${coords.width || 300}px`,
              zIndex: 9999,
            }}
            onClick={(e) => e.stopPropagation()}
            className="rounded-2xl gloss-card-gold p-4 text-left space-y-2 shadow-2xl shadow-black/80"
          >
            <div className="flex items-start justify-between gap-2 relative z-10">
              <h4 className="text-xs font-bold text-sunshine leading-snug">{heading}</h4>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close info"
                className="text-cloud-subtle hover:text-cloud p-0.5 rounded-lg hover:bg-white/10 transition shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {explanation && (
              <p className="text-[11px] text-cloud leading-relaxed relative z-10">
                <span className="font-semibold text-cloud-muted">What it is: </span>
                {explanation}
              </p>
            )}

            {sourceInfo && (
              <p className="text-[11px] text-cloud-muted leading-relaxed relative z-10">
                <span className="font-semibold text-sunshine/90">Where to get: </span>
                {sourceInfo}
              </p>
            )}
          </div>,
          document.body
        )}
    </span>
  );
}
