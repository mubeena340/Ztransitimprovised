import { cache } from '../utils/cache.js';

const OPENSKY_INDIA_URL =
  'https://opensky-network.org/api/states/all?lamin=6.5&lomin=68.0&lamax=35.5&lomax=97.5';

/**
 * Fetches live ADS-B aircraft positions over India from OpenSky Network (100% Free, Keyless).
 */
export async function fetchLiveIndiaFlights(limit = 40) {
  const cacheKey = `opensky:india:${limit}`;
  const cached = cache.get(cacheKey);
  if (cached) return { ...cached, apiMeta: { ...cached.apiMeta, cached: true } };

  const response = await fetch(OPENSKY_INDIA_URL, {
    headers: { 'User-Agent': 'ZTransit-Unified/1.0' },
    signal: AbortSignal.timeout(15000)
  });

  if (!response.ok) {
    throw new Error(`OpenSky HTTP ${response.status} (credit/rate limit)`);
  }

  const raw = await response.json();
  const states = raw.states || [];

  const flights = states
    .filter((s) => Number.isFinite(s[6]) && Number.isFinite(s[5]) && !s[8]) // airborne with valid lat/lon
    .slice(0, limit)
    .map((s) => ({
      icao24: s[0],
      callsign: (s[1] || 'N/A').trim() || s[0],
      originCountry: s[2] || 'India',
      lon: s[5],
      lat: s[6],
      altitudeMeters: s[7] ? Math.round(s[7]) : null,
      velocityKmh: s[9] ? Math.round(s[9] * 3.6) : null,
      heading: s[10] ? Math.round(s[10]) : 0
    }));

  const result = {
    totalAirborneOverIndia: states.length,
    count: flights.length,
    flights,
    updatedAt: raw.time ? new Date(raw.time * 1000).toISOString() : new Date().toISOString(),
    apiMeta: {
      provider: 'OpenSky Network REST API',
      endpoint: OPENSKY_INDIA_URL,
      auth: 'None (Anonymous Free Tier)',
      cached: false,
      totalStatesReturned: states.length,
      rawSample: flights.slice(0, 3)
    }
  };

  cache.set(cacheKey, result, 25 * 1000);
  return result;
}
