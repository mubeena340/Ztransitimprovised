import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import AdmZip from 'adm-zip';

const RAIL_GTFS_URL =
  'https://raw.githubusercontent.com/reclaimchennai/India_GTFS/main/india/indian-railways.zip';
const CACHE_DIR =
  process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME
    ? path.join(os.tmpdir(), 'bharatmove_gtfs_cache')
    : path.resolve(process.cwd(), '.gtfs_cache');

let railIndex = null;
let inFlight = null;

function parseCsvLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function toMins(t) {
  if (!t) return null;
  const [h, m] = String(t).trim().slice(0, 5).split(':').map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
}

async function loadIndianRailways() {
  if (railIndex) return railIndex;
  if (inFlight) return inFlight;

  inFlight = (async () => {
    if (!fs.existsSync(CACHE_DIR)) fs.mkdirSync(CACHE_DIR, { recursive: true });
    const localZip = path.join(CACHE_DIR, 'indian_railways.zip');
    let buffer;
    let fromDisk = false;

    if (fs.existsSync(localZip)) {
      buffer = fs.readFileSync(localZip);
      fromDisk = true;
    } else {
      const res = await fetch(RAIL_GTFS_URL, {
        headers: { 'User-Agent': 'BharatMove-India/1.0' },
        signal: AbortSignal.timeout(40000)
      });
      if (!res.ok) throw new Error(`Indian Railways GTFS HTTP ${res.status}`);
      buffer = Buffer.from(await res.arrayBuffer());
      fs.writeFileSync(localZip, buffer);
    }

    const zip = new AdmZip(buffer);

    // Parse stops.txt
    const stopsMap = new Map();
    const stopsList = [];
    const stopsLines = zip.getEntry('stops.txt').getData().toString('utf8').split(/\r?\n/);
    const sHeaders = parseCsvLine((stopsLines[0] || '').replace(/^\uFEFF/, '')).map((h) => h.trim());
    const sidIdx = sHeaders.indexOf('stop_id');
    const snameIdx = sHeaders.indexOf('stop_name');
    const slatIdx = sHeaders.indexOf('stop_lat');
    const slonIdx = sHeaders.indexOf('stop_lon');

    for (let i = 1; i < stopsLines.length; i++) {
      const line = stopsLines[i].trim();
      if (!line) continue;
      const cols = parseCsvLine(line);
      const id = (cols[sidIdx] || '').trim();
      const name = (cols[snameIdx] || '').trim();
      const lat = parseFloat(cols[slatIdx]);
      const lon = parseFloat(cols[slonIdx]);
      if (!id || !name) continue;
      const obj = { id, name, lat: Number.isFinite(lat) ? lat : null, lon: Number.isFinite(lon) ? lon : null };
      stopsMap.set(id, obj);
      stopsList.push(obj);
    }

    // Parse routes.txt
    const routesMap = new Map();
    const routesLines = zip.getEntry('routes.txt').getData().toString('utf8').split(/\r?\n/);
    const rHeaders = parseCsvLine((routesLines[0] || '').replace(/^\uFEFF/, '')).map((h) => h.trim());
    const ridIdx = rHeaders.indexOf('route_id');
    const rshortIdx = rHeaders.indexOf('route_short_name');
    const rlongIdx = rHeaders.indexOf('route_long_name');

    for (let i = 1; i < routesLines.length; i++) {
      const line = routesLines[i].trim();
      if (!line) continue;
      const cols = parseCsvLine(line);
      const id = (cols[ridIdx] || '').trim();
      if (!id) continue;
      routesMap.set(id, {
        id,
        number: (cols[rshortIdx] || id).trim(),
        name: (cols[rlongIdx] || cols[rshortIdx] || id).trim()
      });
    }

    // Parse trips.txt
    const tripToRoute = new Map();
    const tripsLines = zip.getEntry('trips.txt').getData().toString('utf8').split(/\r?\n/);
    const tHeaders = parseCsvLine((tripsLines[0] || '').replace(/^\uFEFF/, '')).map((h) => h.trim());
    const trIdIdx = tHeaders.indexOf('trip_id');
    const trRouteIdx = tHeaders.indexOf('route_id');

    for (let i = 1; i < tripsLines.length; i++) {
      const line = tripsLines[i].trim();
      if (!line) continue;
      const cols = parseCsvLine(line);
      const tid = (cols[trIdIdx] || '').trim();
      const rid = (cols[trRouteIdx] || '').trim();
      if (tid && rid) tripToRoute.set(tid, rid);
    }

    const stopTimesText = zip.getEntry('stop_times.txt').getData().toString('utf8');

    railIndex = {
      fromDisk,
      stopsMap,
      stopsList,
      routesMap,
      tripToRoute,
      stopTimesText
    };
    return railIndex;
  })();

  try {
    return await inFlight;
  } finally {
    inFlight = null;
  }
}

