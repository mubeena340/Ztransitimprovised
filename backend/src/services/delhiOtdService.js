export async function fetchDelhiLiveBuses(city) {
  if (city.id !== 'delhi') {
    return {
      available: false,
      configured: false,
      message: `${city.name} does not expose an open public live bus GPS API. Showing GTFS schedule-based tracking.`
    };
  }
  const key = process.env.DELHI_OTD_API_KEY?.trim();
  if (!key) {
    return {
      available: true,
      configured: false,
      message: 'Add a free DELHI_OTD_API_KEY from otd.delhi.gov.in to backend/.env for live Delhi DTC GTFS-RT GPS.'
    };
  }
  const url = `https://otd.delhi.gov.in/api/realtime/VehiclePositions.pb?key=${encodeURIComponent(key)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error(`Delhi OTD HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  return {
    available: true,
    configured: true,
    feedBytes: buf.byteLength,
    message: `Connected to live Delhi OTD GTFS-RT (${buf.byteLength} bytes received).`
  };
}
