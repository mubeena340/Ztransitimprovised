import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import AdmZip from 'adm-zip';

const INDIA_GTFS_RAW_BASE = 'https://raw.githubusercontent.com/reclaimchennai/India_GTFS/main';
const CACHE_DIR =
  process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME
    ? path.join(os.tmpdir(), 'bharatmove_gtfs_cache')
    : path.resolve(process.cwd(), '.gtfs_cache');

const gtfsCache = new Map();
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

function parseCsvText(text) {
  const lines = text.split(/\r?\n/);
  if (lines.length === 0) return [];
  const headers = parseCsvLine(lines[0].replace(/^\uFEFF/, '')).map((h) => h.trim());
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const cols = parseCsvLine(line);
    const obj = {};
    for (let j = 0; j < headers.length; j++) {
      obj[headers[j]] = (cols[j] ?? '').trim();
    }
    rows.push(obj);
  }
  return rows;
}

function haversineMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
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

async function getZipBuffer(cacheId, feedPath) {
  if (!fs.existsSync(CACHE_DIR)) fs.mkdirSync(CACHE_DIR, { recursive: true });
  const localZip = path.join(CACHE_DIR, `${cacheId}.zip`);
  if (fs.existsSync(localZip)) {
    return { buffer: fs.readFileSync(localZip), fromDisk: true };
  }

  const url = `${INDIA_GTFS_RAW_BASE}/${feedPath}`;
  const response = await fetch(url, {
    headers: { 'User-Agent': 'BharatMove-India/1.0' },
    signal: AbortSignal.timeout(35000)
  });
  if (!response.ok) throw new Error(`India_GTFS HTTP ${response.status} for ${feedPath}`);

  const buffer = Buffer.from(await response.arrayBuffer());
  fs.writeFileSync(localZip, buffer);
  return { buffer, fromDisk: false };
}

export async function loadModeGtfs(city, mode) {
  const feed = city?.feeds?.[mode];
  if (!feed) return null;

  const key = `${city.id}:${mode}`;
  if (gtfsCache.has(key)) {
    const entry = gtfsCache.get(key);
    entry.cached = true;
    return entry;
  }
  if (inFlight.has(key)) return inFlight.get(key);

  const promise = (async () => {
    const { buffer, fromDisk } = await getZipBuffer(`${city.id}_${mode}`, feed.path);
    const zip = new AdmZip(buffer);

    const routesEntry = zip.getEntry('routes.txt');
    const stopsEntry = zip.getEntry('stops.txt');
    const rawRoutes = routesEntry ? parseCsvText(routesEntry.getData().toString('utf8')) : [];
    const rawStops = stopsEntry ? parseCsvText(stopsEntry.getData().toString('utf8')) : [];

    const routes = rawRoutes.map((r) => ({
      id: r.route_id,
      ref: r.route_short_name || r.route_id,
      name: r.route_long_name || r.route_short_name || `Route ${r.route_id}`,
      color: r.route_color ? `#${r.route_color.replace('#', '')}` : null,
      operator: feed.label,
      mode
    }));

    const stopsMap = new Map();
    const stops = [];
    for (const s of rawStops) {
      const lat = parseFloat(s.stop_lat);
      const lon = parseFloat(s.stop_lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
      const obj = {
        id: s.stop_id,
        name: s.stop_name || `Station ${s.stop_id}`,
        lat,
        lon,
        operator: feed.label,
        mode
      };
      stops.push(obj);
      stopsMap.set(String(s.stop_id), obj);
    }

    const index = {
      key,
      mode,
      feedLabel: feed.label,
      feedUrl: `${INDIA_GTFS_RAW_BASE}/${feed.path}`,
      fromDisk,
      cached: false,
      routes,
      stops,
      stopsMap,
      zip,
      stopTimesText: null,
      tripsByRoute: null,
      tripToRoute: null,
      routeStopsMap: null,
      stopDeparturesCache: new Map()
    };

    gtfsCache.set(key, index);
    return index;
  })();

  inFlight.set(key, promise);
  try {
    return await promise;
  } finally {
    inFlight.delete(key);
  }
}

function getStopTimesLines(data) {
  if (!data.stopTimesText) {
    const entry = data.zip.getEntry('stop_times.txt');
    data.stopTimesText = entry ? entry.getData().toString('utf8') : '';
  }
  return data.stopTimesText ? data.stopTimesText.split(/\r?\n/) : [];
}

function ensureTripsIndexed(data) {
  if (data.tripsByRoute && data.tripToRoute) return;
  const tripsEntry = data.zip.getEntry('trips.txt');
  const tripsByRoute = new Map();
  const tripToRoute = new Map();

  if (tripsEntry) {
    const lines = tripsEntry.getData().toString('utf8').split(/\r?\n/);
    const headers = parseCsvLine((lines[0] || '').replace(/^\uFEFF/, '')).map((h) => h.trim());
    const rIdx = headers.indexOf('route_id');
    const tIdx = headers.indexOf('trip_id');
    const hIdx = headers.indexOf('trip_headsign');
    const dIdx = headers.indexOf('direction_id');

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      const cols = parseCsvLine(line);
      const rid = (cols[rIdx] || '').trim();
      const tid = (cols[tIdx] || '').trim();
      if (!rid || !tid) continue;
      tripToRoute.set(tid, rid);
      if (!tripsByRoute.has(rid)) tripsByRoute.set(rid, []);
      tripsByRoute.get(rid).push({
        tripId: tid,
        routeId: rid,
        headsign: hIdx >= 0 ? (cols[hIdx] || '').trim() : '',
        directionId: dIdx >= 0 && cols[dIdx]?.trim() !== '' ? cols[dIdx].trim() : '0'
      });
    }
  }

  data.tripsByRoute = tripsByRoute;
  data.tripToRoute = tripToRoute;
}

