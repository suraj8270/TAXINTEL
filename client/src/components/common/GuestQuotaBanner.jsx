import { Link } from 'react-router-dom';
import { Sparkles, LogIn } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function GuestQuotaBanner() {
  const { isAuthenticated, guestRemaining, maxFreeGuestRuns } = useAuth();

  if (isAuthenticated) return null;

  return (
    <div className="mb-5 rounded-2xl gloss-card px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
      <div className="flex items-center gap-2.5">
        <Sparkles className="w-4 h-4 text-sunshine shrink-0" />
        <span className="text-cloud-muted">
          Guest Preview Mode:{' '}
          <strong className="text-sunshine font-mono">
            {guestRemaining} / {maxFreeGuestRuns}
          </strong>{' '}
          free simulations remaining.
        </span>
      </div>

      <Link
        to="/login"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl gloss-btn-primary"
      >
        <LogIn className="w-3.5 h-3.5" /> Sign In for Unlimited &amp; History
      </Link>
    </div>
  );
}