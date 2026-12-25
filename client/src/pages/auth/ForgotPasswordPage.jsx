import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import AuroraLayout from '../../components/auth/AuroraLayout';

export default function ForgotPasswordPage() {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleReset = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await resetPassword(email);
      setSent(true);
    } catch (err) {
      setError(err.message || 'Unable to send reset email.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuroraLayout>
      <h1 className="text-2xl font-bold text-cloud mb-1.5">Reset Password</h1>
      <p className="text-xs text-cloud-muted mb-6">
        Enter your registered email and we will send a Firebase password recovery link.
      </p>

      {error && (
        <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {sent ? (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-sm">Recovery Link Sent</p>
            <p className="mt-1">Check {email} to reset your password.</p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleReset} className="space-y-4">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            className="w-full px-3.5 py-2.5 rounded-xl bg-graphite/80 border border-cloud/15 text-cloud text-sm focus:outline-none focus:border-sunshine"
          />
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-sunshine text-graphite font-semibold text-sm hover:bg-sunshine-hover transition flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Mail className="w-4 h-4" />
            {submitting ? 'Sending...' : 'Send Recovery Link'}
          </button>
        </form>
      )}

      <p className="text-xs text-center text-cloud-muted mt-6 flex items-center justify-center gap-4">
        <Link to="/login" className="text-sunshine font-semibold hover:underline">
          Back to Sign In
        </Link>
        <span className="text-cloud-subtle">•</span>
        <Link to="/dashboard" className="text-cloud-muted hover:text-sunshine hover:underline">
          Dashboard
        </Link>
      </p>
    </AuroraLayout>
  );
}