export async function searchModeStops(city, mode, query = '', limit = 50) {
  const data = await loadModeGtfs(city, mode);
  if (!data) return null;
  const q = query.trim().toLowerCase();

  let matched = data.stops;
  if (q) {
    matched = data.stops.filter(
      (s) => s.name.toLowerCase().includes(q) || String(s.id).toLowerCase().includes(q)
    );
    if (matched.length === 0 && q.length >= 4) {
      const norm = (str) =>
        str.toLowerCase().replace(/h/g, '').replace(/y/g, 'i').replace(/([a-z])\1+/g, '$1').replace(/[^a-z0-9]/g, '');
      const qNorm = norm(q);
      matched = data.stops.filter((s) => norm(s.name).includes(qNorm));
    }
  }

  return {
    stops: matched.slice(0, limit),
    totalAvailable: matched.length,
    apiMeta: {
      provider: `India_GTFS (${data.feedLabel})`,
      endpoint: data.feedUrl,
      auth: 'None (Public Open GTFS)',
      cached: data.cached || data.fromDisk,
      totalStops: data.stops.length,
      rawSample: matched.slice(0, 4)
    }
  };
}

export async function searchModeRoutes(city, mode, query = '', limit = 40) {
  const data = await loadModeGtfs(city, mode);
  if (!data) return null;
  const q = query.trim().toLowerCase();

  let matched = data.routes;
  if (q) {
    const exact = [];
    const prefix = [];
    const partial = [];
    for (const r of data.routes) {
      const ref = r.ref.toLowerCase();
      const name = r.name.toLowerCase();
      if (ref === q) exact.push(r);
      else if (ref.startsWith(q)) prefix.push(r);
      else if (ref.includes(q) || name.includes(q)) partial.push(r);
    }
    matched = [...exact, ...prefix, ...partial];

    // If query didn't match line names directly (common for Metro stations like "Vadapalani" or "Alandur"),
    // find routes that serve stations matching the query!
    if (matched.length === 0 || mode === 'metro' || mode === 'rail') {
      const matchingStops = data.stops
        .filter((s) => s.name.toLowerCase().includes(q))
        .slice(0, 8);

      if (matchingStops.length > 0) {
        ensureTripsIndexed(data);
        const targetStopIds = new Set(matchingStops.map((s) => String(s.id)));
        const lines = getStopTimesLines(data);
        const foundRouteIds = new Set(matched.map((r) => String(r.id)));

        if (lines.length > 1) {
          const headers = parseCsvLine((lines[0] || '').replace(/^\uFEFF/, '')).map((h) => h.trim());
          const tIdx = headers.indexOf('trip_id');
          const sIdx = headers.indexOf('stop_id');
          for (let i = 1; i < lines.length; i++) {
            const line = lines[i];
            if (!line) continue;
            let hit = false;
            for (const sid of targetStopIds) {
              if (line.includes(sid)) {
                hit = true;
                break;
              }
            }
            if (!hit) continue;
            const cols = parseCsvLine(line);
            const sid = (cols[sIdx] || '').trim();
            if (!targetStopIds.has(sid)) continue;
            const rid = data.tripToRoute.get((cols[tIdx] || '').trim());
            if (rid) foundRouteIds.add(String(rid));
          }
        }

        const routesMap = new Map(data.routes.map((r) => [String(r.id), r]));
        const stationMatchedRoutes = Array.from(foundRouteIds)
          .map((rid) => routesMap.get(rid))
          .filter(Boolean);
        if (stationMatchedRoutes.length > 0) {
          matched = stationMatchedRoutes;
        }
      }
    }
  }

  return {
    routes: matched.slice(0, limit),
    totalAvailable: matched.length,
    apiMeta: {
      provider: `India_GTFS (${data.feedLabel})`,
      endpoint: data.feedUrl,
      auth: 'None (Public Open GTFS)',
      cached: data.cached || data.fromDisk,
      totalRoutes: data.routes.length,
      rawSample: matched.slice(0, 4)
    }
  };
}

