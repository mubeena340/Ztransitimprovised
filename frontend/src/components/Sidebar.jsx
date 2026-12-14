import React from 'react';
import {
  Home,
  Navigation,
  Bus,
  Compass,
  Radio,
  MapPin,
  IndianRupee,
  Users,
  History,
  MessageSquarePlus,
  ShieldAlert,
  Settings,
  Leaf
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'planner', label: 'Plan Journey', icon: Navigation },
  { id: 'city-transit', label: 'City Transit', icon: Bus },
  { id: 'explore', label: 'Explore Transport', icon: Compass },
  { id: 'live', label: 'Live Tracking', icon: Radio },
  { id: 'nearby', label: 'Nearby Mobility', icon: MapPin },
  { id: 'community', label: 'Community & Trip Logs', icon: MessageSquarePlus },
  { id: 'fare', label: 'Fare & Cost', icon: IndianRupee },
  { id: 'availability', label: 'Availability', icon: Users },
  { id: 'history', label: 'Travel History', icon: History },
  { id: 'safety', label: 'Safety Centre', icon: ShieldAlert },
  { id: 'settings', label: 'Profile & Settings', icon: Settings }
];

export default function Sidebar({ activePage, onNavigate, totalCo2SavedGrams = 0 }) {
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="sidebar-logo">Z</div>
        <div>
          <h1>ZTransit</h1>
          <p>Move Smarter. Travel Better.</p>
        </div>
      </div>

      <nav className="sidebar-nav">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${activePage === item.id ? 'active' : ''}`}
              onClick={() => onNavigate(item.id)}
            >
              <Icon size={17} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="sidebar-promo">
        <div className="promo-title">
          <Leaf size={15} color="#34d399" />
          <span>ZTransit Eco Impact</span>
        </div>
        <div className="promo-sub">
          {(totalCo2SavedGrams / 1000).toFixed(2)} kg CO₂ saved via public transit
        </div>
        <button type="button" className="promo-btn" onClick={() => onNavigate('planner')}>
          Plan Green Trip →
        </button>
      </div>
    </aside>
  );
}
