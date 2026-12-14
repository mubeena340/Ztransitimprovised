import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Bus,
  CarFront,
  CloudRain,
  Globe,
  Leaf,
  Loader2,
  LocateFixed,
  Navigation,
  PhoneCall,
  Radio,
  Scale,
  Search,
  ShieldAlert,
  Ship,
  TrainFront,
  Users
} from 'lucide-react';
import { api } from './api/client.js';
import Sidebar from './components/Sidebar.jsx';
import MapView from './components/MapView.jsx';
import SearchAutocomplete from './components/SearchAutocomplete.jsx';
import ApiInspector from './components/ApiInspector.jsx';
import NearbyMobilityPage from './pages/NearbyMobilityPage.jsx';
import CommunityPage from './pages/CommunityPage.jsx';
import FareCostPage from './pages/FareCostPage.jsx';
import AvailabilityPage from './pages/AvailabilityPage.jsx';
import TravelHistoryPage from './pages/TravelHistoryPage.jsx';
import SafetyCentrePage from './pages/SafetyCentrePage.jsx';
import ProfileSettingsPage from './pages/ProfileSettingsPage.jsx';

const POPULAR_ROUTES = [
  { cityId: 'chennai', from: 'Chennai Central', to: 'Guindy', label: 'Chennai Central → Guindy', modes: 'Metro · Bus · Rail', price: 'From ₹10' },
  { cityId: 'delhi', from: 'Connaught Place', to: 'Kashmere Gate', label: 'Connaught Place → Kashmere Gate', modes: 'Metro · Bus', price: 'From ₹10' },
  { cityId: 'mumbai', from: 'Churchgate', to: 'Bandra', label: 'Churchgate → Bandra', modes: 'Local · Metro · Bus', price: 'From ₹10' },
  { cityId: 'bengaluru', from: 'Majestic', to: 'Indiranagar', label: 'Majestic → Indiranagar', modes: 'Metro · BMTC', price: 'From ₹15' }
];

const LANG_TEXT = {
  en: { heroTitle: "India's Unified Mobility Platform", heroSub: 'One App. Every Transport. One Seamless Journey.', findBtn: 'Find Best Routes' },
  ta: { heroTitle: 'இந்தியாவின் ஒருங்கிணைந்த போக்குவரத்து தளம்', heroSub: 'ஒரே செயலி. அனைத்து போக்குவரத்தும். எளிதான பயணம்.', findBtn: 'சிறந்த வழிகளைக் காண்க' },
  hi: { heroTitle: 'भारत का एकीकृत मोबिलिटी प्लेटफॉर्म', heroSub: 'एक ऐप। हर परिवहन। सुगम यात्रा।', findBtn: 'सर्वोत्तम मार्ग खोजें' }
};

