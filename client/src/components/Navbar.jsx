import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export default function Navbar() {
  const { user, loading } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <nav
      className="navbar navbar-expand-lg bg-body-tertiary shadow-sm sticky-top"
      data-bs-theme={theme}
    >
      <div className="container">
        <Link className="navbar-brand fw-bold" to="/">
          TechNexus
        </Link>

        <div className="d-flex align-items-center gap-2 order-lg-last">
          <button
            type="button"
            onClick={toggleTheme}
            className={`btn btn-sm ${theme === 'dark' ? 'btn-light' : 'btn-dark'}`}
            title="Toggle Theme"
          >
            <i className={`bi ${theme === 'dark' ? 'bi-sun-fill' : 'bi-moon-stars-fill'} me-1`} />
            {theme === 'dark' ? 'Light' : 'Dark'}
          </button>
          <button
            className="navbar-toggler"
            type="button"
            data-bs-toggle="collapse"
            data-bs-target="#mainNav"
            aria-controls="mainNav"
            aria-expanded="false"
            aria-label="Toggle navigation"
          >
            <span className="navbar-toggler-icon" />
          </button>
        </div>

        <div className="collapse navbar-collapse" id="mainNav">
          <ul className="navbar-nav me-auto mb-2 mb-lg-0">
            <li className="nav-item">
              <Link className="nav-link" to="/post/add-new">
                <i className="bi bi-plus-circle me-1" />
                Add Post
              </Link>
            </li>

            {!loading && user ? (
              <li className="nav-item">
                <Link className="nav-link" to="/profile">
                  <i className="bi bi-person-circle me-1" />
                  Profile
                </Link>
              </li>
            ) : !loading ? (
              <>
                <li className="nav-item">
                  <Link className="nav-link" to="/signup">
                    Create Account
                  </Link>
                </li>
                <li className="nav-item">
                  <Link className="nav-link" to="/signin">
                    Sign In
                  </Link>
                </li>
              </>
            ) : null}
          </ul>
        </div>
      </div>
    </nav>
  );
}
