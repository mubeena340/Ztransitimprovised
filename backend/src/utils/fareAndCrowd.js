/**
 * Smart Fare Estimator, Peak-Hour Crowd/Seat Likelihood Model,
 * and CO2 Savings Calculator for Indian Multimodal Transport.
 * All estimates are transparently labeled as heuristic/tariff-based.
 */

export function estimateModeFares(distanceKm, city) {
  const km = Math.max(0.5, Number(distanceKm) || 1);
  const t = city.tariffs || {
    autoBaseRs: 30,
    autoBaseKm: 1.5,
    autoPerKmRs: 15,
    cabBaseRs: 50,
    cabPerKmRs: 18
  };

  // Bus: typical Indian city bus slab (₹5–₹45)
  const busFare = Math.min(50, Math.max(8, Math.round(6 + km * 1.4)));

  // Metro: typical Indian metro slab (₹10–₹60)
  let metroFare = 10;
  if (km > 2 && km <= 5) metroFare = 20;
  else if (km > 5 && km <= 12) metroFare = 30;
  else if (km > 12 && km <= 21) metroFare = 40;
  else if (km > 21) metroFare = 50;

  // Suburban / EMU Rail: ₹5–₹25
  const railFare = km <= 10 ? 5 : km <= 25 ? 10 : 15;

  // Ferry: ₹6–₹15
  const ferryFare = 10;

  // Auto-rickshaw metered estimate
  const extraAutoKm = Math.max(0, km - t.autoBaseKm);
  const autoFare = Math.round(t.autoBaseRs + extraAutoKm * t.autoPerKmRs);

  // Cab / Taxi estimate
  const cabFare = Math.round(t.cabBaseRs + km * t.cabPerKmRs);

  return {
    bus: { minRs: busFare, maxRs: busFare + 10, label: `₹${busFare}–₹${busFare + 10}` },
    metro: { minRs: metroFare, maxRs: metroFare, label: `₹${metroFare}` },
    rail: { minRs: railFare, maxRs: railFare + 5, label: `₹${railFare}–₹${railFare + 5}` },
    ferry: { minRs: ferryFare, maxRs: ferryFare, label: `₹${ferryFare}` },
    auto: { minRs: autoFare, maxRs: Math.round(autoFare * 1.15), label: `₹${autoFare}–₹${Math.round(autoFare * 1.15)}` },
    cab: { minRs: cabFare, maxRs: Math.round(cabFare * 1.25), label: `₹${cabFare}–₹${Math.round(cabFare * 1.25)}` }
  };
}

/**
 * Peak-Hour Crowd & Seat Likelihood Estimator (IST local time).
 */
export function estimateSeatAvailability(mode, date = new Date()) {
  const hour = date.getHours();
  const isMorningPeak = hour >= 8 && hour <= 10;
  const isEveningPeak = hour >= 17 && hour <= 20;
  const isPeak = isMorningPeak || isEveningPeak;

  if (mode === 'auto' || mode === 'cab') {
    return {
      status: isPeak ? 'Moderate Wait (Peak)' : 'Available Nearby',
      level: isPeak ? 'moderate' : 'high',
      detail: isPeak ? 'Higher demand during rush hour' : 'Quick pickup expected'
    };
  }

  if (mode === 'metro') {
    return isPeak
      ? { status: 'Crowded (Standing Likely)', level: 'low', detail: 'Peak office hours (2–5 min frequency)' }
      : { status: 'Seats Likely Available', level: 'high', detail: 'Off-peak comfort' };
  }

  if (mode === 'rail') {
    return isPeak
      ? { status: 'Very Crowded (Peak Local)', level: 'low', detail: 'High rush-hour volume' }
      : { status: 'Seats Likely Available', level: 'high', detail: 'Moderate off-peak occupancy' };
  }

  // Bus / Ferry
  return isPeak
    ? { status: 'Busy (Limited Seats)', level: 'moderate', detail: 'Peak hour commuter load' }
    : { status: 'Seats Likely Available', level: 'high', detail: 'Comfortable off-peak ride' };
}

/**
 * CO2 saved (grams) vs travelling the same distance in a petrol cab (~145 g/km).
 */
export function estimateCo2SavingsGrams(distanceKm, mode) {
  const km = Math.max(0.5, Number(distanceKm) || 1);
  const cabGrams = km * 145;
  const perKm = {
    metro: 28,
    rail: 25,
    bus: 45,
    ferry: 35,
    auto: 85,
    cab: 145
  };
  const saved = Math.max(0, Math.round(cabGrams - km * (perKm[mode] ?? 145)));
  return saved;
}