export default function App() {
  const [cities, setCities] = useState([]);
  const [cityId, setCityId] = useState('chennai');
  const [activePage, setActivePage] = useState('home');
  const [lang, setLang] = useState('en');
  const [largeText, setLargeText] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [weather, setWeather] = useState(null);
  const [apiMeta, setApiMeta] = useState(null);
  const [globalQuery, setGlobalQuery] = useState('');

  // City Transit (Intra-City) & Intercity Plan Journey
  const [fromInput, setFromInput] = useState('Chennai Central');
  const [fromCoords, setFromCoords] = useState(null);
  const [toInput, setToInput] = useState('Guindy');
  const [planDate, setPlanDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [plan, setPlan] = useState(null);
  const [activeTrip, setActiveTrip] = useState(null);
  const [activeLegIdx, setActiveLegIdx] = useState(0);

  // Intercity Plan Journey (RedBus/IRCTC/MakeMyTrip style)
  const [icFrom, setIcFrom] = useState('Chennai');
  const [icTo, setIcTo] = useState('Madurai');
  const [icData, setIcData] = useState(null);
  const [icModeFilter, setIcModeFilter] = useState('all'); // all | bus | train | cab | flight
  const [icTimeFilter, setIcTimeFilter] = useState('all'); // all | day | night | am | pm
  const [icAcFilter, setIcAcFilter] = useState('all'); // all | ac | non-ac
  const [icSeatFilter, setIcSeatFilter] = useState('all'); // all | sleeper | seater
  const [icSort, setIcSort] = useState('cheapest'); // cheapest | fastest | earliest
  const [icShowMap, setIcShowMap] = useState(false);
  const [selectedTrip, setSelectedTrip] = useState(null);
  const [selectedTripLive, setSelectedTripLive] = useState(null);
  const [selectedTripLoading, setSelectedTripLoading] = useState(false);

  // Explore Transport
  const [explorerMode, setExplorerMode] = useState('bus');
  const [modeQuery, setModeQuery] = useState('');
  const [modeRoutes, setModeRoutes] = useState([]);
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [routeStops, setRouteStops] = useState([]);
  const [intercityFrom, setIntercityFrom] = useState('Chennai');
  const [intercityTo, setIntercityTo] = useState('Madurai');
  const [intercityTrains, setIntercityTrains] = useState([]);

  // Live Tracking
  const [liveTab, setLiveTab] = useState('bus');
  const [liveBusQuery, setLiveBusQuery] = useState('21G');
  const [liveRoute, setLiveRoute] = useState(null);
  const [liveStops, setLiveStops] = useState([]);
  const [trainQuery, setTrainQuery] = useState('12622');
  const [trainLive, setTrainLive] = useState(null);
  const [flightsData, setFlightsData] = useState(null);

  // Community & Blogger Trip Reports
  const [reports, setReports] = useState([]);
  const [repForm, setRepForm] = useState({
    from: '', to: '', mode: 'auto', costRs: '', durationMins: '', crowdLevel: 'Seats Available', authorName: '', notes: ''
  });

  // Nearby Mobility & Fare
  const [stands, setStands] = useState([]);
  const [fareKm, setFareKm] = useState(10);
  const [splitCount, setSplitCount] = useState(3);

  // Travel History
  const [history, setHistory] = useState(() => {
    try { return JSON.parse(localStorage.getItem('ztransit_history') || '[]'); } catch { return []; }
  });

  const currentCity = cities.find((c) => c.id === cityId) || {
    id: 'chennai', name: 'Chennai', state: 'Tamil Nadu', center: [13.0827, 80.2707],
    feeds: { bus: { label: 'MTC Bus' }, metro: { label: 'Chennai Metro' }, rail: { label: 'Suburban Rail' } },
    tariffs: { autoBaseRs: 50, autoBaseKm: 1.8, autoPerKmRs: 18, cabBaseRs: 60, cabPerKmRs: 20 }
  };

  useEffect(() => {
    api.getCities().then((res) => setCities(res.cities || [])).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    api.getWeather(cityId).then(setWeather).catch(() => setWeather(null));
    setPlan(null);
    setSelectedRoute(null);
    setRouteStops([]);
    if (activePage === 'explore') loadModeRoutes(explorerMode, '');
    if (activePage === 'nearby') loadStands();
    if (activePage === 'community') loadCommunityReports();
  }, [cityId]);

  async function runCityTransit(overrideCity = cityId, overrideFrom = fromInput, overrideTo = toInput, overrideCoords = fromCoords) {
    if ((!overrideFrom.trim() && !overrideCoords) || !overrideTo.trim()) return;
    setLoading(true);
    setError('');
    setActivePage('city-transit');
    try {
      const res = await api.planSmartJourney(overrideCity, overrideFrom, overrideTo, overrideCoords);
      setPlan(res);
      setActiveTrip(null);
      setActiveLegIdx(0);
      setApiMeta(res.apiMeta);

      const bestCo2 = Math.max(0, ...(res.journeys || []).map((o) => o.co2SavedGrams || 0));
      const newEntry = {
        id: Date.now(), city: res.city, from: overrideFrom, to: overrideTo,
        distanceKm: res.route.distanceKm, co2SavedGrams: bestCo2,
        at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      const updated = [newEntry, ...history].slice(0, 15);
      setHistory(updated);
      localStorage.setItem('ztransit_history', JSON.stringify(updated));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function runIntercityCompare(f = icFrom, t = icTo, d = planDate) {
    if (!f.trim() || !t.trim()) return;
    setLoading(true);
    setError('');
    setSelectedTrip(null);
    setSelectedTripLive(null);
    setActivePage('planner');
    try {
      const res = await api.compareIntercity(f, t, d);
      setIcData(res);
      setApiMeta(res.apiMeta);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function openTripDetail(item) {
    setSelectedTrip(item);
    setSelectedTripLive(null);
    if (item.mode === 'train' && item.number) {
      setSelectedTripLoading(true);
      try {
        const res = await api.getLiveTrain(item.number);
        setSelectedTripLive(res);
        setApiMeta(res.apiMeta);
      } catch {
        setSelectedTripLive(null);
      } finally {
        setSelectedTripLoading(false);
      }
    } else if (item.mode === 'flight' && !flightsData) {
      loadLiveFlights();
    }
  }

  function handleGps() {
    if (!navigator.geolocation) { setError('Geolocation is not supported on this device.'); return; }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lon = Number(pos.coords.longitude.toFixed(5));
        setFromCoords({ lat, lon });
        try {
          const rev = await api.reverseGeocode(lat, lon);
          setFromInput(rev.friendlyName || 'Current GPS Location');
        } catch {
          setFromInput('Current GPS Location');
        } finally {
          setLoading(false);
        }
      },
      (err) => { setError(`GPS error: ${err.message}`); setLoading(false); }
    );
  }

  async function loadModeRoutes(mode, q = modeQuery) {
    setLoading(true);
    setError('');
    setSelectedRoute(null);
    setRouteStops([]);
    try {
      const res = await api.getModeRoutes(cityId, mode, q, 40);
      setModeRoutes(res.routes || []);
      setApiMeta(res.apiMeta);
    } catch (err) { setModeRoutes([]); setError(err.message); }
    finally { setLoading(false); }
  }

  async function openRoute(mode, route) {
    setLoading(true);
    setError('');
    try {
      const res = await api.getModeRouteDetails(cityId, mode, route.id);
      setSelectedRoute(res.route);
      setRouteStops(res.stops || []);
      setApiMeta(res.apiMeta);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  async function searchIntercityTrains(e) {
    if (e) e.preventDefault();
    if (!intercityFrom.trim() || !intercityTo.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.getTrainsBetween(intercityFrom, intercityTo);
      setIntercityTrains(res.trains || []);
      setApiMeta(res.apiMeta);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  async function trackLiveBus(q = liveBusQuery) {
    if (!q.trim()) return;
    setLoading(true);
    setError('');
    try {
      const searchRes = await api.getModeRoutes(cityId, 'bus', q.trim(), 5);
      const match = searchRes.routes?.[0];
      if (match) {
        const detail = await api.getModeRouteDetails(cityId, 'bus', match.id);
        setLiveRoute(detail.route);
        setLiveStops(detail.stops || []);
        setApiMeta(detail.apiMeta);
      } else { setLiveRoute(null); setLiveStops([]); }
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  async function checkLiveTrain(e) {
    if (e) e.preventDefault();
    if (!trainQuery.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.getLiveTrain(trainQuery);
      setTrainLive(res);
      setApiMeta(res.apiMeta);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  async function loadLiveFlights() {
    setLoading(true);
    setError('');
    try {
      const res = await api.getLiveFlights(40);
      setFlightsData(res);
      setApiMeta(res.apiMeta);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  async function loadCommunityReports() {
    try { const res = await api.getCommunityReports(cityId); setReports(res.reports || []); } catch {}
  }

  async function submitCommunityReport(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await api.postCommunityReport({ ...repForm, cityId, city: currentCity.name });
      setRepForm({ from: '', to: '', mode: 'auto', costRs: '', durationMins: '', crowdLevel: 'Seats Available', authorName: '', notes: '' });
      await loadCommunityReports();
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  async function loadStands() {
    setLoading(true);
    setError('');
    try {
      const res = await api.getStands(cityId);
      setStands(res.stands || []);
      setApiMeta(res.apiMeta);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  function navigate(page) {
    setError('');
    setActivePage(page);
    if (page === 'explore') loadModeRoutes(explorerMode, '');
    if (page === 'live') trackLiveBus(liveBusQuery);
    if (page === 'nearby') loadStands();
    if (page === 'community') loadCommunityReports();
  }

  const totalDistanceKm = history.reduce((acc, h) => acc + (Number(h.distanceKm) || 0), 0);
  const totalCo2Grams = history.reduce((acc, h) => acc + (Number(h.co2SavedGrams) || 0), 0);
  const t = currentCity.tariffs || { autoBaseRs: 50, autoBaseKm: 1.8, autoPerKmRs: 18, cabBaseRs: 60, cabPerKmRs: 20 };
  const calcAuto = Math.round(t.autoBaseRs + Math.max(0, fareKm - t.autoBaseKm) * t.autoPerKmRs);
  const calcCab = Math.round(t.cabBaseRs + fareKm * t.cabPerKmRs);
  const L = LANG_TEXT[lang] || LANG_TEXT.en;
  const nearestExploreStop = findNearestStop(routeStops, fromCoords);
  const nearestLiveStop = findNearestStop(liveStops, fromCoords);
  const standOrigin = fromCoords || { lat: currentCity.center[0], lon: currentCity.center[1] };
  const sortedStands = [...stands].map((s) => ({ ...s, distanceMeters: findNearestStop([s], standOrigin)?.distanceMeters ?? null })).sort((a, b) => (a.distanceMeters ?? 999999) - (b.distanceMeters ?? 999999));

  return (
    <div className="layout" style={{ fontSize: largeText ? '17px' : '15px' }}>
      <Sidebar activePage={activePage} onNavigate={navigate} totalCo2SavedGrams={totalCo2Grams} />

      <div className="main-area">
        <header className="topbar">
          <form className="global-search" onSubmit={(e) => { e.preventDefault(); if (!globalQuery.trim()) return; setExplorerMode('bus'); setModeQuery(globalQuery); setActivePage('explore'); loadModeRoutes('bus', globalQuery); }}>
            <Search size={16} color="#64748b" />
            <input placeholder="Search for buses, trains, metro, cabs..." value={globalQuery} onChange={(e) => setGlobalQuery(e.target.value)} />
          </form>

          <div className="topbar-right">
            <select className="city-select" value={cityId} onChange={(e) => setCityId(e.target.value)}>
              {cities.length > 0 ? cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>) : <option value="chennai">Chennai</option>}
            </select>
            {weather && <div className="weather-pill" title={weather.advisory}><CloudRain size={14} /><span>{weather.tempC}°C</span></div>}
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setLang((p) => (p === 'en' ? 'ta' : p === 'ta' ? 'hi' : 'en'))}><Globe size={14} /><span>{lang.toUpperCase()}</span></button>
          </div>
        </header>

        <main className="page-content">
          {error && <div className="alert alert-error">{error}</div>}

          {activePage === 'home' && (
            <>
              <section className="hero-banner">
                <div><h2>{L.heroTitle}</h2><p>{L.heroSub}</p></div>
                <span className="badge badge-green" style={{ fontSize: '0.8rem', padding: '6px 12px' }}>12 Indian Cities · Live Open Data</span>
              </section>

              <div className="grid-row-1">
                <div className="card-box">
                  <div className="card-header"><h3>Plan Your Journey</h3><span className="badge">AI Smart Planner</span></div>
                  <form className="planner-row" onSubmit={(e) => { e.preventDefault(); runCityTransit(); }}>
                    <div style={{ display: 'flex', gap: 5 }}>
                      <SearchAutocomplete cityId={cityId} mode="bus" placeholder="From" value={fromInput} onChange={(v) => { setFromCoords(null); setFromInput(v); }} onSelect={(it) => { setFromCoords({ lat: it.lat, lon: it.lon }); setFromInput(it.name); }} />
                      <button type="button" className="btn btn-outline btn-sm" onClick={handleGps} title="Use My GPS"><LocateFixed size={14} /></button>
                    </div>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => { setFromCoords(null); setFromInput(toInput); setToInput(fromInput); }}><ArrowLeftRight size={14} /></button>
                    <SearchAutocomplete cityId={cityId} mode="bus" placeholder="To" value={toInput} onChange={setToInput} onSelect={(it) => setToInput(it.name)} />
                    <button className="btn" type="submit" disabled={loading}>{loading ? <Loader2 size={15} /> : <span>{L.findBtn} →</span>}</button>
                  </form>

                  <div className="mode-tiles-grid">
                    <div className="mode-tile" onClick={() => { setIcModeFilter('bus'); runIntercityCompare('Chennai', 'Madurai'); }}><Bus size={18} color="#0d9488" /><div className="mode-tile-name">Intercity Bus</div><div className="mode-tile-price">TNSTC / SETC</div></div>
                    <div className="mode-tile" onClick={() => { setIcModeFilter('train'); runIntercityCompare('Chennai', 'Madurai'); }}><TrainFront size={18} color="#2563eb" /><div className="mode-tile-name">Train</div><div className="mode-tile-price">All-India</div></div>
                    <div className="mode-tile" onClick={() => navigate('city-transit')}><TrainFront size={18} color="#7c3aed" /><div className="mode-tile-name">Metro</div><div className="mode-tile-price">City Transit</div></div>
                    <div className="mode-tile" onClick={() => navigate('fare')}><CarFront size={18} color="#0284c7" /><div className="mode-tile-name">Taxi</div><div className="mode-tile-price">From ₹{t.cabBaseRs}</div></div>
                    <div className="mode-tile" onClick={() => navigate('nearby')}><CarFront size={18} color="#d97706" /><div className="mode-tile-name">Auto</div><div className="mode-tile-price">From ₹{t.autoBaseRs}</div></div>
                    <div className="mode-tile" onClick={() => { setLiveTab('flight'); navigate('live'); loadLiveFlights(); }}><Ship size={18} color="#059669" /><div className="mode-tile-name">Flights</div><div className="mode-tile-price">Live Radar</div></div>
                  </div>
                </div>

                <div className="card-dark">
                  <div className="card-header"><h3>Live Tracking</h3><button type="button" className="btn btn-teal btn-sm" onClick={() => navigate('live')}>View Map →</button></div>
                  <div style={{ fontSize: '0.84rem', color: '#cbd5e1', marginBottom: 10 }}>Track real bus schedules ({currentCity.name}) or Indian Railways via RailRadar.</div>
                  <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
                    <input className="input" placeholder="Bus no. (e.g. 21G)" value={liveBusQuery} onChange={(e) => setLiveBusQuery(e.target.value)} />
                    <button type="button" className="btn btn-teal" onClick={() => { setActivePage('live'); trackLiveBus(liveBusQuery); }}>Track</button>
                  </div>
                  {weather && <div style={{ fontSize: '0.76rem', color: '#99f6e4' }}>Weather: {weather.tempC}°C · {weather.advisory}</div>}
                </div>
              </div>

              <div className="grid-row-2">
                <div className="card-box">
                  <div className="card-header"><h3>Popular Routes</h3><button type="button" className="chip" onClick={() => navigate('planner')}>See All →</button></div>
                  <div className="list">
                    {POPULAR_ROUTES.map((pr, idx) => (
                      <div key={idx} className="item-card" onClick={() => { setCityId(pr.cityId); setFromInput(pr.from); setToInput(pr.to); runCityTransit(pr.cityId, pr.from, pr.to, null); }}>
                        <div><div className="item-title">{pr.label}</div><div className="item-sub">{pr.modes}</div></div>
                        <span className="badge badge-green">{pr.price}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="card-box">
                  <div className="card-header"><h3>Smart Features Just for You</h3></div>
                  <div className="smart-grid">
                    <button type="button" className="smart-tile" onClick={() => navigate('fare')}><Scale size={18} color="#0d9488" /><span>Smart Fare Compare</span></button>
                    <button type="button" className="smart-tile" onClick={() => navigate('availability')}><Users size={18} color="#0284c7" /><span>Crowd Prediction</span></button>
                    <button type="button" className="smart-tile" onClick={() => navigate('planner')}><Leaf size={18} color="#16a34a" /><span>Carbon Footprint</span></button>
                    <button type="button" className="smart-tile" onClick={() => navigate('fare')}><Users size={18} color="#7c3aed" /><span>Group Travel Split</span></button>
                    <button type="button" className="smart-tile" onClick={() => navigate('safety')}><ShieldAlert size={18} color="#dc2626" /><span>Safety & SOS</span></button>
                    <button type="button" className="smart-tile" onClick={() => navigate('settings')}><Globe size={18} color="#0d9488" /><span>Multi-Language</span></button>
                  </div>
                </div>

                <div className="card-box">
                  <div className="card-header"><h3>Recent Trips</h3><button type="button" className="chip" onClick={() => navigate('history')}>View All →</button></div>
                  <div className="list">
                    {history.slice(0, 3).map((h) => (
                      <div key={h.id} className="item-card" onClick={() => runCityTransit(cityId, h.from, h.to, null)}>
                        <div><div className="item-title">{h.from} → {h.to}</div><div className="item-sub">{h.city} · {h.distanceKm} km · {h.at}</div></div>
                        <span className="badge badge-green">-{h.co2SavedGrams}g CO₂</span>
                      </div>
                    ))}
                    {history.length === 0 && <div className="alert alert-info">Your planned journeys will appear here automatically.</div>}
                  </div>
                </div>
              </div>

              <div className="grid-row-3">
                <div className="card-dark">
                  <div className="card-header"><h3>Your Journey Overview</h3></div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, textAlign: 'center' }}>
                    <div><div style={{ fontSize: '1.2rem', fontWeight: 800 }}>{history.length}</div><div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>Trips Planned</div></div>
                    <div><div style={{ fontSize: '1.2rem', fontWeight: 800 }}>{totalDistanceKm.toFixed(0)} km</div><div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>Distance</div></div>
                    <div><div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#34d399' }}>{(totalCo2Grams / 1000).toFixed(1)} kg</div><div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>CO₂ Saved</div></div>
                  </div>
                </div>
                <div className="card-box" style={{ padding: 0, overflow: 'hidden' }}>
                  <div style={{ padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><strong style={{ fontSize: '0.9rem' }}>India Mobility Map</strong><button type="button" className="chip" onClick={() => navigate('planner')}>Full Map →</button></div>
                  <MapView center={currentCity.center} height="120px" />
                </div>
                <div className="card-box">
                  <div className="card-header"><h3>Quick Access</h3></div>
                  <div className="quick-grid">
                    <button type="button" className="quick-btn" onClick={() => navigate('live')}>Track Vehicle</button>
                    <button type="button" className="quick-btn" onClick={() => navigate('availability')}>Seat Check</button>
                    <button type="button" className="quick-btn" onClick={() => navigate('nearby')}>Auto & Bikes</button>
                    <button type="button" className="quick-btn" onClick={() => navigate('fare')}>Fare Splitter</button>
                  </div>
                </div>
                <div className="card-box" style={{ background: 'linear-gradient(135deg, #ecfdf5, #d1fae5)' }}>
                  <div className="card-header"><h3>Go Green with ZTransit</h3><Leaf size={18} color="#059669" /></div>
                  <p style={{ margin: '0 0 10px', fontSize: '0.8rem', color: '#065f46' }}>Metro & City Buses cut CO₂ emissions by up to 80% compared to solo cab rides.</p>
                  <button type="button" className="btn btn-teal btn-sm" onClick={() => navigate('planner')}>Compare Green Options →</button>
                </div>
              </div>
            </>
          )}

          {/* PLAN JOURNEY: OUTER-STATION / CITY-TO-CITY (REDBUS / IRCTC / MAKEMYTRIP STYLE) */}
          {activePage === 'planner' && (
            <>
              <div className="card-box">
                <div className="card-header">
                  <div>
                    <h3>Plan Journey — Outer Stations & Intercity Comparison</h3>
                    <div className="item-sub">Compare Intercity Bus, Indian Railways & Outstation Cab side-by-side</div>
                  </div>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setIcShowMap((v) => !v)}>
                    {icShowMap ? 'Hide Map' : 'Show Map'}
                  </button>
                </div>

                <form
                  className="planner-row"
                  style={{ marginBottom: 0 }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    runIntercityCompare();
                  }}
                >
                  <input className="input" placeholder="From City / Station (e.g. Chennai)" value={icFrom} onChange={(e) => setIcFrom(e.target.value)} />
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => { setIcFrom(icTo); setIcTo(icFrom); }}><ArrowLeftRight size={15} /></button>
                  <input className="input" placeholder="To City / Station (e.g. Madurai, Delhi)" value={icTo} onChange={(e) => setIcTo(e.target.value)} />
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      type="date"
                      className="input"
                      style={{ maxWidth: 150 }}
                      value={planDate}
                      onChange={(e) => {
                        const nextDate = e.target.value;
                        setPlanDate(nextDate);
                        if (icFrom.trim() && icTo.trim()) {
                          runIntercityCompare(icFrom, icTo, nextDate);
                        }
                      }}
                    />
                    <button className="btn btn-teal" type="submit" disabled={loading}>
                      {loading ? <Loader2 size={15} /> : <Search size={15} />}
                      <span>Compare All</span>
                    </button>
                  </div>
                </form>
              </div>

              {/* 3 Big Clickable Mode Boxes: Bus | Train | Flight */}
              <div className="compare-banner">
                <div
                  className={`compare-card ${icModeFilter === 'bus' ? 'best' : ''}`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    setIcModeFilter('bus');
                    if (!icData) runIntercityCompare();
                  }}
                >
                  <div>
                    <div className="item-title"><Bus size={16} style={{ verticalAlign: 'middle' }} /> Bus (Intercity)</div>
                    <div className="item-sub">
                      {icData
                        ? icData.comparison.bus.available
                          ? icData.comparison.bus.fareAvailable
                            ? `${icData.comparison.bus.count} buses · RedBus from ₹${icData.comparison.bus.cheapestRs}`
                            : `${icData.comparison.bus.count} buses · Verified GTFS schedules`
                          : 'No state GTFS bus on this route'
                        : 'Click to view Bus options & schedules'}
                    </div>
                  </div>
                  <span className="badge badge-green">Select</span>
                </div>

                <div
                  className={`compare-card ${icModeFilter === 'train' ? 'best' : ''}`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    setIcModeFilter('train');
                    if (!icData) runIntercityCompare();
                  }}
                >
                  <div>
                    <div className="item-title"><TrainFront size={16} style={{ verticalAlign: 'middle' }} /> Train (Indian Railways)</div>
                    <div className="item-sub">
                      {icData
                        ? icData.comparison.train.available
                          ? `${icData.comparison.train.count} trains · Est. from ₹${icData.comparison.train.cheapestRs}`
                          : 'No direct train found'
                        : 'Click to view Trains & est. fares'}
                    </div>
                  </div>
                  <span className="badge badge-green">Select</span>
                </div>

                <div
                  className={`compare-card ${icModeFilter === 'flight' ? 'best' : ''}`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    setIcModeFilter('flight');
                    if (!icData) runIntercityCompare();
                    loadLiveFlights();
                  }}
                >
                  <div>
                    <div className="item-title"><Ship size={16} style={{ verticalAlign: 'middle' }} /> Flight (Aviasales + Radar)</div>
                    <div className="item-sub">
                      {icData?.comparison?.flight?.available
                        ? `${icData.comparison.flight.count} cached flights · ${icData.comparison.flight.rangeLabel}`
                        : 'Approx. cached fares & live India radar'}
                    </div>
                  </div>
                  <span className="badge badge-green">Select</span>
                </div>
              </div>

              {icShowMap && icData && (
                <div className="map-card">
                  <MapView center={icData.origin ? [icData.origin.lat, icData.origin.lon] : currentCity.center} polyline={icData.polyline || []} origin={icData.origin} destination={icData.destination} height="300px" />
                </div>
              )}

              {icData && selectedTrip && (
                <div className="card-box" style={{ marginBottom: 14 }}>
                  <div className="card-header">
                    <div>
                      <span className="badge" style={{ marginBottom: 4 }}>{selectedTrip.operator} · {selectedTrip.number}</span>
                      <h3 style={{ margin: 0 }}>{selectedTrip.title}</h3>
                    </div>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setSelectedTrip(null)}>
                      ← Back to Results
                    </button>
                  </div>

                  <div className="alert alert-info" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
                    <div>
                      <strong>{formatTime12h(selectedTrip.departureTime)}</strong> ({selectedTrip.fromStation}) →{' '}
                      <strong>{selectedTrip.arrivalTime ? formatTime12h(selectedTrip.arrivalTime) : 'Flexible'}</strong> ({selectedTrip.toStation})
                      {' · '}Duration: <strong>{Math.floor(selectedTrip.durationMinutes / 60)}h {selectedTrip.durationMinutes % 60}m</strong>
                    </div>
                    <div style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--primary-dark)' }}>{selectedTrip.fareLabel}</div>
                  </div>

                  {selectedTrip.mode === 'bus' && (
                    <div style={{ display: 'grid', gap: 10 }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        <span className="badge">{selectedTrip.isAc === true ? 'AC' : selectedTrip.isAc === false ? 'Non-AC' : 'Govt / GTFS'}</span>
                        <span className="badge">{selectedTrip.isSleeper ? 'Sleeper / Semi-Sleeper' : 'Seater'}</span>
                        {selectedTrip.rating && <span className="badge badge-green">★ {selectedTrip.rating} ({selectedTrip.reviews || 0} reviews)</span>}
                        {selectedTrip.isLiveTrackingAvailable && <span className="badge badge-green">Live GPS Enabled</span>}
                      </div>

                      {selectedTrip.seatBreakdown && selectedTrip.seatBreakdown.available !== null && (
                        <div className="item-card">
                          <div>
                            <div className="item-title">Seat Availability Breakdown</div>
                            <div className="item-sub">
                              {selectedTrip.seatBreakdown.available} of {selectedTrip.seatBreakdown.total ?? '--'} seats left
                              {selectedTrip.seatBreakdown.lower !== null ? ` · Lower: ${selectedTrip.seatBreakdown.lower}` : ''}
                              {selectedTrip.seatBreakdown.upper !== null ? ` · Upper: ${selectedTrip.seatBreakdown.upper}` : ''}
                              {selectedTrip.seatBreakdown.window !== null ? ` · Window: ${selectedTrip.seatBreakdown.window}` : ''}
                              {selectedTrip.seatBreakdown.single !== null ? ` · Single: ${selectedTrip.seatBreakdown.single}` : ''}
                            </div>
                          </div>
                        </div>
                      )}

                      {selectedTrip.fareList && selectedTrip.fareList.length > 0 && (
                        <div>
                          <div className="item-sub" style={{ marginBottom: 4, fontWeight: 700 }}>Seat / Berth Fare Tiers</div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                            {selectedTrip.fareList.map((f, idx) => (
                              <span key={idx} className="badge" style={{ background: '#f0fdfa', color: '#0f766e', border: '1px solid #99f6e4' }}>₹{f}</span>
                            ))}
                          </div>
                        </div>
                      )}

                      {selectedTrip.amenities && selectedTrip.amenities.length > 0 && (
                        <div>
                          <div className="item-sub" style={{ marginBottom: 4, fontWeight: 700 }}>Amenities</div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                            {selectedTrip.amenities.map((a) => <span key={a} className="badge">{a}</span>)}
                          </div>
                        </div>
                      )}

                      {selectedTrip.offers && selectedTrip.offers.length > 0 && (
                        <div className="alert alert-info">Offers: {selectedTrip.offers.join(' · ')}</div>
                      )}

                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <a className="btn btn-teal btn-sm" href="https://www.redbus.in/" target="_blank" rel="noreferrer">Book on RedBus ↗</a>
                        <a className="btn btn-outline btn-sm" href="https://www.tnstc.in/" target="_blank" rel="noreferrer">Check Official TNSTC ↗</a>
                      </div>
                    </div>
                  )}

                  {selectedTrip.mode === 'train' && (
                    <div style={{ display: 'grid', gap: 10 }}>
                      {selectedTrip.fareClasses && selectedTrip.fareClasses.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          {selectedTrip.fareClasses.map((fc) => (
                            <span key={fc.code} className="badge" style={{ background: '#f0fdfa', color: '#0f766e', border: '1px solid #99f6e4' }}>
                              {fc.label} ({fc.code}): ₹{fc.priceRs}
                            </span>
                          ))}
                        </div>
                      )}
                      {selectedTripLoading && <div className="alert alert-info">Loading live RailRadar running status...</div>}
                      {!selectedTripLoading && selectedTripLive?.data && (
                        <div className="list" style={{ maxHeight: 360 }}>
                          <div className="alert alert-info">
                            <strong>Live Status (RailRadar):</strong>{' '}
                            {selectedTripLive.data.delayMinutes > 0 ? `${selectedTripLive.data.delayMinutes} min late` : 'On Time'}
                            {selectedTripLive.data.currentLocation ? ` · Now near ${selectedTripLive.data.currentLocation.stationName} (${selectedTripLive.data.currentLocation.stationCode}) · ${selectedTripLive.data.currentLocation.speedKmh ?? 0} km/h` : ''}
                            {selectedTripLive.data.train?.coachPosition ? ` · Coaches: ${selectedTripLive.data.train.coachPosition}` : ''}
                          </div>
                          {(selectedTripLive.data.route || []).filter((st) => st.isHalt).slice(0, 14).map((st) => (
                            <div key={`${st.sequence}-${st.stationCode}`} className="item-card">
                              <div>
                                <div className="item-title">{st.stationName} ({st.stationCode})</div>
                                <div className="item-sub">
                                  {st.status === 'departed' ? 'Departed' : st.status === 'at-station' ? 'At Station' : 'Upcoming'}
                                  {st.platform ? ` · PF ${st.platform}` : ''}
                                  {st.distance ? ` · ${st.distance} km` : ''}
                                </div>
                              </div>
                              <span className="badge">
                                {st.actualArrival ? new Date(st.actualArrival).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }) : st.scheduledArrival ? new Date(st.scheduledArrival).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }) : '--'}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                      {!selectedTripLoading && !selectedTripLive?.data && (
                        <div className="alert alert-warn">{selectedTripLive?.message || selectedTripLive?.error || 'Live RailRadar status not currently active for this train.'}</div>
                      )}
                    </div>
                  )}

                  {selectedTrip.mode === 'flight' && (
                    <div style={{ display: 'grid', gap: 10 }}>
                      <div className="alert alert-info">
                        <strong>Aviasales Cached Fare:</strong> {selectedTrip.fareLabel} · {selectedTrip.secondaryFare}
                        {selectedTrip.gate ? ` · Booking partner: ${selectedTrip.gate}` : ''}
                      </div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {selectedTrip.bookingLink && (
                          <a className="btn btn-teal btn-sm" href={selectedTrip.bookingLink} target="_blank" rel="noreferrer">View Live Flight on Aviasales ↗</a>
                        )}
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => { setLiveTab('flight'); setActivePage('live'); loadLiveFlights(); }}>Open Live India Flight Radar</button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {icData && !selectedTrip && (
                <>
                  {/* Simultaneous Mode Cost & Value Comparison */}
                  <div className="alert alert-info" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <span>
                      <strong>{icData.from} → {icData.to} ({icData.distanceKm} km)</strong>
                      {icData.selectedDate ? ` · ${icData.dayOfWeek ? `${icData.dayOfWeek}, ` : ''}${icData.selectedDate}${icData.isToday ? ' (Today · Upcoming first)' : ' (All day)'}` : ''}
                      {' · '}Best Budget Value: <strong>{icData.comparison.bestValueMode.toUpperCase()}</strong>
                      {' · '}Est. Cab: ₹{icData.comparison.cab.cheapestRs}
                    </span>
                    {icModeFilter !== 'all' && (
                      <button type="button" className="chip active" onClick={() => setIcModeFilter('all')}>Show All Modes</button>
                    )}
                  </div>

                  {/* Left Filters + Wide Horizontal Result Cards */}
                  <div className="results-layout">
                    <div className="card-box">
                      <h3 style={{ margin: '0 0 10px', fontSize: '0.95rem' }}>Filter & Sort</h3>
                      <div className="item-sub" style={{ marginBottom: 6 }}>Transport Mode</div>
                      <div className="chips">
                        {['all', 'bus', 'train', 'flight', 'cab'].map((m) => (
                          <button key={m} type="button" className={`chip ${icModeFilter === m ? 'active' : ''}`} onClick={() => setIcModeFilter(m)}>
                            {m === 'all' ? 'All' : m.toUpperCase()}
                          </button>
                        ))}
                      </div>

                      <div className="item-sub" style={{ marginBottom: 6 }}>Travel Window</div>
                      <div className="chips">
                        {[
                          { id: 'all', label: 'All Day' },
                          { id: 'day', label: 'Daytime (6AM–6PM)' },
                          { id: 'night', label: 'Night (6PM–6AM)' }
                        ].map((p) => (
                          <button key={p.id} type="button" className={`chip ${icTimeFilter === p.id ? 'active' : ''}`} onClick={() => setIcTimeFilter(p.id)}>
                            {p.label}
                          </button>
                        ))}
                      </div>

                      {(icModeFilter === 'all' || icModeFilter === 'bus') && (
                        <>
                          <div className="item-sub" style={{ marginBottom: 6 }}>Bus AC / Non-AC</div>
                          <div className="chips">
                            {[{ id: 'all', label: 'Any' }, { id: 'ac', label: 'AC' }, { id: 'non-ac', label: 'Non-AC' }].map((c) => (
                              <button key={c.id} type="button" className={`chip ${icAcFilter === c.id ? 'active' : ''}`} onClick={() => setIcAcFilter(c.id)}>
                                {c.label}
                              </button>
                            ))}
                          </div>

                          <div className="item-sub" style={{ marginBottom: 6 }}>Bus Seat / Sleeper</div>
                          <div className="chips">
                            {[{ id: 'all', label: 'Any' }, { id: 'sleeper', label: 'Sleeper' }, { id: 'seater', label: 'Seater / Semi' }].map((s) => (
                              <button key={s.id} type="button" className={`chip ${icSeatFilter === s.id ? 'active' : ''}`} onClick={() => setIcSeatFilter(s.id)}>
                                {s.label}
                              </button>
                            ))}
                          </div>
                        </>
                      )}

                      <div className="item-sub" style={{ marginBottom: 6 }}>Sort By</div>
                      <select className="input" value={icSort} onChange={(e) => setIcSort(e.target.value)}>
                        <option value="cheapest">Cheapest First</option>
                        <option value="fastest">Fastest First</option>
                        <option value="earliest">Earliest Departure</option>
                      </select>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {icModeFilter === 'flight' && icData?.comparison?.flight?.available && (
                        <div className="alert alert-info">
                          <strong>{icData.comparison.flight.rangeLabel}</strong> ({icData.comparison.flight.originIata} → {icData.comparison.flight.destIata}) · {icData.comparison.flight.disclaimer}
                        </div>
                      )}
                      {icData.results
                        .filter((r) => icModeFilter === 'all' || r.mode === icModeFilter)
                        .filter((r) => {
                          if (r.mode !== 'bus') return true;
                          if (icAcFilter === 'ac' && r.isAc !== true) return false;
                          if (icAcFilter === 'non-ac' && r.isAc !== false) return false;
                          if (icSeatFilter === 'sleeper' && !r.isSleeper) return false;
                          if (icSeatFilter === 'seater' && r.isSleeper) return false;
                          return true;
                        })
                        .filter((r) => {
                          if (icTimeFilter === 'all' || !r.departureTime) return true;
                          const hr = parseInt(String(r.departureTime).split(':')[0], 10) % 24;
                          if (icTimeFilter === 'day') return hr >= 6 && hr < 18;
                          if (icTimeFilter === 'night') return hr >= 18 || hr < 6;
                          return icTimeFilter === 'am' ? hr < 12 : hr >= 12;
                        })
                        .sort((a, b) => {
                          if (icData.isToday && a.departedToday !== b.departedToday) {
                            return a.departedToday ? 1 : -1;
                          }
                          if (icSort === 'cheapest') return (a.fareRs ?? 999999) - (b.fareRs ?? 999999);
                          if (icSort === 'fastest') return a.durationMinutes - b.durationMinutes;
                          return String(a.departureTime).localeCompare(String(b.departureTime));
                        })
                        .map((item) => (
                          <div
                            key={item.id}
                            className="result-card-wide"
                            style={{ opacity: item.departedToday ? 0.65 : 1, cursor: 'pointer' }}
                            onClick={() => openTripDetail(item)}
                          >
                            <div>
                              <span className="badge" style={{ marginBottom: 4 }}>{item.operator} · {item.number}</span>
                              <div className="item-title">{item.title}</div>
                              <div className="item-sub">
                                {item.runDays ? `Runs: ${item.runDays}` : ''}
                                {item.departedToday ? ' · Departed earlier today' : ''}
                              </div>
                              {item.fareClasses && item.fareClasses.length > 0 ? (
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                                  {item.fareClasses.map((fc) => (
                                    <span key={fc.code} className="badge" style={{ background: '#f0fdfa', color: '#0f766e', border: '1px solid #99f6e4' }}>
                                      {fc.code}: ₹{fc.priceRs}
                                    </span>
                                  ))}
                                </div>
                              ) : item.secondaryFare ? (
                                <div className="item-sub" style={{ marginTop: 4 }}>{item.secondaryFare}</div>
                              ) : null}
                            </div>

                            <div>
                              <div className="duration-bar">
                                <strong>{formatTime12h(item.departureTime)}</strong>
                                <div className="duration-line" />
                                <span className="item-sub">
                                  {Math.floor(item.durationMinutes / 60)}h {item.durationMinutes % 60}m
                                </span>
                                <div className="duration-line" />
                                <strong>{item.arrivalTime ? formatTime12h(item.arrivalTime) : 'Flexible'}</strong>
                              </div>
                              <div className="item-sub" style={{ marginTop: 4 }}>
                                {item.fromStation} → {item.toStation}
                              </div>
                            </div>

                            <div style={{ textAlign: 'right' }}>
                              <div style={{ fontSize: item.fareRs !== null ? '1.1rem' : '0.9rem', fontWeight: 800, color: 'var(--primary-dark)' }}>{item.fareLabel}</div>
                              <div className="item-sub" style={{ marginBottom: 6 }}>{item.badge}</div>
                              <button
                                type="button"
                                className="btn btn-teal btn-sm"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openTripDetail(item);
                                }}
                              >
                                {item.mode === 'train' ? 'Live & Halts →' : 'View Details →'}
                              </button>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                </>
              )}
            </>
          )}

          {/* CITY TRANSIT: INSIDE-CITY TRAVEL (METRO, CITY BUS, SUBURBAN RAIL, AUTO) */}
          {activePage === 'city-transit' && (
            <div className="split-view">
              <div className="card-box">
                <div className="card-header"><h3>City Transit — Inside {currentCity.name}</h3><span className="badge badge-green">Metro · Bus · Auto</span></div>
                <form onSubmit={(e) => { e.preventDefault(); runCityTransit(); }} style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <SearchAutocomplete cityId={cityId} mode="bus" placeholder="From (Stop, Area or GPS)" value={fromInput} onChange={(v) => { setFromCoords(null); setFromInput(v); }} onSelect={(it) => { setFromCoords({ lat: it.lat, lon: it.lon }); setFromInput(it.name); }} />
                    <button type="button" className="btn btn-outline btn-sm" onClick={handleGps}><LocateFixed size={15} /></button>
                  </div>
                  <SearchAutocomplete cityId={cityId} mode="bus" placeholder="To (Inside City)" value={toInput} onChange={setToInput} onSelect={(it) => setToInput(it.name)} />
                  <button className="btn btn-teal" type="submit" disabled={loading}>{loading ? <Loader2 size={15} /> : <Navigation size={15} />}<span>Find City Routes</span></button>
                </form>

                {activeTrip && (
                  <div className="alert alert-info" style={{ marginBottom: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><strong>Active Trip: {activeTrip.title}</strong><button type="button" className="chip" onClick={() => setActiveTrip(null)}>End</button></div>
                    <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {(activeTrip.legs || []).map((lg, idx) => <div key={idx} style={{ fontWeight: idx === activeLegIdx ? 700 : 400, opacity: idx < activeLegIdx ? 0.55 : 1 }}>{idx < activeLegIdx ? '✓' : idx === activeLegIdx ? '▶' : '○'} {lg}</div>)}
                    </div>
                    <button type="button" className="btn btn-teal btn-sm" style={{ marginTop: 8 }} onClick={() => { if (activeLegIdx + 1 < (activeTrip.legs || []).length) setActiveLegIdx((i) => i + 1); else setActiveTrip(null); }}>{activeLegIdx + 1 < (activeTrip.legs || []).length ? 'Next Step →' : 'Complete Trip ✓'}</button>
                  </div>
                )}

                {plan && (
                  <div className="list" style={{ maxHeight: 380 }}>
                    {(plan.journeys || []).map((jrn) => (
                      <div key={jrn.id} className="item-card" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                          <div><span className="badge" style={{ marginBottom: 4 }}>{jrn.badge}</span><div className="item-title">{jrn.title}</div></div>
                          <div style={{ textAlign: 'right' }}><strong style={{ color: 'var(--primary-dark)' }}>{jrn.totalFareLabel}</strong><div className="item-sub">{jrn.totalMinutes} min</div></div>
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>{(jrn.legs || []).map((lg, i) => <div key={i}>{i + 1}. {lg}</div>)}</div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', gap: 6 }}><span className="badge">{jrn.crowdStatus}</span>{jrn.co2SavedGrams > 0 && <span className="badge badge-green">Saves {jrn.co2SavedGrams}g CO₂</span>}</div>
                          <button type="button" className="btn btn-teal btn-sm" onClick={() => { setActiveTrip(jrn); setActiveLegIdx(0); }}>Start Trip →</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="map-card">
                <MapView center={currentCity.center} segments={plan?.route?.segments || []} polyline={plan?.route?.polyline || []} userLocation={fromCoords} origin={plan?.origin || null} destination={plan?.destination || null} height="540px" />
              </div>
            </div>
          )}

          {activePage === 'explore' && (
            <div className="split-view">
              <div className="card-box">
                <div className="card-header"><h3>Explore Transport — {currentCity.name}</h3><span className="badge">{modeRoutes.length} routes</span></div>
                <div className="chips">
                  {Object.entries(currentCity.feeds || {}).map(([m, f]) => <button key={m} type="button" className={`chip ${explorerMode === m ? 'active' : ''}`} onClick={() => { setExplorerMode(m); loadModeRoutes(m, ''); }}>{f.label}</button>)}
                  <button type="button" className={`chip ${explorerMode === 'indian-rail' ? 'active' : ''}`} onClick={() => { setExplorerMode('indian-rail'); setSelectedRoute(null); setRouteStops([]); }}>Intercity Trains (All-India)</button>
                </div>
                {explorerMode === 'indian-rail' ? (
                  <>
                    <form onSubmit={searchIntercityTrains} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 6, marginBottom: 12 }}>
                      <input className="input" placeholder="From City/Station" value={intercityFrom} onChange={(e) => setIntercityFrom(e.target.value)} />
                      <input className="input" placeholder="To City/Station" value={intercityTo} onChange={(e) => setIntercityTo(e.target.value)} />
                      <button className="btn btn-teal" type="submit" disabled={loading}>Find Trains</button>
                    </form>
                    <div className="list" style={{ maxHeight: 380 }}>
                      {intercityTrains.map((tr) => (
                        <div key={tr.trainNumber} className="item-card" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><strong>{tr.trainNumber} · {tr.trainName}</strong><span className="badge badge-green">SL {tr.estimatedFares.sleeper} · 3AC {tr.estimatedFares.ac3}</span></div>
                          <div className="item-sub">{tr.fromStation} (<strong>{formatTime12h(tr.departureTime)}</strong>) → {tr.toStation} (<strong>{formatTime12h(tr.arrivalTime)}</strong>)</div>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <form style={{ display: 'flex', gap: 6, marginBottom: 10 }} onSubmit={(e) => { e.preventDefault(); loadModeRoutes(explorerMode, modeQuery); }}>
                      <SearchAutocomplete cityId={cityId} mode={explorerMode} kind="route" placeholder={`Search ${explorerMode} number or station...`} value={modeQuery} onChange={setModeQuery} onSelect={(r) => openRoute(explorerMode, r)} />
                      <button className="btn btn-teal" type="submit" disabled={loading}>Find</button>
                      <button type="button" className="btn btn-outline btn-sm" onClick={handleGps} title="Use My GPS to find nearest stop"><LocateFixed size={14} /><span>GPS</span></button>
                    </form>
                    {selectedRoute ? (
                      <>
                        <div className="alert alert-info" style={{ marginBottom: 8 }}>
                          <strong>{selectedRoute.ref} — {selectedRoute.from} → {selectedRoute.to}</strong>
                          <button type="button" className="chip" style={{ marginLeft: 8 }} onClick={() => { setSelectedRoute(null); setRouteStops([]); }}>Back</button>
                          {nearestExploreStop && <div style={{ marginTop: 6, color: '#065f46' }}><strong>Shortest to Board:</strong> {nearestExploreStop.name} ({formatDist(nearestExploreStop.distanceMeters)})</div>}
                        </div>
                        <div className="list" style={{ maxHeight: 300 }}>
                          {routeStops.map((st, idx) => <div key={`${st.id}-${idx}`} className="item-card"><span className="item-title">{idx + 1}. {st.name}</span><span className="badge badge-green">Scheduled · {formatTime12h((st.departureTime || st.arrivalTime || '').slice(0, 5))}</span></div>)}
                        </div>
                      </>
                    ) : (
                      <div className="list">{modeRoutes.map((r) => <div key={r.id} className="item-card" onClick={() => openRoute(explorerMode, r)}><div><div className="item-title">{r.ref} · {r.name}</div><div className="item-sub">{r.operator}</div></div><ArrowRight size={15} /></div>)}</div>
                    )}
                  </>
                )}
              </div>
              <div className="map-card"><MapView center={routeStops[0] ? [routeStops[0].lat, routeStops[0].lon] : currentCity.center} stops={routeStops} userLocation={fromCoords} polyline={routeStops.map((s) => [s.lat, s.lon])} height="540px" /></div>
            </div>
          )}

          {activePage === 'live' && (
            <div className="split-view">
              <div className="card-box">
                <div className="card-header"><h3>Live Tracking</h3><Radio size={18} color="#0d9488" /></div>
                <div className="chips">
                  <button type="button" className={`chip ${liveTab === 'bus' ? 'active' : ''}`} onClick={() => setLiveTab('bus')}>City Bus</button>
                  <button type="button" className={`chip ${liveTab === 'train' ? 'active' : ''}`} onClick={() => setLiveTab('train')}>Trains (RailRadar)</button>
                  <button type="button" className={`chip ${liveTab === 'flight' ? 'active' : ''}`} onClick={() => { setLiveTab('flight'); loadLiveFlights(); }}>Live India Flights (OpenSky)</button>
                </div>
                {liveTab === 'bus' && (
                  <>
                    <form style={{ display: 'flex', gap: 6, marginBottom: 10 }} onSubmit={(e) => { e.preventDefault(); trackLiveBus(liveBusQuery); }}>
                      <SearchAutocomplete cityId={cityId} mode="bus" kind="route" placeholder={`Track bus in ${currentCity.name} (e.g. 21G)...`} value={liveBusQuery} onChange={setLiveBusQuery} onSelect={(r) => { setLiveBusQuery(r.ref); trackLiveBus(r.ref); }} />
                      <button className="btn btn-teal" type="submit" disabled={loading}>Track Bus</button>
                    </form>
                    {liveRoute && (
                      <div className="list" style={{ maxHeight: 330 }}>
                        <div className="alert alert-info"><strong>{liveRoute.ref}: {liveRoute.from} → {liveRoute.to}</strong> ({liveStops.length} stops){nearestLiveStop && <div style={{ marginTop: 4, color: '#065f46' }}><strong>Shortest to Board:</strong> {nearestLiveStop.name} ({formatDist(nearestLiveStop.distanceMeters)})</div>}</div>
                        {liveStops.map((st, idx) => <div key={`${st.id}-${idx}`} className="item-card"><span className="item-title">{idx + 1}. {st.name}</span><span className="badge badge-amber">{formatTime12h((st.departureTime || st.arrivalTime || '').slice(0, 5))}</span></div>)}
                      </div>
                    )}
                  </>
                )}
                {liveTab === 'train' && (
                  <>
                    <form onSubmit={checkLiveTrain} style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                      <input className="input" placeholder="Train No. (e.g. 12622, 12637, 20601)" value={trainQuery} onChange={(e) => setTrainQuery(e.target.value)} />
                      <button className="btn" type="submit" disabled={loading}>Track Train</button>
                    </form>
                    {trainLive && !trainLive.configured && <div className="alert alert-warn">{trainLive.message}</div>}
                    {trainLive && (trainLive.error || trainLive.rateLimited) && <div className="alert alert-warn">{trainLive.error || trainLive.message}</div>}
                    {trainLive?.data && (
                      <div className="list" style={{ maxHeight: 420 }}>
                        <div className="alert alert-info">
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                            <strong>{trainLive.data.trainNumber} · {trainLive.data.trainName}</strong>
                            <span className="badge">{trainLive.data.delayMinutes > 0 ? `${trainLive.data.delayMinutes} min late` : 'On Time'}</span>
                          </div>
                          {trainLive.data.currentLocation && (
                            <div style={{ fontSize: '0.82rem', marginTop: 4 }}>
                              Now near <strong>{trainLive.data.currentLocation.stationName} ({trainLive.data.currentLocation.stationCode})</strong>
                              {typeof trainLive.data.currentLocation.speedKmh === 'number' ? ` · ${trainLive.data.currentLocation.speedKmh} km/h` : ''}
                              {trainLive.data.currentLocation.distanceFromOriginKm ? ` · ${trainLive.data.currentLocation.distanceFromOriginKm} km` : ''}
                            </div>
                          )}
                          {(trainLive.data.previousHalt || trainLive.data.nextHalt) && (
                            <div style={{ fontSize: '0.78rem', marginTop: 4, color: '#0f766e' }}>
                              Prev: {trainLive.data.previousHalt?.stationName || '--'} → Next: {trainLive.data.nextHalt?.stationName || '--'}
                            </div>
                          )}
                          {trainLive.data.train?.coachPosition && (
                            <div style={{ fontSize: '0.72rem', marginTop: 4, opacity: 0.85, wordBreak: 'break-all' }}>
                              Coaches: {trainLive.data.train.coachPosition}
                            </div>
                          )}
                        </div>
                        {(trainLive.data.route || []).filter((st) => st.isHalt).slice(0, 12).map((st) => (
                          <div key={`${st.sequence}-${st.stationCode}`} className="item-card">
                            <div>
                              <div className="item-title">{st.stationName} ({st.stationCode})</div>
                              <div className="item-sub">
                                {st.status === 'departed' ? 'Departed' : st.status === 'at-station' ? 'At Station' : 'Upcoming'}
                                {st.platform ? ` · PF ${st.platform}` : ''}
                                {st.distance ? ` · ${st.distance} km` : ''}
                              </div>
                            </div>
                            <span className="badge">
                              {st.actualArrival ? new Date(st.actualArrival).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }) : st.scheduledArrival ? new Date(st.scheduledArrival).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }) : st.scheduledDeparture ? new Date(st.scheduledDeparture).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }) : '--'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
                {liveTab === 'flight' && (
                  <>
                    <button type="button" className="btn btn-teal btn-sm" style={{ marginBottom: 10 }} onClick={loadLiveFlights} disabled={loading}>Refresh Live India Radar</button>
                    {flightsData && <div className="list" style={{ maxHeight: 360 }}><div className="alert alert-info"><strong>{flightsData.totalAirborneOverIndia}</strong> aircraft live over India (OpenSky)</div>{flightsData.flights.map((fl) => <div key={fl.icao24} className="item-card"><div><div className="item-title">{fl.callsign}</div><div className="item-sub">{fl.originCountry}</div></div><span className="badge">{fl.velocityKmh ?? '--'} km/h · {fl.altitudeMeters ?? '--'}m</span></div>)}</div>}
                  </>
                )}
              </div>
              <div className="map-card"><MapView center={liveTab === 'flight' ? [21.0, 78.9] : liveStops[0] ? [liveStops[0].lat, liveStops[0].lon] : currentCity.center} stops={liveTab === 'bus' ? liveStops : []} userLocation={liveTab === 'bus' ? fromCoords : null} flights={liveTab === 'flight' ? flightsData?.flights || [] : []} polyline={liveTab === 'bus' ? liveStops.map((s) => [s.lat, s.lon]) : []} height="540px" /></div>
            </div>
          )}

          {activePage === 'nearby' && (
            <NearbyMobilityPage cityId={cityId} currentCity={currentCity} />
          )}

          {activePage === 'community' && (
            <CommunityPage currentCity={currentCity} />
          )}

          {activePage === 'fare' && (
            <FareCostPage cityId={cityId} currentCity={currentCity} />
          )}

          {activePage === 'availability' && (
            <AvailabilityPage currentCity={currentCity} />
          )}

          {activePage === 'history' && (
            <TravelHistoryPage onQuickSearch={(f, t) => runCityTransit(cityId, f, t, null)} />
          )}

          {activePage === 'safety' && (
            <SafetyCentrePage currentCity={currentCity} onNavigate={setActivePage} />
          )}

          {activePage === 'settings' && (
            <ProfileSettingsPage lang={lang} setLang={setLang} largeText={largeText} setLargeText={setLargeText} />
          )}

          <ApiInspector apiMeta={apiMeta} />
        </main>
      </div>
    </div>
  );
}

function findNearestStop(stops, coords) {
  if (!stops || stops.length === 0 || !coords?.lat || !coords?.lon) return null;
  const toRad = (d) => (d * Math.PI) / 180;
  let best = null;
  let minD = Infinity;
  for (const s of stops) {
    if (!s.lat || !s.lon) continue;
    const dLat = toRad(s.lat - coords.lat);
    const dLon = toRad(s.lon - coords.lon);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(coords.lat)) * Math.cos(toRad(s.lat)) * Math.sin(dLon / 2) ** 2;
    const d = 2 * 6371000 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    if (d < minD) { minD = d; best = { ...s, distanceMeters: Math.round(d) }; }
  }
  return best;
}

function formatDist(meters) { return meters < 1000 ? `${meters} m` : `${(meters / 1000).toFixed(2)} km`; }

function formatTime12h(timeStr) {
  if (!timeStr) return '--:--';
  const [hStr, mStr] = String(timeStr).trim().split(':');
  const hh = parseInt(hStr, 10);
  const mm = parseInt(mStr || '0', 10);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return timeStr;
  const hNorm = hh % 24;
  return `${hNorm % 12 === 0 ? 12 : hNorm % 12}:${String(mm).padStart(2, '0')} ${hNorm >= 12 ? 'PM' : 'AM'}`;
}
