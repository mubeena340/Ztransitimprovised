import React, { useEffect, useMemo, useState } from 'react';
import {
  LocateFixed,
  MapPin,
  Navigation,
  RefreshCw,
  Search,
  Accessibility
} from 'lucide-react';
import { api } from '../api/client';
import MapView from '../components/MapView';
import SearchAutocomplete from '../components/SearchAutocomplete';

const RADIUS_OPTIONS = [
  { value: 500, label: '500 m' },
  { value: 1000, label: '1 km' },
  { value: 3000, label: '3 km' },
  { value: 5000, label: '5 km' }
];

const CATEGORY_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'transport', label: 'All Transport' },
  { id: 'facility', label: 'Essential Facilities' },
  { id: 'bus_stop', label: 'Bus Stops' },
  { id: 'metro', label: 'Metro' },
  { id: 'railway', label: 'Railway' },
  { id: 'auto_taxi', label: 'Auto / Taxi' },
  { id: 'bike_rental', label: 'Bike Rental' },
  { id: 'ev_charging', label: 'EV Charging' },
  { id: 'fuel', label: 'Petrol Bunks' },
  { id: 'parking', label: 'Parking' },
  { id: 'hospital', label: 'Hospitals' },
  { id: 'pharmacy', label: 'Pharmacies' },
  { id: 'police', label: 'Police' },
  { id: 'toilet', label: 'Toilets' },
  { id: 'elevator', label: 'Elevators' }
];

const PLACE_SUGGESTIONS = [
  'Restaurant',
  'Hotel',
  'Hospital',
  'Pharmacy',
  'ATM',
  'Petrol Bunk',
  'Metro Station',
  'Bus Stop',
  'Railway Station',
  'Auto Stand',
  'EV Charging',
  'Parking',
  'Police Station',
  'Public Toilet',
  'Supermarket',
  'Shopping Mall',
  'Temple',
  'Park'
];

function formatDistance(meters) {
  if (meters == null) return '—';
  return meters < 1000 ? `${meters} m` : `${(meters / 1000).toFixed(2)} km`;
}

