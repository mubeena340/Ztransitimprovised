import { cache } from '../utils/cache.js';

/**
 * Open-Meteo Live Weather API (100% Free, Keyless)
 * Provides live weather & transit delay advisories for any Indian city.
 */
export async function fetchCityWeather(city) {
  const [lat, lon] = city.center;
  const cacheKey = `weather:${city.id}`;
  const cached = cache.get(cacheKey);
  if (cached) return { ...cached, apiMeta: { ...cached.apiMeta, cached: true } };

  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,precipitation,rain,weather_code,wind_speed_10m&timezone=Asia%2FKolkata`;
  const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`Open-Meteo HTTP ${response.status}`);

  const raw = await response.json();
  const cur = raw.current || {};
  const rainMm = Number(cur.rain || cur.precipitation || 0);
  const tempC = cur.temperature_2m ?? null;
  const windKmh = cur.wind_speed_10m ?? null;

  let advisory = 'Clear conditions — normal bus, metro, and rail operations expected.';
  let severity = 'normal';
  if (rainMm >= 5) {
    advisory = 'Heavy rain alert — prefer Metro/Suburban Rail; expect 15–25 min bus/cab road delays.';
    severity = 'high';
  } else if (rainMm > 0.2) {
    advisory = 'Light rain — minor road traffic slowdown possible; Metro/Rail unaffected.';
    severity = 'moderate';
  }

  const result = {
    city: city.name,
    tempC,
    rainMm,
    windKmh,
    advisory,
    severity,
    updatedAt: cur.time || new Date().toISOString(),
    apiMeta: {
      provider: 'Open-Meteo Weather API',
      endpoint: url,
      auth: 'None (Keyless Open API)',
      cached: false,
      rawSample: cur
    }
  };

  cache.set(cacheKey, result, 10 * 60 * 1000);
  return result;
}