export async function getModeRouteDetails(city, mode, routeId, nowMinsParam = null, directionParam = null) {
  const data = await loadModeGtfs(city, mode);
  if (!data) return null;
  const route = data.routes.find((r) => String(r.id) === String(routeId));
  if (!route) return null;

  ensureTripsIndexed(data);
  const trips = data.tripsByRoute.get(String(route.id)) || [];
  const allTripIds = new Set(trips.map((t) => t.tripId));
  const tripToDir = new Map(trips.map((t) => [t.tripId, t.directionId]));

  const lines = getStopTimesLines(data);
  const tripStopsMap = new Map();

  if (lines.length > 1 && allTripIds.size > 0) {
    const headers = parseCsvLine((lines[0] || '').replace(/^\uFEFF/, '')).map((h) => h.trim());
    const tIdx = headers.indexOf('trip_id');
    const arrIdx = headers.indexOf('arrival_time');
    const depIdx = headers.indexOf('departure_time');
    const sIdx = headers.indexOf('stop_id');
    const seqIdx = headers.indexOf('stop_sequence');

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      if (!line) continue;
      const firstComma = line.indexOf(',');
      const maybeTid = tIdx === 0 && firstComma > 0 ? line.slice(0, firstComma).trim() : null;
      if (maybeTid && !allTripIds.has(maybeTid)) continue;

      const cols = parseCsvLine(line);
      const tid = (cols[tIdx] || '').trim();
      if (!allTripIds.has(tid)) continue;

      if (!tripStopsMap.has(tid)) tripStopsMap.set(tid, []);
      tripStopsMap.get(tid).push({
        seq: parseInt(cols[seqIdx] || '0', 10),
        stopId: (cols[sIdx] || '').trim(),
        dep: (cols[depIdx] || '').trim(),
        arr: (cols[arrIdx] || '').trim()
      });
    }
  }

  const dirGroups = new Map();
  const hasMultipleRawDirs = new Set(trips.map((t) => t.directionId)).size > 1;

  for (const [tid, stList] of tripStopsMap.entries()) {
    stList.sort((a, b) => a.seq - b.seq);
    if (stList.length === 0) continue;
    const firstStop = data.stopsMap.get(stList[0].stopId);
    const lastStop = data.stopsMap.get(stList[stList.length - 1].stopId);
    const key = hasMultipleRawDirs
      ? tripToDir.get(tid) || '0'
      : `${firstStop?.name || ''}->${lastStop?.name || ''}`;

    if (!dirGroups.has(key)) {
      dirGroups.set(key, {
        directionId: key,
        from: firstStop?.name || 'Origin',
        to: lastStop?.name || 'Destination',
        trips: []
      });
    }
    dirGroups.get(key).trips.push({
      tripId: tid,
      startTime: stList[0]?.dep || stList[0]?.arr || '',
      endTime: stList[stList.length - 1]?.arr || stList[stList.length - 1]?.dep || '',
      stops: stList
    });
  }

  const directions = Array.from(dirGroups.values()).map((g) => ({
    directionId: g.directionId,
    from: g.from,
    to: g.to,
    label: `${g.from} → ${g.to}`,
    tripCount: g.trips.length
  }));

  const activeDirKey =
    directionParam && dirGroups.has(directionParam) ? directionParam : directions[0]?.directionId || null;
  const activeGroup = activeDirKey ? dirGroups.get(activeDirKey) : null;
  const activeTrips = activeGroup?.trips || [];

  const depByMin = new Map();
  for (const tr of activeTrips) {
    const hhmm = tr.startTime.slice(0, 5);
    if (!hhmm || depByMin.has(hhmm)) continue;
    depByMin.set(hhmm, {
      tripId: tr.tripId,
      time: hhmm,
      minutes: toMins(tr.startTime) ?? 9999
    });
  }
  const departuresList = Array.from(depByMin.values()).sort((a, b) => a.minutes - b.minutes);

  const now = new Date();
  const nowMins = Number.isFinite(nowMinsParam) ? nowMinsParam : now.getHours() * 60 + now.getMinutes();

  let bestTrip = activeTrips[0] || null;
  let bestScore = Infinity;
  for (const tr of activeTrips) {
    const s = toMins(tr.startTime);
    const e = toMins(tr.endTime);
    if (s === null || e === null) continue;
    let score = s <= nowMins && nowMins <= e ? -10000 + (nowMins - s) : s > nowMins ? s - nowMins : 20000 + s;
    if (score < bestScore) {
      bestScore = score;
      bestTrip = tr;
    }
  }

  const stops = (bestTrip?.stops || [])
    .map((st) => {
      const s = data.stopsMap.get(st.stopId);
      if (!s) return null;
      return { ...s, arrivalTime: st.arr, departureTime: st.dep };
    })
    .filter(Boolean);

  return {
    route: {
      ...route,
      from: activeGroup?.from || stops[0]?.name || null,
      to: activeGroup?.to || stops[stops.length - 1]?.name || null,
      tripCount: trips.length
    },
    activeDirectionId: activeDirKey,
    directions,
    selectedTripId: bestTrip?.tripId || null,
    departuresList,
    stops,
    apiMeta: {
      provider: `India_GTFS (${data.feedLabel})`,
      endpoint: data.feedUrl,
      cached: data.cached || data.fromDisk,
      tripsFound: trips.length
    }
  };
}

