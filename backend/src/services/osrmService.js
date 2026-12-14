import { cache } from '../utils/cache.js';

const OSRM_BASE = 'https://router.project-osrm.org/route/v1/driving';

export async function calculateOsrmRoute(origin, destination) {
  const coords = `${origin.lon},${origin.lat};${destination.lon},${destination.lat}`;
  const cacheKey = `osrm:${origin.lat.toFixed(4)},${origin.lon.toFixed(4)}->${destination.lat.toFixed(4)},${destination.lon.toFixed(4)}`;
  const cached = cache.get(cacheKey);
  if (cached) {
    return { ...cached, apiMeta: { ...cached.apiMeta, cached: true } };
  }

  const requestUrl = `${OSRM_BASE}/${coords}?overview=full&geometries=geojson&steps=true`;
  const response = await fetch(requestUrl, {
    headers: { 'User-Agent': 'BharatMove-India/1.0' },
    signal: AbortSignal.timeout(12000)
  });

  if (!response.ok) throw new Error(`OSRM HTTP ${response.status}`);
  const raw = await response.json();
  const route = raw.routes?.[0];
  if (!route) throw new Error('No road route found between these points');

  const polyline = (route.geometry?.coordinates || []).map(([lon, lat]) => [lat, lon]);
  const rawSteps = route.legs?.[0]?.steps || [];

  const segments = rawSteps
    .map((s) => {
      const segCoords = (s.geometry?.coordinates || []).map(([lon, lat]) => [lat, lon]);
      const dist = s.distance || 0;
      const dur = s.duration || 0;
      const speedKmh = dur > 0 ? Math.round((dist / dur) * 3.6) : 30;
      let level = 'smooth';
      if (speedKmh < 16) level = 'heavy';
      else if (speedKmh < 28) level = 'moderate';

      return {
        road: s.name || s.ref || 'Arterial Road',
        distanceMeters: Math.round(dist),
        durationSeconds: Math.round(dur),
        speedKmh,
        level,
        polyline: segCoords
      };
    })
    .filter((seg) => seg.polyline.length > 1);

  const steps = rawSteps
    .filter((s) => (s.name && s.name.trim()) || (s.ref && s.ref.trim()) || s.distance >= 300)
    .slice(0, 12)
    .map((s) => ({
      instruction: s.maneuver?.type ? `${s.maneuver.type} ${s.maneuver.modifier || ''}`.trim() : 'Continue',
      road: s.name?.trim() || s.ref?.trim() || 'Highway / Arterial Connector',
      distanceMeters: Math.round(s.distance),
      durationSeconds: Math.round(s.duration)
    }));

  const result = {
    distanceMeters: Math.round(route.distance),
    distanceKm: Number((route.distance / 1000).toFixed(2)),
    durationSeconds: Math.round(route.duration),
    durationMinutes: Math.max(3, Math.round(route.duration / 60)),
    polyline,
    segments,
    steps,
    apiMeta: {
      provider: 'OSRM (Open Source Routing Machine)',
      endpoint: requestUrl,
      auth: 'None (Public Open Data)',
      cached: false,
      rawSummary: {
        code: raw.code,
        distanceMeters: route.distance,
        durationSeconds: route.duration,
        segmentCount: segments.length
      }
    }
  };

  cache.set(cacheKey, result, 10 * 60 * 1000);
  return result;
}
