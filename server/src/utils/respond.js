function ok(res, data, { status = 200, meta } = {}) {
  const body = { success: true, data, error: null };
  if (meta) body.meta = meta;
  return res.status(status).json(body);
}
const created = (res, data) => ok(res, data, { status: 201 });
const noContent = (res) => res.status(204).end();

function fail(res, status, code, message, details) {
  const error = { code, message };
  if (details !== undefined) error.details = details;
  return res.status(status).json({ success: false, data: null, error });
}

module.exports = { ok, created, noContent, fail };
