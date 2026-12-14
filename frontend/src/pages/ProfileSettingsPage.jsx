import React, { useEffect, useState } from 'react';
import { Bell, Eye, Globe, Lock, Shield, User } from 'lucide-react';

const TRAVEL_MODES = [
  { id: 'general', label: 'General Travel Mode', desc: 'Balanced routes across all transport modes' },
  { id: 'women_safety', label: 'Women Safety Mode', desc: 'Quick SafeHer access & well-lit/busy route priority' },
  { id: 'wheelchair', label: 'Wheelchair Accessibility Mode', desc: 'Prioritise step-free entrances, lifts & ramps' },
  { id: 'senior', label: 'Senior Citizen Mode', desc: 'Fewer transfers & larger readable text' },
  { id: 'visual', label: 'Visually Impaired Mode', desc: 'Voice announcements & screen-reader friendly layout' }
];

export default function ProfileSettingsPage({ lang, setLang, largeText, setLargeText }) {
  const [profile, setProfile] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('zt_profile') || 'null') || {
        name: 'Aarav Kumar',
        email: 'aarav@ztransit.in',
        phone: '+91 98765 43210',
        home: 'Tambaram',
        college: 'Guindy',
        workplace: 'Tidel Park',
        preferredMode: 'Metro',
        travelMode: 'general',
        highContrast: false,
        voiceAssist: false,
        locationSharing: true,
        notifications: {
          journey: true,
          delays: true,
          emergency: true,
          safeher: true,
          community: false
        }
      };
    } catch {
      return {};
    }
  });
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    localStorage.setItem('zt_profile', JSON.stringify(profile));
    document.body.style.filter = profile.highContrast ? 'contrast(1.18)' : '';
  }, [profile]);

  const handleSave = (e) => {
    e.preventDefault();
    localStorage.setItem('zt_profile', JSON.stringify(profile));
    setSavedMsg('Profile & settings saved.');
    setTimeout(() => setSavedMsg(''), 2500);
  };

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {savedMsg && <div className="badge badge-green">{savedMsg}</div>}

      <div className="split-view">
        {/* Personal Info & Travel Preferences */}
        <form onSubmit={handleSave} className="card-box" style={{ display: 'grid', gap: 10 }}>
          <div className="card-header">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}><User size={16} /> Personal Information</h3>
          </div>
          <input className="input" placeholder="Full Name" value={profile.name || ''} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
          <input className="input" type="email" placeholder="Email Address" value={profile.email || ''} onChange={(e) => setProfile({ ...profile, email: e.target.value })} />
          <input className="input" placeholder="Phone Number" value={profile.phone || ''} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />

          <h4 style={{ marginTop: 6 }}>Travel Preferences</h4>
          <input className="input" placeholder="Home Location" value={profile.home || ''} onChange={(e) => setProfile({ ...profile, home: e.target.value })} />
          <input className="input" placeholder="College Location" value={profile.college || ''} onChange={(e) => setProfile({ ...profile, college: e.target.value })} />
          <input className="input" placeholder="Workplace Location" value={profile.workplace || ''} onChange={(e) => setProfile({ ...profile, workplace: e.target.value })} />
          <select className="input" value={profile.preferredMode || 'Metro'} onChange={(e) => setProfile({ ...profile, preferredMode: e.target.value })}>
            {['Metro', 'Bus', 'Train', 'Auto', 'Cab', 'Flight'].map((m) => <option key={m} value={m}>Preferred: {m}</option>)}
          </select>
          <button type="submit" className="btn btn-sm">Save Profile & Preferences</button>
        </form>

        {/* Personalised Travel Modes */}
        <div className="card-box">
          <div className="card-header">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Shield size={16} /> Personalised Travel Modes</h3>
          </div>
          <div className="list">
            {TRAVEL_MODES.map((m) => (
              <div
                key={m.id}
                className="item-card"
                style={{ cursor: 'pointer', borderColor: profile.travelMode === m.id ? '#2563eb' : undefined }}
                onClick={() => setProfile({ ...profile, travelMode: m.id })}
              >
                <div>
                  <div className="item-title">{m.label}</div>
                  <div className="item-sub">{m.desc}</div>
                </div>
                <span className={`badge ${profile.travelMode === m.id ? 'badge-blue' : ''}`}>
                  {profile.travelMode === m.id ? 'Active' : 'Select'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="split-view">
        {/* Accessibility & Language */}
        <div className="card-box">
          <div className="card-header">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Eye size={16} /> Accessibility & Language</h3>
          </div>
          <div className="list">
            <div className="item-card">
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Globe size={14} /> Interface Language</span>
              <select className="city-select" value={lang} onChange={(e) => setLang(e.target.value)}>
                <option value="en">English</option>
                <option value="ta">தமிழ் (Tamil)</option>
                <option value="hi">हिन्दी (Hindi)</option>
              </select>
            </div>
            <div className="item-card">
              <span>Large Accessible Text</span>
              <button type="button" className="btn btn-sm" onClick={() => setLargeText((v) => !v)}>
                {largeText ? 'Enabled' : 'Disabled'}
              </button>
            </div>
            <div className="item-card">
              <span>High-Contrast Mode</span>
              <button type="button" className="btn btn-sm" onClick={() => setProfile({ ...profile, highContrast: !profile.highContrast })}>
                {profile.highContrast ? 'Enabled' : 'Disabled'}
              </button>
            </div>
          </div>
        </div>

        {/* Notifications & Privacy */}
        <div className="card-box">
          <div className="card-header">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Bell size={16} /> Notifications & Privacy</h3>
          </div>
          <div className="list">
            <div className="item-card">
              <span>Journey & Delay Alerts</span>
              <input type="checkbox" checked={!!profile.notifications?.delays} onChange={(e) => setProfile({ ...profile, notifications: { ...profile.notifications, delays: e.target.checked } })} />
            </div>
            <div className="item-card">
              <span>Emergency & SafeHer Alerts (Safeguarded)</span>
              <span className="badge badge-green">Always On</span>
            </div>
            <div className="item-card">
              <span>Community Notifications</span>
              <input type="checkbox" checked={!!profile.notifications?.community} onChange={(e) => setProfile({ ...profile, notifications: { ...profile.notifications, community: e.target.checked } })} />
            </div>
            <div className="item-card">
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Lock size={14} /> Consent-Based Location Sharing</span>
              <input type="checkbox" checked={!!profile.locationSharing} onChange={(e) => setProfile({ ...profile, locationSharing: e.target.checked })} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
