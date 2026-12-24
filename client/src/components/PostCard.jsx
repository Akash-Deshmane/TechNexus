import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../api';
import { getCategoryLabel } from '../constants';
import Avatar from './Avatar';

export default function PostCard({ post }) {
  const { user, updateUserLists } = useAuth();
  const navigate = useNavigate();

  const postId = post._id.toString();
  const isSaved = Boolean(user?.savedPosts?.includes(postId));
  const isReposted = Boolean(user?.repostedPosts?.includes(postId));

  const requireLogin = () => {
    const params = new URLSearchParams({
      message: 'Please sign in to continue.',
      redirect: '/',
    });
    navigate(`/signin?${params.toString()}`);
  };

  const handleSave = async () => {
    if (!user) return requireLogin();
    try {
      const data = await apiRequest(`/api/posts/${postId}/save`, { method: 'POST' });
      updateUserLists({ savedPosts: data.savedPosts });
    } catch (err) {
      if (err.status === 401) requireLogin();
    }
  };

  const handleRepost = async () => {
    if (!user) return requireLogin();
    try {
      const data = await apiRequest(`/api/posts/${postId}/repost`, { method: 'POST' });
      updateUserLists({ repostedPosts: data.repostedPosts });
    } catch (err) {
      if (err.status === 401) requireLogin();
    }
  };

  return (
    <div className="col-md-6 col-lg-4">
      <div className="card h-100">
        {post.imageURL && (
          <Link to={`/post/${postId}`}>
            <img
              src={post.imageURL}
              className="card-img-top post-cover-img"
              alt={post.title}
            />
          </Link>
        )}
        <div className="card-body d-flex flex-column">
          <h5 className="card-title mb-1">{post.title}</h5>

          <div className="d-flex align-items-center gap-2 mb-2" style={{ fontSize: '13px' }}>
            <Avatar src={post.createdBy?.profileImageURL} alt={post.createdBy?.fullName} size={24} />
            <span>
              Posted by <strong>{post.createdBy?.fullName || 'Deleted User'}</strong>
              {post.createdBy?.nickname && (
                <span className="text-muted"> (@{post.createdBy.nickname})</span>
              )}
            </span>
          </div>

          <span className="badge bg-secondary align-self-start mb-2">
            {getCategoryLabel(post.category)}
          </span>

          {/* Discussion Preview */}
          <div className="border-top pt-2 mt-1 mb-3" style={{ fontSize: '13px' }}>
            <div className="d-flex align-items-center justify-content-between mb-1">
              <strong className="small">
                <i className="bi bi-chat-left-text me-1" />
                Discussion ({post.commentCount || 0})
              </strong>
              <Link to={`/post/${postId}#discussion`} className="small text-decoration-none">
                {user ? 'Join' : 'View'}
              </Link>
            </div>
            {post.recentComments?.length > 0 ? (
              post.recentComments.map((c) => (
                <div key={c._id} className="text-truncate mb-1">
                  <strong>{c.createdBy?.fullName || 'Deleted User'}:</strong> {c.content}
                </div>
              ))
            ) : (
              <div className="text-muted small">No comments yet.</div>
            )}
          </div>

          <div className="d-flex align-items-center justify-content-between mt-auto">
            <div className="d-flex align-items-center gap-1">
              <Link to={`/post/${postId}`} className="btn btn-primary btn-sm">
                Open
              </Link>
              <Link
                to={`/post/${postId}#discussion`}
                className="btn btn-outline-primary btn-sm"
                title="View or Join Discussion"
              >
                <i className="bi bi-chat-dots me-1" />
                {post.commentCount || 0}
              </Link>
            </div>

            <div className="d-flex align-items-center gap-1">
              <button
                type="button"
                onClick={handleSave}
                className={`btn btn-sm ${isSaved ? 'btn-warning' : 'btn-outline-secondary'}`}
                title={isSaved ? 'Unsave Post' : 'Save Post'}
              >
                <i className={`bi ${isSaved ? 'bi-bookmark-fill' : 'bi-bookmark'}`} />
              </button>
              <button
                type="button"
                onClick={handleRepost}
                className={`btn btn-sm ${isReposted ? 'btn-success' : 'btn-outline-secondary'}`}
                title={isReposted ? 'Remove Repost' : 'Repost'}
              >
                <i className="bi bi-repeat" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
