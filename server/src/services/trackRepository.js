const { pool } = require('../db/pool');

/**
 * @returns {{inserted:number, updated:number, ids:number[]}}
 */
async function saveProcessedTracks(tracks, db = pool) {
  const client = await db.connect();
  const result = { inserted: 0, updated: 0, ids: [] };
  try {
    await client.query('BEGIN');
    const artistIds = new Map();
    const artists = [...new Map(tracks.map((t) => [`${t.artist.source}:${t.artist.external_id}`, t.artist])).entries()].sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0));
    for (const [key, a] of artists) {
      const r = await client.query(
        `INSERT INTO artists (name, source, external_id) VALUES ($1,$2,$3)
         ON CONFLICT (source, external_id) WHERE external_id IS NOT NULL
         DO UPDATE SET name = EXCLUDED.name WHERE artists.name IS DISTINCT FROM EXCLUDED.name
         RETURNING id`,
        [a.name, a.source, a.external_id]
      );
      artistIds.set(key, r.rows[0]?.id ?? (await client.query('SELECT id FROM artists WHERE source=$1 AND external_id=$2', [a.source, a.external_id])).rows[0].id);
    }
    const trackIds = new Map();
    const ordered = [...tracks].sort((x, y) => (`${x.source}:${x.external_id}` < `${y.source}:${y.external_id}` ? -1 : 1));
    for (const t of ordered) {
      const r = await client.query(
        `INSERT INTO tracks (source, external_id, title, artist_id, audio_url, cover_url, genre, duration_sec, is_valid)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         ON CONFLICT (source, external_id) WHERE external_id IS NOT NULL
         DO UPDATE SET title=EXCLUDED.title, artist_id=EXCLUDED.artist_id, audio_url=EXCLUDED.audio_url,
                       cover_url=EXCLUDED.cover_url, genre=EXCLUDED.genre, duration_sec=EXCLUDED.duration_sec,
                       is_valid=EXCLUDED.is_valid, updated_at=now()
         RETURNING id, (xmax = 0) AS inserted`,
        [t.source, t.external_id, t.title, artistIds.get(`${t.artist.source}:${t.artist.external_id}`), t.audio_url, t.cover_url, t.genre, t.duration_sec, t.is_valid]
      );
      trackIds.set(`${t.source}:${t.external_id}`, r.rows[0].id);
      r.rows[0].inserted ? result.inserted++ : result.updated++;
    }
    result.ids = tracks.map((t) => trackIds.get(`${t.source}:${t.external_id}`));
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { saveProcessedTracks };
