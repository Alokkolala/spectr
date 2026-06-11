export type VesselType = 'cargo' | 'tanker' | 'passenger' | 'fishing' | 'other';

export interface Vessel {
  mmsi: number;
  name: string;
  lat: number;
  lng: number;
  speed: number;
  course: number;
  destination: string;
  lastSeen: number; // timestamp ms
  type?: VesselType;
}

export interface WeatherData {
  temperature: number;    // celsius
  windSpeed: number;      // km/h
  visibility: number;     // km
}

export type CongestionLevel = 'low' | 'medium' | 'high';

export interface PortStatus {
  vesselCount: number;
  congestion: CongestionLevel;
}

export interface BorderStatus {
  congestionPercent: number;
  predictedWaitHrs: number;
  level: CongestionLevel;
}
