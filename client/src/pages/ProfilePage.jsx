import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api';
import { useAuth } from '../context/AuthContext';
import { DEFAULT_AVATAR, getCategoryLabel } from '../constants';
import Avatar from '../components/Avatar';

function ProfilePostGrid({ items, mode, savedIds, repostedIds, onSave, onRepost, onDelete }) {
  if (items.length === 0) {
    if (mode === 'my') {
      return (
        <p className="text-muted mb-0">
          You haven&apos;t created any posts yet. <Link to="/post/add-new">Create your first post</Link>.
        </p>
      );
    }
    if (mode === 'saved') {
      return (
        <p className="text-muted mb-0">
          No saved posts yet. Click the <i className="bi bi-bookmark" /> icon on any post to save it.
        </p>
      );
    }
    return (
      <p className="text-muted mb-0">
        No reposted posts yet. Click the <i className="bi bi-repeat" /> icon on any post to repost it.
      </p>
    );
  }

  return (
    <div className="row g-3">
      {items.map((item) => {
        const id = item._id.toString();
        const isSaved = savedIds.includes(id);
        const isReposted = repostedIds.includes(id);

        return (
          <div key={id} className="col-md-6 col-lg-3">
            <div className="card h-100">
              {item.imageURL && (
                <img
                  src={item.imageURL}
                  className="card-img-top"
                  alt={item.title}
                  style={{ height: '150px', objectFit: 'cover' }}
                />
              )}
              <div className="card-body d-flex flex-column">
                <h6 className="card-title mb-1">{item.title}</h6>
                <small className="text-muted mb-3">
                  {mode !== 'my' && item.createdBy?.fullName ? `By ${item.createdBy.fullName} · ` : ''}
                  {getCategoryLabel(item.category)}
                </small>

                <div className="mt-auto d-flex flex-wrap justify-content-between align-items-center gap-1">
                  <Link to={`/post/${id}`} className="btn btn-sm btn-primary" title="Open Post">
                    <i className="bi bi-box-arrow-up-right" />
                  </Link>
                  <div className="d-flex gap-1">
                    {mode === 'my' && (
                      <Link to={`/post/edit/${id}`} className="btn btn-sm btn-warning" title="Edit Post">
                        <i className="bi bi-pencil-square" />
                      </Link>
                    )}
                    <button
                      type="button"
                      className={`btn btn-sm ${isSaved ? 'btn-warning' : 'btn-outline-secondary'}`}
                      title={isSaved ? 'Unsave Post' : 'Save Post'}
                      onClick={() => onSave(id)}
                    >
                      <i className={`bi ${isSaved ? 'bi-bookmark-fill' : 'bi-bookmark'}`} />
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${isReposted ? 'btn-success' : 'btn-outline-secondary'}`}
                      title={isReposted ? 'Remove Repost' : 'Repost'}
                      onClick={() => onRepost(id)}
                    >
                      <i className="bi bi-repeat" />
                    </button>
                    {mode === 'my' && (
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        title="Delete Post"
                        onClick={() => onDelete(id)}
                      >
                        <i className="bi bi-trash" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function ProfilePage() {
  const navigate = useNavigate();
  const { setUser, logout } = useAuth();
  const avatarInputRef = useRef(null);

  const [profile, setProfile] = useState(null);
  const [myPosts, setMyPosts] = useState([]);
  const [savedPosts, setSavedPosts] = useState([]);
  const [repostedPosts, setRepostedPosts] = useState([]);
  const [comments, setComments] = useState([]);
  const [activeTab, setActiveTab] = useState('my');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [editNameOpen, setEditNameOpen] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [editUsernameOpen, setEditUsernameOpen] = useState(false);
  const [usernameInput, setUsernameInput] = useState('');

  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editingCommentText, setEditingCommentText] = useState('');

  const loadProfile = useCallback(async () => {
    try {
      const data = await apiRequest('/api/profile');
      setProfile(data.user);
      setUser(data.user);
      setMyPosts(data.posts || []);
      setSavedPosts(data.savedPosts || []);
      setRepostedPosts(data.repostedPosts || []);
      setComments(data.comments || []);
      setNameInput(data.user.fullName || '');
      setUsernameInput(data.user.nickname || '');
    } catch (err) {
      setError(err.message || 'Could not load profile.');
    } finally {
      setLoading(false);
    }
  }, [setUser]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const savedIds = profile?.savedPosts || [];
  const repostedIds = profile?.repostedPosts || [];
  const hasCustomAvatar =
    profile?.profileImageURL &&
    profile.profileImageURL !== DEFAULT_AVATAR &&
    profile.profileImageURL !== '/images/default.png';

  const handleUpdateField = async (payload, closeFn, okMsg) => {
    setError('');
    setMessage('');
    try {
      const data = await apiRequest('/api/profile', {
        method: 'PATCH',
        body: payload,
      });
      setProfile(data.user);
      setUser(data.user);
      closeFn(false);
      setMessage(okMsg);
    } catch (err) {
      setError(err.message || 'Could not update profile.');
    }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setMessage('');
    const formData = new FormData();
    formData.append('profilePic', file);
    try {
      const data = await apiRequest('/api/profile/avatar', {
        method: 'POST',
        body: formData,
      });
      setProfile((prev) => ({ ...prev, profileImageURL: data.profileImageURL }));
      setUser((prev) => (prev ? { ...prev, profileImageURL: data.profileImageURL } : prev));
      setMessage('Profile picture updated.');
    } catch (err) {
      setError(err.message || 'Could not upload profile picture.');
    } finally {
      e.target.value = '';
    }
  };

  const handleAvatarRemove = async () => {
    if (!window.confirm('Remove your profile picture?')) return;
    setError('');
    setMessage('');
    try {
      const data = await apiRequest('/api/profile/avatar', { method: 'DELETE' });
      setProfile((prev) => ({ ...prev, profileImageURL: data.profileImageURL }));
      setUser((prev) => (prev ? { ...prev, profileImageURL: data.profileImageURL } : prev));
      setMessage('Profile picture removed.');
    } catch (err) {
      setError(err.message || 'Could not remove profile picture.');
    }
  };

  const handleSaveToggle = async (postId) => {
    await apiRequest(`/api/posts/${postId}/save`, { method: 'POST' });
    await loadProfile();
  };

  const handleRepostToggle = async (postId) => {
    await apiRequest(`/api/posts/${postId}/repost`, { method: 'POST' });
    await loadProfile();
  };

  const handleDeletePost = async (postId) => {
    if (!window.confirm('Are you sure you want to delete this post?')) return;
    await apiRequest(`/api/posts/${postId}`, { method: 'DELETE' });
    await loadProfile();
  };

  const handleSaveCommentEdit = async (e, commentId) => {
    e.preventDefault();
    if (!editingCommentText.trim()) return;
    await apiRequest(`/api/comments/${commentId}`, {
      method: 'PUT',
      body: { content: editingCommentText.trim() },
    });
    setEditingCommentId(null);
    await loadProfile();
  };

  const handleDeleteComment = async (commentId) => {
    if (!window.confirm('Delete this comment?')) return;
    await apiRequest(`/api/comments/${commentId}`, { method: 'DELETE' });
    await loadProfile();
  };

  const handleLogout = async () => {
    await logout();
    navigate('/signin');
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm('Are you sure you want to permanently delete your account?')) return;
    await apiRequest('/api/profile', { method: 'DELETE' });
    setUser(null);
    navigate('/signup');
  };

  if (loading) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }

  return (
    <div className="container my-4 mb-5">
      {message && (
        <div className="alert alert-success alert-dismissible fade show py-2" role="alert">
          {message}
          <button type="button" className="btn-close" onClick={() => setMessage('')} />
        </div>
      )}
      {error && (
        <div className="alert alert-danger alert-dismissible fade show py-2" role="alert">
          {error}
          <button type="button" className="btn-close" onClick={() => setError('')} />
        </div>
      )}

      {/* User Information Card */}
      <div className="surface-box rounded-3 p-4 mb-4">
        <div className="row align-items-center g-4">
          <div className="col-md-auto text-center">
            <Avatar
              id="profilePic"
              className="profile-avatar"
              src={profile?.profileImageURL}
              alt={profile?.fullName}
              size={140}
            />
            <div className="d-flex justify-content-center gap-2 mt-2">
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/webp"
                className="d-none"
                onChange={handleAvatarUpload}
              />
              <button
                type="button"
                className="btn btn-sm btn-outline-primary"
                onClick={() => avatarInputRef.current?.click()}
              >
                <i className="bi bi-camera me-1" />
                {hasCustomAvatar ? 'Change' : 'Add Photo'}
              </button>
              {hasCustomAvatar && (
                <button
                  type="button"
                  className="btn btn-sm btn-outline-danger"
                  onClick={handleAvatarRemove}
                >
                  <i className="bi bi-trash me-1" />
                  Remove
                </button>
              )}
            </div>
          </div>

          <div className="col-md">
            <h3 className="mb-3">User Information</h3>

            {/* Name */}
            <div className="mb-2">
              <div className="d-flex align-items-center gap-2">
                <span>
                  <strong>Name:</strong> {profile?.fullName}
                </span>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary py-0 px-1"
                  title="Edit Name"
                  onClick={() => {
                    setNameInput(profile?.fullName || '');
                    setEditNameOpen((v) => !v);
                  }}
                >
                  <i className="bi bi-pencil-square" />
                </button>
              </div>
              {editNameOpen && (
                <form
                  className="d-flex align-items-center gap-2 mt-2"
                  style={{ maxWidth: '340px' }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleUpdateField({ fullName: nameInput }, setEditNameOpen, 'Name updated.');
                  }}
                >
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    required
                  />
                  <button type="submit" className="btn btn-sm btn-success" title="Save">
                    <i className="bi bi-check-lg" />
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() => setEditNameOpen(false)}
                  >
                    <i className="bi bi-x-lg" />
                  </button>
                </form>
              )}
            </div>

            {/* Username (Nickname) */}
            <div className="mb-2">
              <div className="d-flex align-items-center gap-2">
                <span>
                  <strong>Username:</strong> {profile?.nickname || 'Not set'}
                </span>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary py-0 px-1"
                  title="Edit Username"
                  onClick={() => {
                    setUsernameInput(profile?.nickname || '');
                    setEditUsernameOpen((v) => !v);
                  }}
                >
                  <i className="bi bi-pencil-square" />
                </button>
              </div>
              {editUsernameOpen && (
                <form
                  className="d-flex align-items-center gap-2 mt-2"
                  style={{ maxWidth: '340px' }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleUpdateField(
                      { nickname: usernameInput },
                      setEditUsernameOpen,
                      'Username updated.'
                    );
                  }}
                >
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    value={usernameInput}
                    onChange={(e) => setUsernameInput(e.target.value)}
                    placeholder="Enter username"
                    required
                  />
                  <button type="submit" className="btn btn-sm btn-success" title="Save">
                    <i className="bi bi-check-lg" />
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() => setEditUsernameOpen(false)}
                  >
                    <i className="bi bi-x-lg" />
                  </button>
                </form>
              )}
            </div>

            <p className="mb-1">
              <strong>Email:</strong> {profile?.email}
            </p>
            <p className="mb-0">
              <strong>Gender:</strong> {profile?.gender || 'Not specified'}
            </p>
          </div>

          <div className="col-md-auto d-flex flex-md-column gap-2">
            <button type="button" className="btn btn-outline-secondary" onClick={handleLogout}>
              <i className="bi bi-box-arrow-right me-1" />
              Logout
            </button>
            <button type="button" className="btn btn-danger" onClick={handleDeleteAccount}>
              <i className="bi bi-trash me-1" />
              Delete Profile
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="surface-box rounded-3 p-4">
        <ul className="nav nav-tabs mb-3">
          <li className="nav-item">
            <button
              type="button"
              className={`nav-link ${activeTab === 'my' ? 'active' : ''}`}
              onClick={() => setActiveTab('my')}
            >
              <i className="bi bi-file-earmark-post me-1" />
              My Posts ({myPosts.length})
            </button>
          </li>
          <li className="nav-item">
            <button
              type="button"
              className={`nav-link ${activeTab === 'saved' ? 'active' : ''}`}
              onClick={() => setActiveTab('saved')}
            >
              <i className="bi bi-bookmark-fill me-1" />
              Saved Posts ({savedPosts.length})
            </button>
          </li>
          <li className="nav-item">
            <button
              type="button"
              className={`nav-link ${activeTab === 'reposted' ? 'active' : ''}`}
              onClick={() => setActiveTab('reposted')}
            >
              <i className="bi bi-repeat me-1" />
              Reposted ({repostedPosts.length})
            </button>
          </li>
          <li className="nav-item">
            <button
              type="button"
              className={`nav-link ${activeTab === 'comments' ? 'active' : ''}`}
              onClick={() => setActiveTab('comments')}
            >
              <i className="bi bi-chat-left-text me-1" />
              My Comments ({comments.length})
            </button>
          </li>
        </ul>

        {activeTab === 'my' && (
          <ProfilePostGrid
            items={myPosts}
            mode="my"
            savedIds={savedIds}
            repostedIds={repostedIds}
            onSave={handleSaveToggle}
            onRepost={handleRepostToggle}
            onDelete={handleDeletePost}
          />
        )}

        {activeTab === 'saved' && (
          <ProfilePostGrid
            items={savedPosts}
            mode="saved"
            savedIds={savedIds}
            repostedIds={repostedIds}
            onSave={handleSaveToggle}
            onRepost={handleRepostToggle}
            onDelete={handleDeletePost}
          />
        )}

        {activeTab === 'reposted' && (
          <ProfilePostGrid
            items={repostedPosts}
            mode="reposted"
            savedIds={savedIds}
            repostedIds={repostedIds}
            onSave={handleSaveToggle}
            onRepost={handleRepostToggle}
            onDelete={handleDeletePost}
          />
        )}

        {activeTab === 'comments' && (
          comments.length === 0 ? (
            <p className="text-muted mb-0">You haven&apos;t posted any comments or replies yet.</p>
          ) : (
            <div className="list-group">
              {comments.map((comment) => (
                <div key={comment._id} className="list-group-item">
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
                    <div>
                      <span
                        className={`badge me-1 ${comment.parentThreadId ? 'bg-secondary' : 'bg-primary'}`}
                      >
                        {comment.parentThreadId ? 'Reply' : 'Comment'}
                      </span>
                      {comment.postId ? (
                        <span>
                          on{' '}
                          <Link
                            to={`/post/${comment.postId._id}#discussion`}
                            className="fw-semibold"
                          >
                            {comment.postId.title}
                          </Link>{' '}
                          <small className="text-muted">
                            ({getCategoryLabel(comment.postId.category)})
                          </small>
                        </span>
                      ) : (
                        <small className="text-muted">on a deleted post</small>
                      )}
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      <small className="text-muted">
                        {new Date(comment.createdAt).toLocaleString()}
                      </small>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-primary py-0 px-1"
                        title="Edit Comment"
                        onClick={() => {
                          setEditingCommentId(comment._id);
                          setEditingCommentText(comment.content);
                        }}
                      >
                        <i className="bi bi-pencil-square" />
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger py-0 px-1"
                        title="Delete Comment"
                        onClick={() => handleDeleteComment(comment._id)}
                      >
                        <i className="bi bi-trash" />
                      </button>
                    </div>
                  </div>

                  {editingCommentId === comment._id ? (
                    <form
                      className="d-flex align-items-center gap-2 mt-2"
                      onSubmit={(e) => handleSaveCommentEdit(e, comment._id)}
                    >
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        value={editingCommentText}
                        onChange={(e) => setEditingCommentText(e.target.value)}
                        required
                      />
                      <button type="submit" className="btn btn-sm btn-success" title="Save">
                        <i className="bi bi-check-lg" />
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-secondary"
                        onClick={() => setEditingCommentId(null)}
                      >
                        <i className="bi bi-x-lg" />
                      </button>
                    </form>
                  ) : (
                    <p className="mb-0">{comment.content}</p>
                  )}
                </div>
              ))}
            </div>
          )
        )}
      </div>
    </div>
  );
}
