export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const TOKEN_KEY = 'soundcove.token';

let memoryToken = null;
export function getToken() {
  try { return localStorage.getItem(TOKEN_KEY) ?? memoryToken; } catch { return memoryToken; }
}
export function setToken(token) {
  memoryToken = token;
  try { token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ }
}

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

export function errorMessage(err) {
  if (err instanceof ApiError) {
    if (err.code === 'VALIDATION_ERROR' && err.details?.length) {
      return err.details.map((d) => `${d.field}: ${d.message}`).join('. ');
    }
    return err.message;
  }
  return 'Could not reach the server. Check your connection and try again.';
}

export async function request(method, path, { body, form, query, signal } = {}) {
  const headers = { Accept: 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let payload;
  if (form) payload = form; 
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }

  let url = `/api${path}`;
  if (query) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    if ([...qs].length) url += `?${qs}`;
  }

  let res;
  try {
    res = await fetch(url, { method, headers, body: payload, signal });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError(0, 'NETWORK', 'Could not reach the server. Check your connection and try again.');
  }

  if (res.status === 204) return { data: null, meta: undefined };

  let json = null;
  try { json = await res.json(); } catch { /* non-JSON body */ }

  if (!json && [502, 503, 504].includes(res.status)) { // proxy/gateway answered because the backend is down
    throw new ApiError(res.status, 'NETWORK', 'Could not reach the server. Check your connection and try again.');
  }
  if (!res.ok || !json || json.success === false) {
    const e = json?.error;
    if (res.status === 401 && token) onUnauthorized();
    throw new ApiError(res.status, e?.code || 'ERROR', e?.message || `Request failed (${res.status})`, e?.details);
  }
  return { data: json.data, meta: json.meta };
}

export const api = {
  health: (signal) => request('GET', '/health', { signal }),
  login: (b) => request('POST', '/auth/login', { body: b }),
  me: () => request('GET', '/auth/me'),

  listTracks: (query, signal) => request('GET', '/tracks', { query, signal }),
  searchTracks: (q, signal) => request('GET', '/tracks/search', { query: { q, limit: 25 }, signal }),
  uploadTrack: (form) => request('POST', '/tracks', { form }),
  updateTrack: (id, b) => request('PUT', `/tracks/${id}`, { body: b }),
  deleteTrack: (id) => request('DELETE', `/tracks/${id}`),

  library: (signal) => request('GET', '/library', { query: { type: 'saved' }, signal }),
  saveTrack: (track_id) => request('POST', '/library', { body: { track_id, type: 'saved' } }),
  unsaveTrack: (track_id) => request('DELETE', `/library/${track_id}`, { query: { type: 'saved' } }),

  posts: (signal) => request('GET', '/posts', { query: { limit: 50 }, signal }),
  post: (id, signal) => request('GET', `/posts/${id}`, { signal }),
  createPost: (b) => request('POST', '/posts', { body: b }),
  deletePost: (id) => request('DELETE', `/posts/${id}`),
  addComment: (id, body) => request('POST', `/posts/${id}/comments`, { body: { body } }),
  deleteComment: (id, cid) => request('DELETE', `/posts/${id}/comments/${cid}`),
};
