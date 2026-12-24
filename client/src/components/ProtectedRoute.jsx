import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }

  if (!user) {
    const target = `${location.pathname}${location.search}`;
    const params = new URLSearchParams({
      message: 'Please sign in to continue.',
      redirect: target,
    });
    return <Navigate to={`/signin?${params.toString()}`} replace />;
  }

  return children;
}
