const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const { query } = require('../db/pool');
const { validate, idSchema, z } = require('../middleware/validate');
const { requireAuth, assertCanModify } = require('../middleware/auth');
const { audioUpload, uploadDir } = require('../middleware/upload');
const { ok, created, noContent } = require('../utils/respond');
const { notFound, badRequest, forbidden } = require('../utils/errors');
const { ingest } = require('../services/trackIngest');
const { MusicApiError } = require('../services/musicApi/errors');
const { normalizeGenre, cleanText } = require('../services/trackProcessor');

const escapeLike = (s) => s.replace(/[%_\\]/g, '\\$&');

const TRACK_SELECT = `SELECT t.id, t.title, t.genre, t.duration_sec, t.audio_url, t.cover_url, t.source, t.is_valid,
  t.uploaded_by, t.created_at, a.id AS artist_id, a.name AS artist_name
  FROM tracks t JOIN artists a ON a.id = t.artist_id`;

const params = z.object({ id: idSchema });
const paging = {
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
};

module.exports = function tracksRouter({ musicClient }) {
  const router = express.Router();

  router.get('/', validate({ query: z.object({ q: z.string().trim().max(100).optional(), genre: z.string().trim().max(80).optional(), ...paging }) }), async (req, res) => {
    const { q, genre, limit, offset } = req.valid.query;
    const where = ['t.is_valid = true'];
    const args = [];
    if (q) { args.push(`%${escapeLike(q)}%`); where.push(`(t.title ILIKE $${args.length} OR a.name ILIKE $${args.length})`); }
    if (genre) { args.push(escapeLike(genre)); where.push(`t.genre ILIKE $${args.length}`); } 
    const w = where.join(' AND ');
    const total = (await query(`SELECT COUNT(*)::int n FROM tracks t JOIN artists a ON a.id = t.artist_id WHERE ${w}`, args)).rows[0].n;
    const { rows } = await query(`${TRACK_SELECT} WHERE ${w} ORDER BY t.created_at DESC, t.id DESC LIMIT $${args.length + 1} OFFSET $${args.length + 2}`, [...args, limit, offset]);
    ok(res, rows, { meta: { total, limit, offset } });
  });

  router.get('/search', validate({ query: z.object({ q: z.string({ error: 'q is required' }).trim().min(1, 'q is required').max(100), limit: paging.limit }) }), async (req, res) => {
    const { q, limit } = req.valid.query;
    let ids;
    let meta = { source: 'audius' };
    try {
      const r = await ingest(() => musicClient.searchTracks({ query: q, limit }), { streamUrl: (id) => musicClient.streamUrl(id) });
      ids = r.ids;
      meta = { source: 'audius', ...r.stats };
    } catch (err) {
      if (!(err instanceof MusicApiError) || err.code === 'INVALID_PARAMS') throw err; 
      meta = { source: 'database', warning: `Music API unavailable (${err.code}); showing saved tracks only` };
    }
    const { rows } = ids
      ? await query(`${TRACK_SELECT} WHERE t.id = ANY($1::int[]) AND t.is_valid = true ORDER BY array_position($1::int[], t.id)`, [ids])
      : await query(`${TRACK_SELECT} WHERE t.is_valid = true AND (t.title ILIKE $1 OR a.name ILIKE $1) ORDER BY t.id DESC LIMIT $2`, [`%${q.replace(/[%_\\]/g, '\\$&')}%`, limit]);
    ok(res, rows, { meta });
  });

  router.get('/:id', validate({ params }), async (req, res) => {
    const { rows } = await query(`${TRACK_SELECT} WHERE t.id = $1`, [req.valid.params.id]);
    if (!rows[0]) throw notFound('Track');
    ok(res, rows[0]);
  });

  const uploadBody = z.object({ title: z.string().trim().min(1).max(300), genre: z.string().trim().max(80).optional(), duration_sec: z.coerce.number().int().min(0).max(86400).default(0) });
  router.post('/', requireAuth, audioUpload.single('file'), async (req, res) => {
    try {
      if (!req.file) throw badRequest('Audio file is required (form field "file")');
      const parsed = uploadBody.parse(req.body ?? {});
      const title = cleanText(parsed.title).slice(0, 300);
      if (!title) throw badRequest('Title is empty after cleaning');
      const genre = normalizeGenre(parsed.genre);
      const duration_sec = parsed.duration_sec;
      const me = (await query('SELECT username FROM users WHERE id = $1', [req.user.id])).rows[0];
      if (!me) throw forbidden('User no longer exists');
      const artist = (await query(
        `INSERT INTO artists (name, source, external_id) VALUES ($1,'upload',$2)
         ON CONFLICT (source, external_id) WHERE external_id IS NOT NULL DO UPDATE SET name = EXCLUDED.name RETURNING id`,
        [me.username, String(req.user.id)]
      )).rows[0];
      const t = (await query(
        `INSERT INTO tracks (source, title, artist_id, uploaded_by, audio_url, genre, duration_sec)
         VALUES ('upload',$1,$2,$3,$4,$5,$6) RETURNING id`,
        [title, artist.id, req.user.id, `/uploads/${req.file.filename}`, genre, duration_sec]
      )).rows[0];
      created(res, (await query(`${TRACK_SELECT} WHERE t.id = $1`, [t.id])).rows[0]);
    } catch (err) {
      if (req.file) await fs.promises.rm(req.file.path, { force: true }); 
      throw err;
    }
  });

  router.put('/:id', requireAuth, validate({
    params,
    body: z.object({ title: z.string().trim().min(1).max(300), genre: z.string().trim().max(80).nullable() }).partial().refine((b) => Object.keys(b).length > 0, 'Send at least one field to change'),
  }), async (req, res) => {
    const { id } = req.valid.params;
    const cur = (await query('SELECT uploaded_by, source FROM tracks WHERE id = $1', [id])).rows[0];
    if (!cur) throw notFound('Track');
    if (cur.source !== 'upload') throw forbidden('Tracks imported from the music API cannot be edited');
    assertCanModify(req.user, cur.uploaded_by);
    const b = { ...req.valid.body };
    if ('title' in b) { b.title = cleanText(b.title).slice(0, 300); if (!b.title) throw badRequest('Title is empty after cleaning'); }
    if ('genre' in b) b.genre = normalizeGenre(b.genre);
    const keys = Object.keys(b);
    await query(`UPDATE tracks SET ${keys.map((k, i) => `${k} = $${i + 2}`).join(', ')}, updated_at = now() WHERE id = $1`, [id, ...keys.map((k) => b[k])]);
    ok(res, (await query(`${TRACK_SELECT} WHERE t.id = $1`, [id])).rows[0]);
  });

  router.delete('/:id', requireAuth, validate({ params }), async (req, res) => {
    const { id } = req.valid.params;
    const cur = (await query('SELECT uploaded_by, source, audio_url FROM tracks WHERE id = $1', [id])).rows[0];
    if (!cur) throw notFound('Track');
    if (cur.source === 'upload') assertCanModify(req.user, cur.uploaded_by);
    else if (req.user.role !== 'admin') throw forbidden('Only an admin can remove imported tracks');
    await query('DELETE FROM tracks WHERE id = $1', [id]);
    if (cur.source === 'upload') await fs.promises.rm(path.join(uploadDir, path.basename(cur.audio_url)), { force: true });
    noContent(res);
  });

  return router;
};
