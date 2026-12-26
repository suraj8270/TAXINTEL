import { useId } from 'react';

/**
 * Clean vector TaxIntel brand logo (zero smoke, razor-sharp at any DPI):
 * - variant="mark": standalone rounded square icon mark
 * - variant="compact": icon mark + TAXINTEL wordmark (sidebar)
 * - variant="full": horizontal lockup with PLAN • FILE • SAVE tagline (auth / hero)
 */
export function TaxIntelMark({ size = 40, className = '' }) {
  const uid = useId().replace(/:/g, '');
  const bgId = `ti-bg-${uid}`;
  const goldId = `ti-gold-${uid}`;
  const whiteId = `ti-white-${uid}`;
  const borderId = `ti-border-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#232834" />
          <stop offset="100%" stopColor="#0C0E12" />
        </linearGradient>
        <linearGradient id={goldId} x1="12" y1="10" x2="54" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFE885" />
          <stop offset="48%" stopColor="#FFC928" />
          <stop offset="100%" stopColor="#E59800" />
        </linearGradient>
        <linearGradient id={whiteId} x1="14" y1="14" x2="40" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
        <linearGradient id={borderId} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFE066" stopOpacity="0.82" />
          <stop offset="52%" stopColor="#FFC928" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.12" />
        </linearGradient>
      </defs>

      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="16"
        fill={`url(#${bgId})`}
        stroke={`url(#${borderId})`}
        strokeWidth="1.6"
      />
      <path
        d="M17 18C17 15.8 18.8 14 21 14H33.5C35.2 14 36.6 15.4 36.6 17.1V20.5L26 46H17V18Z"
        fill={`url(#${whiteId})`}
        opacity="0.96"
      />
      <rect x="20.5" y="21" width="9" height="2.4" rx="1.2" fill="#181B22" opacity="0.82" />
      <rect x="20.5" y="26.5" width="6.5" height="2.4" rx="1.2" fill="#181B22" opacity="0.65" />

      <rect x="25" y="38" width="6" height="10" rx="2" fill={`url(#${goldId})`} />
      <rect x="33.5" y="31.5" width="6" height="16.5" rx="2" fill={`url(#${goldId})`} />
      <rect x="42" y="24" width="6" height="24" rx="2" fill={`url(#${goldId})`} />

      <path
        d="M13 38C12 49.5 29.5 55.5 44.5 48C49 45.7 52 42 52.5 38.5C50.5 43.2 46 46.8 39.5 49C26.5 53.5 14 48 13 38Z"
        fill={`url(#${goldId})`}
      />
      <path
        d="M46 9L47.7 13.8L52.5 15.5L47.7 17.2L46 22L44.3 17.2L39.5 15.5L44.3 13.8L46 9Z"
        fill={`url(#${goldId})`}
      />
    </svg>
  );
}

export default function TaxIntelLogo({
  variant = 'full',
  markSize = 40,
  subtitle = null,
  className = '',
}) {
  if (variant === 'mark') {
    return (
      <TaxIntelMark
        size={markSize}
        className={`shrink-0 drop-shadow-[0_6px_18px_rgba(255,201,40,0.28)] ${className}`}
      />
    );
  }

  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      <TaxIntelMark
        size={markSize}
        className="shrink-0 drop-shadow-[0_6px_18px_rgba(255,201,40,0.28)]"
      />
      <div className="flex flex-col leading-none">
        <span
          className={`font-extrabold tracking-[0.06em] inline-flex items-center ${
            variant === 'full' ? 'text-2xl sm:text-[26px]' : 'text-base'
          }`}
        >
          <span className="text-[#F4F5F3]">T</span>
          {/* Signature geometric crossbar-less A */}
          <svg
            viewBox="0 0 24 22"
            fill="none"
            className={variant === 'full' ? 'h-[0.76em] w-[0.82em] -mx-[0.03em]' : 'h-[0.76em] w-[0.82em] -mx-[0.02em]'}
            aria-hidden="true"
          >
            <path d="M12 1L22 21H17.2L12 10.2L6.8 21H2L12 1Z" fill="#F4F5F3" />
          </svg>
          <span className="text-[#F4F5F3]">X</span>
          <span className="bg-gradient-to-b from-[#FFE680] via-[#FFC928] to-[#E59800] bg-clip-text text-transparent ml-[0.04em]">
            INTEL
          </span>
        </span>

        {variant === 'full' ? (
          <div className="mt-1.5 flex items-center gap-1.5 text-[9px] font-mono tracking-[0.26em] text-[#B8BDC6]">
            <span className="h-px w-4 bg-gradient-to-r from-transparent to-[#FFC928]/80" />
            <span>PLAN</span>
            <span className="w-1 h-1 rounded-full bg-[#FFC928]" />
            <span>FILE</span>
            <span className="w-1 h-1 rounded-full bg-[#FFC928]" />
            <span>SAVE</span>
            <span className="h-px w-4 bg-gradient-to-l from-transparent to-[#FFC928]/80" />
          </div>
        ) : (
          subtitle && (
            <span className="text-[9.5px] font-mono uppercase tracking-wider text-cloud-muted flex items-center gap-1.5 mt-1">
              <span className="ai-pulse-dot" />
              {subtitle}
            </span>
          )
        )}
      </div>
    </div>
  );
}
