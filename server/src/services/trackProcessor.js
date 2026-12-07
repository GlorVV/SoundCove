const MAX_TITLE = 300;
const MAX_NAME = 200;
const MAX_GENRE = 80;
const MAX_DURATION_SEC = 24 * 60 * 60;
const UNKNOWN_ARTIST = 'Unknown Artist';

const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'", '&nbsp;': ' ' };

function cleanText(value) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/&(amp|lt|gt|quot|apos|nbsp|#39);/g, (m) => ENTITIES[m])
    .replace(/&#(\d{1,6});/g, (_, n) => (Number(n) >= 32 && Number(n) <= 0x10ffff ? String.fromCodePoint(Number(n)) : ' '))
    .replace(/<\/?[A-Za-z][^>]*>/g, ' ') 
    .replace(/[\u0000-\u001f\u007f​-‍﻿]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const truncate = (s, max) => (s.length > max ? s.slice(0, max).trimEnd() : s);

function normalizeGenre(value) {
  const g = truncate(cleanText(value), MAX_GENRE);
  if (!g) return null;
  return g.toLowerCase().replace(/(^|[\s\-/&])(\p{L})/gu, (_, sep, ch) => sep + ch.toUpperCase());
}

function isHttpUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    const u = new URL(value.trim());
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function parseDuration(value) {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > MAX_DURATION_SEC) return null;
  return Math.round(n);
}

function pickCover(artwork) {
  if (!artwork || typeof artwork !== 'object') return null;
  for (const size of ['480x480', '1000x1000', '150x150']) {
    if (isHttpUrl(artwork[size])) return artwork[size].trim();
  }
  return null;
}

/**
 * @param {object} raw  
 * @param {{streamUrl:(id:string)=>string}} deps  
 * @returns {{ok:boolean, track:object|null, issues:string[]}}
 */
function processTrack(raw, { streamUrl }) {
  const issues = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, track: null, issues: ['not_an_object'] };
  }

  const id = typeof raw.id === 'string' || typeof raw.id === 'number' ? String(raw.id).trim() : '';
  if (!/^[A-Za-z0-9]{1,20}$/.test(id)) issues.push('invalid_id');

  const title = truncate(cleanText(raw.title), MAX_TITLE);
  if (!title) issues.push('missing_title');

  if (issues.length) return { ok: false, track: null, issues };

  const user = raw.user && typeof raw.user === 'object' ? raw.user : {};
  let artistName = truncate(cleanText(user.name), MAX_NAME);
  let artistId = typeof user.id === 'string' || typeof user.id === 'number' ? String(user.id).trim() : '';
  if (!artistName) {
    artistName = UNKNOWN_ARTIST;
    issues.push('missing_artist');
  }
  if (!/^[A-Za-z0-9]{1,20}$/.test(artistId)) {
    artistId = artistName === UNKNOWN_ARTIST ? 'unknown' : `name:${artistName.toLowerCase()}`.slice(0, 100);
    if (artistName !== UNKNOWN_ARTIST) issues.push('missing_artist_id');
  }

  let duration = parseDuration(raw.duration);
  if (duration === null) {
    issues.push(raw.duration === undefined || raw.duration === null ? 'missing_duration' : 'invalid_duration');
    duration = 0;
  }

  const cover = pickCover(raw.artwork);
  if (!cover) issues.push('missing_cover');

  const genre = normalizeGenre(raw.genre);
  if (!genre) issues.push('missing_genre');

  const streamable = raw.is_streamable !== false; 
  if (!streamable) issues.push('not_streamable');

  return {
    ok: true,
    issues,
    track: {
      source: 'audius',
      external_id: id,
      title,
      artist: { source: 'audius', external_id: artistId, name: artistName },
      audio_url: streamUrl(id),
      cover_url: cover,
      genre,
      duration_sec: duration,
      is_valid: streamable,
    },
  };
}

/**
 * @returns {{tracks:object[], rejected:{index:number, issues:string[]}[], stats:object}}
 */
function processTracks(rawList, deps) {
  const list = Array.isArray(rawList) ? rawList : [];
  const tracks = [];
  const rejected = [];
  const seen = new Set();
  let duplicates = 0;

  list.forEach((raw, index) => {
    const r = processTrack(raw, deps);
    if (!r.ok) return rejected.push({ index, issues: r.issues });
    if (seen.has(r.track.external_id)) return duplicates++;
    seen.add(r.track.external_id);
    tracks.push(r.track);
  });

  return {
    tracks,
    rejected,
    stats: {
      received: list.length,
      accepted: tracks.length,
      rejected: rejected.length,
      duplicates,
      markedInvalid: tracks.filter((t) => !t.is_valid).length,
    },
  };
}

module.exports = { processTrack, processTracks, cleanText, normalizeGenre, parseDuration };
