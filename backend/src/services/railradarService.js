import { cache } from '../utils/cache.js';

const RAILRADAR_BASE = 'https://api.railradar.in/v1';

function getApiKey() {
  return (process.env.RAILRADAR_API_KEY || '').trim();
}

async function railRadarGet(path, cacheKey, ttlMs) {
  const apiKey = getApiKey();
  if (!apiKey) {
    return {
      configured: false,
      message: 'RAILRADAR_API_KEY is not configured in backend/.env.',
      apiMeta: {
        provider: 'RailRadar Indian Railways API',
        endpoint: `${RAILRADAR_BASE}${path}`,
        status: 'Not Configured',
        cacheHit: false,
        timestamp: new Date().toISOString()
      }
    };
  }

  const cached = cache.get(cacheKey);
  if (cached) {
    return {
      ...cached,
      apiMeta: {
        ...cached.apiMeta,
        cacheHit: true,
        timestamp: new Date().toISOString()
      }
    };
  }

  const url = `${RAILRADAR_BASE}${path}`;
  try {
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json'
      }
    });

    if (res.status === 429) {
      return {
        configured: true,
        rateLimited: true,
        message: 'RailRadar API rate/monthly quota reached (HTTP 429). Falling back to local timetable data.',
        apiMeta: {
          provider: 'RailRadar Indian Railways API',
          endpoint: url,
          status: 'Rate Limited (429)',
          cacheHit: false,
          timestamp: new Date().toISOString()
        }
      };
    }

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      return {
        configured: true,
        error: `RailRadar returned HTTP ${res.status}`,
        details: text.slice(0, 200),
        apiMeta: {
          provider: 'RailRadar Indian Railways API',
          endpoint: url,
          status: `Error ${res.status}`,
          cacheHit: false,
          timestamp: new Date().toISOString()
        }
      };
    }

    const json = await res.json();
    const payload = {
      configured: true,
      success: json?.success !== false,
      data: json?.data || json,
      apiMeta: {
        provider: 'RailRadar Indian Railways API',
        endpoint: url,
        status: '200 OK',
        cacheHit: false,
        timestamp: new Date().toISOString()
      }
    };

    cache.set(cacheKey, payload, ttlMs);
    return payload;
  } catch (err) {
    return {
      configured: true,
      error: `RailRadar request failed: ${err.message}`,
      apiMeta: {
        provider: 'RailRadar Indian Railways API',
        endpoint: url,
        status: 'Network Error',
        cacheHit: false,
        timestamp: new Date().toISOString()
      }
    };
  }
}

/**
 * Fetch live train running status with 3-minute cache to protect free-tier quota.
 */
export async function fetchLiveTrainStatus(trainNumber) {
  const cleanTrain = String(trainNumber || '').replace(/[^0-9]/g, '');
  if (!cleanTrain) {
    return {
      configured: Boolean(getApiKey()),
      error: 'Please enter a valid 5-digit Indian Railways train number (e.g. 12622).'
    };
  }
  return railRadarGet(
    `/trains/${encodeURIComponent(cleanTrain)}/live`,
    `railradar:live:${cleanTrain}`,
    3 * 60 * 1000
  );
}

/**
 * Fetch trains between two station codes via RailRadar with 30-minute cache.
 */
export async function fetchRailRadarBetween(fromCode, toCode) {
  const from = String(fromCode || '').trim().toUpperCase();
  const to = String(toCode || '').trim().toUpperCase();
  if (!from || !to) return { configured: Boolean(getApiKey()), error: 'Station codes required.' };
  return railRadarGet(
    `/trains/between/${encodeURIComponent(from)}/${encodeURIComponent(to)}`,
    `railradar:between:${from}:${to}`,
    30 * 60 * 1000
  );
}

/**
 * Fetch class-wise train fares via RailRadar with 60-minute cache.
 */
export async function fetchRailRadarFare(trainNumber) {
  const cleanTrain = String(trainNumber || '').replace(/[^0-9]/g, '');
  if (!cleanTrain) return { configured: Boolean(getApiKey()), error: 'Train number required.' };
  return railRadarGet(
    `/trains/${encodeURIComponent(cleanTrain)}/fare`,
    `railradar:fare:${cleanTrain}`,
    60 * 60 * 1000
  );
}
