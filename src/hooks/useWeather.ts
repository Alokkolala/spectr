import { useState, useEffect } from 'react';
import type { WeatherData } from '../types';
import { PORTS } from '../constants';

const POLL_INTERVAL = 600_000; // 10 minutes

export function useWeather() {
  const [weather, setWeather] = useState<WeatherData | null>(null);

  useEffect(() => {
    const [lat, lon] = PORTS.aktau.coords;
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,wind_speed_10m,visibility&wind_speed_unit=kmh`;

    async function fetchWeather() {
      try {
        const res = await fetch(url);
        const data = await res.json();
        const c = data.current;
        setWeather({
          temperature: Math.round(c.temperature_2m),
          windSpeed: Math.round(c.wind_speed_10m),
          visibility: Math.round((c.visibility ?? 10000) / 1000),
        });
      } catch (err) {
        console.error('Weather fetch failed:', err);
      }
    }

    fetchWeather();
    const id = setInterval(fetchWeather, POLL_INTERVAL);
    return () => clearInterval(id);
  }, []);

  return weather;
}
