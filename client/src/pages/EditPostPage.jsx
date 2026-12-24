import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { apiRequest } from '../api';
import { useAuth } from '../context/AuthContext';
import { CATEGORIES } from '../constants';

export default function EditPostPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState('reviews');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await apiRequest(`/api/posts/${id}`);
        if (!active) return;
        const ownerId = data.post.createdBy?._id || data.post.createdBy;
        if (user && ownerId && ownerId.toString() !== user._id) {
          setError('You are not authorized to edit this post.');
        } else {
          setTitle(data.post.title || '');
          setBody(data.post.body || '');
          setCategory(data.post.category || 'reviews');
        }
      } catch (err) {
        if (active) setError(err.message || 'Could not load post.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id, user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await apiRequest(`/api/posts/${id}`, {
        method: 'PUT',
        body: { title: title.trim(), body: body.trim(), category },
      });
      navigate(`/post/${id}`);
    } catch (err) {
      setError(err.message || 'Error updating post.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }

  return (
    <div className="container my-4" style={{ maxWidth: '720px' }}>
      <div className="surface-box rounded-3 p-4 shadow-sm">
        <h2 className="mb-3">Edit Post</h2>

        {error && (
          <div className="alert alert-danger py-2" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label htmlFor="editTitle" className="form-label fw-semibold">
              Title
            </label>
            <input
              id="editTitle"
              type="text"
              className="form-control"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="mb-3">
            <label htmlFor="editBody" className="form-label fw-semibold">
              Body
            </label>
            <textarea
              id="editBody"
              className="form-control"
              rows={7}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              required
            />
          </div>

          <div className="mb-4">
            <label htmlFor="editCategory" className="form-label fw-semibold">
              Category
            </label>
            <select
              id="editCategory"
              className="form-select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              required
            >
              {CATEGORIES.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="d-flex gap-2">
            <button type="submit" className="btn btn-primary fw-semibold" disabled={submitting}>
              {submitting ? 'Saving...' : 'Save Changes'}
            </button>
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={() => navigate(-1)}
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
