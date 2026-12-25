import { motion } from 'framer-motion';

export default function AuroraLayout({ children }) {
  return (
    <div className="relative min-h-screen w-full bg-graphite text-cloud flex items-center justify-center p-4 sm:p-6 overflow-hidden">
      {/* Ambient Aurora Waves (Graphite, Cloud White, Sunshine Yellow) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="animate-aurora absolute -top-32 left-1/4 w-[650px] h-[340px] rounded-full blur-[120px]"
          style={{
            background:
              'radial-gradient(circle, rgba(255,201,40,0.22) 0%, rgba(242,244,241,0.08) 45%, rgba(28,29,32,0) 75%)',
          }}
        />
        <div
          className="animate-aurora-delayed absolute top-1/4 -right-24 w-[520px] h-[320px] rounded-full blur-[110px]"
          style={{
            background:
              'radial-gradient(circle, rgba(242,244,241,0.12) 0%, rgba(255,201,40,0.14) 50%, rgba(28,29,32,0) 80%)',
          }}
        />

        {/* Subtle Snowy Horizon Silhouette at Bottom */}
        <svg
          className="absolute bottom-0 left-0 w-full h-44 text-cloud/[0.04]"
          viewBox="0 0 1440 220"
          preserveAspectRatio="none"
        >
          <path
            fill="currentColor"
            d="M0,160 C240,110 420,195 720,150 C1020,105 1220,175 1440,135 L1440,220 L0,220 Z"
          />
          <path
            fill="currentColor"
            opacity="0.7"
            d="M0,185 C320,145 580,210 920,170 C1160,142 1320,190 1440,175 L1440,220 L0,220 Z"
          />
        </svg>
      </div>

      {/* Centered Frosted Glass Auth Card */}
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
        className="relative z-10 w-full max-w-md rounded-3xl gloss-card-gold p-7 sm:p-9 shadow-[0_24px_80px_rgba(0,0,0,0.65)]"
      >
        {children}
      </motion.div>
    </div>
  );
}