const { Pool } = require('pg');
const config = require('../config');

const pool = new Pool({ connectionString: config.databaseUrl, max: 10, connectionTimeoutMillis: 5000 });
pool.on('error', (err) => console.error('Unexpected PG pool error', err));

module.exports = { pool, query: (text, params) => pool.query(text, params) };
