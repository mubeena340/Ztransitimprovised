import React, { useEffect, useState } from 'react';
import {
  Accessibility,
  AlertOctagon,
  CheckCircle2,
  Eye,
  HeartHandshake,
  MapPin,
  PhoneCall,
  Plus,
  Shield,
  Trash2,
  Volume2
} from 'lucide-react';

const ACCESSIBILITY_NEEDS = [
  'Wheelchair user',
  'Visually impaired',
  'Hearing impaired',
  'Limited walking ability',
  'Senior citizen',
  'Temporary mobility difficulty'
];

export default function SafetyCentrePage({ currentCity, onNavigate }) {
  const [section, setSection] = useState('safeher'); // safeher | accessway | general

  // SafeHer state
  const [contacts, setContacts] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('zt_trusted_contacts') || '[]');
    } catch {
      return [];
    }
  });
  const [cName, setCName] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [sharingActive, setSharingActive] = useState(false);
  const [shareFrom, setShareFrom] = useState(`${currentCity?.name || 'Chennai'} Central`);
  const [shareTo, setShareTo] = useState('');
  const [etaTime, setEtaTime] = useState('21:30');
  const [checkInStatus, setCheckInStatus] = useState('');
  const [sosConfirm, setSosConfirm] = useState(false);
  const [sosActivated, setSosActivated] = useState(false);
  const [gpsCoords, setGpsCoords] = useState(null);

  // AccessWay state
  const [needs, setNeeds] = useState(['Wheelchair user']);
  const [speechRate, setSpeechRate] = useState(1);
  const [visualAlert, setVisualAlert] = useState('Visual Alert Ready: Next Metro departs in 4 mins from Platform 1 (Step-free lift available).');
  const [assistStation, setAssistStation] = useState(`${currentCity?.name || 'Chennai'} Central`);
  const [assistTime, setAssistTime] = useState('18:00');
  const [assistType, setAssistType] = useState('Wheelchair Assistance');
  const [assistNote, setAssistNote] = useState('');
  const [assistSubmitted, setAssistSubmitted] = useState(false);
  const [accReports, setAccReports] = useState([
    { id: 1, issue: 'Lift not working at Gate B', station: 'Guindy Metro', time: '25 mins ago', status: 'Reported' }
  ]);
  const [newAccIssue, setNewAccIssue] = useState('');
  const [newAccStation, setNewAccStation] = useState('');

  useEffect(() => {
    localStorage.setItem('zt_trusted_contacts', JSON.stringify(contacts));
  }, [contacts]);

  const addContact = (e) => {
    e.preventDefault();
    if (!cName.trim() || !cPhone.trim()) return;
    setContacts((prev) => [...prev, { id: Date.now(), name: cName.trim(), phone: cPhone.trim() }]);
    setCName('');
    setCPhone('');
  };

  const detectGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setGpsCoords({ lat: pos.coords.latitude.toFixed(5), lon: pos.coords.longitude.toFixed(5) });
    });
  };

  const speakText = (text) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = speechRate;
    window.speechSynthesis.speak(utter);
  };

  const toggleNeed = (n) => {
    setNeeds((prev) => (prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n]));
  };

  const submitAccReport = (e) => {
    e.preventDefault();
    if (!newAccIssue.trim() || !newAccStation.trim()) return;
    setAccReports((prev) => [
      { id: Date.now(), issue: newAccIssue.trim(), station: newAccStation.trim(), time: 'Just now', status: 'Pending Verification' },
      ...prev
    ]);
    setNewAccIssue('');
    setNewAccStation('');
  };

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {/* Section Switcher */}
      <div className="card-box" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h3>Safety Centre</h3>
          <div className="item-sub">SafeHer Women Protection · AccessWay Inclusive Travel · General Emergency</div>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" className={`btn btn-sm ${section === 'safeher' ? '' : 'btn-outline'}`} onClick={() => setSection('safeher')}>
            <Shield size={14} /> <span>SafeHer</span>
          </button>
          <button type="button" className={`btn btn-sm ${section === 'accessway' ? '' : 'btn-outline'}`} onClick={() => setSection('accessway')}>
            <Accessibility size={14} /> <span>AccessWay</span>
          </button>
          <button type="button" className={`btn btn-sm ${section === 'general' ? '' : 'btn-outline'}`} onClick={() => setSection('general')}>
            <AlertOctagon size={14} /> <span>General Emergency</span>
          </button>
        </div>
      </div>

      {/* 6.1 SAFEHER */}
      {section === 'safeher' && (
        <div className="split-view">
          <div className="card-box">
            <div className="card-header">
              <div>
                <h3>SafeHer — Women Travel Protection</h3>
                <div className="item-sub">Journey sharing, smart arrival check-in & emergency SOS</div>
              </div>
              <span className={`badge ${sharingActive ? 'badge-green' : 'badge-slate'}`}>
                {sharingActive ? 'Journey Sharing Active' : 'Standby'}
              </span>
            </div>

            {/* SOS Button */}
            <div style={{ padding: 12, background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10, marginBottom: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <strong style={{ color: '#b91c1c' }}>Emergency SOS</strong>
                  <div className="item-sub">Prepare location & quick-call India 112 / RailMadad 139</div>
                </div>
                {!sosConfirm ? (
                  <button type="button" className="btn btn-sm" style={{ background: '#dc2626' }} onClick={() => { setSosConfirm(true); detectGps(); }}>
                    Trigger SOS
                  </button>
                ) : (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="btn btn-sm" style={{ background: '#b91c1c' }} onClick={() => { setSosActivated(true); setSosConfirm(false); }}>
                      Confirm SOS
                    </button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setSosConfirm(false)}>Cancel</button>
                  </div>
                )}
              </div>
              {sosActivated && (
                <div className="item-sub" style={{ marginTop: 8, color: '#991b1b' }}>
                  SOS Ready {gpsCoords ? `(GPS: ${gpsCoords.lat}, ${gpsCoords.lon})` : ''}. Use the call buttons below to reach authorities directly—this web app does not auto-dispatch police.
                  <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
                    <a href="tel:112" className="btn btn-sm" style={{ background: '#dc2626' }}><PhoneCall size={12} /> Call 112</a>
                    <a href="tel:1091" className="btn btn-outline btn-sm"><PhoneCall size={12} /> Women Helpline 1091</a>
                    <a href="tel:139" className="btn btn-outline btn-sm"><PhoneCall size={12} /> RailMadad 139</a>
                  </div>
                </div>
              )}
            </div>

            {/* Journey Sharing & Check-in */}
            <div style={{ display: 'grid', gap: 8, marginBottom: 14 }}>
              <input className="input" placeholder="Starting location" value={shareFrom} onChange={(e) => setShareFrom(e.target.value)} />
              <input className="input" placeholder="Destination" value={shareTo} onChange={(e) => setShareTo(e.target.value)} />
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <span className="item-sub">Expected Arrival:</span>
                <input type="time" className="input" value={etaTime} onChange={(e) => setEtaTime(e.target.value)} />
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-sm" onClick={() => { setSharingActive(!sharingActive); detectGps(); setCheckInStatus('Check-in reminder scheduled for ' + etaTime); }}>
                  {sharingActive ? 'Stop Journey Sharing' : 'Start Journey Sharing'}
                </button>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => { setSharingActive(false); setCheckInStatus('Arrived Safely confirmed!'); }}>
                  <CheckCircle2 size={13} /> <span>I've Arrived Safely</span>
                </button>
              </div>
              {checkInStatus && <div className="badge badge-blue">{checkInStatus}</div>}
            </div>

            <div style={{ padding: 10, background: '#f8fafc', borderRadius: 8 }}>
              <div className="item-title" style={{ fontSize: 13 }}>Women-Friendly Facilities & Safety Info</div>
              <div className="item-sub">• Metro: First coach reserved for women · CCTV & staffed help desks at stations.</div>
              <div className="item-sub">• Railways: Ladies coach & RPF security via 139 / RailMadad.</div>
            </div>
          </div>

          {/* Trusted Contacts */}
          <div className="card-box">
            <div className="card-header">
              <h3>Trusted Contacts</h3>
              <span className="badge">{contacts.length} saved</span>
            </div>
            <form onSubmit={addContact} style={{ display: 'flex', gap: 6, marginBottom: 12, flexWrap: 'wrap' }}>
              <input className="input" style={{ flex: 1 }} placeholder="Name" value={cName} onChange={(e) => setCName(e.target.value)} required />
              <input className="input" style={{ flex: 1 }} placeholder="Phone" value={cPhone} onChange={(e) => setCPhone(e.target.value)} required />
              <button type="submit" className="btn btn-sm"><Plus size={13} /> Add</button>
            </form>
            <div className="list">
              {contacts.length === 0 && <div className="item-sub">No trusted contacts added yet.</div>}
              {contacts.map((c) => (
                <div key={c.id} className="item-card">
                  <div>
                    <div className="item-title">{c.name}</div>
                    <div className="item-sub">{c.phone}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <a href={`sms:${c.phone}?body=${encodeURIComponent(`ZTransit SafeHer: Travelling from ${shareFrom} to ${shareTo || 'destination'}, ETA ${etaTime}.`)}`} className="btn btn-outline btn-sm">SMS</a>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setContacts((prev) => prev.filter((x) => x.id !== c.id))}>
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 6.2 ACCESSWAY */}
      {section === 'accessway' && (
        <div className="split-view">
          <div className="card-box">
            <div className="card-header">
              <div>
                <h3>AccessWay — Inclusive Travel Assistance</h3>
                <div className="item-sub">Accessibility preferences, voice & visual assistance</div>
              </div>
            </div>

            <div style={{ marginBottom: 12 }}>
              <div className="item-title" style={{ fontSize: 13, marginBottom: 6 }}>Your Accessibility Preferences (Optional)</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {ACCESSIBILITY_NEEDS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`badge ${needs.includes(n) ? 'badge-blue' : ''}`}
                    style={{ cursor: 'pointer', border: '1px solid #cbd5e1' }}
                    onClick={() => toggleNeed(n)}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            {/* Voice Navigation */}
            <div style={{ padding: 10, background: '#f8fafc', borderRadius: 8, marginBottom: 12 }}>
              <div className="item-title" style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Volume2 size={14} /> <span>Voice Navigation & Announcements</span>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 6, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-sm" onClick={() => speakText(visualAlert)}>Speak Next Alert</button>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => window.speechSynthesis?.cancel()}>Stop</button>
                <label className="item-sub">Speed: {speechRate}x</label>
                <input type="range" min="0.7" max="1.5" step="0.1" value={speechRate} onChange={(e) => setSpeechRate(Number(e.target.value))} />
              </div>
            </div>

            {/* Visual Assistance */}
            <div className="alert alert-info" style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Eye size={16} />
              <span>{visualAlert}</span>
            </div>

            {/* Assistance Request */}
            <div style={{ padding: 10, border: '1px solid #e2e8f0', borderRadius: 8 }}>
              <div className="item-title" style={{ fontSize: 13, marginBottom: 6 }}>
                <HeartHandshake size={14} style={{ display: 'inline', marginRight: 4 }} />
                Request Station Assistance
              </div>
              <div style={{ display: 'grid', gap: 6 }}>
                <input className="input" value={assistStation} onChange={(e) => setAssistStation(e.target.value)} placeholder="Station name" />
                <div style={{ display: 'flex', gap: 6 }}>
                  <input type="time" className="input" value={assistTime} onChange={(e) => setAssistTime(e.target.value)} />
                  <select className="input" value={assistType} onChange={(e) => setAssistType(e.target.value)}>
                    <option>Wheelchair Assistance</option>
                    <option>Visual Guide</option>
                    <option>Sign Language / Text Support</option>
                  </select>
                </div>
                <input className="input" value={assistNote} onChange={(e) => setAssistNote(e.target.value)} placeholder="Additional instructions" />
                <button type="button" className="btn btn-sm" onClick={() => setAssistSubmitted(true)}>Prepare Assistance Request</button>
                {assistSubmitted && (
                  <div className="item-sub" style={{ color: '#b45309' }}>
                    Request logged locally (not yet confirmed by operator). For Indian Railways wheelchair assistance, call <strong>139</strong> or book via IRCTC e-Wheelchair.
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Accessibility Feedback */}
          <div className="card-box">
            <div className="card-header"><h3>Accessibility Feedback</h3></div>
            <form onSubmit={submitAccReport} style={{ display: 'grid', gap: 6, marginBottom: 12 }}>
              <input className="input" placeholder="Station / Stop" value={newAccStation} onChange={(e) => setNewAccStation(e.target.value)} required />
              <input className="input" placeholder="Issue (e.g. Lift not working, Ramp blocked)" value={newAccIssue} onChange={(e) => setNewAccIssue(e.target.value)} required />
              <button type="submit" className="btn btn-sm">Report Accessibility Issue</button>
            </form>
            <div className="list">
              {accReports.map((r) => (
                <div key={r.id} className="item-card">
                  <div>
                    <div className="item-title">{r.station}</div>
                    <div className="item-sub">{r.issue} · {r.time}</div>
                  </div>
                  <span className="badge badge-amber">{r.status}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 6.3 GENERAL EMERGENCY */}
      {section === 'general' && (
        <div className="card-box">
          <div className="card-header">
            <h3>General Passenger Emergency Assistance</h3>
          </div>
          <div className="grid-row-3" style={{ marginBottom: 14 }}>
            <a href="tel:112" className="item-card" style={{ textDecoration: 'none', color: 'inherit' }}>
              <div><div className="item-title">National Emergency</div><div className="item-sub">Police / Fire / Medical</div></div>
              <span className="badge badge-red">112</span>
            </a>
            <a href="tel:108" className="item-card" style={{ textDecoration: 'none', color: 'inherit' }}>
              <div><div className="item-title">Ambulance</div><div className="item-sub">Medical Emergency</div></div>
              <span className="badge badge-red">108</span>
            </a>
            <a href="tel:139" className="item-card" style={{ textDecoration: 'none', color: 'inherit' }}>
              <div><div className="item-title">RailMadad</div><div className="item-sub">Railway Security & Help</div></div>
              <span className="badge badge-blue">139</span>
            </a>
          </div>
          {onNavigate && (
            <button type="button" className="btn btn-outline btn-sm" onClick={() => onNavigate('nearby')}>
              <MapPin size={14} /> <span>Find Nearby Police Stations & Hospitals in Nearby Mobility</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
