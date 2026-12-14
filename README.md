# BharatMove — All-India Multimodal Public Transport Assistant

BharatMove unifies **City Buses, Metro Rail, Suburban Rail, Ferries, Auto-Rickshaws, and Cabs** across **12 major Indian cities** (`Chennai, Delhi NCR, Mumbai, Bengaluru, Hyderabad, Kolkata, Pune, Kochi, Ahmedabad, Jaipur, Lucknow, Patna`) in one open-source web application.

## Key Innovations
- **Unified Multimodal Comparison:** Side-by-side evaluation of Metro, Rail, Bus, Auto, and Cab for any origin & destination (including live browser GPS).
- **Official City Fare Estimator:** Calculates distance-based fares (`₹`) for Bus, Metro, Rail, Auto-Rickshaw, and Cab.
- **Peak-Hour Seat & Crowd Estimator:** Transparent rush-hour occupancy likelihood per transport mode.
- **CO₂ Savings Tracker:** Shows grams of CO₂ saved vs taking a petrol cab.
- **Live Weather Delay Advisory:** Integrates Open-Meteo (100% keyless) to warn about rain delays on road transport.

## Quick Start
```bash
# Backend (port 5050)
cd backend && npm install && npm run dev

# Frontend (port 5174)
cd frontend && npm install && npm run dev
```
