import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, errorMessage } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useAsync, useTitle } from '../hooks.js';
import { timeAgo } from '../format.js';
import { ErrorBox, Loading } from '../components/Status.jsx';

export default function Community() {
  useTitle('Community');
  const { user } = useAuth();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const list = useAsync((signal) => api.posts(signal), []);
  const posts = list.data || [];

  async function submit(e) {
    e.preventDefault();
    setError(''); setBusy(true);
    try { await api.createPost({ title, body }); setTitle(''); setBody(''); list.reload(); }
    catch (err) { setError(errorMessage(err)); }
    finally { setBusy(false); }
  }

  return (
    <>
      <h1>Community</h1>
      <p className="lead">The hub where listeners and composers talk about music.</p>

      {user ? (
        <form onSubmit={submit} className="form card">
          <h2>New post</h2>
          <label className="field">Title<input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} /></label>
          <label className="field">Message<textarea value={body} onChange={(e) => setBody(e.target.value)} required maxLength={10000} rows={3} /></label>
          <button type="submit" disabled={busy}>{busy ? 'Posting…' : 'Post'}</button>
          {error && <ErrorBox message={error} />}
        </form>
      ) : (
        <p><Link to="/account">Log in</Link> to write a post.</p>
      )}

      {list.loading && <Loading />}
      {list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {!list.loading && !list.error && posts.length === 0 && <p>No posts yet.</p>}
      <ul className="posts">
        {posts.map((p) => (
          <li key={p.id} className="card">
            <h2><Link to={`/community/${p.id}`}>{p.title}</Link></h2>
            <p className="meta">{p.author} · {timeAgo(p.created_at)} · {p.comment_count} {p.comment_count === 1 ? 'comment' : 'comments'}</p>
            <p>{p.body.length > 200 ? `${p.body.slice(0, 200)}…` : p.body}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
