import React, { useEffect, useMemo, useState } from 'react';
import { IndianRupee, Leaf, Users, Zap } from 'lucide-react';
import SearchAutocomplete from '../components/SearchAutocomplete';

const MODE_CATALOG = [
  { id: 'govt_bus', name: 'Government Bus (MTC/DTC/BMTC)', base: 10, perKm: 1.2, speedKmh: 22, bookingFee: 0, transferCost: 0, co2PerKm: 28, source: 'Estimated (State Slab)' },
  { id: 'metro', name: 'Metro Rail', base: 10, perKm: 2.0, speedKmh: 38, bookingFee: 0, transferCost: 15, co2PerKm: 18, source: 'Estimated (Metro Slab)' },
  { id: 'train', name: 'Suburban / Express Train', base: 10, perKm: 0.75, speedKmh: 52, bookingFee: 15, transferCost: 20, co2PerKm: 14, source: 'Estimated (IR Slab)' },
  { id: 'private_bus', name: 'Private AC Bus', base: 30, perKm: 2.4, speedKmh: 28, bookingFee: 15, transferCost: 10, co2PerKm: 32, source: 'Demonstration / Slab' },
  { id: 'auto', name: 'Auto-Rickshaw', base: 30, perKm: 15, speedKmh: 25, bookingFee: 0, transferCost: 0, co2PerKm: 75, source: 'Estimated (Meter Slab)' },
  { id: 'cab', name: 'Cab / Taxi', base: 50, perKm: 18, speedKmh: 30, bookingFee: 20, transferCost: 0, co2PerKm: 145, source: 'Estimated (Aggregator)' },
  { id: 'flight', name: 'Domestic Flight (Intercity >250km)', base: 2400, perKm: 4.5, speedKmh: 650, bookingFee: 250, transferCost: 250, co2PerKm: 180, source: 'Demonstration / Slab' }
];

const CONCESSIONS = [
  { id: 'none', label: 'General Passenger (0%)', discount: 0 },
  { id: 'student', label: 'Student Pass / Concession (25% on Govt Bus/Train)', discount: 0.25 },
  { id: 'senior', label: 'Senior Citizen (30% on Govt Bus/Train)', discount: 0.3 },
  { id: 'divyang', label: 'Divyangjan / Accessible (50% on Govt Bus/Train)', discount: 0.5 }
];

