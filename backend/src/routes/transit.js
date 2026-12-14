import { Router } from 'express';
import { getCityConfig, CITIES } from '../config/cities.js';
import { readJsonStore, writeJsonStore } from '../utils/jsonStore.js';
import {
  searchModeStops,
  searchModeRoutes,
  getModeRouteDetails,
  getModeTripStops,
  getModeStopDepartures,
  findModeConnection,
  findBestStopInCity
} from '../services/gtfsMultiService.js';
import { geocodePlace, reverseGeocode } from '../services/nominatimService.js';
import { calculateOsrmRoute } from '../services/osrmService.js';
import { fetchAutoTaxiStands, fetchCityRoadworks, fetchNearbyMobility } from '../services/overpassService.js';
import { fetchCityWeather } from '../services/weatherService.js';
import { fetchLiveTrainStatus, fetchRailRadarBetween, fetchRailRadarFare } from '../services/railradarService.js';
import { fetchLiveIndiaFlights } from '../services/openskyService.js';
import { fetchFlightPrices } from '../services/travelpayoutsService.js';
import { fetchRedbusBuses } from '../services/apifyRedbusService.js';
import { fetchDelhiLiveBuses } from '../services/delhiOtdService.js';
import {
  listCommunityReports,
  addCommunityReport,
  reactCommunityReport,
  addCommunityPost,
  likeCommunityPost,
  commentCommunityPost
} from '../services/communityService.js';
import { searchIntercityBetween, searchIntercityStops } from '../services/intercityGtfsService.js';
import {
  estimateModeFares,
  estimateSeatAvailability,
  estimateCo2SavingsGrams
} from '../utils/fareAndCrowd.js';

const router = Router();

router.get('/cities', (_req, res) => {
  res.json({ count: Object.keys(CITIES).length, cities: Object.values(CITIES) });
});

router.get('/reverse-geocode', async (req, res) => {
  const lat = parseFloat(req.query.lat);
  const lon = parseFloat(req.query.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return res.status(400).json({ error: 'Valid lat and lon are required' });
  }
  try {
    const data = await reverseGeocode(lat, lon);
    res.json(data);
  } catch {
    res.json({ friendlyName: 'Current GPS Location', displayName: 'Current GPS Location' });
  }
});

