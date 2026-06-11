import { useState, useEffect, useMemo } from 'react';
import type { BorderStatus, CongestionLevel, WeatherData } from '../types';

function getCongestionLevel(pct: number): CongestionLevel {
  if (pct < 40) return 'low';
  if (pct < 70) return 'medium';
  return 'high';
}

function computeCongestion(windSpeed: number | null): BorderStatus {
  const now = new Date();
  const hour = now.getHours() + now.getMinutes() / 60;
  const day = now.getDay();

  const sineFactor = 0.3 + 0.3 * (1 + Math.sin((hour - 6) * Math.PI / 12));
  const weekdayFactor = (day >= 1 && day <= 5) ? 0.15 : 0;
  const windPenalty = (windSpeed !== null && windSpeed > 30) ? 0.1 : 0;

  const raw = sineFactor * (1 + weekdayFactor) * (1 + windPenalty);
  const congestionPercent = Math.min(Math.round(raw * 100), 100);
  const level = getCongestionLevel(congestionPercent);
  const predictedWaitHrs = Math.round(raw * 4 * 10) / 10;

  return { congestionPercent, predictedWaitHrs, level };
}

export function useCongestion(weather: WeatherData | null) {
  // tick increments every minute to trigger recomputation of time-based congestion
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setTick((t) => t + 1);
    }, 60_000);
    return () => clearInterval(id);
  }, []);

  // recompute whenever wind speed or the minute tick changes
  const status = useMemo(
    () => computeCongestion(weather?.windSpeed ?? null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [weather?.windSpeed, tick],
  );

  return status;
}
