import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import AdmZip from 'adm-zip';

const CACHE_DIR =
  process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME
    ? path.join(os.tmpdir(), 'bharatmove_gtfs_cache')
    : path.resolve(process.cwd(), '.gtfs_cache');

const FEEDS = {
  rail: {
    id: 'indian_railways',
    label: 'India_GTFS (All-India Indian Railways)',
    url: 'https://raw.githubusercontent.com/reclaimchennai/India_GTFS/main/india/indian-railways.zip',
    fareType: 'rail'
  },
  tnstc: {
    id: 'tnstc_bus',
    label: 'India_GTFS (TNSTC & SETC Intercity Buses)',
    url: 'https://raw.githubusercontent.com/reclaimchennai/India_GTFS/main/tamil-nadu/tnstc/bus.zip',
    fareType: 'bus'
  }
};

const indexes = new Map();
const inFlight = new Map();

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

async function loadFeed(feedKey) {
  const cfg = FEEDS[feedKey];
  if (!cfg) throw new Error(`Unknown intercity feed: ${feedKey}`);
  if (indexes.has(feedKey)) return indexes.get(feedKey);
  if (inFlight.has(feedKey)) return inFlight.get(feedKey);

  const promise = (async () => {
    if (!fs.existsSync(CACHE_DIR)) fs.mkdirSync(CACHE_DIR, { recursive: true });
    const localZip = path.join(CACHE_DIR, `${cfg.id}.zip`);
    let buffer;
    let fromDisk = false;

    if (fs.existsSync(localZip)) {
      buffer = fs.readFileSync(localZip);
      fromDisk = true;
    } else {
      const res = await fetch(cfg.url, {
        headers: { 'User-Agent': 'ZTransit-Unified/1.0' },
        signal: AbortSignal.timeout(45000)
      });
      if (!res.ok) throw new Error(`${cfg.label} HTTP ${res.status}`);
      buffer = Buffer.from(await res.arrayBuffer());
      fs.writeFileSync(localZip, buffer);
    }

    const zip = new AdmZip(buffer);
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

    const tripToRoute = new Map();
    const tripToService = new Map();
    const tripsLines = zip.getEntry('trips.txt').getData().toString('utf8').split(/\r?\n/);
    const tHeaders = parseCsvLine((tripsLines[0] || '').replace(/^\uFEFF/, '')).map((h) => h.trim());
    const trIdIdx = tHeaders.indexOf('trip_id');
    const trRouteIdx = tHeaders.indexOf('route_id');
    const trSvcIdx = tHeaders.indexOf('service_id');

    for (let i = 1; i < tripsLines.length; i++) {
      const line = tripsLines[i].trim();
      if (!line) continue;
      const cols = parseCsvLine(line);
      const tid = (cols[trIdIdx] || '').trim();
      const rid = (cols[trRouteIdx] || '').trim();
      const sid = trSvcIdx >= 0 ? (cols[trSvcIdx] || '').trim() : '';
      if (tid && rid) tripToRoute.set(tid, rid);
      if (tid && sid) tripToService.set(tid, sid);
    }

    const calendarMap = new Map();
    const calEntry = zip.getEntry('calendar.txt');
    if (calEntry) {
      const calLines = calEntry.getData().toString('utf8').split(/\r?\n/);
      const cHeaders = parseCsvLine((calLines[0] || '').replace(/^\uFEFF/, '')).map((h) => h.trim());
      const cidIdx = cHeaders.indexOf('service_id');
      const dayCols = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'].map((d) =>
        cHeaders.indexOf(d)
      );
      for (let i = 1; i < calLines.length; i++) {
        const line = calLines[i].trim();
        if (!line) continue;
        const cols = parseCsvLine(line);
        const cid = (cols[cidIdx] || '').trim();
        if (!cid) continue;
        calendarMap.set(
          cid,
          dayCols.map((idx) => (idx >= 0 ? cols[idx]?.trim() === '1' : true))
        );
      }
    }

    const stopTimesText = zip.getEntry('stop_times.txt').getData().toString('utf8');
    const index = { cfg, fromDisk, stopsMap, stopsList, routesMap, tripToRoute, tripToService, calendarMap, stopTimesText };
    indexes.set(feedKey, index);
    return index;
  })();

  inFlight.set(feedKey, promise);
  try {
    return await promise;
  } finally {
    inFlight.delete(feedKey);
  }
}

