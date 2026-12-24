import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function getSafeRedirect(url) {
  if (typeof url === 'string' && url.startsWith('/') && !url.startsWith('//')) {
    return url;
  }
  return '/';
}

export default function SignInPage() {
  const { user, loading, signin } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const redirectTo = getSafeRedirect(searchParams.get('redirect'));
  const notice = searchParams.get('message');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) {
    return <Navigate to={redirectTo} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await signin(email.trim(), password);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message || 'Incorrect email or password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-bg">
      <div className="auth-card p-4">
        <h2 className="text-center mb-1">Sign In</h2>
        <p className="text-center text-secondary mb-3" style={{ fontSize: '14px' }}>
          Welcome back to TechNexus
        </p>

        {notice && (
          <div className="alert alert-warning py-2 text-center" role="alert">
            {notice}
          </div>
        )}
        {error && (
          <div className="alert alert-danger py-2 text-center" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label htmlFor="signinEmail" className="form-label mb-1">
              Email Address
            </label>
            <input
              id="signinEmail"
              type="email"
              className="form-control"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>

          <div className="mb-3">
            <label htmlFor="signinPassword" className="form-label mb-1">
              Password
            </label>
            <input
              id="signinPassword"
              type="password"
              className="form-control"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-warning w-100 fw-semibold"
            disabled={submitting}
          >
            {submitting ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        <p className="text-center mt-3 mb-0" style={{ fontSize: '14px' }}>
          New here?{' '}
          <Link
            className="text-warning fw-semibold"
            to={`/signup?redirect=${encodeURIComponent(redirectTo)}`}
          >
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
