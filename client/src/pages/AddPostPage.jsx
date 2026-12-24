import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../api';
import { CATEGORIES } from '../constants';

export default function AddPostPage() {
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState('reviews');
  const [coverImage, setCoverImage] = useState(null);
  const [postImages, setPostImages] = useState([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('body', body.trim());
      formData.append('category', category);
      if (coverImage) {
        formData.append('coverImage', coverImage);
      }
      for (const file of postImages) {
        formData.append('postImages', file);
      }

      const data = await apiRequest('/api/posts', {
        method: 'POST',
        body: formData,
      });

      navigate(`/post/${data.post._id}`);
    } catch (err) {
      setError(err.message || 'Error creating post.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container my-4" style={{ maxWidth: '720px' }}>
      <div className="surface-box rounded-3 p-4 shadow-sm">
        <h2 className="mb-3">Create New Post</h2>

        {error && (
          <div className="alert alert-danger py-2" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label htmlFor="coverImage" className="form-label fw-semibold">
              Cover Image
            </label>
            <input
              id="coverImage"
              type="file"
              accept="image/jpeg,image/jpg,image/png"
              className="form-control"
              onChange={(e) => setCoverImage(e.target.files?.[0] || null)}
            />
          </div>

          <div className="mb-3">
            <label htmlFor="postImages" className="form-label fw-semibold">
              Additional Images
            </label>
            <input
              id="postImages"
              type="file"
              accept="image/jpeg,image/jpg,image/png"
              multiple
              className="form-control"
              onChange={(e) => setPostImages(Array.from(e.target.files || []))}
            />
          </div>

          <div className="mb-3">
            <label htmlFor="postTitle" className="form-label fw-semibold">
              Title
            </label>
            <input
              id="postTitle"
              type="text"
              className="form-control"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Write a clear title..."
              required
            />
          </div>

          <div className="mb-3">
            <label htmlFor="postBody" className="form-label fw-semibold">
              Body
            </label>
            <textarea
              id="postBody"
              className="form-control"
              rows={7}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Let the conversation begin..."
              required
            />
          </div>

          <div className="mb-4">
            <label htmlFor="postCategory" className="form-label fw-semibold">
              Category
            </label>
            <select
              id="postCategory"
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

          <button type="submit" className="btn btn-primary w-100 fw-semibold" disabled={submitting}>
            {submitting ? 'Publishing...' : 'Publish Post'}
          </button>
        </form>

        <p className="text-center text-muted mt-3 mb-0 small">Keep it civilized :)</p>
      </div>
    </div>
  );
}
