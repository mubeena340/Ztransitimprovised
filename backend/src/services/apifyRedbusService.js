import { cache } from '../utils/cache.js';

const APIFY_REDBUS_URL =
  'https://api.apify.com/v2/acts/rl1987~redbus-api-scraper/run-sync-get-dataset-items';

function getToken() {
  return (process.env.APIFY_TOKEN || '').trim();
}

function normalizeCityName(q) {
  return String(q || '').trim().replace(/\s+/g, ' ');
}

function extractTimeHHMM(dtStr) {
  const m = String(dtStr || '').match(/(\d{2}:\d{2})/);
  return m ? m[1] : '';
}

/**
 * Fetch live RedBus schedules, real ticket fares, and seat availability via Apify.
 * Cached 60 minutes per (source, destination, date) to conserve free $5/month credits.
 */
export async function fetchRedbusBuses(fromQuery, toQuery, dateStr = '', maxItems = 20) {
  const token = getToken();
  const source = normalizeCityName(fromQuery);
  const destination = normalizeCityName(toQuery);

  if (!token) {
    return {
      configured: false,
      buses: [],
      message: 'APIFY_TOKEN is not configured in backend/.env.'
    };
  }
  if (!source || !destination) {
    return { configured: true, buses: [], error: 'Source and destination are required.' };
  }

  const nowIst = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const activeDate = /^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || '').trim())
    ? String(dateStr).trim()
    : nowIst.toISOString().slice(0, 10);

  const cacheKey = `apify:redbus:${source.toLowerCase()}:${destination.toLowerCase()}:${activeDate}`;
  const cached = cache.get(cacheKey);
  if (cached) {
    return {
      ...cached,
      apiMeta: { ...cached.apiMeta, cacheHit: true, timestamp: new Date().toISOString() }
    };
  }

  try {
    const res = await fetch(`${APIFY_REDBUS_URL}?token=${encodeURIComponent(token)}&timeout=35`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        source,
        destination,
        dateOfJourney: activeDate,
        country: 'india',
        maxItems,
        pageSize: maxItems,
        proxyConfiguration: { useApifyProxy: true }
      }),
      signal: AbortSignal.timeout(40000)
    });

    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      return {
        configured: true,
        buses: [],
        error: `Apify RedBus HTTP ${res.status}`,
        details: txt.slice(0, 180)
      };
    }

    const items = await res.json();
    const list = Array.isArray(items) ? items : [];

    const buses = list.map((b) => {
      const minFare = Number(b.minFare) || (Array.isArray(b.fareList) && b.fareList.length ? Math.min(...b.fareList) : null);
      const maxFare = Number(b.maxFare) || (Array.isArray(b.fareList) && b.fareList.length ? Math.max(...b.fareList) : minFare);
      const fareLabel = minFare !== null
        ? minFare === maxFare
          ? `₹${minFare}`
          : `₹${minFare} – ₹${maxFare}`
        : 'Fare N/A';

      return {
        id: `redbus-${b.id || b.routeId || Math.random()}`,
        operator: b.travelsName || 'RedBus Operator',
        busType: b.busType || (b.isAc ? 'AC Bus' : 'Non-AC Bus'),
        isAc: Boolean(b.isAc),
        isSleeper: Boolean(b.isSleeper),
        fromStation: b.boardingPoint || source,
        toStation: b.droppingPoint || destination,
        departureTime: extractTimeHHMM(b.departureTime),
        arrivalTime: extractTimeHHMM(b.arrivalTime),
        durationMinutes: Number(b.journeyDurationMin) || 360,
        minFare,
        maxFare,
        fareLabel,
        fareList: Array.isArray(b.fareList) ? b.fareList : [],
        amenities: Array.isArray(b.amenities) ? b.amenities.filter((a) => !String(a).startsWith('Amenity ')) : [],
        seatBreakdown: {
          available: b.availableSeats ?? null,
          total: b.totalSeats ?? null,
          lower: b.availableLowerSeats ?? null,
          upper: b.availableUpperSeats ?? null,
          window: b.availableWindowSeats ?? null,
          single: b.availableSingleSeats ?? null
        },
        offers: Array.isArray(b.offers) ? b.offers.map((o) => o.description).filter(Boolean) : [],
        availableSeats: b.availableSeats ?? null,
        totalSeats: b.totalSeats ?? null,
        rating: b.rating ?? null,
        reviews: b.numberOfReviews ?? null,
        isLiveTrackingAvailable: Boolean(b.isLiveTrackingAvailable),
        boardingPointCount: b.boardingPointCount ?? null,
        droppingPointCount: b.droppingPointCount ?? null,
        dateOfJourney: b.dateOfJourney || activeDate
      };
    });

    const validFares = buses.map((b) => b.minFare).filter((v) => v !== null && Number.isFinite(v));
    const cheapestRs = validFares.length ? Math.min(...validFares) : null;

    const payload = {
      configured: true,
      source,
      destination,
      dateOfJourney: activeDate,
      count: buses.length,
      cheapestRs,
      buses,
      apiMeta: {
        provider: 'RedBus via Apify (rl1987/redbus-api-scraper)',
        endpoint: APIFY_REDBUS_URL,
        status: '200 OK',
        cacheHit: false,
        timestamp: new Date().toISOString()
      }
    };

    if (buses.length > 0) {
      cache.set(cacheKey, payload, 60 * 60 * 1000);
    }
    return payload;
  } catch (err) {
    return {
      configured: true,
      buses: [],
      error: `Apify RedBus failed: ${err.message}`
    };
  }
}
