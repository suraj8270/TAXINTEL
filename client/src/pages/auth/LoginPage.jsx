import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ArrowLeft, LogIn, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import TaxIntelLogo from '../../components/common/TaxIntelLogo';

export default function LoginPage() {
  const navigate = useNavigate();
  const { loginWithEmail, loginWithGoogle, isAuthenticated, loading, authError, clearAuthError } =
    useAuth();
  const { showToast } = useNotification();

  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!loading && isAuthenticated) {
      navigate('/select-workspace', { replace: true });
    }
  }, [loading, isAuthenticated, navigate]);

  const displayError = errorMsg || authError;

  const { register, handleSubmit } = useForm({
    defaultValues: {
      email: '',
      password: '',
      rememberMe: true,
    },
  });

  const formatAuthError = (err) => {
    if (err?.code === 'auth/popup-closed-by-user') {
      return 'Google sign-in popup was closed before completing.';
    }
    if (err?.code === 'auth/unauthorized-domain') {
      return 'This domain is not yet authorized in Firebase. Add your live domain under Firebase Console → Authentication → Settings → Authorized domains.';
    }
    if (err?.message === 'Network Error' || err?.code === 'ERR_NETWORK') {
      return 'Cannot reach the TaxIntel backend server. Ensure the backend server is running and connected.';
    }
    return err?.response?.data?.message || err?.message || 'Sign in failed. Please check your credentials.';
  };

  const onSubmit = async (values) => {
    setErrorMsg('');
    clearAuthError?.();
    setSubmitting(true);
    try {
      const syncedUser = await loginWithEmail(values.email, values.password);
      showToast({
        type: 'success',
        title: 'Welcome Back',
        message: `Signed in as ${syncedUser?.fullName || values.email}`,
      });
      navigate('/select-workspace', { replace: true });
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async (opts = {}) => {
    setErrorMsg('');
    clearAuthError?.();
    setSubmitting(true);
    try {
      const syncedUser = await loginWithGoogle(opts);
      if (syncedUser?.redirecting) return;
      showToast({
        type: 'success',
        title: 'Google Sign-In Successful',
        message: `Signed in as ${syncedUser?.fullName || 'Taxpayer'}`,
      });
      navigate('/select-workspace', { replace: true });
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen text-cloud flex items-center justify-center p-4">
      <div className="max-w-md w-full rounded-3xl gloss-card-gold p-7 shadow-2xl">
        <button
          type="button"
          onClick={() => navigate('/dashboard')}
          className="inline-flex items-center gap-1.5 text-xs text-cloud-muted hover:text-sunshine transition mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
        </button>

        <div className="text-center mb-6 flex flex-col items-center">
          <TaxIntelLogo variant="full" markSize={52} className="mb-3" />
          <p className="text-xs text-cloud-muted">
            Sign in for unlimited tax computations &amp; saved history
          </p>
        </div>

        {displayError && (
          <div className="mb-4 p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
            <span>{displayError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-xs text-cloud-muted mb-1">Email Address</label>
            <input
              type="email"
              required
              placeholder="name@example.com"
              {...register('email')}
              className="w-full px-3.5 py-2.5 rounded-xl gloss-input text-sm text-cloud"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs text-cloud-muted">Password</label>
              <Link to="/forgot-password" className="text-[11px] text-sunshine hover:underline">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="••••••••"
                {...register('password')}
                className="w-full px-3.5 py-2.5 pr-10 rounded-xl gloss-input text-sm text-cloud"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-cloud-subtle hover:text-cloud"
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-cloud-muted cursor-pointer">
            <input type="checkbox" {...register('rememberMe')} className="accent-sunshine" />
            Remember me on this device
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl gloss-btn-primary text-sm flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <LogIn className="w-4 h-4" />
            {submitting ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 text-[11px] text-cloud-subtle uppercase">
          <span className="h-px flex-1 bg-white/10" />
          <span>Or continue with</span>
          <span className="h-px flex-1 bg-white/10" />
        </div>

        <button
          type="button"
          onClick={() => handleGoogleLogin()}
          disabled={submitting}
          className="w-full py-2.5 rounded-xl gloss-btn-secondary text-xs font-semibold text-cloud disabled:opacity-50"
        >
          Continue with Google
        </button>

        <p className="text-center text-xs text-cloud-muted mt-6">
          New to TaxIntel?{' '}
          <Link to="/register" className="text-sunshine font-semibold hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}