import React, { useEffect, useMemo, useState } from 'react';
import { Bookmark, Download, Plus, Search, Trash2 } from 'lucide-react';
import { api } from '../api/client';

export default function TravelHistoryPage({ onQuickSearch }) {
  const [journeys, setJourneys] = useState([]);
  const [savedRoutes, setSavedRoutes] = useState([]);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [mode, setMode] = useState('Metro');
  const [distanceKm, setDistanceKm] = useState(12);
  const [fareRs, setFareRs] = useState(30);

  const loadData = async () => {
    const res = await api.getTravelHistory();
    setJourneys(res.journeys || []);
    setSavedRoutes(res.savedRoutes || []);
  };

  useEffect(() => {
    loadData();
  }, []);

  const analytics = useMemo(() => {
    const totalJourneys = journeys.length;
    const totalSpend = journeys.reduce((s, j) => s + (j.fareRs || 0), 0);
    const totalDist = journeys.reduce((s, j) => s + (j.distanceKm || 0), 0);
    const modeCounts = {};
    journeys.forEach((j) => {
      modeCounts[j.mode] = (modeCounts[j.mode] || 0) + 1;
    });
    const topMode = Object.entries(modeCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || '—';
    return { totalJourneys, totalSpend, totalDist, modeCounts, topMode };
  }, [journeys]);

  const handleAddJourney = async (e) => {
    e.preventDefault();
    if (!from || !to) return;
    await api.addTravelJourney({ from, to, mode, distanceKm, fareRs });
    setFrom('');
    setTo('');
    loadData();
  };

  const handleSaveRoute = async (j) => {
    await api.addSavedRoute({ label: `${j.from} → ${j.to}`, from: j.from, to: j.to, mode: j.mode });
    loadData();
  };

  const handleExportCsv = () => {
    const header = 'Date,From,To,Mode,DistanceKm,FareRs,BookingRef,Status\n';
    const rows = journeys.map((j) => `${j.date},"${j.from}","${j.to}",${j.mode},${j.distanceKm},${j.fareRs},${j.bookingRef},${j.status}`).join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ztransit-travel-history.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {/* Analytics */}
      <div className="grid-row-3">
        <div className="card-box">
          <div className="item-sub">Total Journeys</div>
          <div className="item-title" style={{ fontSize: 22 }}>{analytics.totalJourneys}</div>
        </div>
        <div className="card-box">
          <div className="item-sub">Total Expenditure</div>
          <div className="item-title" style={{ fontSize: 22 }}>₹{analytics.totalSpend}</div>
        </div>
        <div className="card-box">
          <div className="item-sub">Total Distance · Top Mode</div>
          <div className="item-title" style={{ fontSize: 22 }}>{analytics.totalDist} km · {analytics.topMode}</div>
        </div>
      </div>

      <div className="split-view">
        {/* Journey Records */}
        <div className="card-box">
          <div className="card-header">
            <div>
              <h3>Previous Journey Records</h3>
              <div className="item-sub">Personal travel log & ticket references</div>
            </div>
            <button type="button" className="btn btn-outline btn-sm" onClick={handleExportCsv}>
              <Download size={13} /> <span>Export CSV</span>
            </button>
          </div>

          <form onSubmit={handleAddJourney} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 14, padding: 10, background: '#f8fafc', borderRadius: 10 }}>
            <input className="input" placeholder="From" value={from} onChange={(e) => setFrom(e.target.value)} required />
            <input className="input" placeholder="To" value={to} onChange={(e) => setTo(e.target.value)} required />
            <select className="input" value={mode} onChange={(e) => setMode(e.target.value)}>
              {['Bus', 'Metro', 'Train', 'Flight', 'Auto', 'Cab'].map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
            <div style={{ display: 'flex', gap: 6 }}>
              <input type="number" className="input" placeholder="km" value={distanceKm} onChange={(e) => setDistanceKm(Number(e.target.value))} />
              <input type="number" className="input" placeholder="₹" value={fareRs} onChange={(e) => setFareRs(Number(e.target.value))} />
            </div>
            <button type="submit" className="btn btn-sm" style={{ gridColumn: '1 / -1' }}>
              <Plus size={13} /> <span>Log Journey</span>
            </button>
          </form>

          <div className="list">
            {journeys.map((j) => (
              <div key={j.id} className="item-card">
                <div>
                  <div className="item-title">{j.from} → {j.to}</div>
                  <div className="item-sub">{j.date} · {j.mode} · {j.distanceKm} km · Ref: {j.bookingRef}</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span className="badge badge-green">₹{j.fareRs}</span>
                  <button type="button" className="btn btn-outline btn-sm" title="Save as Regular Route" onClick={() => handleSaveRoute(j)}>
                    <Bookmark size={12} />
                  </button>
                  <button type="button" className="btn btn-outline btn-sm" title="Delete" onClick={() => api.deleteTravelJourney(j.id).then(loadData)}>
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Saved Regular Routes & Mode Breakdown */}
        <div className="card-box">
          <div className="card-header">
            <h3>Saved Regular Routes</h3>
          </div>
          <div className="list" style={{ marginBottom: 16 }}>
            {savedRoutes.map((r) => (
              <div key={r.id} className="item-card">
                <div>
                  <div className="item-title">{r.label}</div>
                  <div className="item-sub">{r.from} → {r.to} · {r.mode}</div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {onQuickSearch && (
                    <button type="button" className="btn btn-sm" onClick={() => onQuickSearch(r.from, r.to)}>
                      <Search size={12} /> <span>Plan</span>
                    </button>
                  )}
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => api.deleteSavedRoute(r.id).then(loadData)}>
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <h4 style={{ marginBottom: 8 }}>Mode Usage Breakdown</h4>
          <div className="list">
            {Object.entries(analytics.modeCounts).map(([m, count]) => (
              <div key={m} className="item-card">
                <span>{m}</span>
                <span className="badge badge-blue">{count} trips</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
