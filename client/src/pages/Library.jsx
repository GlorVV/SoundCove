import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, errorMessage } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useAsync, useTitle } from '../hooks.js';
import { formatDuration } from '../format.js';
import { ErrorBox, Loading } from '../components/Status.jsx';
import Player from '../components/Player.jsx';

export default function Library() {
  useTitle('Library');
  const { user, loading: authLoading } = useAuth();
  const [playing, setPlaying] = useState(null);
  const [actionError, setActionError] = useState('');
  const list = useAsync((signal) => api.library(signal), [user?.id], { enabled: Boolean(user) });

  if (authLoading) return <Loading />;
  if (!user) return <><h1>Library</h1><p><Link to="/account">Log in</Link> to see your saved tracks.</p></>;

  async function remove(t) {
    setActionError('');
    try { await api.unsaveTrack(t.id); if (playing?.id === t.id) setPlaying(null); list.reload(); }
    catch (err) { setActionError(errorMessage(err)); }
  }

  const tracks = list.data || [];
  return (
    <>
      <h1>Library</h1>
      <p className="lead">Tracks saved by <strong>{user.username}</strong>. Save more from the <Link to="/">Tracks</Link> page.</p>
      {list.loading && <Loading />}
      {list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {actionError && <ErrorBox message={actionError} />}
      {!list.loading && !list.error && tracks.length === 0 && <p>Nothing saved yet. Press “Save” next to a track.</p>}
      {tracks.length > 0 && (
        <div className="table-wrap">
          <table className="tracks-table">
            <thead><tr><th>Title</th><th>Artist</th><th>Genre</th><th>Length</th><th>Actions</th></tr></thead>
            <tbody>
              {tracks.map((t) => (
                <tr key={t.id}>
                  <td>{t.title}</td><td>{t.artist_name || '–'}</td><td>{t.genre || '–'}</td><td>{formatDuration(t.duration_sec)}</td>
                  <td className="actions">
                    <button type="button" onClick={() => setPlaying(t)}>Play</button>
                    <button type="button" onClick={() => remove(t)}>Remove</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {playing && <Player track={playing} onClose={() => setPlaying(null)} />}
    </>
  );
}
