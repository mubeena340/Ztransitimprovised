import React, { useEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';

export default function SearchAutocomplete({
  cityId,
  mode = 'bus',
  kind = 'stop', // 'stop' | 'route'
  value,
  onChange,
  onSelect,
  placeholder
}) {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    const fn = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', fn);
    return () => document.removeEventListener('mousedown', fn);
  }, []);

  useEffect(() => {
    const q = (value || '').trim();
    if (q.length < 2 || q.startsWith('My GPS')) {
      setItems([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        if (mode === 'intercity-bus' || mode === 'intercity-rail') {
          const feed = mode === 'intercity-bus' ? 'tnstc' : 'rail';
          const res = await api.getIntercityStops(feed, q);
          setItems(res.stops || []);
        } else if (kind === 'route') {
          const res = await api.getModeRoutes(cityId, mode, q, 8);
          setItems(res.routes || []);
        } else {
          const res = await api.getModeStops(cityId, mode, q, 8);
          setItems(res.stops || []);
        }
        setOpen(true);
      } catch {
        // ignore transient typing errors
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [value, cityId, mode, kind]);

  return (
    <div className="autocomplete-wrap" ref={wrapRef}>
      <input
        className="input"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => items.length > 0 && setOpen(true)}
      />
      {open && items.length > 0 && (
        <div className="autocomplete-menu">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              className="autocomplete-item"
              onClick={() => {
                setOpen(false);
                onSelect?.(item);
              }}
            >
              <span style={{ color: '#0f172a' }}>
                <strong>{kind === 'route' ? item.ref : item.name}</strong>
                {kind === 'route' ? ` · ${item.name}` : ''}
              </span>
              <span className="badge">{kind === 'route' ? 'Route' : 'Station'}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
