import { useState } from 'react';
import { api, errorMessage } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useAsync, useDebounced, useTitle } from '../hooks.js';
import { formatDuration } from '../format.js';
import { ErrorBox, Loading, Notice } from '../components/Status.jsx';
import Player from '../components/Player.jsx';

const PAGE = 10;

export default function Tracks() {
  useTitle('Tracks');
  const { user } = useAuth();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const [playing, setPlaying] = useState(null);
  const [editing, setEditing] = useState(null);
  const [actionError, setActionError] = useState('');
  const term = useDebounced(q.trim());

  const list = useAsync(
    (signal) => (term ? api.searchTracks(term, signal) : api.listTracks({ limit: PAGE, offset: page * PAGE }, signal)),
    [term, page],
  );
  const lib = useAsync((signal) => api.library(signal), [user?.id], { enabled: Boolean(user) });
  const savedIds = new Set((lib.data || []).map((t) => t.id));

  const tracks = list.data || [];
  const total = list.meta?.total;
  const fromDb = list.meta?.source === 'database';

  async function toggleSave(t) {
    setActionError('');
    try {
      if (savedIds.has(t.id)) await api.unsaveTrack(t.id); else await api.saveTrack(t.id);
      lib.reload();
    } catch (err) { setActionError(errorMessage(err)); }
  }

  async function remove(t) {
    if (!window.confirm(`Delete "${t.title}"?`)) return;
    setActionError('');
    try { await api.deleteTrack(t.id); if (playing?.id === t.id) setPlaying(null); list.reload(); lib.reload(); }
    catch (err) { setActionError(errorMessage(err)); }
  }

  async function saveEdit(e) {
    e.preventDefault();
    setActionError('');
    try {
      await api.updateTrack(editing.id, { title: editing.title, genre: editing.genre || undefined });
      setEditing(null); list.reload();
    } catch (err) { setActionError(errorMessage(err)); }
  }

  const canChange = (t) => user && t.source === 'upload' && (user.role === 'admin' || t.uploaded_by === user.id);

  return (
    <>
      <h1>Tracks</h1>
      <label className="field">Search
        <input type="search" value={q} placeholder="Leave empty to show saved tracks"
          onChange={(e) => { setQ(e.target.value); setPage(0); }} />
      </label>

      {list.loading && <Loading />}
      {list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {fromDb && term && <Notice>The music service is not available right now. Showing saved tracks only.</Notice>}
      {actionError && <ErrorBox message={actionError} />}

      {!list.loading && !list.error && tracks.length === 0 && (
        <p>{term ? `No tracks found for "${term}".` : 'No tracks saved yet.'}</p>
      )}

      {tracks.length > 0 && (
        <div className="table-wrap">
          <table className="tracks-table">
            <thead><tr><th>Title</th><th>Artist</th><th>Genre</th><th>Length</th><th>Actions</th></tr></thead>
            <tbody>
              {tracks.map((t) => (
                <tr key={t.id}>
                  <td>{editing?.id === t.id ? (
                    <form id="edit" onSubmit={saveEdit}>
                      <input aria-label="Title" value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} required />
                    </form>
                  ) : t.title}</td>
                  <td>{t.artist_name || '–'}</td>
                  <td>{editing?.id === t.id ? (
                    <input aria-label="Genre" form="edit" value={editing.genre} onChange={(e) => setEditing({ ...editing, genre: e.target.value })} />
                  ) : t.genre || '–'}</td>
                  <td>{formatDuration(t.duration_sec)}</td>
                  <td className="actions">
                    {editing?.id === t.id ? (
                      <><button type="submit" form="edit">Save changes</button><button type="button" onClick={() => setEditing(null)}>Cancel</button></>
                    ) : (
                      <>
                        <button type="button" onClick={() => setPlaying(t)}>Play</button>
                        {user && (
                          <button type="button" aria-pressed={savedIds.has(t.id)} onClick={() => toggleSave(t)}>
                            {savedIds.has(t.id) ? 'Saved ✓' : 'Save'}
                          </button>
                        )}
                        {canChange(t) && <button type="button" onClick={() => setEditing({ id: t.id, title: t.title, genre: t.genre || '' })}>Edit</button>}
                        {canChange(t) && <button type="button" onClick={() => remove(t)}>Delete</button>}
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!term && total > PAGE && (
        <p className="pager">
          <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
          {' '}Page {page + 1} of {Math.ceil(total / PAGE)}{' '}
          <button type="button" disabled={(page + 1) * PAGE >= total} onClick={() => setPage(page + 1)}>Next</button>
        </p>
      )}

      {playing && <Player track={playing} onClose={() => setPlaying(null)} />}
    </>
  );
}
