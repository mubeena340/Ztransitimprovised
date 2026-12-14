const API_BASE = '/api';

async function request(path) {
  const res = await fetch(`${API_BASE}${path}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  getCities: () => request('/cities'),
  reverseGeocode: (lat, lon) =>
    request(`/reverse-geocode?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`),
  getWeather: (city) => request(`/weather?city=${encodeURIComponent(city)}`),
  getLiveTrain: (train) => request(`/trains/live?train=${encodeURIComponent(train)}`),
  getTrainsBetween: (from, to) =>
    request(`/trains/between?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`),
  getBusesBetween: (from, to) =>
    request(`/buses/between?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`),
  getIntercityStops: (feed, q) =>
    request(`/intercity/stops?feed=${encodeURIComponent(feed)}&q=${encodeURIComponent(q)}`),
  getLiveFlights: (limit = 40) => request(`/flights/live?limit=${limit}`),
  getLiveBusStatus: (city) => request(`/buses/live?city=${encodeURIComponent(city)}`),
  getCommunityReports: (city = '', from = '', to = '') =>
    request(`/community/reports?city=${encodeURIComponent(city)}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`),
  postCommunityReport: async (payload) => {
    const res = await fetch(`${API_BASE}/community/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  },
  getStands: (city) => request(`/stands?city=${encodeURIComponent(city)}`),
  getModeStops: (city, mode, q = '', limit = 50) =>
    request(`/mode/${encodeURIComponent(mode)}/stops?city=${encodeURIComponent(city)}&q=${encodeURIComponent(q)}&limit=${limit}`),
  getModeRoutes: (city, mode, q = '', limit = 40) =>
    request(`/mode/${encodeURIComponent(mode)}/routes?city=${encodeURIComponent(city)}&q=${encodeURIComponent(q)}&limit=${limit}`),
  getModeRouteDetails: (city, mode, routeId, direction = null) => {
    const now = new Date();
    const nowMins = now.getHours() * 60 + now.getMinutes();
    const dir = direction ? `&direction=${encodeURIComponent(direction)}` : '';
    return request(
      `/mode/${encodeURIComponent(mode)}/routes/${encodeURIComponent(routeId)}?city=${encodeURIComponent(city)}&nowMins=${nowMins}${dir}`
    );
  },
  getModeTripStops: (city, mode, tripId) =>
    request(`/mode/${encodeURIComponent(mode)}/trips/${encodeURIComponent(tripId)}?city=${encodeURIComponent(city)}`),
  getModeStopDepartures: (city, mode, stopId) => {
    const now = new Date();
    const nowMins = now.getHours() * 60 + now.getMinutes();
    return request(
      `/mode/${encodeURIComponent(mode)}/stops/${encodeURIComponent(stopId)}/departures?city=${encodeURIComponent(city)}&nowMins=${nowMins}`
    );
  },
  compareIntercity: (from, to, date = '') =>
    request(`/intercity-compare?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}${date ? `&date=${encodeURIComponent(date)}` : ''}`),
  planSmartJourney: (city, from, to, fromCoords = null) => {
    const coords =
      fromCoords?.lat && fromCoords?.lon
        ? `&fromLat=${encodeURIComponent(fromCoords.lat)}&fromLon=${encodeURIComponent(fromCoords.lon)}`
        : '';
    return request(
      `/smart-journey?city=${encodeURIComponent(city)}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}${coords}`
    );
  },
  planMultimodal: (city, from, to, fromCoords = null) => {
    const coords =
      fromCoords?.lat && fromCoords?.lon
        ? `&fromLat=${encodeURIComponent(fromCoords.lat)}&fromLon=${encodeURIComponent(fromCoords.lon)}`
        : '';
    return request(
      `/multimodal-plan?city=${encodeURIComponent(city)}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}${coords}`
    );
  },
  getNearbyMobility: (city, lat, lon, radius = 1000) =>
    request(
      `/nearby-mobility?city=${encodeURIComponent(city)}&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&radius=${encodeURIComponent(radius)}`
    ),
  searchNearbyPlaces: (lat, lon, radius, q) =>
    request(
      `/nearby-search?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&radius=${encodeURIComponent(radius)}&q=${encodeURIComponent(q)}`
    ),
  getCommunityFeed: (city) => request(`/community/reports?city=${encodeURIComponent(city)}`),
  createCommunityReport: (payload) =>
    request('/community/reports', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }),
  reactCommunityReport: (id, action, username) =>
    request(`/community/reports/${id}/react`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, username }) }),
  createCommunityPost: (payload) =>
    request('/community/posts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }),
  likeCommunityPost: (id) => request(`/community/posts/${id}/like`, { method: 'POST' }),
  commentCommunityPost: (id, username, text) =>
    request(`/community/posts/${id}/comment`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, text }) }),
  getTravelHistory: () => request('/travel-history'),
  addTravelJourney: (payload) =>
    request('/travel-history', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }),
  deleteTravelJourney: (id) => request(`/travel-history/${id}`, { method: 'DELETE' }),
  addSavedRoute: (payload) =>
    request('/saved-routes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }),
  deleteSavedRoute: (id) => request(`/saved-routes/${id}`, { method: 'DELETE' })
};
