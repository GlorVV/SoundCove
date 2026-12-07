const router = require('express').Router();
const { query } = require('../db/pool');
const { validate, idSchema, z } = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { ok, created, noContent } = require('../utils/respond');
const { notFound } = require('../utils/errors');

const type = z.enum(['liked', 'saved', 'downloaded']);
router.use(requireAuth);

router.get('/', validate({ query: z.object({ type: type.optional() }) }), async (req, res) => {
  const { type: t } = req.valid.query;
  const { rows } = await query(
    `SELECT l.type, l.added_at, tr.id, tr.title, tr.genre, tr.duration_sec, tr.audio_url, tr.cover_url, a.name AS artist_name
     FROM library_items l JOIN tracks tr ON tr.id = l.track_id JOIN artists a ON a.id = tr.artist_id
     WHERE l.user_id = $1 AND ($2::text IS NULL OR l.type = $2) ORDER BY l.added_at DESC`,
    [req.user.id, t ?? null]
  );
  ok(res, rows);
});

router.post('/', validate({ body: z.object({ track_id: idSchema, type }) }), async (req, res) => {
  const { track_id, type: t } = req.valid.body;
  if (!(await query('SELECT 1 FROM tracks WHERE id = $1', [track_id])).rowCount) throw notFound('Track');
  const r = await query('INSERT INTO library_items (user_id, track_id, type) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [req.user.id, track_id, t]);
  r.rowCount ? created(res, { track_id, type: t }) : ok(res, { track_id, type: t });
});

router.delete('/:trackId', validate({ params: z.object({ trackId: idSchema }), query: z.object({ type }) }), async (req, res) => {
  const { rowCount } = await query('DELETE FROM library_items WHERE user_id = $1 AND track_id = $2 AND type = $3', [req.user.id, req.valid.params.trackId, req.valid.query.type]);
  if (!rowCount) throw notFound('Library item');
  noContent(res);
});

module.exports = router;