export default function NearbyMobilityPage({ cityId, currentCity }) {
  const [locationText, setLocationText] = useState(currentCity?.name || 'Chennai');
  const [coords, setCoords] = useState(
    currentCity?.center ? { lat: currentCity.center[0], lon: currentCity.center[1] } : { lat: 13.0827, lon: 80.2707 }
  );
  const [usingGps, setUsingGps] = useState(false);
  const [gpsStatus, setGpsStatus] = useState('');
  const [radius, setRadius] = useState(1000);
  const [category, setCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedItem, setSelectedItem] = useState(null);
  const [dataNote, setDataNote] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);

  useEffect(() => {
    if (!usingGps && currentCity?.center) {
      setCoords({ lat: currentCity.center[0], lon: currentCity.center[1] });
      setLocationText(currentCity.name);
    }
  }, [cityId, currentCity, usingGps]);

  const loadNearby = async (targetCoords = coords, targetRadius = radius) => {
    if (!targetCoords?.lat || !targetCoords?.lon) return;
    setLoading(true);
    setError('');
    setDataNote('');
    try {
      const res = await api.getNearbyMobility(cityId, targetCoords.lat, targetCoords.lon, targetRadius);
      setItems(res.items || []);
      if (res.note) setDataNote(res.note);
    } catch (err) {
      setError(err.message || 'Failed to load nearby mobility');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNearby(coords, radius);
  }, [coords.lat, coords.lon, radius, cityId]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 3) return;
    const hasLocalMatch = items.some(
      (item) =>
        item.name.toLowerCase().includes(q.toLowerCase()) ||
        item.categoryLabel.toLowerCase().includes(q.toLowerCase())
    );
    if (hasLocalMatch) return;
    const timer = setTimeout(() => {
      handleCustomSearch();
    }, 500);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleRequestGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Geolocation not supported by browser; using city center.');
      return;
    }
    setGpsStatus('Detecting GPS location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        setUsingGps(true);
        setCoords(next);
        setLocationText('My Current GPS Location');
        setGpsStatus('GPS active');
      },
      () => {
        setUsingGps(false);
        setGpsStatus('Location permission denied; using selected city center.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const matchingSuggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return PLACE_SUGGESTIONS.filter(
      (s) => s.toLowerCase().includes(q) || s.toLowerCase().startsWith(q.slice(0, 3))
    ).slice(0, 6);
  }, [searchQuery]);

  const handleCustomSearch = async (e, overrideQuery = null) => {
    if (e) e.preventDefault();
    const q = (overrideQuery ?? searchQuery).trim();
    if (!q) return;
    setShowSuggestions(false);
    setLoading(true);
    try {
      const res = await api.searchNearbyPlaces(coords.lat, coords.lon, radius, q);
      if (res.items?.length) {
        setItems(res.items);
        setCategory('all');
        setDataNote(`Showing live OpenStreetMap results for "${q}"`);
      } else {
        setDataNote(`No "${q}" found within ${radius / 1000} km. Try increasing radius.`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesCat =
        category === 'all' ||
        (category === 'transport' && item.group === 'transport') ||
        (category === 'facility' && item.group === 'facility') ||
        item.category === category;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.categoryLabel.toLowerCase().includes(q) ||
        item.address.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [items, category, searchQuery]);

  const mapStands = useMemo(
    () =>
      filteredItems.slice(0, 60).map((it) => ({
        id: it.id,
        name: `${it.name} (${it.categoryLabel})`,
        type: it.categoryLabel,
        lat: it.lat,
        lon: it.lon
      })),
    [filteredItems]
  );

  return (
    <div className="split-view">
      <div className="card-box">
        <div className="card-header">
          <div>
            <h3>Nearby Mobility & Essential Facilities</h3>
            <div className="item-sub">
              Live OpenStreetMap discovery within {RADIUS_OPTIONS.find((r) => r.value === radius)?.label}
            </div>
          </div>
          <button type="button" className="btn btn-sm" onClick={() => loadNearby()} disabled={loading}>
            <RefreshCw size={14} />
            <span>{loading ? 'Loading...' : 'Refresh'}</span>
          </button>
        </div>

        {/* Location Controls */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 8, alignItems: 'center' }}>
          <SearchAutocomplete
            cityId={cityId}
            mode="bus"
            placeholder="Search or enter location..."
            value={locationText}
            onChange={(v) => {
              setUsingGps(false);
              setLocationText(v);
            }}
            onSelect={(it) => {
              setUsingGps(false);
              setCoords({ lat: it.lat, lon: it.lon });
              setLocationText(it.name);
              setGpsStatus('');
            }}
          />
          <button type="button" className="btn btn-outline btn-sm" onClick={handleRequestGps}>
            <LocateFixed size={14} />
            <span>GPS</span>
          </button>
        </div>
        {gpsStatus && <div className="item-sub" style={{ marginBottom: 8 }}>{gpsStatus}</div>}

        {/* Radius Selector */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
          {RADIUS_OPTIONS.map((r) => (
            <button
              key={r.value}
              type="button"
              className={`btn btn-sm ${radius === r.value ? '' : 'btn-outline'}`}
              onClick={() => setRadius(r.value)}
            >
              {r.label}
            </button>
          ))}
        </div>

        {/* Search & Category Filters */}
        <form onSubmit={handleCustomSearch} style={{ display: 'flex', gap: 6, marginBottom: 10, position: 'relative' }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <Search size={14} style={{ position: 'absolute', left: 10, top: 11, color: '#64748b' }} />
            <input
              type="text"
              className="input"
              style={{ paddingLeft: 30, width: '100%' }}
              placeholder="Filter or search anything (e.g. restaurant, hotel, ATM)..."
              value={searchQuery}
              onFocus={() => setShowSuggestions(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setShowSuggestions(true);
              }}
            />
            {showSuggestions && matchingSuggestions.length > 0 && (
              <div
                style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0,
                  right: 0,
                  background: '#fff',
                  border: '1px solid #cbd5e1',
                  borderRadius: 8,
                  boxShadow: '0 8px 20px rgba(0,0,0,0.08)',
                  zIndex: 30,
                  marginTop: 4
                }}
              >
                {matchingSuggestions.map((sug) => (
                  <button
                    key={sug}
                    type="button"
                    style={{
                      display: 'block',
                      width: '100%',
                      textAlign: 'left',
                      padding: '8px 12px',
                      background: 'transparent',
                      border: 'none',
                      borderBottom: '1px solid #f1f5f9',
                      cursor: 'pointer',
                      fontSize: 13
                    }}
                    onClick={() => {
                      setSearchQuery(sug);
                      handleCustomSearch(null, sug);
                    }}
                  >
                    Search nearby <strong>{sug}</strong>
                  </button>
                ))}
              </div>
            )}
          </div>
          <button type="submit" className="btn btn-sm" disabled={loading || !searchQuery.trim()}>
            Search
          </button>
        </form>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
          {CATEGORY_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`badge ${category === f.id ? 'badge-blue' : ''}`}
              style={{ cursor: 'pointer', border: '1px solid #cbd5e1' }}
              onClick={() => setCategory(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        {error && <div className="badge badge-red" style={{ marginBottom: 10 }}>{error}</div>}
        {dataNote && <div className="badge badge-amber" style={{ marginBottom: 10 }}>{dataNote}</div>}

        <div className="item-sub" style={{ marginBottom: 8 }}>
          Showing {filteredItems.length} of {items.length} places · Source: OpenStreetMap
        </div>

        <div className="list" style={{ maxHeight: 420, overflowY: 'auto' }}>
          {!loading && filteredItems.length === 0 && (
            <div className="item-card">
              <div className="item-sub">No matching places found within this radius. Try increasing the radius to 3 km or 5 km.</div>
            </div>
          )}
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className="item-card"
              style={{
                cursor: 'pointer',
                borderColor: selectedItem?.id === item.id ? '#2563eb' : undefined
              }}
              onClick={() => setSelectedItem(item)}
            >
              <div>
                <div className="item-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <MapPin size={14} />
                  <span>{item.name}</span>
                </div>
                <div className="item-sub">
                  {formatDistance(item.distanceMeters)} · {item.address}
                </div>
                {item.wheelchair === 'yes' && (
                  <div className="item-sub" style={{ color: '#059669', display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                    <Accessibility size={12} />
                    <span>Wheelchair Accessible</span>
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                <span className={`badge ${item.group === 'facility' ? 'badge-green' : 'badge-amber'}`}>
                  {item.categoryLabel}
                </span>
                <a
                  href={`https://www.openstreetmap.org/directions?from=${coords.lat},${coords.lon}&to=${item.lat},${item.lon}`}
                  target="_blank"
                  rel="noreferrer"
                  className="item-sub"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: '#2563eb' }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <Navigation size={11} />
                  <span>Directions</span>
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="map-card">
        <MapView
          center={selectedItem ? [selectedItem.lat, selectedItem.lon] : [coords.lat, coords.lon]}
          userLocation={coords}
          stands={mapStands}
          height="620px"
        />
      </div>
    </div>
  );
}
