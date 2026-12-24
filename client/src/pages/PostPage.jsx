import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { apiRequest } from '../api';
import { useAuth } from '../context/AuthContext';
import { getCategoryLabel } from '../constants';
import Avatar from '../components/Avatar';

function CommentItem({ item, isReply, currentUserId, onEdit, onDelete, onReply }) {
  const isOwner =
    currentUserId && item.createdBy?._id && item.createdBy._id.toString() === currentUserId;

  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(item.content);
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [busy, setBusy] = useState(false);

  const submitEdit = async (e) => {
    e.preventDefault();
    if (!editText.trim()) return;
    setBusy(true);
    try {
      await onEdit(item._id, editText.trim());
      setEditing(false);
    } finally {
      setBusy(false);
    }
  };

  const submitReply = async (e) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    setBusy(true);
    try {
      await onReply(item._id, replyText.trim());
      setReplyText('');
      setReplyOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={isReply ? 'p-2 border-start border-3 mb-2' : 'mb-3 p-3 border rounded'}>
      <div className="d-flex align-items-start gap-2">
        <Avatar
          src={item.createdBy?.profileImageURL}
          alt={item.createdBy?.fullName}
          size={isReply ? 34 : 42}
        />
        <div className="flex-grow-1">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
            <div>
              <strong>{item.createdBy?.fullName || 'Deleted User'}</strong>
              {item.createdBy?.nickname && (
                <small className="text-muted"> (@{item.createdBy.nickname})</small>
              )}
            </div>
            <div className="d-flex align-items-center gap-2">
              <small className="text-muted">{new Date(item.createdAt).toLocaleString()}</small>
              {isOwner && (
                <>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary py-0 px-1"
                    title={isReply ? 'Edit Reply' : 'Edit Comment'}
                    onClick={() => {
                      setEditText(item.content);
                      setEditing((v) => !v);
                    }}
                  >
                    <i className="bi bi-pencil-square" />
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger py-0 px-1"
                    title={isReply ? 'Delete Reply' : 'Delete Comment'}
                    onClick={() => {
                      if (
                        window.confirm(
                          isReply ? 'Delete this reply?' : 'Delete this comment and its replies?'
                        )
                      ) {
                        onDelete(item._id);
                      }
                    }}
                  >
                    <i className="bi bi-trash" />
                  </button>
                </>
              )}
            </div>
          </div>

          {editing ? (
            <form onSubmit={submitEdit} className="mt-2">
              <textarea
                className="form-control mb-2"
                rows={2}
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
                required
              />
              <button type="submit" className="btn btn-sm btn-success me-1" disabled={busy}>
                <i className="bi bi-check-lg me-1" />
                Save
              </button>
              <button
                type="button"
                className="btn btn-sm btn-secondary"
                onClick={() => setEditing(false)}
              >
                <i className="bi bi-x-lg me-1" />
                Cancel
              </button>
            </form>
          ) : isReply ? (
            <p className="mb-1 mt-1">{item.content}</p>
          ) : (
            <pre className="comment-pre mb-0 mt-1">{item.content}</pre>
          )}

          {!isReply && currentUserId && (
            <div className="mt-2">
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                onClick={() => setReplyOpen((v) => !v)}
              >
                <i className="bi bi-reply me-1" />
                {replyOpen ? 'Close Reply' : 'Reply'}
              </button>

              {replyOpen && (
                <form onSubmit={submitReply} className="mt-2">
                  <textarea
                    className="form-control mb-2"
                    rows={2}
                    placeholder="Write a reply..."
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    required
                  />
                  <button type="submit" className="btn btn-sm btn-secondary" disabled={busy}>
                    Post Reply
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>

      {!isReply && item.replies?.length > 0 && (
        <div className="ms-5 mt-3">
          {item.replies.map((reply) => (
            <CommentItem
              key={reply._id}
              item={reply}
              isReply
              currentUserId={currentUserId}
              onEdit={onEdit}
              onDelete={onDelete}
              onReply={onReply}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function PostPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, updateUserLists } = useAuth();

  const [post, setPost] = useState(null);
  const [threads, setThreads] = useState([]);
  const [totalComments, setTotalComments] = useState(0);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [newComment, setNewComment] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);

  const loadPost = useCallback(async () => {
    setError('');
    try {
      const data = await apiRequest(`/api/posts/${id}`);
      setPost(data.post);
      setThreads(data.threads || []);
      setTotalComments(data.totalComments || 0);
      setSummary(data.summary || null);
    } catch (err) {
      setError(err.message || 'Could not load post.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadPost();
  }, [loadPost]);

  useEffect(() => {
    if (!loading && location.hash === '#discussion') {
      document.getElementById('discussion')?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [loading, location.hash]);

  const requireLogin = (message = 'Please sign in to continue.') => {
    const params = new URLSearchParams({
      message,
      redirect: `/post/${id}`,
    });
    navigate(`/signin?${params.toString()}`);
  };

  const isSaved = Boolean(post && user?.savedPosts?.includes(post._id.toString()));
  const isReposted = Boolean(post && user?.repostedPosts?.includes(post._id.toString()));
  const isOwner = Boolean(
    post && user && post.createdBy?._id && post.createdBy._id.toString() === user._id
  );

  const handleSave = async () => {
    if (!user) return requireLogin();
    try {
      const data = await apiRequest(`/api/posts/${id}/save`, { method: 'POST' });
      updateUserLists({ savedPosts: data.savedPosts });
    } catch (err) {
      if (err.status === 401) requireLogin();
    }
  };

  const handleRepost = async () => {
    if (!user) return requireLogin();
    try {
      const data = await apiRequest(`/api/posts/${id}/repost`, { method: 'POST' });
      updateUserLists({ repostedPosts: data.repostedPosts });
    } catch (err) {
      if (err.status === 401) requireLogin();
    }
  };

  const handleDeletePost = async () => {
    if (!window.confirm('Are you sure you want to delete this post?')) return;
    try {
      await apiRequest(`/api/posts/${id}`, { method: 'DELETE' });
      navigate('/');
    } catch (err) {
      setError(err.message || 'Could not delete post.');
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!user) return requireLogin('Please sign in to join the discussion.');
    if (!newComment.trim()) return;
    setCommentBusy(true);
    try {
      await apiRequest(`/api/posts/${id}/comments`, {
        method: 'POST',
        body: { content: newComment.trim(), parentThreadId: null },
      });
      setNewComment('');
      await loadPost();
    } catch (err) {
      setError(err.message || 'Error posting comment.');
    } finally {
      setCommentBusy(false);
    }
  };

  const handleReply = async (parentThreadId, content) => {
    await apiRequest(`/api/posts/${id}/comments`, {
      method: 'POST',
      body: { content, parentThreadId },
    });
    await loadPost();
  };

  const handleEditComment = async (commentId, content) => {
    await apiRequest(`/api/comments/${commentId}`, {
      method: 'PUT',
      body: { content },
    });
    await loadPost();
  };

  const handleDeleteComment = async (commentId) => {
    await apiRequest(`/api/comments/${commentId}`, { method: 'DELETE' });
    await loadPost();
  };

  if (loading) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }

  if (error && !post) {
    return (
      <div className="container py-5">
        <div className="alert alert-danger">{error}</div>
        <Link to="/" className="btn btn-outline-primary">
          Back to Home
        </Link>
      </div>
    );
  }

  return (
    <div className="container my-4 mb-5" style={{ maxWidth: '920px' }}>
      <div className="mb-3 d-flex justify-content-between align-items-center">
        <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => navigate(-1)}>
          <i className="bi bi-arrow-left me-1" />
          Back
        </button>
        <span className="badge bg-secondary">{getCategoryLabel(post.category)}</span>
      </div>

      {error && <div className="alert alert-danger py-2">{error}</div>}

      <h1 className="mb-3">{post.title}</h1>

      {post.imageURL && (
        <div className="text-center mb-4">
          <img
            src={post.imageURL}
            alt={post.title}
            className="img-fluid rounded-3 shadow-sm"
            style={{ maxHeight: '480px', width: '100%', objectFit: 'cover' }}
          />
        </div>
      )}

      {post.postImage?.length > 0 && (
        <div className="mb-4">
          <h4 className="mb-2">Attached Images</h4>
          <div id="postCarousel" className="carousel slide rounded-3 overflow-hidden shadow-sm">
            <div className="carousel-inner">
              {post.postImage.map((img, idx) => (
                <div key={img} className={`carousel-item ${idx === 0 ? 'active' : ''}`}>
                  <img
                    src={img}
                    className="d-block w-100"
                    alt={`Attachment ${idx + 1}`}
                    style={{ maxHeight: '460px', objectFit: 'cover' }}
                  />
                </div>
              ))}
            </div>
            {post.postImage.length > 1 && (
              <>
                <button
                  className="carousel-control-prev"
                  type="button"
                  data-bs-target="#postCarousel"
                  data-bs-slide="prev"
                >
                  <span className="carousel-control-prev-icon" aria-hidden="true" />
                </button>
                <button
                  className="carousel-control-next"
                  type="button"
                  data-bs-target="#postCarousel"
                  data-bs-slide="next"
                >
                  <span className="carousel-control-next-icon" aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <pre className="post-body-pre mb-4">{post.body}</pre>

      {/* Author & Action Bar */}
      <div className="surface-box rounded-3 p-3 d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
        <div className="d-flex align-items-center gap-2">
          <Avatar src={post.createdBy?.profileImageURL} alt={post.createdBy?.fullName} size={46} />
          <div>
            <div>
              <strong>{post.createdBy?.fullName || 'Deleted User'}</strong>
              {post.createdBy?.nickname && (
                <span className="text-muted"> (@{post.createdBy.nickname})</span>
              )}
            </div>
            <small className="text-muted">
              Posted {new Date(post.createdAt).toLocaleString()}
              {post.updatedAt !== post.createdAt &&
                ` · Updated ${new Date(post.updatedAt).toLocaleString()}`}
            </small>
          </div>
        </div>

        <div className="d-flex flex-wrap align-items-center gap-2">
          <button
            type="button"
            onClick={handleSave}
            className={`btn btn-sm ${isSaved ? 'btn-warning' : 'btn-outline-secondary'}`}
          >
            <i className={`bi ${isSaved ? 'bi-bookmark-fill' : 'bi-bookmark'} me-1`} />
            {isSaved ? 'Saved' : 'Save'}
          </button>
          <button
            type="button"
            onClick={handleRepost}
            className={`btn btn-sm ${isReposted ? 'btn-success' : 'btn-outline-secondary'}`}
          >
            <i className="bi bi-repeat me-1" />
            {isReposted ? 'Reposted' : 'Repost'}
          </button>
          {isOwner && (
            <>
              <Link to={`/post/edit/${post._id}`} className="btn btn-sm btn-warning">
                <i className="bi bi-pencil-square me-1" />
                Edit
              </Link>
              <button type="button" onClick={handleDeletePost} className="btn btn-sm btn-danger">
                <i className="bi bi-trash me-1" />
                Delete
              </button>
            </>
          )}
        </div>
      </div>

      {/* AI Summary */}
      {summary && (
        <div className="summary-box rounded-3 p-3 mb-4">
          <h5 className="mb-2">
            <i className="bi bi-stars me-2" />
            AI Summary
          </h5>
          <p className="mb-0">{summary}</p>
        </div>
      )}

      {/* Discussion & Comments */}
      <div id="discussion" className="mt-4">
        <h3 className="mb-3">
          <i className="bi bi-chat-left-text me-2" />
          Discussion &amp; Comments ({totalComments})
        </h3>

        {user ? (
          <form onSubmit={handleAddComment} className="mb-3">
            <textarea
              className="form-control mb-2"
              rows={3}
              placeholder="Share your thoughts on this post..."
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              required
            />
            <button type="submit" className="btn btn-primary btn-sm" disabled={commentBusy}>
              <i className="bi bi-send me-1" />
              {commentBusy ? 'Posting...' : 'Post Comment'}
            </button>
          </form>
        ) : (
          <div className="alert alert-info d-flex flex-wrap align-items-center justify-content-between gap-2">
            <span>
              Everyone can read the post and discussion below. To add your thoughts or reply,
              please sign in or register first.
            </span>
            <div className="d-flex gap-2">
              <Link
                className="btn btn-sm btn-primary"
                to={`/signin?redirect=${encodeURIComponent(`/post/${id}`)}&message=${encodeURIComponent('Please sign in to join the discussion.')}`}
              >
                Sign In
              </Link>
              <Link
                className="btn btn-sm btn-warning fw-semibold"
                to={`/signup?redirect=${encodeURIComponent(`/post/${id}`)}`}
              >
                Register
              </Link>
            </div>
          </div>
        )}

        <div className="threads-box rounded-3 p-3">
          {threads.length === 0 ? (
            <p className="text-muted text-center mb-0">
              No comments yet. Be the first to share your thoughts!
            </p>
          ) : (
            threads.map((thread) => (
              <CommentItem
                key={thread._id}
                item={thread}
                isReply={false}
                currentUserId={user?._id || null}
                onEdit={handleEditComment}
                onDelete={handleDeleteComment}
                onReply={handleReply}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