export async function getModeTripStops(city, mode, tripId) {
  const data = await loadModeGtfs(city, mode);
  if (!data) return null;
  const lines = getStopTimesLines(data);
  if (lines.length < 2) return { tripId, stops: [] };

  const headers = parseCsvLine((lines[0] || '').replace(/^\uFEFF/, '')).map((h) => h.trim());
  const tIdx = headers.indexOf('trip_id');
  const arrIdx = headers.indexOf('arrival_time');
  const depIdx = headers.indexOf('departure_time');
  const sIdx = headers.indexOf('stop_id');
  const seqIdx = headers.indexOf('stop_sequence');

  const list = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line || !line.includes(tripId)) continue;
    const cols = parseCsvLine(line);
    if ((cols[tIdx] || '').trim() !== tripId) continue;
    list.push({
      seq: parseInt(cols[seqIdx] || '0', 10),
      stopId: (cols[sIdx] || '').trim(),
      dep: (cols[depIdx] || '').trim(),
      arr: (cols[arrIdx] || '').trim()
    });
  }

  list.sort((a, b) => a.seq - b.seq);
  const stops = list
    .map((st) => {
      const s = data.stopsMap.get(st.stopId);
      return s ? { ...s, arrivalTime: st.arr, departureTime: st.dep } : null;
    })
    .filter(Boolean);

  return { tripId, stops };
}

