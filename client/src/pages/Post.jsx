import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, errorMessage } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useAsync, useTitle } from '../hooks.js';
import { timeAgo } from '../format.js';
import { ErrorBox, Loading } from '../components/Status.jsx';

export default function Post() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const post = useAsync((signal) => api.post(id, signal), [id]);
  useTitle(post.data?.title || 'Post');

  const mayModify = (ownerId) => user && (user.role === 'admin' || user.id === ownerId);

  async function run(fn) {
    setError('');
    try { await fn(); } catch (err) { setError(errorMessage(err)); }
  }
  const comment = (e) => { e.preventDefault(); setBusy(true); run(async () => { await api.addComment(id, text); setText(''); post.reload(); }).finally(() => setBusy(false)); };
  const removeComment = (c) => run(async () => { await api.deleteComment(id, c.id); post.reload(); });
  const removePost = () => {
    if (!window.confirm('Delete this post and its comments?')) return;
    run(async () => { await api.deletePost(id); navigate('/community'); });
  };

  if (post.loading) return <Loading />;
  if (post.error) {
    return (
      <>
        <h1>{post.errorStatus === 404 ? 'Post not found' : 'Community'}</h1>
        <ErrorBox message={post.error} onRetry={post.errorStatus === 404 ? undefined : post.reload} />
        <p><Link to="/community">Back to the community</Link></p>
      </>
    );
  }

  const p = post.data;
  return (
    <>
      <p><Link to="/community">← Community</Link></p>
      <article className="card">
        <h1>{p.title}</h1>
        <p className="meta">{p.author} · {timeAgo(p.created_at)}</p>
        <p className="body-text">{p.body}</p>
        {mayModify(p.user_id) && <button type="button" onClick={removePost}>Delete post</button>}
      </article>

      <h2>{p.comments.length} {p.comments.length === 1 ? 'comment' : 'comments'}</h2>
      {error && <ErrorBox message={error} />}
      <ul className="posts">
        {p.comments.map((c) => (
          <li key={c.id} className="card">
            <p className="meta">{c.author} · {timeAgo(c.created_at)}</p>
            <p className="body-text">{c.body}</p>
            {mayModify(c.user_id) && <button type="button" onClick={() => removeComment(c)}>Delete</button>}
          </li>
        ))}
      </ul>

      {user ? (
        <form onSubmit={comment} className="form">
          <label className="field">Add a comment<textarea value={text} onChange={(e) => setText(e.target.value)} required maxLength={2000} rows={3} /></label>
          <button type="submit" disabled={busy}>{busy ? 'Sending…' : 'Comment'}</button>
        </form>
      ) : <p><Link to="/account">Log in</Link> to comment.</p>}
    </>
  );
}
