const { processTracks } = require('./trackProcessor');
const { saveProcessedTracks } = require('./trackRepository');


async function ingest(fetchRaw, { streamUrl }) {
  const raw = await fetchRaw(); 
  const { tracks, rejected, stats } = processTracks(raw, { streamUrl });
  const saved = tracks.length ? await saveProcessedTracks(tracks) : { inserted: 0, updated: 0, ids: [] };
  return { ...saved, rejected, stats };
}

module.exports = { ingest };
