const { ZodError } = require('zod');
const multer = require('multer');
const { AppError } = require('../utils/errors');
const { MusicApiError } = require('../services/musicApi/errors');
const { fail } = require('../utils/respond');

const MUSIC_API_STATUS = {
  INVALID_PARAMS: 400,
  NOT_FOUND: 404,
  RATE_LIMITED: 429,
  TIMEOUT: 504,
  NETWORK: 502,
  UPSTREAM_5XX: 502,
  UPSTREAM_4XX: 502,
  BAD_RESPONSE: 502,
};

function notFoundHandler(req, res) {
  fail(res, 404, 'NOT_FOUND', `No route for ${req.method} ${req.path}`);
}

function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) return fail(res, err.status, err.code, err.message, err.details);

  if (err instanceof ZodError) {
    const details = err.issues.map((i) => ({ field: i.path.join('.') || '(root)', message: i.message }));
    return fail(res, 400, 'VALIDATION_ERROR', 'Invalid input', details);
  }

  if (err instanceof MusicApiError) {
    const status = MUSIC_API_STATUS[err.code] || 502;
    return fail(res, status, `MUSIC_API_${err.code}`, err.message);
  }

  if (err instanceof multer.MulterError) {
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    return fail(res, status, `UPLOAD_${err.code}`, err.message);
  }

  if (err.type === 'entity.parse.failed') return fail(res, 400, 'INVALID_JSON', 'Request body is not valid JSON');
  if (err.type === 'entity.too.large') return fail(res, 413, 'PAYLOAD_TOO_LARGE', 'Request body is too large');

  if (err.code === '23505') return fail(res, 409, 'CONFLICT', 'This record already exists');
  if (err.code === '23503') return fail(res, 409, 'CONFLICT', 'Referenced record does not exist or is still in use');
  if (err.code === '22P02' || err.code === '23514') return fail(res, 400, 'BAD_REQUEST', 'Invalid value');

  console.error('Unhandled error:', err);
  return fail(res, 500, 'INTERNAL_ERROR', 'Something went wrong on our side');
}

module.exports = { errorHandler, notFoundHandler };
