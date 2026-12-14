import { cache } from '../utils/cache.js';

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';

export async function geocodePlace(query, city) {
  const clean = (query || '').trim();
  if (!clean) return { places: [], apiMeta: null };

  const cacheKey = `geo:${city.id}:${clean.toLowerCase()}`;
  const cached = cache.get(cacheKey);
  if (cached) {
    return { ...cached, apiMeta: { ...cached.apiMeta, cached: true } };
  }

  const [south, west, north, east] = city.bbox;
  const candidates = [
    `${clean}, ${city.name}, India`,
    `${clean}, ${city.state}, India`,
    `${clean}, India`
  ];

  let raw = [];
  let usedUrl = '';

  for (const qCandidate of candidates) {
    const params = new URLSearchParams({
      q: qCandidate,
      format: 'jsonv2',
      addressdetails: '1',
      limit: '5',
      countrycodes: 'in',
      viewbox: `${west},${north},${east},${south}`
    });
    const requestUrl = `${NOMINATIM_URL}?${params.toString()}`;
    const response = await fetch(requestUrl, {
      headers: { 'User-Agent': 'BharatMove-India/1.0 (Multimodal Transit)' },
      signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) throw new Error(`Nominatim HTTP ${response.status}`);
    const json = await response.json();
    if (json.length > 0) {
      raw = json;
      usedUrl = requestUrl;
      break;
    }
  }

  const places = raw.map((item) => ({
    placeId: item.place_id,
    displayName: item.display_name,
    lat: parseFloat(item.lat),
    lon: parseFloat(item.lon),
    type: item.type
  }));

  const result = {
    places,
    apiMeta: {
      provider: 'OpenStreetMap Nominatim API',
      endpoint: usedUrl,
      auth: 'None (Public Open Data)',
      cached: false,
      rawSample: raw.slice(0, 2)
    }
  };
  cache.set(cacheKey, result, 15 * 60 * 1000);
  return result;
}

/**
 * Reverse-geocode GPS coordinates to a friendly neighborhood/area name.
 */
export async function reverseGeocode(lat, lon) {
  const cacheKey = `rev:${Number(lat).toFixed(4)},${Number(lon).toFixed(4)}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const url = `https://nominatim.openstreetmap.org/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&format=jsonv2&addressdetails=1`;
  const response = await fetch(url, {
    headers: { 'User-Agent': 'BharatMove-India/1.0 (Multimodal Transit)' },
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error(`Nominatim reverse HTTP ${response.status}`);
  const raw = await response.json();
  const a = raw.address || {};
  const area =
    a.suburb ||
    a.neighbourhood ||
    a.city_district ||
    a.town ||
    a.village ||
    a.road ||
    raw.name ||
    'Current Location';
  const cityPart = a.city || a.state_district || '';
  const friendlyName = cityPart && !area.includes(cityPart) ? `${area}, ${cityPart}` : area;

  const result = { friendlyName, displayName: raw.display_name || friendlyName };
  cache.set(cacheKey, result, 15 * 60 * 1000);
  return result;
}