export default function FareCostPage({ cityId = 'chennai', currentCity }) {
  const [from, setFrom] = useState(`${currentCity?.name || 'Chennai'} Central`);
  const [to, setTo] = useState('Airport / Terminal');
  const [fromCoords, setFromCoords] = useState(null);
  const [toCoords, setToCoords] = useState(null);
  const [distanceKm, setDistanceKm] = useState(18);
  const [maxBudget, setMaxBudget] = useState(500);
  const [groupSize, setGroupSize] = useState(1);
  const [concessionId, setConcessionId] = useState('none');
  const [sortBy, setSortBy] = useState('cheapest');

  useEffect(() => {
    const fLat = Number(fromCoords?.lat);
    const fLon = Number(fromCoords?.lon);
    const tLat = Number(toCoords?.lat);
    const tLon = Number(toCoords?.lon);
    if (!Number.isFinite(fLat) || !Number.isFinite(fLon) || !Number.isFinite(tLat) || !Number.isFinite(tLon)) return;
    const R = 6371;
    const toRad = (d) => (d * Math.PI) / 180;
    const dLat = toRad(tLat - fLat);
    const dLon = toRad(tLon - fLon);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(fLat)) * Math.cos(toRad(tLat)) * Math.sin(dLon / 2) ** 2;
    const straightKm = 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    setDistanceKm(Math.max(2, Math.round(straightKm * 1.25)));
  }, [fromCoords, toCoords]);

  const concession = CONCESSIONS.find((c) => c.id === concessionId) || CONCESSIONS[0];

  const rows = useMemo(() => {
    const list = MODE_CATALOG.filter((m) => (m.id === 'flight' ? distanceKm >= 200 : true)).map((m) => {
      const rawTicket = Math.round(m.base + m.perKm * distanceKm);
      const eligible = m.id === 'govt_bus' || m.id === 'train';
      const discountAmt = eligible ? Math.round(rawTicket * concession.discount) : 0;
      const ticketFare = rawTicket - discountAmt;
      const totalCost = ticketFare + m.bookingFee + m.transferCost;
      const durationMins = Math.max(8, Math.round((distanceKm / m.speedKmh) * 60 + (m.id === 'flight' ? 90 : 0)));
      const co2Grams = Math.round(m.co2PerKm * distanceKm);
      const perPerson = Math.ceil(totalCost / Math.max(1, groupSize));
      const withinBudget = totalCost <= maxBudget;
      return {
        ...m,
        ticketFare,
        discountAmt,
        totalCost,
        durationMins,
        co2Grams,
        perPerson,
        withinBudget
      };
    });

    return list.sort((a, b) => (sortBy === 'fastest' ? a.durationMins - b.durationMins : a.totalCost - b.totalCost));
  }, [distanceKm, maxBudget, groupSize, concession, sortBy]);

  const budgetMatches = rows.filter((r) => r.withinBudget);

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="card-box">
        <div className="card-header">
          <div>
            <h3>Fare & Cost Comparison — {currentCity?.name || 'India'}</h3>
            <div className="item-sub">Smart Budget Journey, total cost breakdown, concessions & CO₂ comparison</div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className={`btn btn-sm ${sortBy === 'cheapest' ? '' : 'btn-outline'}`} onClick={() => setSortBy('cheapest')}>
              <IndianRupee size={13} /> <span>Cheapest</span>
            </button>
            <button type="button" className={`btn btn-sm ${sortBy === 'fastest' ? '' : 'btn-outline'}`} onClick={() => setSortBy('fastest')}>
              <Zap size={13} /> <span>Fastest</span>
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10, marginBottom: 14 }}>
          <div>
            <label className="item-sub">From</label>
            <SearchAutocomplete
              cityId={cityId}
              mode="bus"
              placeholder="Starting location..."
              value={from}
              onChange={(v) => { setFrom(v); setFromCoords(null); }}
              onSelect={(it) => { setFrom(it.name); setFromCoords({ lat: Number(it.lat), lon: Number(it.lon) }); }}
            />
          </div>
          <div>
            <label className="item-sub">To</label>
            <SearchAutocomplete
              cityId={cityId}
              mode="bus"
              placeholder="Destination..."
              value={to}
              onChange={(v) => { setTo(v); setToCoords(null); }}
              onSelect={(it) => { setTo(it.name); setToCoords({ lat: Number(it.lat), lon: Number(it.lon) }); }}
            />
          </div>
          <div>
            <label className="item-sub">Distance: <strong>{distanceKm} km</strong></label>
            <input type="range" min="2" max="500" value={distanceKm} onChange={(e) => setDistanceKm(Number(e.target.value))} style={{ width: '100%' }} />
          </div>
          <div>
            <label className="item-sub">Max Budget (₹)</label>
            <input type="number" className="input" min="10" value={maxBudget} onChange={(e) => setMaxBudget(Number(e.target.value) || 0)} />
          </div>
          <div>
            <label className="item-sub">Group Split (People)</label>
            <input type="number" className="input" min="1" max="10" value={groupSize} onChange={(e) => setGroupSize(Math.max(1, Number(e.target.value) || 1))} />
          </div>
          <div>
            <label className="item-sub">Concession</label>
            <select className="input" value={concessionId} onChange={(e) => setConcessionId(e.target.value)}>
              {CONCESSIONS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </div>
        </div>

        <div className="badge badge-green" style={{ marginBottom: 12 }}>
          Smart Budget Journey: {budgetMatches.length} transport options found within ₹{maxBudget} for {from} → {to}
        </div>

        <div className="list">
          {rows.map((r) => (
            <div key={r.id} className="item-card" style={{ opacity: r.withinBudget ? 1 : 0.55 }}>
              <div>
                <div className="item-title">{r.name}</div>
                <div className="item-sub">
                  Ticket ₹{r.ticketFare} + Booking ₹{r.bookingFee} + Transfer ₹{r.transferCost}
                  {r.discountAmt > 0 && ` (Saved ₹${r.discountAmt} concession)`}
                </div>
                <div className="item-sub" style={{ display: 'flex', gap: 10, marginTop: 4 }}>
                  <span>~{r.durationMins} min</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: '#059669' }}>
                    <Leaf size={12} /> {r.co2Grams}g CO₂
                  </span>
                  {groupSize > 1 && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                      <Users size={12} /> ₹{r.perPerson}/person
                    </span>
                  )}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="item-title" style={{ fontSize: 18 }}>₹{r.totalCost}</div>
                <span className={`badge ${r.withinBudget ? 'badge-green' : 'badge-red'}`}>
                  {r.withinBudget ? 'Within Budget' : 'Over Budget'}
                </span>
                <div className="item-sub" style={{ marginTop: 4 }}>{r.source}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
