/**
 * Multimodal Indian cities with verified open-source GTFS feeds for
 * Bus, Metro, Suburban Rail, and Ferry, plus official Auto/Cab tariff baselines.
 */
export const CITIES = {
  chennai: {
    id: 'chennai',
    name: 'Chennai',
    state: 'Tamil Nadu',
    center: [13.0827, 80.2707],
    bbox: [12.88, 80.10, 13.20, 80.33],
    feeds: {
      bus: { label: 'MTC Bus', path: 'tamil-nadu/chennai/mtc-bus.zip' },
      metro: { label: 'Chennai Metro (CMRL)', path: 'tamil-nadu/chennai/metro-cmrl.zip' },
      rail: { label: 'Suburban Rail & MRTS', path: 'tamil-nadu/chennai/suburban-rail.zip' }
    },
    tariffs: {
      autoBaseRs: 50,
      autoBaseKm: 1.8,
      autoPerKmRs: 18,
      cabBaseRs: 60,
      cabPerKmRs: 20
    }
  },
  delhi: {
    id: 'delhi',
    name: 'Delhi NCR',
    state: 'Delhi',
    center: [28.6139, 77.2090],
    bbox: [28.45, 77.02, 28.78, 77.38],
    feeds: {
      bus: { label: 'DTC / Cluster Bus', path: 'delhi/bus.zip' },
      metro: { label: 'Delhi Metro (DMRC)', path: 'delhi/metro-dmrc.zip' },
      rail: { label: 'Delhi Suburban Rail', path: 'delhi/suburban-rail.zip' }
    },
    tariffs: {
      autoBaseRs: 30,
      autoBaseKm: 1.5,
      autoPerKmRs: 11,
      cabBaseRs: 50,
      cabPerKmRs: 17
    }
  },
  mumbai: {
    id: 'mumbai',
    name: 'Mumbai',
    state: 'Maharashtra',
    center: [19.0760, 72.8777],
    bbox: [18.88, 72.76, 19.28, 72.99],
    feeds: {
      bus: { label: 'BEST / TMT Bus', path: 'maharashtra/mumbai/bus.zip' },
      metro: { label: 'Mumbai Metro', path: 'maharashtra/mumbai/metro.zip' },
      rail: { label: 'Mumbai Local (W/C/H)', path: 'maharashtra/mumbai/suburban-rail.zip' }
    },
    tariffs: {
      autoBaseRs: 23,
      autoBaseKm: 1.5,
      autoPerKmRs: 15.3,
      cabBaseRs: 28,
      cabPerKmRs: 18.6
    }
  },
  bengaluru: {
    id: 'bengaluru',
    name: 'Bengaluru',
    state: 'Karnataka',
    center: [12.9716, 77.5946],
    bbox: [12.84, 77.46, 13.10, 77.74],
    feeds: {
      bus: { label: 'BMTC Bus', path: 'karnataka/bengaluru/bus.zip' },
      metro: { label: 'Namma Metro (BMRCL)', path: 'karnataka/bengaluru/metro.zip' }
    },
    tariffs: {
      autoBaseRs: 30,
      autoBaseKm: 2.0,
      autoPerKmRs: 15,
      cabBaseRs: 75,
      cabPerKmRs: 21
    }
  },
  hyderabad: {
    id: 'hyderabad',
    name: 'Hyderabad',
    state: 'Telangana',
    center: [17.3850, 78.4867],
    bbox: [17.26, 78.34, 17.54, 78.60],
    feeds: {
      bus: { label: 'TGSRTC Bus', path: 'telangana/hyderabad/bus.zip' },
      metro: { label: 'Hyderabad Metro', path: 'telangana/hyderabad/metro.zip' }
    },
    tariffs: {
      autoBaseRs: 30,
      autoBaseKm: 1.5,
      autoPerKmRs: 14,
      cabBaseRs: 55,
      cabPerKmRs: 18
    }
  },
  kolkata: {
    id: 'kolkata',
    name: 'Kolkata',
    state: 'West Bengal',
    center: [22.5726, 88.3639],
    bbox: [22.44, 88.25, 22.68, 88.46],
    feeds: {
      bus: { label: 'WBTC Bus', path: 'west-bengal/wbtc/bus.zip' },
      metro: { label: 'Kolkata Metro', path: 'west-bengal/kolkata/metro.zip' },
      rail: { label: 'Kolkata Suburban Rail', path: 'west-bengal/kolkata/suburban-rail.zip' },
      ferry: { label: 'Hooghly Ferry', path: 'west-bengal/kolkata/ferry.zip' }
    },
    tariffs: {
      autoBaseRs: 15,
      autoBaseKm: 2.0,
      autoPerKmRs: 10,
      cabBaseRs: 30,
      cabPerKmRs: 16
    }
  },
  pune: {
    id: 'pune',
    name: 'Pune',
    state: 'Maharashtra',
    center: [18.5204, 73.8567],
    bbox: [18.42, 73.75, 18.62, 73.96],
    feeds: {
      bus: { label: 'PMPML Bus', path: 'maharashtra/pune/bus.zip' },
      metro: { label: 'Pune Metro', path: 'maharashtra/pune/metro.zip' }
    },
    tariffs: {
      autoBaseRs: 25,
      autoBaseKm: 1.5,
      autoPerKmRs: 17,
      cabBaseRs: 55,
      cabPerKmRs: 19
    }
  },
  kochi: {
    id: 'kochi',
    name: 'Kochi',
    state: 'Kerala',
    center: [9.9312, 76.2673],
    bbox: [9.88, 76.22, 10.05, 76.38],
    feeds: {
      bus: { label: 'Kochi Bus', path: 'kerala/kochi/bus.zip' },
      metro: { label: 'Kochi Metro (KMRL)', path: 'kerala/kochi/metro.zip' }
    },
    tariffs: {
      autoBaseRs: 30,
      autoBaseKm: 1.5,
      autoPerKmRs: 15,
      cabBaseRs: 60,
      cabPerKmRs: 18
    }
  },
  ahmedabad: {
    id: 'ahmedabad',
    name: 'Ahmedabad',
    state: 'Gujarat',
    center: [23.0225, 72.5714],
    bbox: [22.95, 72.48, 23.12, 72.68],
    feeds: {
      bus: { label: 'AMTS / BRTS', path: 'gujarat/ahmedabad/bus.zip' },
      metro: { label: 'Ahmedabad Metro (GMRC)', path: 'gujarat/ahmedabad/metro.zip' }
    },
    tariffs: {
      autoBaseRs: 20,
      autoBaseKm: 1.2,
      autoPerKmRs: 13,
      cabBaseRs: 50,
      cabPerKmRs: 16
    }
  },
  jaipur: {
    id: 'jaipur',
    name: 'Jaipur',
    state: 'Rajasthan',
    center: [26.9124, 75.7873],
    bbox: [26.82, 75.70, 26.98, 75.88],
    feeds: {
      bus: { label: 'JCTSL Bus', path: 'rajasthan/jaipur/bus.zip' },
      metro: { label: 'Jaipur Metro (JMRC)', path: 'rajasthan/jaipur/metro.zip' }
    },
    tariffs: {
      autoBaseRs: 25,
      autoBaseKm: 1.5,
      autoPerKmRs: 14,
      cabBaseRs: 50,
      cabPerKmRs: 16
    }
  },
  lucknow: {
    id: 'lucknow',
    name: 'Lucknow',
    state: 'Uttar Pradesh',
    center: [26.8467, 80.9462],
    bbox: [26.76, 80.85, 26.94, 81.05],
    feeds: {
      bus: { label: 'LCTSL Bus', path: 'uttar-pradesh/lucknow/bus.zip' },
      metro: { label: 'Lucknow Metro (UPMRC)', path: 'uttar-pradesh/lucknow/metro.zip' }
    },
    tariffs: {
      autoBaseRs: 20,
      autoBaseKm: 1.5,
      autoPerKmRs: 12,
      cabBaseRs: 45,
      cabPerKmRs: 15
    }
  },
  patna: {
    id: 'patna',
    name: 'Patna',
    state: 'Bihar',
    center: [25.5941, 85.1376],
    bbox: [25.54, 85.05, 25.66, 85.24],
    feeds: {
      bus: { label: 'BSRTC Bus', path: 'bihar/patna/bus.zip' },
      metro: { label: 'Patna Metro (PMRCL)', path: 'bihar/patna/metro.zip' }
    },
    tariffs: {
      autoBaseRs: 20,
      autoBaseKm: 1.5,
      autoPerKmRs: 12,
      cabBaseRs: 45,
      cabPerKmRs: 15
    }
  }
};

export function getCityConfig(cityId) {
  const key = (cityId || 'chennai').toLowerCase().trim();
  return CITIES[key] || null;
}
