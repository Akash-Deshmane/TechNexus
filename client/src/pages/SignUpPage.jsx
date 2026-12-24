import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function getSafeRedirect(url) {
  if (typeof url === 'string' && url.startsWith('/') && !url.startsWith('//')) {
    return url;
  }
  return '/';
}

export default function SignUpPage() {
  const { user, loading, signup } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const redirectTo = getSafeRedirect(searchParams.get('redirect'));

  const [form, setForm] = useState({
    fullName: '',
    nickname: '',
    gender: '',
    email: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) {
    return <Navigate to={redirectTo} replace />;
  }

  const updateField = (key) => (e) => {
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await signup({
        ...form,
        fullName: form.fullName.trim(),
        nickname: form.nickname.trim(),
        email: form.email.trim(),
      });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to create account. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-bg">
      <div className="auth-card p-3 p-sm-4">
        <h2 className="text-center mb-1">Create Account</h2>
        <p className="text-center text-secondary mb-3" style={{ fontSize: '14px' }}>
          Join TechNexus to post and discuss
        </p>

        {error && (
          <div className="alert alert-danger py-2 text-center" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-2">
            <label htmlFor="fullName" className="form-label mb-1">
              Full Name
            </label>
            <input
              id="fullName"
              type="text"
              className="form-control"
              value={form.fullName}
              onChange={updateField('fullName')}
              required
            />
          </div>

          <div className="mb-2">
            <label htmlFor="nickname" className="form-label mb-1">
              Nickname (Username)
            </label>
            <input
              id="nickname"
              type="text"
              className="form-control"
              placeholder="Shown on your profile"
              value={form.nickname}
              onChange={updateField('nickname')}
              required
            />
          </div>

          <div className="mb-2">
            <label htmlFor="gender" className="form-label mb-1">
              Gender
            </label>
            <select
              id="gender"
              className="form-select"
              value={form.gender}
              onChange={updateField('gender')}
              required
            >
              <option value="" disabled>
                Select Gender
              </option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div className="mb-2">
            <label htmlFor="signupEmail" className="form-label mb-1">
              Email Address
            </label>
            <input
              id="signupEmail"
              type="email"
              className="form-control"
              value={form.email}
              onChange={updateField('email')}
              required
            />
          </div>

          <div className="mb-3">
            <label htmlFor="signupPassword" className="form-label mb-1">
              Password
            </label>
            <input
              id="signupPassword"
              type="password"
              className="form-control"
              value={form.password}
              onChange={updateField('password')}
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-warning w-100 fw-semibold"
            disabled={submitting}
          >
            {submitting ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="text-center mt-3 mb-0" style={{ fontSize: '14px' }}>
          Already have an account?{' '}
          <Link
            className="text-warning fw-semibold"
            to={`/signin?redirect=${encodeURIComponent(redirectTo)}`}
          >
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
