'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth, useSignIn } from '@clerk/nextjs';

const ERROR_MESSAGES: Record<string, string> = {
  not_admin: 'This account does not have admin access.',
  no_account: 'No admin account exists for that Google account.',
};

type ClerkErrorLike = { longMessage?: string; message?: string } | null | undefined;
const messageOf = (error: ClerkErrorLike, fallback: string) => error?.longMessage || error?.message || fallback;

export default function LoginPage() {
  // useSearchParams needs a Suspense boundary.
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const { isLoaded, isSignedIn } = useAuth();
  const { signIn } = useSignIn();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  // Clerk may ask for an emailed code (new device or second factor).
  const [step, setStep] = useState<'credentials' | 'code'>('credentials');
  const [code, setCode] = useState('');
  const reason = useSearchParams().get('error');
  const [error, setError] = useState(() => (reason && ERROR_MESSAGES[reason]) || '');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isLoaded && isSignedIn) router.replace('/dashboard');
  }, [isLoaded, isSignedIn, router]);

  const goToDashboard = async () => {
    const { error } = await signIn.finalize({
      navigate: ({ decorateUrl }) => {
        const url = decorateUrl('/dashboard');
        if (url.startsWith('http')) window.location.href = url;
        else router.push(url);
      },
    });
    if (error) setError(messageOf(error, 'Login failed'));
  };

  // Moves the sign-in on after a password or code was accepted.
  const continueSignIn = async () => {
    if (signIn.status === 'complete') return goToDashboard();
    if (signIn.status === 'needs_second_factor' || signIn.status === 'needs_client_trust') {
      const { error } = await signIn.mfa.sendEmailCode();
      if (error) return setError(messageOf(error, 'Could not send the verification code'));
      setStep('code');
      return;
    }
    setError('This account needs a sign-in step the admin portal does not support.');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const { error } =
        step === 'credentials'
          ? await signIn.password({ identifier: formData.email, password: formData.password })
          : await signIn.mfa.verifyEmailCode({ code });
      if (error) {
        setError(messageOf(error, 'Login failed'));
        return;
      }
      await continueSignIn();
    } catch (err) {
      setError('Network error. Please try again.');
      console.error('Login error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    setLoading(true);
    try {
      const { error } = await signIn.sso({
        strategy: 'oauth_google',
        redirectUrl: '/dashboard',
        redirectCallbackUrl: '/login/sso-callback',
      });
      if (error) setError(messageOf(error, 'Google sign-in failed'));
    } catch (err) {
      console.error('Google sign-in error:', err);
      setError('Google sign-in could not start. Please reload the page and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-kohedha-dark px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        {/* Logo */}
        <div className="text-center">
          <h1 className="text-6xl font-extrabold tracking-tight">
            <span className="text-kohedha-yellow">kohedha</span>
            <span className="text-kohedha-red">.</span>
          </h1>
          <p className="mt-4 text-sm font-semibold tracking-[0.3em] text-kohedha-yellow/50 uppercase">
            Admin Portal
          </p>
        </div>

        {/* Login Form */}
        <div className="mt-8 bg-kohedha-gray rounded-2xl shadow-2xl p-8 border border-kohedha-light-gray">
          <form className="space-y-6" onSubmit={handleSubmit}>
            {error && (
              <div className="bg-kohedha-red/10 border border-kohedha-red/30 text-kohedha-red px-4 py-3 rounded-lg text-sm">
                {error}
              </div>
            )}

            {step === 'code' ? (
              <div>
                <label
                  htmlFor="code"
                  className="block text-sm font-medium text-gray-300 mb-2"
                >
                  Verification Code
                </label>
                <input
                  id="code"
                  name="code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="appearance-none block w-full px-4 py-3 bg-kohedha-light-gray border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-kohedha-yellow focus:border-transparent transition-all"
                  placeholder="123456"
                />
                <p className="mt-2 text-xs text-gray-500">We emailed a code to {formData.email}.</p>
              </div>
            ) : (
            <>
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-gray-300 mb-2"
              >
                Email Address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={formData.email}
                onChange={handleChange}
                className="appearance-none block w-full px-4 py-3 bg-kohedha-light-gray border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-kohedha-yellow focus:border-transparent transition-all"
                placeholder="admin@kohedha.com"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-gray-300 mb-2"
              >
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={formData.password}
                onChange={handleChange}
                className="appearance-none block w-full px-4 py-3 bg-kohedha-light-gray border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-kohedha-yellow focus:border-transparent transition-all"
                placeholder="••••••••"
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <input
                  id="remember-me"
                  name="remember-me"
                  type="checkbox"
                  className="h-4 w-4 bg-kohedha-light-gray border-gray-700 rounded text-kohedha-yellow focus:ring-kohedha-yellow focus:ring-offset-kohedha-gray cursor-pointer"
                />
                <label
                  htmlFor="remember-me"
                  className="ml-2 block text-sm text-gray-400 cursor-pointer"
                >
                  Remember me
                </label>
              </div>

              <div className="text-sm">
                <a
                  href="#"
                  className="font-medium text-kohedha-yellow hover:text-kohedha-yellow/80 transition-colors"
                >
                  Forgot password?
                </a>
              </div>
            </div>
            </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex justify-center py-3 px-4 border border-transparent rounded-lg text-sm font-bold text-kohedha-dark bg-kohedha-yellow hover:bg-kohedha-yellow/90 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-kohedha-yellow focus:ring-offset-kohedha-gray transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <span className="flex items-center">
                  <svg
                    className="animate-spin -ml-1 mr-3 h-5 w-5 text-kohedha-dark"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                  Signing in...
                </span>
              ) : step === 'code' ? (
                'Verify'
              ) : (
                'Sign In'
              )}
            </button>

            {step === 'credentials' && (
              <>
                <div className="flex items-center gap-3">
                  <div className="h-px flex-1 bg-kohedha-light-gray" />
                  <span className="text-xs text-gray-500">or</span>
                  <div className="h-px flex-1 bg-kohedha-light-gray" />
                </div>

                <button
                  type="button"
                  onClick={handleGoogle}
                  disabled={loading}
                  className="w-full flex justify-center items-center gap-3 py-3 px-4 border border-gray-700 rounded-lg text-sm font-medium text-white bg-kohedha-light-gray hover:border-kohedha-yellow/50 focus:outline-none focus:ring-2 focus:ring-kohedha-yellow transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.3 14.6 2.3 12 2.3 6.6 2.3 2.3 6.6 2.3 12S6.6 21.7 12 21.7c5.6 0 9.3-3.9 9.3-9.5 0-.6-.1-1.1-.2-1.6H12z" />
                  </svg>
                  Continue with Google
                </button>
              </>
            )}
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm text-gray-500">
              Kohedha Admin Portal v1.0
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center text-xs text-gray-600">
          <p>© 2026 Kohedha. All rights reserved.</p>
        </div>
      </div>
    </div>
  );
}
