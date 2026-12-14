import { cache } from '../utils/cache.js';

const OVERPASS_MIRRORS = [
  'https://overpass.openstreetmap.fr/api/interpreter',
  'https://overpass.osm.ch/api/interpreter',
  'https://overpass-api.de/api/interpreter'
];

async function queryOverpass(ql, cacheKey, ttlMs = 10 * 60 * 1000) {
  const cached = cache.get(cacheKey);
  if (cached) return { ...cached, cached: true };

  const result = await Promise.any(
    OVERPASS_MIRRORS.map(async (endpoint) => {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
          'User-Agent': 'BharatMove-India/1.0'
        },
        body: `data=${encodeURIComponent(ql)}`,
        signal: AbortSignal.timeout(5000)
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const text = await response.text();
      if (!text.trim().startsWith('{')) throw new Error('Non-JSON response');
      const raw = JSON.parse(text);
      return { endpoint, cached: false, raw };
    })
  );

  cache.set(cacheKey, result, ttlMs);
  return result;
}

/**
 * Fetch real Auto-Rickshaw & Taxi Stands in a city from OpenStreetMap.
 */
export async function fetchAutoTaxiStands(city, limit = 35) {
  const [south, west, north, east] = city.bbox;
  const ql = `
[out:json][timeout:15];
(
  node["amenity"="taxi"](${south},${west},${north},${east});
  node["amenity"="rickshaw_stand"](${south},${west},${north},${east});
  node["amenity"="bicycle_rental"](${south},${west},${north},${east});
  node["public_transport"="stand"](${south},${west},${north},${east});
);
out body ${limit};
`.trim();

  const { endpoint, cached, raw } = await queryOverpass(ql, `stands:${city.id}:${limit}`);
  const stands = (raw.elements || [])
    .filter((el) => el.lat && el.lon)
    .map((el) => ({
      id: el.id,
      name:
        el.tags?.name ||
        (el.tags?.amenity === 'bicycle_rental'
          ? 'Bike Rental Station'
          : el.tags?.amenity === 'taxi'
            ? 'Auto / Taxi Stand'
            : 'Para-Transit Stand'),
      type: el.tags?.amenity || 'stand',
      lat: el.lat,
      lon: el.lon
    }));

  return {
    stands,
    apiMeta: {
      provider: 'OpenStreetMap Overpass API (Auto & Taxi Stands)',
      endpoint,
      auth: 'None (Public Open Data)',
      cached,
      count: stands.length,
      rawSample: (raw.elements || []).slice(0, 4)
    }
  };
}

/**
 * Fetch active roadworks/construction zones in a city.
 */
export async function fetchCityRoadworks(city) {
  const [south, west, north, east] = city.bbox;
  const ql = `
[out:json][timeout:14];
(
  node["highway"="construction"](${south},${west},${north},${east});
  way["highway"="construction"](${south},${west},${north},${east});
);
out center 25;
`.trim();

  const { endpoint, cached, raw } = await queryOverpass(ql, `roadworks:${city.id}`, 5 * 60 * 1000);
  const roadworks = (raw.elements || [])
    .map((el) => {
      const lat = el.lat ?? el.center?.lat;
      const lon = el.lon ?? el.center?.lon;
      if (!lat || !lon) return null;
      return {
        id: el.id,
        name: el.tags?.name || el.tags?.description || 'Road Construction / Bottleneck',
        lat,
        lon
      };
    })
    .filter(Boolean);

  return { roadworks, endpoint, cached };
}

function calcDistanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function classifyOsmElement(tags = {}) {
  if (tags.highway === 'bus_stop' || tags.public_transport === 'platform') {
    return { category: 'bus_stop', label: 'Bus Stop', group: 'transport' };
  }
  if (
    tags.station === 'subway' ||
    tags.subway === 'yes' ||
    tags.railway === 'subway_entrance' ||
    (tags.name && /metro/i.test(tags.name))
  ) {
    return { category: 'metro', label: 'Metro Station', group: 'transport' };
  }
  if (tags.railway === 'station' || tags.railway === 'halt') {
    return { category: 'railway', label: 'Railway Station', group: 'transport' };
  }
  if (tags.amenity === 'taxi') {
    return { category: 'auto_taxi', label: 'Auto / Taxi Stand', group: 'transport' };
  }
  if (tags.amenity === 'bicycle_rental') {
    return { category: 'bike_rental', label: 'Bicycle Rental', group: 'transport' };
  }
  if (tags.amenity === 'charging_station') {
    return { category: 'ev_charging', label: 'EV Charging', group: 'transport' };
  }
  if (tags.amenity === 'parking') {
    return { category: 'parking', label: 'Public Parking', group: 'transport' };
  }
  if (tags.amenity === 'fuel') {
    return { category: 'fuel', label: 'Petrol Bunk', group: 'transport' };
  }
  if (tags.amenity === 'hospital' || tags.amenity === 'clinic') {
    return { category: 'hospital', label: 'Hospital / Clinic', group: 'facility' };
  }
  if (tags.amenity === 'pharmacy') {
    return { category: 'pharmacy', label: 'Pharmacy', group: 'facility' };
  }
  if (tags.amenity === 'police') {
    return { category: 'police', label: 'Police Station', group: 'facility' };
  }
  if (tags.amenity === 'toilets') {
    return { category: 'toilet', label: tags.wheelchair === 'yes' ? 'Accessible Toilet' : 'Public Toilet', group: 'facility' };
  }
  if (tags.highway === 'elevator') {
    return { category: 'elevator', label: 'Elevator / Lift', group: 'facility' };
  }
  return { category: 'other', label: 'Mobility Point', group: 'transport' };
}

export async function fetchNearbyMobility(lat, lon, radiusMeters = 1000) {
  const safeRadius = Math.min(Math.max(Number(radiusMeters) || 1000, 200), 5000);
  const ql = `
[out:json][timeout:8];
(
  node["highway"="bus_stop"](around:${safeRadius},${lat},${lon});
  node["railway"~"station|halt|subway_entrance"](around:${safeRadius},${lat},${lon});
  node["amenity"~"taxi|bicycle_rental|charging_station|parking|fuel|hospital|pharmacy|police|toilets"](around:${safeRadius},${lat},${lon});
  node["highway"="elevator"](around:${safeRadius},${lat},${lon});
);
out 40;
`.trim();

  const cacheKey = `nearby:${lat.toFixed(3)}:${lon.toFixed(3)}:${safeRadius}`;
  const { endpoint, cached, raw } = await queryOverpass(ql, cacheKey, 5 * 60 * 1000);

  const items = (raw.elements || [])
    .map((el) => {
      const elLat = el.lat ?? el.center?.lat;
      const elLon = el.lon ?? el.center?.lon;
      if (!elLat || !elLon) return null;
      const tags = el.tags || {};
      const cls = classifyOsmElement(tags);
      const addressParts = [tags['addr:street'], tags['addr:suburb'], tags['addr:city']].filter(Boolean);
      return {
        id: `${el.type}-${el.id}`,
        name: tags.name || tags['name:en'] || tags.operator || cls.label,
        category: cls.category,
        categoryLabel: cls.label,
        group: cls.group,
        lat: elLat,
        lon: elLon,
        distanceMeters: calcDistanceMeters(lat, lon, elLat, elLon),
        address: tags['addr:full'] || addressParts.join(', ') || 'OpenStreetMap location',
        wheelchair: tags.wheelchair || (tags.highway === 'elevator' ? 'yes' : 'unknown'),
        source: 'OpenStreetMap (Overpass API)'
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.distanceMeters - b.distanceMeters);

  return { items, radiusMeters: safeRadius, endpoint, cached, isDemo: false };
}
