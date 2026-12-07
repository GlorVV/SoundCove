import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, errorMessage } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useTitle } from '../hooks.js';
import { ErrorBox, Notice } from '../components/Status.jsx';

function readDuration(file) {
  return new Promise((resolve) => {
    let url;
    try { url = URL.createObjectURL(file); } catch { resolve(undefined); return; }
    const a = new Audio();
    const finish = (v) => { clearTimeout(t); URL.revokeObjectURL(url); resolve(v); };
    const t = setTimeout(() => finish(undefined), 3000);
    a.preload = 'metadata';
    a.onloadedmetadata = () => finish(Number.isFinite(a.duration) && a.duration > 0 ? Math.round(a.duration) : undefined);
    a.onerror = () => finish(undefined);
    a.src = url;
  });
}

export default function Upload() {
  useTitle('Upload');
  const { user, loading } = useAuth();
  const [title, setTitle] = useState('');
  const [genre, setGenre] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  if (loading) return <p role="status">Loading…</p>;
  if (!user) return <><h1>Upload</h1><p><Link to="/account">Log in</Link> to upload a track.</p></>;

  async function submit(e) {
    e.preventDefault();
    setError(''); setDone('');
    if (!file) { setError('Choose an audio file first.'); return; }
    const form = new FormData();
    form.append('title', title);
    if (genre.trim()) form.append('genre', genre.trim());
    form.append('file', file);
    setBusy(true);
    try {
      const sec = await readDuration(file);
      if (sec) form.append('duration_sec', String(sec));
      const r = await api.uploadTrack(form);
      setDone(`Uploaded "${r.data.title}".`);
      setTitle(''); setGenre(''); setFile(null); e.target.reset();
    } catch (err) { setError(errorMessage(err)); }
    finally { setBusy(false); }
  }

  return (
    <>
      <h1>Upload</h1>
      <form onSubmit={submit} className="form">
        <label className="field">Title<input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} /></label>
        <label className="field">Genre (optional)<input value={genre} onChange={(e) => setGenre(e.target.value)} maxLength={60} /></label>
        <label className="field">Audio file (mp3, wav, ogg, m4a, up to 20 MB)
          <input type="file" accept=".mp3,.wav,.ogg,.m4a,audio/*" onChange={(e) => setFile(e.target.files[0] || null)} />
        </label>
        <button type="submit" disabled={busy}>{busy ? 'Uploading…' : 'Upload'}</button>
      </form>
      {error && <ErrorBox message={error} />}
      {done && <Notice>{done} <Link to="/">See the tracks</Link></Notice>}
    </>
  );
}
