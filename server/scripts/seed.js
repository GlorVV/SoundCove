const bcrypt = require('bcryptjs');
const { pool } = require('../src/db/pool');

const ACCOUNT = { username: 'admin', email: 'admin@admin.com', password: '12345', role: 'admin' };

const SAMPLES = [
  { title: 'Sample Track 1', artist: 'Neon Harbor', genre: 'Electronic', duration: 215 },
  { title: 'Sample Track 2', artist: 'Lo-Fi Lantern', genre: 'Lofi', duration: 187 },
];

(async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const hash = await bcrypt.hash(ACCOUNT.password, 10);
    await client.query('DELETE FROM users WHERE email <> $1', [ACCOUNT.email]);
    const userId = (await client.query(
      `INSERT INTO users (username, email, password_hash, role) VALUES ($1,$2,$3,$4)
       ON CONFLICT (email) DO UPDATE SET username = EXCLUDED.username, password_hash = EXCLUDED.password_hash, role = EXCLUDED.role
       RETURNING id`,
      [ACCOUNT.username, ACCOUNT.email, hash, ACCOUNT.role]
    )).rows[0].id;


    const keepTracks = SAMPLES.map((_, i) => `seed-track-${i + 1}`);
    const keepArtists = SAMPLES.map((_, i) => `seed-artist-${i + 1}`);
    await client.query(`DELETE FROM tracks WHERE source = 'seed' AND external_id <> ALL($1::text[])`, [keepTracks]);
    await client.query(
      `DELETE FROM artists WHERE source = 'seed' AND external_id <> ALL($1::text[])
         AND NOT EXISTS (SELECT 1 FROM tracks WHERE tracks.artist_id = artists.id)`, [keepArtists]);

    const trackIds = [];
    for (let i = 0; i < SAMPLES.length; i++) {
      const t = SAMPLES[i];
      const artistId = (await client.query(
        `INSERT INTO artists (name, source, external_id) VALUES ($1,'seed',$2)
         ON CONFLICT (source, external_id) WHERE external_id IS NOT NULL DO UPDATE SET name = EXCLUDED.name RETURNING id`,
        [t.artist, `seed-artist-${i + 1}`]
      )).rows[0].id;
      const r = await client.query(
        `INSERT INTO tracks (source, external_id, title, artist_id, audio_url, cover_url, genre, duration_sec)
         VALUES ('seed',$1,$2,$3,$4,$5,$6,$7)
         ON CONFLICT (source, external_id) WHERE external_id IS NOT NULL
         DO UPDATE SET title = EXCLUDED.title, artist_id = EXCLUDED.artist_id, genre = EXCLUDED.genre, duration_sec = EXCLUDED.duration_sec
         RETURNING id`,
        [`seed-track-${i + 1}`, t.title, artistId, `https://example.com/audio/${i + 1}.mp3`, `https://example.com/cover/${i + 1}.jpg`, t.genre, t.duration]
      );
      trackIds.push(r.rows[0].id);
    }

    await client.query('DELETE FROM library_items WHERE user_id = $1', [userId]);
    for (const idx of [0]) {
      await client.query(`INSERT INTO library_items (user_id, track_id, type) VALUES ($1,$2,'saved') ON CONFLICT DO NOTHING`, [userId, trackIds[idx]]);
    }

    await client.query('DELETE FROM posts');
    const p1 = (await client.query(`INSERT INTO posts (user_id,title,body) VALUES ($1,$2,$3) RETURNING id`,
      [userId, 'Welcome to the Cove', 'This is the first test post. Share what you are listening to, ask for feedback on your tracks, or just say hello.'])).rows[0].id;
    await client.query(`INSERT INTO posts (user_id,title,body) VALUES ($1,$2,$3)`,
      [userId, 'Tips for writing chord progressions', 'Second test post: what helps you when you get stuck on a progression? Leave a comment below.']);
    await client.query(`INSERT INTO comments (post_id,user_id,body) VALUES ($1,$2,$3)`, [p1, userId, 'A first test comment, so you can see how replies look.']);

    await client.query('COMMIT');
    console.log('Seed complete');
  } catch (e) {
    await client.query('ROLLBACK');
    console.error('Seed failed:', e.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
})();
