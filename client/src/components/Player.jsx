import { useState } from 'react';

export default function Player({ track, onClose }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="player">
      <div className="player-title"><strong>{track.title}</strong> <span>– {track.artist_name || 'Unknown artist'}</span></div>
      <audio key={track.id} src={track.audio_url} controls autoPlay onError={() => setFailed(true)} onPlay={() => setFailed(false)} />
      <button type="button" onClick={onClose}>Close</button>
      {failed && <p className="error-text" role="alert">This track could not be played. The audio file may be missing.</p>}
    </div>
  );
}
