import { cache } from '../utils/cache.js';

const TP_BASE = 'https://api.travelpayouts.com/aviasales/v3/prices_for_dates';

const CITY_TO_IATA = {
  chennai: 'MAA',
  madras: 'MAA',
  madurai: 'IXM',
  coimbatore: 'CJB',
  trichy: 'TRZ',
  tiruchirappalli: 'TRZ',
  tuticorin: 'TCR',
  thoothukudi: 'TCR',
  salem: 'SXV',
  bengaluru: 'BLR',
  bangalore: 'BLR',
  delhi: 'DEL',
  'new delhi': 'DEL',
  mumbai: 'BOM',
  bombay: 'BOM',
  hyderabad: 'HYD',
  kolkata: 'CCU',
  calcutta: 'CCU',
  kochi: 'COK',
  cochin: 'COK',
  ernakulam: 'COK',
  thiruvananthapuram: 'TRV',
  trivandrum: 'TRV',
  kozhikode: 'CCJ',
  calicut: 'CCJ',
  mangalore: 'IXE',
  mangaluru: 'IXE',
  pune: 'PNQ',
  ahmedabad: 'AMD',
  jaipur: 'JAI',
  lucknow: 'LKO',
  patna: 'PAT',
  goa: 'GOI',
  visakhapatnam: 'VTZ',
  vizag: 'VTZ',
  vijayawada: 'VGA',
  tirupati: 'TIR',
  varanasi: 'VNS',
  guwahati: 'GAU',
  bhubaneswar: 'BBI',
  chandigarh: 'IXC',
  indore: 'IDR',
  nagpur: 'NAG',
  surat: 'STV',
  amritsar: 'ATQ',
  srinagar: 'SXR',
  udaipur: 'UDR',
  jodhpur: 'JDH',
  ranchi: 'IXR',
  raipur: 'RPR',
  bhopal: 'BHO',
  pondicherry: 'PNY',
  puducherry: 'PNY'
};

const AIRLINE_NAMES = {
  '6E': 'IndiGo',
  AI: 'Air India',
  IX: 'Air India Express',
  SG: 'SpiceJet',
  QP: 'Akasa Air',
  UK: 'Vistara',
  I5: 'AIX Connect',
  '9I': 'Alliance Air'
};

export function resolveIataCode(placeQuery) {
  const clean = String(placeQuery || '').trim();
  if (!clean) return null;
  if (/^[A-Za-z]{3}$/.test(clean)) return clean.toUpperCase();
  const lower = clean.toLowerCase();
  if (CITY_TO_IATA[lower]) return CITY_TO_IATA[lower];
  for (const [city, iata] of Object.entries(CITY_TO_IATA)) {
    if (lower.includes(city)) return iata;
  }
  return null;
}

function getToken() {
  return (process.env.TRAVELPAYOUTS_TOKEN || '').trim();
}

async function queryPrices(origin, destination, departureAt, token) {
  const url = `${TP_BASE}?origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}&departure_at=${encodeURIComponent(departureAt)}&currency=inr&sorting=price&limit=15&token=${encodeURIComponent(token)}`;
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(12000)
  });
  if (!res.ok) {
    throw new Error(`Travelpayouts HTTP ${res.status}`);
  }
  const json = await res.json();
  return Array.isArray(json?.data) ? json.data : [];
}

/**
 * Fetch cached flight prices via Aviasales Data API (Travelpayouts).
 * Prices are cached from recent searches (up to 7 days old), displayed as approximate ranges.
 */
export async function fetchFlightPrices(fromQuery, toQuery, dateStr = '') {
  const token = getToken();
  const origin = resolveIataCode(fromQuery);
  const destination = resolveIataCode(toQuery);

  if (!token) {
    return {
      configured: false,
      origin,
      destination,
      flights: [],
      message: 'TRAVELPAYOUTS_TOKEN is not configured in backend/.env.'
    };
  }

  if (!origin || !destination || origin === destination) {
    return {
      configured: true,
      origin,
      destination,
      flights: [],
      message: !origin || !destination
        ? `No commercial airport IATA code mapped for "${!origin ? fromQuery : toQuery}".`
        : 'Origin and destination airports are the same.'
    };
  }

  const activeDate = /^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || '').trim())
    ? String(dateStr).trim()
    : new Date().toISOString().slice(0, 10);
  const monthStr = activeDate.slice(0, 7);
  const cacheKey = `tp:flights:${origin}:${destination}:${activeDate}`;
  const cached = cache.get(cacheKey);
  if (cached) {
    return {
      ...cached,
      apiMeta: { ...cached.apiMeta, cacheHit: true, timestamp: new Date().toISOString() }
    };
  }

  try {
    let rows = await queryPrices(origin, destination, activeDate, token);
    let scope = 'exact-date';
    if (rows.length === 0) {
      rows = await queryPrices(origin, destination, monthStr, token);
      scope = 'month-cached';
    }

    const flights = rows.map((f) => {
      const code = f.airline || '';
      const airlineName = AIRLINE_NAMES[code] || code || 'Airline';
      const durMins = Number(f.duration_to || f.duration) || 90;
      let arrivalAt = '';
      if (f.departure_at) {
        const depMs = Date.parse(f.departure_at);
        if (Number.isFinite(depMs)) {
          // Shift to IST (+05:30) string for consistent HH:MM extraction
          const arrIst = new Date(depMs + durMins * 60 * 1000 + 5.5 * 60 * 60 * 1000);
          arrivalAt = arrIst.toISOString().slice(0, 16);
        }
      }
      return {
        airlineCode: code,
        airlineName,
        flightNumber: f.flight_number ? `${code} ${f.flight_number}`.trim() : code,
        origin: f.origin_airport || f.origin || origin,
        destination: f.destination_airport || f.destination || destination,
        departureAt: f.departure_at,
        arrivalAt,
        priceRs: Number(f.price) || 0,
        durationMinutes: durMins,
        transfers: Number(f.transfers) || 0,
        gate: f.gate || '',
        bookingLink: f.link ? `https://www.aviasales.com${f.link}` : ''
      };
    }).filter((f) => f.priceRs > 0);

    const prices = flights.map((f) => f.priceRs);
    const approxMinRs = prices.length ? Math.min(...prices) : null;
    const approxMaxRs = prices.length ? Math.max(...prices) : null;
    const rangeLabel = approxMinRs !== null
      ? approxMinRs === approxMaxRs
        ? `Approx. ₹${approxMinRs}`
        : `Approx. ₹${approxMinRs} – ₹${approxMaxRs}`
      : null;

    const payload = {
      configured: true,
      origin,
      destination,
      scope,
      approxMinRs,
      approxMaxRs,
      rangeLabel,
      disclaimer: 'Cached from recent searches (up to 7 days old); not live airline checkout quotes.',
      count: flights.length,
      flights,
      apiMeta: {
        provider: 'Aviasales Data API (Travelpayouts)',
        endpoint: `${TP_BASE}?origin=${origin}&destination=${destination}&currency=inr`,
        status: '200 OK',
        cacheHit: false,
        timestamp: new Date().toISOString()
      }
    };

    cache.set(cacheKey, payload, 30 * 60 * 1000);
    return payload;
  } catch (err) {
    return {
      configured: true,
      origin,
      destination,
      flights: [],
      error: `Travelpayouts request failed: ${err.message}`,
      apiMeta: {
        provider: 'Aviasales Data API (Travelpayouts)',
        endpoint: TP_BASE,
        status: 'Error',
        cacheHit: false,
        timestamp: new Date().toISOString()
      }
    };
  }
}
