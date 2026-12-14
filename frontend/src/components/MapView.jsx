import React, { useEffect, useRef } from 'react';
import L from 'leaflet';

export default function MapView({
  center,
  stops = [],
  stands = [],
  flights = [],
  segments = [],
  polyline = [],
  userLocation = null,
  origin = null,
  destination = null,
  height = '520px'
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: center || [13.0827, 80.2707],
      zoom: 12
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const obs = new ResizeObserver(() => map.invalidateSize());
    obs.observe(containerRef.current);
    return () => {
      obs.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (mapRef.current && center) {
      mapRef.current.setView(center, 12, { animate: true });
    }
  }, [center]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const bounds = [];

    if (segments.length > 0) {
      const colors = { heavy: '#dc2626', moderate: '#f59e0b', smooth: '#16a34a' };
      for (const seg of segments) {
        if (!seg.polyline || seg.polyline.length < 2) continue;
        const line = L.polyline(seg.polyline, {
          color: colors[seg.level] || '#4f46e5',
          weight: seg.level === 'heavy' ? 6 : 5,
          opacity: 0.9
        }).addTo(group);
        line.bindPopup(`<strong>${seg.road}</strong> (~${seg.speedKmh} km/h)`);
        bounds.push(...seg.polyline);
      }
    } else if (polyline.length > 1) {
      L.polyline(polyline, { color: '#4f46e5', weight: 5, opacity: 0.85 }).addTo(group);
      bounds.push(...polyline);
    }

    for (const s of stops) {
      if (!s.lat || !s.lon) continue;
      const color = s.mode === 'metro' ? '#7c3aed' : s.mode === 'rail' ? '#2563eb' : '#059669';
      const m = L.circleMarker([s.lat, s.lon], {
        radius: 6,
        fillColor: color,
        color: '#ffffff',
        weight: 2,
        fillOpacity: 0.92
      }).addTo(group);
      m.bindPopup(`<strong>${s.name}</strong><br/>${s.operator || ''}`);
      bounds.push([s.lat, s.lon]);
    }

    for (const st of stands) {
      if (!st.lat || !st.lon) continue;
      const m = L.circleMarker([st.lat, st.lon], {
        radius: 6,
        fillColor: '#f59e0b',
        color: '#0f172a',
        weight: 2,
        fillOpacity: 0.95
      }).addTo(group);
      m.bindPopup(`<strong>${st.name}</strong><br/>Auto / Cab Stand`);
      bounds.push([st.lat, st.lon]);
    }

    for (const fl of flights) {
      if (!fl.lat || !fl.lon) continue;
      const m = L.circleMarker([fl.lat, fl.lon], {
        radius: 6,
        fillColor: '#0284c7',
        color: '#ffffff',
        weight: 2,
        fillOpacity: 0.95
      }).addTo(group);
      m.bindPopup(
        `<strong>Flight ${fl.callsign}</strong><br/>Country: ${fl.originCountry}<br/>Alt: ${fl.altitudeMeters ?? 'N/A'} m · Speed: ${fl.velocityKmh ?? 'N/A'} km/h`
      );
      bounds.push([fl.lat, fl.lon]);
    }

    if (userLocation?.lat && userLocation?.lon) {
      L.circleMarker([userLocation.lat, userLocation.lon], {
        radius: 9,
        fillColor: '#0d9488',
        color: '#ffffff',
        weight: 3,
        fillOpacity: 1
      })
        .addTo(group)
        .bindPopup('<strong>Your Current Location</strong>');
      bounds.push([userLocation.lat, userLocation.lon]);
    }

    if (origin?.lat && origin?.lon) {
      L.circleMarker([origin.lat, origin.lon], {
        radius: 9,
        fillColor: '#16a34a',
        color: '#fff',
        weight: 2.5,
        fillOpacity: 1
      })
        .addTo(group)
        .bindPopup(`<strong>Origin</strong><br/>${origin.displayName || ''}`);
      bounds.push([origin.lat, origin.lon]);
    }

    if (destination?.lat && destination?.lon) {
      L.circleMarker([destination.lat, destination.lon], {
        radius: 9,
        fillColor: '#dc2626',
        color: '#fff',
        weight: 2.5,
        fillOpacity: 1
      })
        .addTo(group)
        .bindPopup(`<strong>Destination</strong><br/>${destination.displayName || ''}`);
      bounds.push([destination.lat, destination.lon]);
    }

    if (bounds.length > 1) map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
    else if (bounds.length === 1) map.setView(bounds[0], 14);
  }, [stops, stands, flights, segments, polyline, userLocation, origin, destination]);

  return <div ref={containerRef} className="map-container" style={{ height }} />;
}
