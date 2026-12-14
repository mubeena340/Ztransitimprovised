import React, { useMemo, useState } from 'react';
import { Accessibility, AlertTriangle, ArrowRightLeft, Calendar, Clock } from 'lucide-react';

const DEMO_SERVICES = [
  {
    id: 'av-1',
    category: 'train',
    operator: 'Southern Railway · 12675 Kovai Express',
    route: 'Chennai Central → Coimbatore',
    departure: '06:10',
    arrival: '14:05',
    status: 'Full / WL 18',
    availableSeats: 0,
    accessible: true,
    wheelchairSupport: 'Wheelchair assistance + SLRD coach',
    delayNote: 'On Time',
    alternatives: ['12679 Intercity Express (14:30) — 42 seats', 'SETC Ultra Deluxe Bus (07:00) — 14 seats', 'Private AC Sleeper (22:00) — 11 seats']
  },
  {
    id: 'av-2',
    category: 'bus',
    operator: 'SETC Govt Express · AC Seater',
    route: 'Chennai CMBT → Madurai',
    departure: '08:30',
    arrival: '16:15',
    status: 'Available',
    availableSeats: 19,
    accessible: false,
    wheelchairSupport: 'Standard boarding',
    delayNote: '10 min traffic delay near Tambaram',
    alternatives: []
  },
  {
    id: 'av-3',
    category: 'flight',
    operator: 'IndiGo · 6E-512',
    route: 'Chennai (MAA) → Bengaluru (BLR)',
    departure: '09:45',
    arrival: '10:50',
    status: 'Available',
    availableSeats: 24,
    accessible: true,
    wheelchairSupport: 'Airport wheelchair & priority boarding',
    delayNote: 'On Time',
    alternatives: []
  },
  {
    id: 'av-4',
    category: 'metro',
    operator: 'CMRL Blue Line',
    route: 'Wimco Nagar → Airport',
    departure: 'Every 5 min',
    arrival: '42 min',
    status: 'Normal Service',
    availableSeats: 120,
    accessible: true,
    wheelchairSupport: 'Step-free elevators & tactile paths',
    delayNote: 'On Time',
    alternatives: []
  },
  {
    id: 'av-5',
    category: 'local',
    operator: 'City Auto / Cab Pool',
    route: 'Guindy → T. Nagar',
    departure: 'Immediate',
    arrival: '18 min',
    status: 'Available Nearby',
    availableSeats: 8,
    accessible: false,
    wheelchairSupport: 'Call driver for foldable wheelchair',
    delayNote: 'Moderate peak-hour traffic',
    alternatives: []
  }
];

export default function AvailabilityPage({ currentCity }) {
  const [category, setCategory] = useState('all');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [query, setQuery] = useState('');
  const [accessibleOnly, setAccessibleOnly] = useState(false);
  const [openAltId, setOpenAltId] = useState(null);

  const filtered = useMemo(() => {
    return DEMO_SERVICES.filter((s) => {
      const catOk = category === 'all' || s.category === category;
      const accOk = !accessibleOnly || s.accessible;
      const q = query.trim().toLowerCase();
      const qOk = !q || s.operator.toLowerCase().includes(q) || s.route.toLowerCase().includes(q);
      return catOk && accOk && qOk;
    });
  }, [category, accessibleOnly, query]);

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="card-box">
        <div className="card-header">
          <div>
            <h3>Unified Transport Availability — {currentCity?.name || 'India'}</h3>
            <div className="item-sub">Seats, departures, service updates, accessibility & alternative finder</div>
          </div>
          <span className="badge badge-amber">Demonstration Data (No Live IRCTC/RedBus Seat API)</span>
        </div>

        <div className="alert alert-info" style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
          <AlertTriangle size={16} />
          <span>Service Update: Minor peak-hour bus delays (10–15 min) reported on arterial corridors. Metro & Rail running on schedule.</span>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12, alignItems: 'center' }}>
          <input className="input" style={{ flex: 1, minWidth: 180 }} placeholder="Search route or operator..." value={query} onChange={(e) => setQuery(e.target.value)} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <Calendar size={14} />
            <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 13, cursor: 'pointer' }}>
            <input type="checkbox" checked={accessibleOnly} onChange={(e) => setAccessibleOnly(e.target.checked)} />
            <span>Accessible Only</span>
          </label>
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
          {['all', 'bus', 'train', 'flight', 'metro', 'local'].map((c) => (
            <button key={c} type="button" className={`btn btn-sm ${category === c ? '' : 'btn-outline'}`} onClick={() => setCategory(c)}>
              {c.toUpperCase()}
            </button>
          ))}
        </div>

        <div className="list">
          {filtered.map((s) => (
            <div key={s.id} className="item-card" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div className="item-title">{s.operator}</div>
                  <div className="item-sub">{s.route} · <Clock size={11} style={{ display: 'inline' }} /> {s.departure} → {s.arrival}</div>
                </div>
                <span className={`badge ${s.availableSeats > 0 ? 'badge-green' : 'badge-red'}`}>
                  {s.status} {s.availableSeats > 0 ? `(${s.availableSeats} seats)` : ''}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                <div className="item-sub" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {s.accessible && <Accessibility size={13} color="#059669" />}
                  <span>{s.wheelchairSupport} · {s.delayNote}</span>
                </div>
                {s.alternatives.length > 0 && (
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setOpenAltId(openAltId === s.id ? null : s.id)}>
                    <ArrowRightLeft size={13} /> <span>Find Alternatives</span>
                  </button>
                )}
              </div>

              {openAltId === s.id && (
                <div style={{ background: '#f8fafc', padding: 10, borderRadius: 8, marginTop: 4 }}>
                  <div className="item-title" style={{ fontSize: 13, marginBottom: 4 }}>Suggested Alternatives:</div>
                  {s.alternatives.map((alt, i) => (
                    <div key={i} className="item-sub">• {alt}</div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
