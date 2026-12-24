import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiRequest } from '../api';
import { CATEGORIES, getCategoryLabel } from '../constants';
import PostCard from '../components/PostCard';

export default function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedCategory = searchParams.get('category') || '';

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reloading, setReloading] = useState(false);
  const [error, setError] = useState('');

  const loadPosts = useCallback(async (category, isRefresh = false) => {
    if (isRefresh) {
      setReloading(true);
    } else {
      setLoading(true);
    }
    setError('');
    try {
      const qs = category ? `?category=${encodeURIComponent(category)}` : '';
      const data = await apiRequest(`/api/posts${qs}`);
      setPosts(data.posts || []);
    } catch (err) {
      setError(err.message || 'Could not load posts.');
    } finally {
      setLoading(false);
      setReloading(false);
    }
  }, []);

  useEffect(() => {
    loadPosts(selectedCategory);
  }, [selectedCategory, loadPosts]);

  const handleCategoryChange = (e) => {
    const val = e.target.value;
    if (val) {
      setSearchParams({ category: val });
    } else {
      setSearchParams({});
    }
  };

  return (
    <div className="container mt-4 mb-5">
      {/* Home Header Toolbar */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 pb-3 border-bottom mb-4">
        <h2 className="mb-0">
          <Link to="/" className="text-decoration-none text-reset">
            <i className="bi bi-house-door-fill me-2" />
            Home
          </Link>
        </h2>

        <div className="d-flex align-items-center gap-2">
          <select
            className="form-select"
            style={{ width: '190px' }}
            aria-label="Filter by category"
            value={selectedCategory}
            onChange={handleCategoryChange}
          >
            <option value="">Category</option>
            <option value="all">All</option>
            {CATEGORIES.map((cat) => (
              <option key={cat.value} value={cat.value}>
                {cat.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="btn btn-outline-secondary"
            title="Reload Dashboard"
            aria-label="Reload Dashboard"
            onClick={() => loadPosts(selectedCategory, true)}
          >
            <i className={`bi bi-arrow-clockwise ${reloading ? 'spin-reload' : ''}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
        </div>
      ) : posts.length === 0 ? (
        <div className="alert alert-secondary text-center">
          No posts found in this category yet.{' '}
          <Link to="/post/add-new" className="fw-bold">
            Create a post
          </Link>{' '}
          to start the discussion!
        </div>
      ) : (
        <div className="row g-3">
          {posts.map((post) => (
            <PostCard key={post._id} post={post} />
          ))}
        </div>
      )}

      {/* Latest Posts Section */}
      <div className="mt-5">
        <h3 className="mb-3">Latest Posts</h3>
        <div className="row g-3 latest-posts-box rounded-3 p-3 m-0">
          {posts.length === 0 ? (
            <p className="text-muted mb-0">No recent posts yet.</p>
          ) : (
            posts.slice(0, 3).map((post) => (
              <div key={post._id} className="col-md-4">
                <div className="card h-100">
                  <div className="card-body d-flex flex-column">
                    <h6 className="card-title mb-1">{post.title}</h6>
                    <small className="text-muted mb-1">
                      Posted by <strong>{post.createdBy?.fullName || 'Deleted User'}</strong>
                      {post.createdBy?.nickname && ` (@${post.createdBy.nickname})`}
                    </small>
                    <small className="text-muted mb-2">
                      {getCategoryLabel(post.category)} ·{' '}
                      <i className="bi bi-chat-left-text" /> {post.commentCount || 0}
                    </small>
                    <small className="text-muted mb-3">
                      {new Date(post.createdAt).toLocaleString()}
                    </small>
                    <div className="mt-auto d-flex gap-2">
                      <Link to={`/post/${post._id}`} className="btn btn-primary btn-sm">
                        Open
                      </Link>
                      <Link
                        to={`/post/${post._id}#discussion`}
                        className="btn btn-outline-primary btn-sm"
                      >
                        Discussion
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
