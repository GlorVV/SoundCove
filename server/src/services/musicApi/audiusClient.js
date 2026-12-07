const config = require('../../config');
const { MusicApiError } = require('./errors');
const { TtlCache } = require('./cache');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function createAudiusClient(opts = {}) {
  const baseUrl = (opts.baseUrl || config.audius.baseUrl).replace(/\/$/, '');
  const appName = opts.appName || config.audius.appName;
  const timeoutMs = opts.timeoutMs ?? config.audius.timeoutMs;
  const retries = opts.retries ?? 2; 
  const retryDelayMs = opts.retryDelayMs ?? 300;
  const fetchImpl = opts.fetch || fetch;
  const cache = opts.cache || new TtlCache({ ttlMs: opts.cacheTtlMs ?? config.audius.cacheTtlMs });

  async function attempt(url) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    const timeout = () => new MusicApiError('TIMEOUT', `Audius did not respond within ${timeoutMs} ms`, { retryable: true });
    try {
      let res;
      try {
        res = await fetchImpl(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
      } catch (err) {
        if (ctrl.signal.aborted) throw timeout();
        throw new MusicApiError('NETWORK', `Could not reach Audius: ${err.message}`, { retryable: true, cause: err });
      }

      if (res.status === 404) throw new MusicApiError('NOT_FOUND', 'Resource not found on Audius', { status: 404 });
      if (res.status === 429) throw new MusicApiError('RATE_LIMITED', 'Audius rate limit reached, try again later', { status: 429 });
      if (res.status >= 500) throw new MusicApiError('UPSTREAM_5XX', `Audius server error (${res.status})`, { status: res.status, retryable: true });
      if (!res.ok) throw new MusicApiError('UPSTREAM_4XX', `Audius rejected the request (${res.status})`, { status: res.status });

      let body;
      try {
        body = await res.json();
      } catch (err) {
        if (ctrl.signal.aborted) throw timeout(); 
        throw new MusicApiError('BAD_RESPONSE', 'Audius returned invalid JSON', { status: res.status, cause: err });
      }
      if (!body || typeof body !== 'object' || !('data' in body)) {
        throw new MusicApiError('BAD_RESPONSE', 'Audius response is missing the "data" field', { status: res.status });
      }
      return body.data;
    } finally {
      clearTimeout(timer);
    }
  }

  function get(path, params = {}) {
    const qs = new URLSearchParams({ app_name: appName });
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    qs.sort(); 
    const url = `${baseUrl}${path}?${qs}`;

    return cache.wrap(url, async () => {
      let lastErr;
      for (let i = 0; i <= retries; i++) {
        try {
          return await attempt(url);
        } catch (err) {
          lastErr = err;
          if (!err.retryable || i === retries) break;
          await sleep(retryDelayMs * 2 ** i); 
        }
      }
      throw lastErr;
    });
  }

  const clampInt = (v, min, max, def) => {
    const n = Number.parseInt(v, 10);
    return Number.isNaN(n) ? def : Math.min(max, Math.max(min, n));
  };
  const invalid = (msg) => new MusicApiError('INVALID_PARAMS', msg);

  return {
    async searchTracks({ query, limit = 20, offset = 0 } = {}) {
      const q = typeof query === 'string' ? query.trim() : '';
      if (!q) throw invalid('query must be a non-empty string');
      if (q.length > 100) throw invalid('query must be at most 100 characters');
      const data = await get('/tracks/search', {
        query: q,
        limit: clampInt(limit, 1, 50, 20),
        offset: clampInt(offset, 0, 10000, 0),
      });
      if (!Array.isArray(data)) throw new MusicApiError('BAD_RESPONSE', 'Expected an array of tracks');
      return data;
    },

    async getTrending({ genre, limit = 20, offset = 0 } = {}) {
      const data = await get('/tracks/trending', {
        genre,
        limit: clampInt(limit, 1, 50, 20),
        offset: clampInt(offset, 0, 10000, 0),
      });
      if (!Array.isArray(data)) throw new MusicApiError('BAD_RESPONSE', 'Expected an array of tracks');
      return data;
    },

    async getTrack(id) {
      const s = String(id ?? '').trim();
      if (!/^[A-Za-z0-9]{1,20}$/.test(s)) throw invalid('track id must be 1-20 letters/digits');
      const data = await get(`/tracks/${s}`);
      if (!data || Array.isArray(data) || typeof data !== 'object') throw new MusicApiError('BAD_RESPONSE', 'Expected a track object');
      return data;
    },

    streamUrl(id) {
      const s = String(id ?? '').trim();
      if (!/^[A-Za-z0-9]{1,20}$/.test(s)) throw invalid('track id must be 1-20 letters/digits');
      return `${baseUrl}/tracks/${s}/stream?app_name=${encodeURIComponent(appName)}`;
    },

    cache,
  };
}

module.exports = { createAudiusClient };
