const express = require('express');
const cors = require('cors');
const { pool } = require('./db/pool');
const { createAudiusClient } = require('./services/musicApi/audiusClient');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const { uploadDir } = require('./middleware/upload');
const { ok } = require('./utils/respond');

/** Builds the Express app. `musicClient` can be replaced in tests. */
function createApp({ musicClient = createAudiusClient() } = {}) {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '100kb' }));
  app.use('/uploads', express.static(uploadDir, { fallthrough: true, index: false }));

  app.get('/api/health', async (_req, res) => {
    await pool.query('SELECT 1');
    ok(res, { status: 'ok' });
  });
  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/tracks', require('./routes/tracks')({ musicClient }));
  app.use('/api/library', require('./routes/library'));
  app.use('/api/posts', require('./routes/posts'));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
