import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, UserPlus, AlertCircle, ArrowLeft } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import AuroraLayout from '../../components/auth/AuroraLayout';
import TaxIntelLogo from '../../components/common/TaxIntelLogo';

export default function RegisterPage() {
  const navigate = useNavigate();
  const { registerWithEmail, loginWithGoogle, isAuthenticated, loading, authError, clearAuthError } =
    useAuth();
  const { showToast } = useNotification();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && isAuthenticated) {
      navigate('/select-workspace', { replace: true });
    }
  }, [loading, isAuthenticated, navigate]);

  const displayError = errorMsg || authError;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    clearAuthError?.();

    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters long.');
      return;
    }

    setSubmitting(true);
    try {
      await registerWithEmail({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        role: 'individual',
      });
      showToast({
        type: 'success',
        title: 'Account Created',
        message: 'Choose your workspace role to begin.',
      });
      navigate('/select-workspace', { replace: true });
    } catch (err) {
      setErrorMsg(err?.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setErrorMsg('');
    clearAuthError?.();
    setSubmitting(true);
    try {
      const result = await loginWithGoogle();
      if (result?.redirecting) return;
      navigate('/select-workspace', { replace: true });
    } catch (err) {
      setErrorMsg(err?.message || 'Google sign-up failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuroraLayout>
      <button
        type="button"
        onClick={() => navigate('/dashboard')}
        className="inline-flex items-center gap-1.5 text-xs text-cloud-muted hover:text-sunshine mb-4 transition cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
      </button>

      <div className="flex flex-col items-center text-center mb-5">
        <TaxIntelLogo variant="full" markSize={48} className="mb-2.5" />
        <p className="text-xs text-cloud-muted">
          Create your account to unlock unlimited computations &amp; audit reports
        </p>
      </div>

      {displayError && (
        <div className="mb-4 p-3 rounded-xl bg-red-500/15 border border-red-500/30 flex items-start gap-2.5 text-xs text-red-200">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <span>{displayError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label className="block text-xs font-medium text-cloud-muted mb-1">Full Name</label>
          <input
            type="text"
            required
            minLength={2}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your Full Name"
            className="w-full px-3.5 py-2.5 rounded-xl bg-graphite/90 border border-graphite-lighter text-sm text-cloud placeholder:text-cloud-subtle focus:outline-none focus:border-sunshine transition"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-cloud-muted mb-1">Email Address</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            className="w-full px-3.5 py-2.5 rounded-xl bg-graphite/90 border border-graphite-lighter text-sm text-cloud placeholder:text-cloud-subtle focus:outline-none focus:border-sunshine transition"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-cloud-muted mb-1">
            Password (min 8 chars)
          </label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a strong password"
              className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-graphite/90 border border-graphite-lighter text-sm text-cloud placeholder:text-cloud-subtle focus:outline-none focus:border-sunshine transition"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-cloud-subtle hover:text-cloud"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-2.5 px-4 rounded-xl bg-sunshine text-graphite font-semibold text-sm hover:bg-sunshine-hover transition flex items-center justify-center gap-2 shadow-lg shadow-sunshine/20 disabled:opacity-50"
        >
          <UserPlus className="w-4 h-4" />
          {submitting ? 'Creating Account...' : 'Continue to Workspace Selection'}
        </button>
      </form>

      <div className="my-4 flex items-center gap-3">
        <div className="h-px flex-1 bg-graphite-lighter" />
        <span className="text-[11px] uppercase tracking-wider text-cloud-subtle">or</span>
        <div className="h-px flex-1 bg-graphite-lighter" />
      </div>

      <button
        type="button"
        disabled={submitting}
        onClick={handleGoogleSignUp}
        className="w-full py-2.5 px-4 rounded-xl bg-graphite border border-graphite-lighter hover:border-cloud/30 text-cloud font-medium text-sm transition flex items-center justify-center gap-2.5 disabled:opacity-50"
      >
        <span className="font-bold text-sunshine">G</span>
        Sign up with Google
      </button>

      <p className="mt-5 text-center text-xs text-cloud-muted">
        Already have an account?{' '}
        <Link to="/login" className="text-sunshine font-semibold hover:underline">
          Sign in
        </Link>
      </p>
    </AuroraLayout>
  );
}