export async function getModeStopDepartures(city, mode, stopId, nowMinsParam = null) {
  const data = await loadModeGtfs(city, mode);
  if (!data) return null;
  const stopIdStr = String(stopId);
  const stop = data.stopsMap.get(stopIdStr);
  if (!stop) return null;

  ensureTripsIndexed(data);
  const now = new Date();
  const nowMins = Number.isFinite(nowMinsParam) ? nowMinsParam : now.getHours() * 60 + now.getMinutes();

  if (data.stopDeparturesCache.has(stopIdStr)) {
    const cachedList = data.stopDeparturesCache.get(stopIdStr);
    const sorted = [...cachedList].sort((a, b) => {
      const au = a.minutes >= nowMins ? 0 : 1;
      const bu = b.minutes >= nowMins ? 0 : 1;
      return au !== bu ? au - bu : a.minutes - b.minutes;
    });
    return { stop, departures: sorted.slice(0, 60), cached: true };
  }

  const routesMap = new Map(data.routes.map((r) => [String(r.id), r]));
  const lines = getStopTimesLines(data);
  const seen = new Set();
  const departures = [];

  if (lines.length > 1) {
    const headers = parseCsvLine((lines[0] || '').replace(/^\uFEFF/, '')).map((h) => h.trim());
    const tIdx = headers.indexOf('trip_id');
    const depIdx = headers.indexOf('departure_time');
    const arrIdx = headers.indexOf('arrival_time');
    const sIdx = headers.indexOf('stop_id');

    const scanForIds = (targetSet) => {
      for (let i = 1; i < lines.length; i++) {
        const line = lines[i];
        if (!line) continue;
        let hit = false;
        for (const id of targetSet) {
          if (line.includes(id)) {
            hit = true;
            break;
          }
        }
        if (!hit) continue;

        const cols = parseCsvLine(line);
        const sid = (cols[sIdx] || '').trim();
        if (!targetSet.has(sid)) continue;

        const tid = (cols[tIdx] || '').trim();
        const rid = data.tripToRoute.get(tid);
        const route = rid ? routesMap.get(String(rid)) : null;
        if (!route) continue;

        const rawTime = (cols[depIdx] || cols[arrIdx] || '').trim();
        const hhmm = rawTime.slice(0, 5);
        const mins = toMins(rawTime);
        if (mins === null) continue;

        const dk = `${route.id}_${hhmm}`;
        if (seen.has(dk)) continue;
        seen.add(dk);

        departures.push({
          routeId: route.id,
          ref: route.ref,
          name: route.name,
          tripId: tid,
          time: hhmm,
          minutes: mins
        });
      }
    };

    scanForIds(new Set([stopIdStr]));
    if (departures.length === 0) {
      const nearbyIds = new Set(
        data.stops
          .filter((s) => String(s.id) !== stopIdStr && haversineMeters(stop.lat, stop.lon, s.lat, s.lon) <= 350)
          .slice(0, 5)
          .map((s) => String(s.id))
      );
      if (nearbyIds.size > 0) scanForIds(nearbyIds);
    }
  }

  data.stopDeparturesCache.set(stopIdStr, departures);
  const sorted = [...departures].sort((a, b) => {
    const au = a.minutes >= nowMins ? 0 : 1;
    const bu = b.minutes >= nowMins ? 0 : 1;
    return au !== bu ? au - bu : a.minutes - b.minutes;
  });
  return { stop, departures: sorted.slice(0, 60), cached: false };
}

