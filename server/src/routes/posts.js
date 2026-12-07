const router = require('express').Router();
const { query } = require('../db/pool');
const { validate, idSchema, z } = require('../middleware/validate');
const { requireAuth, assertCanModify } = require('../middleware/auth');
const { ok, created, noContent } = require('../utils/respond');
const { notFound } = require('../utils/errors');

const POST_SELECT = `SELECT p.id, p.title, p.body, p.created_at, p.user_id, u.username AS author,
  (SELECT COUNT(*)::int FROM comments c WHERE c.post_id = p.id) AS comment_count
  FROM posts p JOIN users u ON u.id = p.user_id`;
const params = z.object({ id: idSchema });
const postBody = z.object({ title: z.string().trim().min(1).max(200), body: z.string().trim().min(1).max(10000) });

router.get('/', validate({ query: z.object({
  q: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
}) }), async (req, res) => {
  const { q, limit, offset } = req.valid.query;
  const like = q ? `%${q.replace(/[%_\\]/g, '\\$&')}%` : null;
  const total = (await query('SELECT COUNT(*)::int n FROM posts p WHERE ($1::text IS NULL OR p.title ILIKE $1 OR p.body ILIKE $1)', [like])).rows[0].n;
  const { rows } = await query(`${POST_SELECT} WHERE ($1::text IS NULL OR p.title ILIKE $1 OR p.body ILIKE $1) ORDER BY p.created_at DESC, p.id DESC LIMIT $2 OFFSET $3`, [like, limit, offset]);
  ok(res, rows, { meta: { total, limit, offset } });
});

router.get('/:id', validate({ params }), async (req, res) => {
  const post = (await query(`${POST_SELECT} WHERE p.id = $1`, [req.valid.params.id])).rows[0];
  if (!post) throw notFound('Post');
  const comments = (await query(
    `SELECT c.id, c.body, c.created_at, c.user_id, u.username AS author FROM comments c JOIN users u ON u.id = c.user_id WHERE c.post_id = $1 ORDER BY c.created_at, c.id`,
    [post.id]
  )).rows;
  ok(res, { ...post, comments });
});

router.post('/', requireAuth, validate({ body: postBody }), async (req, res) => {
  const { rows } = await query('INSERT INTO posts (user_id, title, body) VALUES ($1,$2,$3) RETURNING id', [req.user.id, req.valid.body.title, req.valid.body.body]);
  created(res, (await query(`${POST_SELECT} WHERE p.id = $1`, [rows[0].id])).rows[0]);
});

router.put('/:id', requireAuth, validate({ params, body: postBody.partial().refine((b) => Object.keys(b).length > 0, 'Send at least one field to change') }), async (req, res) => {
  const { id } = req.valid.params;
  const cur = (await query('SELECT user_id FROM posts WHERE id = $1', [id])).rows[0];
  if (!cur) throw notFound('Post');
  assertCanModify(req.user, cur.user_id);
  const b = req.valid.body;
  const keys = Object.keys(b);
  await query(`UPDATE posts SET ${keys.map((k, i) => `${k} = $${i + 2}`).join(', ')} WHERE id = $1`, [id, ...keys.map((k) => b[k])]);
  ok(res, (await query(`${POST_SELECT} WHERE p.id = $1`, [id])).rows[0]);
});

router.delete('/:id', requireAuth, validate({ params }), async (req, res) => {
  const { id } = req.valid.params;
  const cur = (await query('SELECT user_id FROM posts WHERE id = $1', [id])).rows[0];
  if (!cur) throw notFound('Post');
  assertCanModify(req.user, cur.user_id);
  await query('DELETE FROM posts WHERE id = $1', [id]);
  noContent(res);
});

router.post('/:id/comments', requireAuth, validate({ params, body: z.object({ body: z.string().trim().min(1).max(2000) }) }), async (req, res) => {
  const { id } = req.valid.params;
  if (!(await query('SELECT 1 FROM posts WHERE id = $1', [id])).rowCount) throw notFound('Post');
  const { rows } = await query('INSERT INTO comments (post_id, user_id, body) VALUES ($1,$2,$3) RETURNING id, body, created_at, user_id', [id, req.user.id, req.valid.body.body]);
  created(res, rows[0]);
});

router.delete('/:id/comments/:commentId', requireAuth, validate({ params: z.object({ id: idSchema, commentId: idSchema }) }), async (req, res) => {
  const { id, commentId } = req.valid.params;
  const cur = (await query('SELECT user_id FROM comments WHERE id = $1 AND post_id = $2', [commentId, id])).rows[0];
  if (!cur) throw notFound('Comment');
  assertCanModify(req.user, cur.user_id);
  await query('DELETE FROM comments WHERE id = $1', [commentId]);
  noContent(res);
});

module.exports = router;