router.get('/weather', async (req, res, next) => {
  try {
    const city = getCityConfig(req.query.city);
    if (!city) return res.status(400).json({ error: 'Unsupported city' });
    const data = await fetchCityWeather(city);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/trains/live', async (req, res, next) => {
  try {
    const train = String(req.query.train || '').trim();
    if (!train) return res.status(400).json({ error: 'Query param "train" is required' });
    const data = await fetchLiveTrainStatus(train);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/trains/fare', async (req, res, next) => {
  try {
    const train = String(req.query.train || '').trim();
    if (!train) return res.status(400).json({ error: 'Query param "train" is required' });
    const data = await fetchRailRadarFare(train);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/trains/railradar-between', async (req, res, next) => {
  try {
    const from = String(req.query.from || '').trim();
    const to = String(req.query.to || '').trim();
    if (!from || !to) return res.status(400).json({ error: 'Both "from" and "to" station codes are required' });
    const data = await fetchRailRadarBetween(from, to);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/trains/between', async (req, res, next) => {
  try {
    const from = String(req.query.from || '').trim();
    const to = String(req.query.to || '').trim();
    const date = String(req.query.date || '').trim();
    if (!from || !to) return res.status(400).json({ error: 'Both "from" and "to" are required' });
    const data = await searchIntercityBetween('rail', from, to, 60, date);
    res.json({
      count: data.count,
      selectedDate: data.selectedDate,
      dayOfWeek: data.dayOfWeek,
      isToday: data.isToday,
      trains: data.services,
      message: data.message,
      apiMeta: data.apiMeta
    });
  } catch (err) {
    next(err);
  }
});

router.get('/buses/between', async (req, res, next) => {
  try {
    const from = String(req.query.from || '').trim();
    const to = String(req.query.to || '').trim();
    const date = String(req.query.date || '').trim();
    if (!from || !to) return res.status(400).json({ error: 'Both "from" and "to" are required' });
    const data = await searchIntercityBetween('tnstc', from, to, 60, date);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/buses/redbus', async (req, res, next) => {
  try {
    const from = String(req.query.from || '').trim();
    const to = String(req.query.to || '').trim();
    const date = String(req.query.date || '').trim();
    if (!from || !to) return res.status(400).json({ error: 'Both "from" and "to" are required' });
    const data = await fetchRedbusBuses(from, to, date, 20);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/intercity/stops', async (req, res, next) => {
  try {
    const feed = req.query.feed === 'tnstc' ? 'tnstc' : 'rail';
    const q = String(req.query.q || '');
    const data = await searchIntercityStops(feed, q, 10);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/flights/live', async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit || '40', 10) || 40, 80);
    const data = await fetchLiveIndiaFlights(limit);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/flights/prices', async (req, res, next) => {
  try {
    const from = String(req.query.from || '').trim();
    const to = String(req.query.to || '').trim();
    const date = String(req.query.date || '').trim();
    if (!from || !to) return res.status(400).json({ error: 'Both "from" and "to" are required' });
    const data = await fetchFlightPrices(from, to, date);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/buses/live', async (req, res, next) => {
  try {
    const city = getCityConfig(req.query.city);
    if (!city) return res.status(400).json({ error: 'Unsupported city' });
    const data = await fetchDelhiLiveBuses(city);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/community/reports', (req, res) => {
  const data = listCommunityReports(String(req.query.city || ''));
  res.json(data);
});

router.post('/community/reports', (req, res) => {
  try {
    const created = addCommunityReport(req.body || {});
    res.status(201).json({ report: created });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/community/reports/:id/react', (req, res) => {
  try {
    const report = reactCommunityReport(req.params.id, req.body?.action, req.body?.username);
    res.json({ report });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/community/posts', (req, res) => {
  try {
    const post = addCommunityPost(req.body || {});
    res.status(201).json({ post });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/community/posts/:id/like', (req, res) => {
  try {
    const post = likeCommunityPost(req.params.id);
    res.json({ post });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/community/posts/:id/comment', (req, res) => {
  try {
    const post = commentCommunityPost(req.params.id, req.body?.username, req.body?.text);
    res.json({ post });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

const DEFAULT_HISTORY = {
  journeys: [
    {
      id: 'j-1',
      from: 'Chennai Central',
      to: 'Guindy',
      mode: 'Metro',
      date: new Date().toISOString().slice(0, 10),
      distanceKm: 12,
      fareRs: 30,
      bookingRef: 'CMRL-88412',
      status: 'Completed'
    },
    {
      id: 'j-2',
      from: 'Home (Tambaram)',
      to: 'College (Guindy)',
      mode: 'Train',
      date: new Date(Date.now() - 86400000 * 2).toISOString().slice(0, 10),
      distanceKm: 18,
      fareRs: 10,
      bookingRef: 'UTS-33910',
      status: 'Completed'
    }
  ],
  savedRoutes: [
    { id: 'sr-1', label: 'Home → College', from: 'Tambaram', to: 'Guindy', mode: 'Train' }
  ]
};

router.get('/travel-history', (_req, res) => {
  const data = readJsonStore('history.json', DEFAULT_HISTORY);
  res.json(data);
});

router.post('/travel-history', (req, res) => {
  const data = readJsonStore('history.json', DEFAULT_HISTORY);
  const item = {
    id: `j-${Date.now()}`,
    from: req.body?.from || 'Origin',
    to: req.body?.to || 'Destination',
    mode: req.body?.mode || 'Bus',
    date: req.body?.date || new Date().toISOString().slice(0, 10),
    distanceKm: Number(req.body?.distanceKm) || 10,
    fareRs: Number(req.body?.fareRs) || 20,
    bookingRef: req.body?.bookingRef || `ZT-${Math.floor(10000 + Math.random() * 90000)}`,
    status: req.body?.status || 'Completed'
  };
  data.journeys.unshift(item);
  writeJsonStore('history.json', data);
  res.status(201).json({ journey: item });
});

router.delete('/travel-history/:id', (req, res) => {
  const data = readJsonStore('history.json', DEFAULT_HISTORY);
  data.journeys = data.journeys.filter((j) => j.id !== req.params.id);
  writeJsonStore('history.json', data);
  res.json({ ok: true });
});

router.post('/saved-routes', (req, res) => {
  const data = readJsonStore('history.json', DEFAULT_HISTORY);
  const route = {
    id: `sr-${Date.now()}`,
    label: req.body?.label || `${req.body?.from} → ${req.body?.to}`,
    from: req.body?.from || '',
    to: req.body?.to || '',
    mode: req.body?.mode || 'Metro'
  };
  data.savedRoutes.unshift(route);
  writeJsonStore('history.json', data);
  res.status(201).json({ route });
});

router.delete('/saved-routes/:id', (req, res) => {
  const data = readJsonStore('history.json', DEFAULT_HISTORY);
  data.savedRoutes = data.savedRoutes.filter((r) => r.id !== req.params.id);
  writeJsonStore('history.json', data);
  res.json({ ok: true });
});

router.get('/stands', async (req, res, next) => {
  try {
    const city = getCityConfig(req.query.city);
    if (!city) return res.status(400).json({ error: 'Unsupported city' });
    const data = await fetchAutoTaxiStands(city, 35);
    res.json({ city: city.name, ...data });
  } catch (err) {
    next(err);
  }
});

router.get('/nearby-mobility', async (req, res) => {
  try {
    const city = getCityConfig(req.query.city) || CITIES[0];
    const lat = Number(req.query.lat) || city.center[0];
    const lon = Number(req.query.lon) || city.center[1];
    const radius = Number(req.query.radius) || 1000;
    const data = await fetchNearbyMobility(lat, lon, radius);
    res.json({
      city: city.name,
      center: { lat, lon },
      ...data
    });
  } catch (err) {
    res.status(200).json({
      city: req.query.city || 'Chennai',
      items: [],
      radiusMeters: Number(req.query.radius) || 1000,
      isDemo: true,
      note: `Live Overpass API temporarily unavailable (${err.message}). Try again or adjust radius.`
    });
  }
});

router.get('/nearby-search', async (req, res) => {
  try {
    const lat = Number(req.query.lat) || 13.0827;
    const lon = Number(req.query.lon) || 80.2707;
    const radius = Math.min(Math.max(Number(req.query.radius) || 3000, 500), 10000);
    const q = String(req.query.q || '').trim();
    if (!q) return res.json({ items: [] });

    const delta = Math.max(radius / 111000, 0.05);
    const viewbox = `${lon - delta},${lat + delta},${lon + delta},${lat - delta}`;
    let url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=15&viewbox=${encodeURIComponent(viewbox)}&bounded=1`;
    let resp = await fetch(url, { headers: { 'User-Agent': 'ZTransit-India/1.0' } });
    let raw = await resp.json();
    if (!Array.isArray(raw) || raw.length === 0) {
      url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=15&viewbox=${encodeURIComponent(viewbox)}`;
      resp = await fetch(url, { headers: { 'User-Agent': 'ZTransit-India/1.0' } });
      raw = await resp.json();
    }
    const items = (Array.isArray(raw) ? raw : []).map((r, idx) => {
      const rLat = Number(r.lat);
      const rLon = Number(r.lon);
      const dLat = ((rLat - lat) * Math.PI) / 180;
      const dLon = ((rLon - lon) * Math.PI) / 180;
      const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat * Math.PI) / 180) * Math.cos((rLat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
      const distanceMeters = Math.round(2 * 6371000 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
      return {
        id: `nom-${r.place_id || idx}`,
        name: r.display_name?.split(',')[0] || q,
        category: 'custom',
        categoryLabel: r.type ? r.type.replace(/_/g, ' ') : 'Place',
        group: 'facility',
        lat: rLat,
        lon: rLon,
        distanceMeters,
        address: r.display_name || 'OpenStreetMap',
        wheelchair: 'unknown',
        source: 'OpenStreetMap (Nominatim)'
      };
    }).sort((a, b) => a.distanceMeters - b.distanceMeters);

    res.json({ items });
  } catch (err) {
    res.json({ items: [], note: err.message });
  }
});

router.get('/mode/:mode/stops', async (req, res, next) => {
  try {
    const city = getCityConfig(req.query.city);
    if (!city) return res.status(400).json({ error: 'Unsupported city' });
    const mode = req.params.mode;
    const q = String(req.query.q || '');
    const limit = Math.min(parseInt(req.query.limit || '50', 10) || 50, 100);
    const data = await searchModeStops(city, mode, q, limit);
    if (!data) return res.status(404).json({ error: `${mode} feed not available for ${city.name}` });
    res.json({ city: city.name, mode, ...data });
  } catch (err) {
    next(err);
  }
});

router.get('/mode/:mode/routes', async (req, res, next) => {
  try {
    const city = getCityConfig(req.query.city);
    if (!city) return res.status(400).json({ error: 'Unsupported city' });
    const mode = req.params.mode;
    const q = String(req.query.q || '');
    const limit = Math.min(parseInt(req.query.limit || '40', 10) || 40, 100);
    const data = await searchModeRoutes(city, mode, q, limit);
    if (!data) return res.status(404).json({ error: `${mode} feed not available for ${city.name}` });
    res.json({ city: city.name, mode, ...data });
  } catch (err) {
    next(err);
  }
});

router.get('/mode/:mode/routes/:routeId', async (req, res, next) => {
  try {
    const city = getCityConfig(req.query.city);
    if (!city) return res.status(400).json({ error: 'Unsupported city' });
    const nowMins = req.query.nowMins !== undefined ? parseInt(req.query.nowMins, 10) : null;
    const direction = req.query.direction ? String(req.query.direction) : null;
    const data = await getModeRouteDetails(
      city,
      req.params.mode,
      req.params.routeId,
      Number.isFinite(nowMins) ? nowMins : null,
      direction
    );
    if (!data) return res.status(404).json({ error: 'Route not found' });
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/mode/:mode/trips/:tripId', async (req, res, next) => {
  try {
    const city = getCityConfig(req.query.city);
    if (!city) return res.status(400).json({ error: 'Unsupported city' });
    const data = await getModeTripStops(city, req.params.mode, req.params.tripId);
    if (!data) return res.status(404).json({ error: 'Trip not found' });
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/mode/:mode/stops/:stopId/departures', async (req, res, next) => {
  try {
    const city = getCityConfig(req.query.city);
    if (!city) return res.status(400).json({ error: 'Unsupported city' });
    const nowMins = req.query.nowMins !== undefined ? parseInt(req.query.nowMins, 10) : null;
    const data = await getModeStopDepartures(
      city,
      req.params.mode,
      req.params.stopId,
      Number.isFinite(nowMins) ? nowMins : null
    );
    if (!data) return res.status(404).json({ error: 'Stop not found' });
    res.json(data);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/multimodal-plan?city=chennai&from=...&to=...&fromLat=...&fromLon=...
 * Unified Multimodal Journey Planner:
 * Evaluates Metro, Suburban Rail, City Bus, Ferry (where available), and Auto/Cab
 * with estimated fares, peak-hour seat likelihood, CO2 savings, and traffic-colored path.
 */
router.get('/multimodal-plan', async (req, res, next) => {
  try {
    const city = getCityConfig(req.query.city);
    if (!city) return res.status(400).json({ error: 'Unsupported city' });

    const fromQuery = String(req.query.from || '').trim();
    const toQuery = String(req.query.to || '').trim();
    const fromLat = parseFloat(req.query.fromLat);
    const fromLon = parseFloat(req.query.fromLon);
    const hasCoords = Number.isFinite(fromLat) && Number.isFinite(fromLon);

    if ((!fromQuery && !hasCoords) || !toQuery) {
      return res.status(400).json({ error: 'Both origin and destination are required.' });
    }

    const [fromStop, toStop] = await Promise.all([
      hasCoords ? Promise.resolve(null) : findBestStopInCity(city, fromQuery),
      findBestStopInCity(city, toQuery)
    ]);

    const [fromGeo, toGeo] = await Promise.all([
      hasCoords
        ? Promise.resolve({ places: [{ displayName: fromQuery || 'My GPS Location', lat: fromLat, lon: fromLon }] })
        : fromStop
          ? Promise.resolve({ places: [{ displayName: `${fromStop.name} (${city.name})`, lat: fromStop.lat, lon: fromStop.lon }] })
          : geocodePlace(fromQuery, city),
      toStop
        ? Promise.resolve({ places: [{ displayName: `${toStop.name} (${city.name})`, lat: toStop.lat, lon: toStop.lon }] })
        : geocodePlace(toQuery, city)
    ]);

    const origin = fromGeo.places[0];
    const destination = toGeo.places[0];
    if (!origin || !destination) {
      return res.status(404).json({ error: 'Could not locate origin or destination. Try a station or landmark name.' });
    }

    const availableModes = Object.keys(city.feeds);
    const [osrmRes, roadworksRes, weatherRes, ...modeResults] = await Promise.all([
      calculateOsrmRoute(origin, destination),
      fetchCityRoadworks(city).catch(() => ({ roadworks: [] })),
      fetchCityWeather(city).catch(() => null),
      ...availableModes.map((m) => findModeConnection(city, m, origin, destination).catch(() => null))
    ]);

    const fares = estimateModeFares(osrmRes.distanceKm, city);
    const roadworks = roadworksRes.roadworks || [];
    const segments = (osrmRes.segments || []).map((seg) => {
      const mid = seg.polyline[Math.floor(seg.polyline.length / 2)];
      const rw = mid ? roadworks.find((r) => approxMeters(mid[0], mid[1], r.lat, r.lon) <= 500) : null;
      return rw ? { ...seg, level: 'heavy', roadwork: rw.name } : seg;
    });

    const modesById = {};
    availableModes.forEach((m, idx) => {
      if (modeResults[idx]) modesById[m] = modeResults[idx];
    });

    const options = [];

    // 1. Metro option
    if (modesById.metro?.available) {
      const m = modesById.metro;
      const metroMins = Math.max(8, Math.round(osrmRes.distanceKm * 2.1 + 6));
      options.push({
        mode: 'metro',
        title: m.label,
        fare: fares.metro,
        durationMinutes: metroMins,
        seatAvailability: estimateSeatAvailability('metro'),
        co2SavedGrams: estimateCo2SavingsGrams(osrmRes.distanceKm, 'metro'),
        boarding: m.nearestOriginStation,
        alighting: m.nearestDestStation,
        directRoutes: m.directRoutes,
        lastMileHint:
          m.nearestOriginStation.distanceMeters > 800 || m.nearestDestStation.distanceMeters > 800
            ? 'Take a feeder Auto/Walk to & from Metro station'
            : 'Walkable to Metro stations'
      });
    }

    // 2. Suburban Rail option
    if (modesById.rail?.available) {
      const r = modesById.rail;
      const railMins = Math.max(10, Math.round(osrmRes.distanceKm * 2.0 + 8));
      options.push({
        mode: 'rail',
        title: r.label,
        fare: fares.rail,
        durationMinutes: railMins,
        seatAvailability: estimateSeatAvailability('rail'),
        co2SavedGrams: estimateCo2SavingsGrams(osrmRes.distanceKm, 'rail'),
        boarding: r.nearestOriginStation,
        alighting: r.nearestDestStation,
        directRoutes: r.directRoutes,
        lastMileHint: 'Board at nearest Railway station'
      });
    }

    // 3. City Bus option
    if (modesById.bus?.available) {
      const b = modesById.bus;
      const busMins = Math.max(10, Math.round(osrmRes.durationMinutes * 1.35));
      options.push({
        mode: 'bus',
        title: b.label,
        fare: fares.bus,
        durationMinutes: busMins,
        seatAvailability: estimateSeatAvailability('bus'),
        co2SavedGrams: estimateCo2SavingsGrams(osrmRes.distanceKm, 'bus'),
        boarding: b.nearestOriginStation,
        alighting: b.nearestDestStation,
        directRoutes: b.directRoutes,
        lastMileHint: b.directRoutes.length > 0 ? 'Direct bus available' : 'Check Bus tab for 1-transfer options'
      });
    }

    // 4. Auto-Rickshaw option
    options.push({
      mode: 'auto',
      title: 'Auto-Rickshaw (Metered)',
      fare: fares.auto,
      durationMinutes: Math.max(5, Math.round(osrmRes.durationMinutes * 1.1)),
      seatAvailability: estimateSeatAvailability('auto'),
      co2SavedGrams: estimateCo2SavingsGrams(osrmRes.distanceKm, 'auto'),
      lastMileHint: 'Door-to-door direct ride'
    });

    // 5. Cab / Taxi option
    options.push({
      mode: 'cab',
      title: 'Cab / Taxi (AC)',
      fare: fares.cab,
      durationMinutes: osrmRes.durationMinutes,
      seatAvailability: estimateSeatAvailability('cab'),
      co2SavedGrams: 0,
      lastMileHint: 'Door-to-door AC ride'
    });

    const matchingReports = listCommunityReports({
      city: city.id,
      from: fromQuery,
      to: toQuery
    });

    res.json({
      city: city.name,
      origin,
      destination,
      weather: weatherRes,
      communityReports: matchingReports,
      route: {
        distanceKm: osrmRes.distanceKm,
        durationMinutes: osrmRes.durationMinutes,
        polyline: osrmRes.polyline,
        segments,
        steps: osrmRes.steps
      },
      options,
      apiMeta: {
        providers: ['India_GTFS (Bus/Metro/Rail)', 'OSRM Routing', 'OpenStreetMap Overpass', 'Open-Meteo Weather'],
        distanceKm: osrmRes.distanceKm,
        modesEvaluated: availableModes
      }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/intercity-compare?from=Chennai&to=Madurai
 * Outer-station / City-to-City simultaneous comparison (Bus, Train, Outstation Cab & Flight Radar).
 */
router.get('/intercity-compare', async (req, res, next) => {
  try {
    const fromQuery = String(req.query.from || '').trim();
    const toQuery = String(req.query.to || '').trim();
    const dateQuery = String(req.query.date || '').trim();
    if (!fromQuery || !toQuery) {
      return res.status(400).json({ error: 'Both "from" and "to" city/station names are required.' });
    }

    const indiaFallback = { id: 'india', name: 'India', state: 'India', bbox: [6.5, 68.0, 35.5, 97.5] };
    const [fromGeo, toGeo, railRes, busRes, redbusRes, flightRes] = await Promise.all([
      geocodePlace(fromQuery, { ...indiaFallback, name: fromQuery }),
      geocodePlace(toQuery, { ...indiaFallback, name: toQuery }),
      searchIntercityBetween('rail', fromQuery, toQuery, 40, dateQuery).catch(() => ({ services: [] })),
      searchIntercityBetween('tnstc', fromQuery, toQuery, 40, dateQuery).catch(() => ({ services: [] })),
      fetchRedbusBuses(fromQuery, toQuery, dateQuery, 20).catch(() => ({ buses: [] })),
      fetchFlightPrices(fromQuery, toQuery, dateQuery).catch(() => ({ flights: [] }))
    ]);

    const origin = fromGeo.places[0];
    const destination = toGeo.places[0];
    let osrmRes = null;
    if (origin && destination) {
      osrmRes = await calculateOsrmRoute(origin, destination).catch(() => null);
    }

    const distKm = osrmRes?.distanceKm || railRes.services?.[0]?.distanceKm || busRes.services?.[0]?.distanceKm || 350;
    const roadMins = osrmRes?.durationMinutes || Math.round(distKm * 1.15);
    const cabFareRs = Math.round(500 + distKm * 16);

    const results = [];

    for (const rb of redbusRes.buses || []) {
      const seatTxt = rb.availableSeats !== null ? `${rb.availableSeats} seats left` : '';
      const ratingTxt = rb.rating ? `★ ${rb.rating}` : '';
      const extra = [seatTxt, ratingTxt, rb.isLiveTrackingAvailable ? 'Live GPS' : ''].filter(Boolean).join(' · ');
      results.push({
        id: rb.id,
        mode: 'bus',
        operator: rb.operator,
        number: rb.busType,
        title: `${rb.fromStation} → ${rb.toStation}`,
        fromStation: rb.fromStation,
        toStation: rb.toStation,
        departureTime: rb.departureTime,
        arrivalTime: rb.arrivalTime,
        durationMinutes: rb.durationMinutes,
        fareRs: rb.minFare,
        fareLabel: rb.fareLabel,
        fareClasses: [],
        runDays: rb.dateOfJourney,
        departedToday: false,
        isAc: rb.isAc,
        isSleeper: rb.isSleeper,
        amenities: rb.amenities || [],
        fareList: rb.fareList || [],
        seatBreakdown: rb.seatBreakdown || null,
        offers: rb.offers || [],
        rating: rb.rating,
        reviews: rb.reviews,
        isLiveTrackingAvailable: rb.isLiveTrackingAvailable,
        secondaryFare: extra || 'Live RedBus inventory',
        badge: 'Live RedBus'
      });
    }

    for (const bs of busRes.services || []) {
      results.push({
        id: `bus-${bs.number}-${bs.departureTime}`,
        mode: 'bus',
        operator: 'TNSTC / SETC',
        number: bs.number,
        title: bs.name,
        fromStation: bs.fromStation,
        toStation: bs.toStation,
        departureTime: bs.departureTime,
        arrivalTime: bs.arrivalTime,
        durationMinutes: bs.durationMinutes || Math.round(distKm * 1.3),
        fareRs: null,
        fareLabel: 'Fare via TNSTC',
        fareClasses: [],
        runDays: bs.runDays || 'Daily',
        departedToday: Boolean(bs.departedToday),
        secondaryFare: 'Verified GTFS schedule · Live fare via RedBus / TNSTC API',
        badge: 'Verified Schedule'
      });
    }

    for (const tr of railRes.services || []) {
      const classes = tr.fareClasses || [];
      const minFare = classes.length ? Math.min(...classes.map((c) => c.priceRs)) : parseInt(String(tr.fares?.primary || '').replace(/[^0-9]/g, ''), 10) || Math.round(120 + distKm * 0.45);
      const maxFare = classes.length ? Math.max(...classes.map((c) => c.priceRs)) : minFare;
      results.push({
        id: `train-${tr.trainNumber || tr.number}-${tr.departureTime}`,
        mode: 'train',
        operator: 'Indian Railways',
        number: tr.number || tr.trainNumber || 'EXP',
        title: tr.name || tr.trainName,
        fromStation: tr.fromStation,
        toStation: tr.toStation,
        departureTime: tr.departureTime,
        arrivalTime: tr.arrivalTime,
        durationMinutes: tr.durationMinutes || Math.round(distKm * 1.05),
        fareRs: minFare,
        fareLabel: minFare !== maxFare ? `₹${minFare} – ₹${maxFare}` : `₹${minFare}`,
        fareClasses: classes,
        runDays: tr.runDays || 'Daily',
        departedToday: Boolean(tr.departedToday),
        secondaryFare: tr.fares?.secondary || '',
        badge: 'Train'
      });
    }

    results.push({
      id: 'cab-outstation',
      mode: 'cab',
      operator: 'Outstation AC Cab',
      number: 'CAB',
      title: `${fromQuery} → ${toQuery} Direct Highway Cab`,
      fromStation: `${fromQuery} (Doorstep)`,
      toStation: `${toQuery} (Doorstep)`,
      departureTime: '06:00',
      arrivalTime: '',
      durationMinutes: roadMins,
      fareRs: cabFareRs,
      fareLabel: `₹${cabFareRs}`,
      secondaryFare: `${distKm} km road`,
      badge: 'Private Cab'
    });

    for (const fl of flightRes.flights || []) {
      const depTime = fl.departureAt ? String(fl.departureAt).slice(11, 16) : '';
      const arrTime = fl.arrivalAt ? String(fl.arrivalAt).slice(11, 16) : '';
      results.push({
        id: `flight-${fl.flightNumber}-${fl.departureAt || fl.priceRs}`,
        mode: 'flight',
        operator: fl.airlineName,
        number: fl.flightNumber,
        airlineCode: fl.airlineCode,
        title: `${fl.origin} → ${fl.destination} (${fl.transfers === 0 ? 'Nonstop' : `${fl.transfers} stop`})`,
        fromStation: `${fl.origin} Airport`,
        toStation: `${fl.destination} Airport`,
        departureTime: depTime || '09:00',
        arrivalTime: arrTime,
        durationMinutes: fl.durationMinutes || 90,
        transfers: fl.transfers,
        gate: fl.gate || '',
        bookingLink: fl.bookingLink || '',
        fareRs: fl.priceRs,
        fareLabel: `Approx. ₹${fl.priceRs}`,
        fareClasses: [],
        runDays: fl.departureAt ? String(fl.departureAt).slice(0, 10) : 'Cached',
        departedToday: false,
        secondaryFare: `Cached search (≤7 days old)${fl.gate ? ` · via ${fl.gate}` : ''}`,
        badge: fl.transfers === 0 ? 'Nonstop · Approx.' : `${fl.transfers} Stop · Approx.`
      });
    }

    const buses = results.filter((r) => r.mode === 'bus');
    const trains = results.filter((r) => r.mode === 'train');
    const flights = results.filter((r) => r.mode === 'flight');
    const busFares = buses.map((b) => b.fareRs).filter((v) => v !== null && Number.isFinite(v));
    const minBus = busFares.length > 0 ? Math.min(...busFares) : null;
    const minTrain = trains.length > 0 ? Math.min(...trains.map((t) => t.fareRs).filter((v) => v !== null)) : null;
    const minBusDur = buses.length > 0 ? Math.min(...buses.map((b) => b.durationMinutes)) : null;
    const minTrainDur = trains.length > 0 ? Math.min(...trains.map((t) => t.durationMinutes)) : null;
    const minFlightDur = flights.length > 0 ? Math.min(...flights.map((f) => f.durationMinutes)) : null;

    let bestValueMode = 'cab';
    if (minTrain !== null && (minBus === null || minTrain <= minBus)) bestValueMode = 'train';
    else if (minBus !== null) bestValueMode = 'bus';

    res.json({
      from: fromQuery,
      to: toQuery,
      selectedDate: railRes.selectedDate || busRes.selectedDate || dateQuery || new Date().toISOString().slice(0, 10),
      dayOfWeek: railRes.dayOfWeek || busRes.dayOfWeek || '',
      isToday: Boolean(railRes.isToday ?? busRes.isToday),
      distanceKm: distKm,
      origin,
      destination,
      polyline: osrmRes?.polyline || [],
      comparison: {
        bestValueMode,
        bus: {
          available: buses.length > 0,
          count: buses.length,
          cheapestRs: minBus,
          fareAvailable: minBus !== null,
          fastestMinutes: minBusDur
        },
        train: {
          available: trains.length > 0,
          count: trains.length,
          cheapestRs: minTrain,
          fastestMinutes: minTrainDur
        },
        cab: {
          available: true,
          cheapestRs: cabFareRs,
          fastestMinutes: roadMins
        },
        flight: {
          available: flights.length > 0,
          count: flights.length,
          approxMinRs: flightRes.approxMinRs ?? null,
          approxMaxRs: flightRes.approxMaxRs ?? null,
          rangeLabel: flightRes.rangeLabel || null,
          fastestMinutes: minFlightDur,
          originIata: flightRes.origin || null,
          destIata: flightRes.destination || null,
          disclaimer: flightRes.disclaimer || ''
        },
        flightNote: flightRes.rangeLabel
          ? `${flightRes.rangeLabel} (${flightRes.disclaimer})`
          : 'Live aircraft radar via OpenSky.'
      },
      results,
      apiMeta: {
        providers: ['RedBus (Apify)', 'India_GTFS (Indian Railways + TNSTC)', 'Aviasales Data API (Travelpayouts)', 'OSRM Routing', 'Nominatim'],
        totalOptions: results.length,
        distanceKm: distKm
      }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/smart-journey?city=chennai&from=...&to=...&fromLat=...&fromLon=...
 * Unified Door-to-Door Super-App Planner:
 * Automatically combines City Metro/Rail/Bus (for <=65km) + Intercity Trains & Buses (for >25km)
 * + Auto/Cab with step-by-step legs from start to finish.
 */
router.get('/smart-journey', async (req, res, next) => {
  try {
    const city = getCityConfig(req.query.city) || getCityConfig('chennai');
    const fromQuery = String(req.query.from || '').trim();
    const toQuery = String(req.query.to || '').trim();
    const fromLat = parseFloat(req.query.fromLat);
    const fromLon = parseFloat(req.query.fromLon);
    const hasCoords = Number.isFinite(fromLat) && Number.isFinite(fromLon);

    if ((!fromQuery && !hasCoords) || !toQuery) {
      return res.status(400).json({ error: 'Both origin and destination are required.' });
    }

    const [fromStop, toStop] = await Promise.all([
      hasCoords ? Promise.resolve(null) : findBestStopInCity(city, fromQuery),
      findBestStopInCity(city, toQuery)
    ]);

    const [fromGeo, toGeo] = await Promise.all([
      hasCoords
        ? Promise.resolve({ places: [{ displayName: fromQuery || 'My GPS Location', lat: fromLat, lon: fromLon }] })
        : fromStop
          ? Promise.resolve({ places: [{ displayName: `${fromStop.name} (${city.name})`, lat: fromStop.lat, lon: fromStop.lon }] })
          : geocodePlace(fromQuery, city),
      toStop
        ? Promise.resolve({ places: [{ displayName: `${toStop.name} (${city.name})`, lat: toStop.lat, lon: toStop.lon }] })
        : geocodePlace(toQuery, city)
    ]);

    const origin = fromGeo.places[0];
    const destination = toGeo.places[0];
    if (!origin || !destination) {
      return res.status(404).json({ error: 'Could not locate origin or destination. Try a city, station, or landmark name.' });
    }

    const osrmRes = await calculateOsrmRoute(origin, destination);
    const distKm = osrmRes.distanceKm;
    const isIntraCity = distKm <= 65;
    const isIntercity = distKm > 25;

    const availableModes = Object.keys(city.feeds);
    const [weatherRes, roadworksRes, railRes, tnstcRes, ...cityModeResults] = await Promise.all([
      fetchCityWeather(city).catch(() => null),
      isIntraCity ? fetchCityRoadworks(city).catch(() => ({ roadworks: [] })) : Promise.resolve({ roadworks: [] }),
      isIntercity ? searchIntercityBetween('rail', fromQuery || city.name, toQuery, 8).catch(() => ({ services: [] })) : Promise.resolve({ services: [] }),
      isIntercity ? searchIntercityBetween('tnstc', fromQuery || city.name, toQuery, 8).catch(() => ({ services: [] })) : Promise.resolve({ services: [] }),
      ...(isIntraCity ? availableModes.map((m) => findModeConnection(city, m, origin, destination).catch(() => null)) : [])
    ]);

    const fares = estimateModeFares(distKm, city);
    const roadworks = roadworksRes.roadworks || [];
    const segments = (osrmRes.segments || []).map((seg) => {
      const mid = seg.polyline[Math.floor(seg.polyline.length / 2)];
      const rw = mid ? roadworks.find((r) => approxMeters(mid[0], mid[1], r.lat, r.lon) <= 500) : null;
      return rw ? { ...seg, level: 'heavy', roadwork: rw.name } : seg;
    });

    const journeys = [];

    // 1. Intra-city Metro / Rail / Bus with First-Mile & Last-Mile legs
    if (isIntraCity) {
      availableModes.forEach((m, idx) => {
        const resMode = cityModeResults[idx];
        if (!resMode?.available) return;
        const b = resMode.nearestOriginStation;
        const a = resMode.nearestDestStation;
        const firstMileMode = b.distanceMeters > 800 ? 'Auto' : 'Walk';
        const lastMileMode = a.distanceMeters > 800 ? 'Auto' : 'Walk';
        const extraAutoRs = (b.distanceMeters > 800 ? 35 : 0) + (a.distanceMeters > 800 ? 35 : 0);
        const baseMin = fares[m]?.minRs || 15;
        const transitMins = m === 'metro' ? Math.max(8, Math.round(distKm * 2.1 + 6)) : Math.max(10, Math.round(osrmRes.durationMinutes * 1.3));
        const directList = resMode.directRoutes?.map((r) => r.ref).join(', ');

        journeys.push({
          id: `city-${m}`,
          mode: m,
          badge: m === 'metro' ? 'Fastest Transit' : 'Budget Friendly',
          title: `${resMode.label}${directList ? ` (${directList})` : ''}`,
          totalFareLabel: extraAutoRs > 0 ? `₹${baseMin + extraAutoRs}` : fares[m]?.label || `₹${baseMin}`,
          totalMinutes: transitMins + (b.distanceMeters > 800 ? 6 : 4) + (a.distanceMeters > 800 ? 6 : 4),
          co2SavedGrams: estimateCo2SavingsGrams(distKm, m),
          crowdStatus: estimateSeatAvailability(m).status,
          legs: [
            `${firstMileMode} (${b.distanceMeters}m) to ${b.name}`,
            `Take ${resMode.label}${directList ? ` [${directList}]` : ''} → Alight at ${a.name}`,
            `${lastMileMode} (${a.distanceMeters}m) to Destination`
          ]
        });
      });
    }

    // 2. Intercity Trains (Indian Railways GTFS)
    if (railRes?.services?.length > 0) {
      railRes.services.slice(0, 4).forEach((tr, i) => {
        journeys.push({
          id: `rail-${tr.number}-${i}`,
          mode: 'rail',
          badge: i === 0 ? 'Recommended Train' : 'Indian Railways',
          title: `Train ${tr.number} · ${tr.name}`,
          totalFareLabel: `${tr.fares.primary} / ${tr.fares.secondary}`,
          totalMinutes: tr.durationMinutes || Math.round(distKm * 1.1),
          co2SavedGrams: estimateCo2SavingsGrams(distKm, 'rail'),
          crowdStatus: 'Reserved / Unreserved Classes',
          legs: [
            `Reach ${tr.fromStation} (Departs ${tr.departureTime})`,
            `Board Train ${tr.number} (${tr.name})`,
            `Arrive at ${tr.toStation} (${tr.arrivalTime})`
          ]
        });
      });
    }

    // 3. Intercity Buses (TNSTC / SETC GTFS)
    if (tnstcRes?.services?.length > 0) {
      tnstcRes.services.slice(0, 4).forEach((bs, i) => {
        journeys.push({
          id: `tnstc-${bs.number}-${i}`,
          mode: 'bus',
          badge: i === 0 ? 'Intercity Bus' : 'State Bus',
          title: `Bus ${bs.number} · ${bs.name}`,
          totalFareLabel: `${bs.fares.primary} / ${bs.fares.secondary}`,
          totalMinutes: bs.durationMinutes || Math.round(distKm * 1.3),
          co2SavedGrams: estimateCo2SavingsGrams(distKm, 'bus'),
          crowdStatus: estimateSeatAvailability('bus').status,
          legs: [
            `Reach ${bs.fromStation} (Departs ${bs.departureTime})`,
            `Board Bus ${bs.number} (${bs.name})`,
            `Arrive at ${bs.toStation} (${bs.arrivalTime})`
          ]
        });
      });
    }

    // 4. Direct Auto (for <= 35km) & Direct Cab (always available)
    if (distKm <= 35) {
      journeys.push({
        id: 'direct-auto',
        mode: 'auto',
        badge: 'Door-to-Door',
        title: 'Auto-Rickshaw (Direct)',
        totalFareLabel: fares.auto.label,
        totalMinutes: Math.max(5, Math.round(osrmRes.durationMinutes * 1.1)),
        co2SavedGrams: estimateCo2SavingsGrams(distKm, 'auto'),
        crowdStatus: estimateSeatAvailability('auto').status,
        legs: [`Direct Auto-Rickshaw from ${origin.displayName.split(',')[0]} to ${destination.displayName.split(',')[0]} (${distKm} km)`]
      });
    }

    journeys.push({
      id: 'direct-cab',
      mode: 'cab',
      badge: 'Comfort Direct',
      title: distKm > 65 ? 'Intercity Cab / Outstation Taxi' : 'Cab / Taxi (AC Direct)',
      totalFareLabel: fares.cab.label,
      totalMinutes: osrmRes.durationMinutes,
      co2SavedGrams: 0,
      crowdStatus: 'Private AC Cab',
      legs: [`Direct AC Cab along road route (${distKm} km, ~${Math.round(osrmRes.durationMinutes / 60 * 10) / 10} hrs)`]
    });

    res.json({
      city: city.name,
      origin,
      destination,
      weather: weatherRes,
      communityReports: listCommunityReports({ city: city.id, from: fromQuery, to: toQuery }),
      route: {
        distanceKm: distKm,
        durationMinutes: osrmRes.durationMinutes,
        polyline: osrmRes.polyline,
        segments,
        steps: osrmRes.steps
      },
      journeys,
      apiMeta: {
        providers: ['India_GTFS (City + Railways + TNSTC)', 'OSRM Routing', 'Nominatim', 'Open-Meteo'],
        distanceKm: distKm,
        journeysReturned: journeys.length
      }
    });
  } catch (err) {
    next(err);
  }
});

function approxMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default router;