/**
 * Finds nearest stations & direct/1-transfer routes for any transit mode (metro, rail, bus, ferry).
 */
export async function findModeConnection(city, mode, origin, destination) {
  const data = await loadModeGtfs(city, mode);
  if (!data) return null;

  const maxRadius = mode === 'bus' ? 2000 : 5000;
  const originStops = data.stops
    .map((s) => ({ ...s, distanceMeters: Math.round(haversineMeters(origin.lat, origin.lon, s.lat, s.lon)) }))
    .filter((s) => s.distanceMeters <= maxRadius)
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
    .slice(0, 10);

  const destStops = data.stops
    .map((s) => ({ ...s, distanceMeters: Math.round(haversineMeters(destination.lat, destination.lon, s.lat, s.lon)) }))
    .filter((s) => s.distanceMeters <= maxRadius)
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
    .slice(0, 10);

  if (originStops.length === 0 || destStops.length === 0) {
    return {
      mode,
      label: data.feedLabel,
      available: false,
      reason: `No ${data.feedLabel} stations within ${(maxRadius / 1000).toFixed(1)} km of origin or destination.`
    };
  }

  ensureTripsIndexed(data);
  const originIds = new Set(originStops.map((s) => String(s.id)));
  const destIds = new Set(destStops.map((s) => String(s.id)));
  const allTargetIds = new Set([...originIds, ...destIds]);

  const routeOriginStop = new Map();
  const routeDestStop = new Map();
  const lines = getStopTimesLines(data);

  if (lines.length > 1) {
    const headers = parseCsvLine((lines[0] || '').replace(/^\uFEFF/, '')).map((h) => h.trim());
    const tIdx = headers.indexOf('trip_id');
    const sIdx = headers.indexOf('stop_id');

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      if (!line) continue;
      const cols = parseCsvLine(line);
      const sid = (cols[sIdx] || '').trim();
      if (!allTargetIds.has(sid)) continue;
      const rid = data.tripToRoute.get((cols[tIdx] || '').trim());
      if (!rid) continue;
      if (originIds.has(sid) && !routeOriginStop.has(rid)) {
        routeOriginStop.set(rid, originStops.find((s) => String(s.id) === sid));
      }
      if (destIds.has(sid) && !routeDestStop.has(rid)) {
        routeDestStop.set(rid, destStops.find((s) => String(s.id) === sid));
      }
    }
  }

  const routesMap = new Map(data.routes.map((r) => [String(r.id), r]));
  const direct = [];
  for (const [rid, bStop] of routeOriginStop.entries()) {
    if (!routeDestStop.has(rid)) continue;
    const aStop = routeDestStop.get(rid);
    const route = routesMap.get(String(rid));
    if (!route) continue;
    direct.push({
      id: route.id,
      ref: route.ref,
      name: route.name,
      boardingStop: bStop,
      alightingStop: aStop
    });
  }

  direct.sort(
    (a, b) =>
      a.boardingStop.distanceMeters +
      a.alightingStop.distanceMeters -
      (b.boardingStop.distanceMeters + b.alightingStop.distanceMeters)
  );

  return {
    mode,
    label: data.feedLabel,
    available: true,
    nearestOriginStation: originStops[0],
    nearestDestStation: destStops[0],
    directRoutes: direct.slice(0, 5),
    apiMeta: {
      provider: `India_GTFS (${data.feedLabel})`,
      endpoint: data.feedUrl,
      cached: data.cached || data.fromDisk
    }
  };
}

export async function findBestStopInCity(city, query) {
  for (const mode of ['metro', 'rail', 'bus']) {
    if (!city.feeds?.[mode]) continue;
    const res = await searchModeStops(city, mode, query, 1).catch(() => null);
    if (res?.stops?.[0]) {
      return { ...res.stops[0], sourceLabel: city.feeds[mode].label };
    }
  }
  return null;
}