export async function searchIntercityStops(feedKey, query, limit = 10) {
  const data = await loadFeed(feedKey);
  const q = (query || '').trim().toLowerCase();
  const matched = q
    ? data.stopsList.filter((s) => s.name.toLowerCase().includes(q)).slice(0, limit)
    : data.stopsList.slice(0, limit);
  return { stops: matched };
}

export async function searchIntercityBetween(feedKey, fromQuery, toQuery, limit = 60, dateStr = '') {
  const data = await loadFeed(feedKey);
  const fq = fromQuery.trim().toLowerCase();
  const tq = toQuery.trim().toLowerCase();

  // Compute IST current date/time and selected date weekday (0=Sun..6=Sat)
  const nowIst = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const todayIstStr = nowIst.toISOString().slice(0, 10);
  const activeDateStr = /^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || '').trim())
    ? String(dateStr).trim()
    : todayIstStr;
  const parsedDate = new Date(`${activeDateStr}T12:00:00Z`);
  const dayIndex = Number.isNaN(parsedDate.getTime()) ? nowIst.getUTCDay() : parsedDate.getUTCDay();
  const isToday = activeDateStr === todayIstStr;
  const currentIstMins = nowIst.getUTCHours() * 60 + nowIst.getUTCMinutes();
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const fromStops = data.stopsList.filter((s) => s.name.toLowerCase().includes(fq)).slice(0, 60);
  const toStops = data.stopsList.filter((s) => s.name.toLowerCase().includes(tq)).slice(0, 60);

  if (fromStops.length === 0 || toStops.length === 0) {
    return {
      services: [],
      message: `No stops/stations matched ${fromStops.length === 0 ? `"${fromQuery}"` : `"${toQuery}"`}.`,
      apiMeta: { provider: data.cfg.label, endpoint: data.cfg.url, cached: data.fromDisk }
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

  const services = [];
  const seenKeys = new Set();

  for (const [tid, orig] of tripOrigin.entries()) {
    const dest = tripDest.get(tid);
    if (!dest || orig.seq >= dest.seq) continue;

    const rid = data.tripToRoute.get(tid);
    const route = rid ? data.routesMap.get(rid) : null;
    if (!route) continue;

    // Filter by day-of-week schedule from GTFS calendar.txt when available
    const sid = data.tripToService?.get(tid);
    const calDays = sid ? data.calendarMap?.get(sid) : null;
    if (calDays && calDays[dayIndex] === false) continue;

    const runDaysList = calDays
      ? dayNames.filter((_, idx) => calDays[idx])
      : dayNames;
    const runDaysLabel = runDaysList.length === 7 ? 'Daily' : runDaysList.join(', ');

    const dedupe = `${route.number}_${orig.time.slice(0, 5)}`;
    if (seenKeys.has(dedupe)) continue;
    seenKeys.add(dedupe);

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

    let fares;
    let fareClasses = [];
    if (data.cfg.fareType === 'rail') {
      const upper = route.name.toUpperCase();
      if (upper.includes('VB ') || upper.includes('VANDE') || upper.includes('TEJAS') || upper.includes('SHATABDI')) {
        const cc = Math.max(480, Math.round(350 + distKm * 2.1));
        const ec = Math.max(950, Math.round(700 + distKm * 3.8));
        fareClasses = [
          { code: 'CC', label: 'Chair Car', priceRs: cc },
          { code: 'EC', label: 'Exec. Chair', priceRs: ec }
        ];
        fares = { primary: `Est. CC ₹${cc}`, secondary: `EC ₹${ec}` };
      } else if (upper.includes('RAJDHANI') || upper.includes('DURONTO')) {
        const ac3 = Math.max(555, Math.round(470 + distKm * 1.45));
        const ac2 = Math.max(810, Math.round(680 + distKm * 2.05));
        const ac1 = Math.max(1380, Math.round(1150 + distKm * 3.4));
        fareClasses = [
          { code: '3A', label: '3rd AC', priceRs: ac3 },
          { code: '2A', label: '2nd AC', priceRs: ac2 },
          { code: '1A', label: '1st AC', priceRs: ac1 }
        ];
        fares = { primary: `Est. 3A ₹${ac3}`, secondary: `2A ₹${ac2} · 1A ₹${ac1}` };
      } else if (upper.includes('SF')) {
        const s2 = Math.max(95, Math.round(75 + distKm * 0.30));
        const sl = Math.max(175, Math.round(150 + distKm * 0.52));
        const ac3 = Math.max(555, Math.round(470 + distKm * 1.25));
        const ac2 = Math.max(760, Math.round(650 + distKm * 1.80));
        const ac1 = Math.max(1290, Math.round(1100 + distKm * 3.05));
        fareClasses = [
          { code: '2S', label: '2nd Seating', priceRs: s2 },
          { code: 'SL', label: 'Sleeper', priceRs: sl },
          { code: '3A', label: '3rd AC', priceRs: ac3 },
          { code: '2A', label: '2nd AC', priceRs: ac2 },
          { code: '1A', label: '1st AC', priceRs: ac1 }
        ];
        fares = { primary: `Est. 2S ₹${s2}–1A ₹${ac1}`, secondary: `SL ₹${sl} · 3A ₹${ac3} · 2A ₹${ac2}` };
      } else {
        const s2 = Math.max(80, Math.round(65 + distKm * 0.25));
        const sl = Math.max(145, Math.round(120 + distKm * 0.44));
        const ac3 = Math.max(505, Math.round(420 + distKm * 1.12));
        const ac2 = Math.max(710, Math.round(600 + distKm * 1.65));
        const ac1 = Math.max(1180, Math.round(980 + distKm * 2.85));
        fareClasses = [
          { code: '2S', label: '2nd Seating', priceRs: s2 },
          { code: 'SL', label: 'Sleeper', priceRs: sl },
          { code: '3A', label: '3rd AC', priceRs: ac3 },
          { code: '2A', label: '2nd AC', priceRs: ac2 },
          { code: '1A', label: '1st AC', priceRs: ac1 }
        ];
        fares = { primary: `Est. 2S ₹${s2}–1A ₹${ac1}`, secondary: `SL ₹${sl} · 3A ₹${ac3} · 2A ₹${ac2}` };
      }
    } else {
      // Open TNSTC GTFS feed contains verified routes, stops, timings, and run days,
      // but no fare_attributes table. Do not invent or guess ticket prices.
      fareClasses = [];
      fares = {
        primary: 'Verified GTFS Schedule',
        secondary: 'Live fare requires TNSTC / RedBus API'
      };
    }

    const departedToday = isToday && depMins !== null && depMins < currentIstMins;

    services.push({
      number: route.number,
      name: route.name,
      fromStation: orig.stop.name,
      fromLat: orig.stop.lat,
      fromLon: orig.stop.lon,
      toStation: dest.stop.name,
      toLat: dest.stop.lat,
      toLon: dest.stop.lon,
      departureTime: orig.time.slice(0, 5),
      arrivalTime: dest.time.slice(0, 5),
      durationMinutes: durMins,
      distanceKm: distKm,
      runDays: runDaysLabel,
      departedToday,
      fareClasses,
      fares
    });

    if (services.length >= limit) break;
  }

  services.sort((a, b) => {
    if (isToday && a.departedToday !== b.departedToday) {
      return a.departedToday ? 1 : -1;
    }
    return (toMins(a.departureTime) ?? 9999) - (toMins(b.departureTime) ?? 9999);
  });

  return {
    count: services.length,
    selectedDate: activeDateStr,
    dayOfWeek: dayNames[dayIndex],
    isToday,
    services,
    apiMeta: {
      provider: data.cfg.label,
      endpoint: data.cfg.url,
      auth: 'None (Public Open GTFS)',
      cached: data.fromDisk,
      totalStops: data.stopsList.length,
      totalRoutes: data.routesMap.size
    }
  };
}