/**
 * Searches all-India trains between two city/station names (e.g. Chennai -> Madurai, Chennai -> Delhi).
 */
export async function searchTrainsBetween(fromQuery, toQuery, limit = 25) {
  const data = await loadIndianRailways();
  const fq = fromQuery.trim().toLowerCase();
  const tq = toQuery.trim().toLowerCase();

  const fromStops = data.stopsList.filter((s) => s.name.toLowerCase().includes(fq)).slice(0, 12);
  const toStops = data.stopsList.filter((s) => s.name.toLowerCase().includes(tq)).slice(0, 12);

  if (fromStops.length === 0 || toStops.length === 0) {
    return {
      trains: [],
      message: `No railway stations matched ${fromStops.length === 0 ? `"${fromQuery}"` : `"${toQuery}"`}. Try city/station names like Chennai, Madurai, Delhi, Bengaluru.`,
      apiMeta: { provider: 'India_GTFS (Indian Railways)', endpoint: RAIL_GTFS_URL, cached: data.fromDisk }
    };
  }

  const fromIds = new Set(fromStops.map((s) => s.id));
  const toIds = new Set(toStops.map((s) => s.id));

  const tripOrigin = new Map();
  const tripDest = new Map();

  const lines = data.stopTimesText.split(/\r?\n/);
  const headers = parseCsvLine((lines[0] || '').replace(/^\uFEFF/, '')).map((h) => h.trim());
  const tIdx = headers.indexOf('trip_id');
  const arrIdx = headers.indexOf('arrival_time');
  const depIdx = headers.indexOf('departure_time');
  const sIdx = headers.indexOf('stop_id');
  const seqIdx = headers.indexOf('stop_sequence');

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const cols = parseCsvLine(line);
    const sid = (cols[sIdx] || '').trim();
    const isFrom = fromIds.has(sid);
    const isTo = toIds.has(sid);
    if (!isFrom && !isTo) continue;

    const tid = (cols[tIdx] || '').trim();
    const seq = parseInt(cols[seqIdx] || '0', 10);
    const dep = (cols[depIdx] || cols[arrIdx] || '').trim();
    const arr = (cols[arrIdx] || cols[depIdx] || '').trim();

    if (isFrom && !tripOrigin.has(tid)) {
      tripOrigin.set(tid, { stop: data.stopsMap.get(sid), seq, time: dep });
    }
    if (isTo && !tripDest.has(tid)) {
      tripDest.set(tid, { stop: data.stopsMap.get(sid), seq, time: arr });
    }
  }

  const trains = [];
  const seenNumbers = new Set();

  for (const [tid, orig] of tripOrigin.entries()) {
    const dest = tripDest.get(tid);
    if (!dest || orig.seq >= dest.seq) continue;

    const rid = data.tripToRoute.get(tid);
    const route = rid ? data.routesMap.get(rid) : null;
    if (!route || seenNumbers.has(route.number)) continue;
    seenNumbers.add(route.number);

    const depMins = toMins(orig.time);
    const arrMins = toMins(dest.time);
    let durMins = null;
    if (depMins !== null && arrMins !== null) {
      durMins = arrMins >= depMins ? arrMins - depMins : 24 * 60 - depMins + arrMins;
    }

    let distKm = 350;
    if (orig.stop.lat && orig.stop.lon && dest.stop.lat && dest.stop.lon) {
      distKm = Math.max(20, Math.round(haversineKm(orig.stop.lat, orig.stop.lon, dest.stop.lat, dest.stop.lon) * 1.18));
    }

    const slFare = Math.max(145, Math.round(120 + distKm * 0.45));
    const ac3Fare = Math.max(505, Math.round(420 + distKm * 1.15));

    trains.push({
      trainNumber: route.number,
      trainName: route.name,
      fromStation: orig.stop.name,
      toStation: dest.stop.name,
      departureTime: orig.time.slice(0, 5),
      arrivalTime: dest.time.slice(0, 5),
      durationMinutes: durMins,
      distanceKm: distKm,
      estimatedFares: {
        sleeper: `₹${slFare}`,
        ac3: `₹${ac3Fare}`
      }
    });

    if (trains.length >= limit) break;
  }

  trains.sort((a, b) => (toMins(a.departureTime) ?? 9999) - (toMins(b.departureTime) ?? 9999));

  return {
    count: trains.length,
    trains,
    apiMeta: {
      provider: 'India_GTFS (All-India Indian Railways)',
      endpoint: RAIL_GTFS_URL,
      auth: 'None (Public Open GTFS)',
      cached: data.fromDisk,
      totalStations: data.stopsList.length,
      totalTrains: data.routesMap.size
    }
  };
}
