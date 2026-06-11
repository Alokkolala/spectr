import { useEffect, useRef, useState } from 'react';
import type { Vessel } from '../types';

export interface MapBounds {
  south: number;
  west: number;
  north: number;
  east: number;
}

const VESSELS_API_URL = '/api/vessels';
const POLL_INTERVAL_MS = 2 * 60 * 1000;
const DEBOUNCE_MS = 400;

type VesselsResponse = {
  fetchedAt?: string;
  vessels?: Vessel[];
  source?: string;
};

function buildUrl(bounds: MapBounds | null): string {
  if (!bounds) return VESSELS_API_URL;
  const params = new URLSearchParams({
    south: bounds.south.toFixed(4),
    west: bounds.west.toFixed(4),
    north: bounds.north.toFixed(4),
    east: bounds.east.toFixed(4),
  });
  return `${VESSELS_API_URL}?${params}`;
}

function boundsKey(b: MapBounds | null): string {
  if (!b) return '';
  return `${b.south.toFixed(2)},${b.west.toFixed(2)},${b.north.toFixed(2)},${b.east.toFixed(2)}`;
}

export function useAIS(bounds: MapBounds | null) {
  const [vessels, setVessels] = useState<Vessel[]>([]);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const activeRef = useRef(true);
  // Stable string key so the effect only re-runs when viewport actually changes
  const key = boundsKey(bounds);

  useEffect(() => {
    activeRef.current = true;

    async function fetchVessels() {
      try {
        const response = await fetch(buildUrl(bounds));
        if (!response.ok) {
          throw new Error(`Vessel request failed: ${response.status}`);
        }

        const payload = (await response.json()) as VesselsResponse;
        if (!activeRef.current) return;

        setVessels(payload.vessels ?? []);
        setLastUpdated(payload.fetchedAt ? new Date(payload.fetchedAt) : new Date());
      } catch (error) {
        if (!activeRef.current) return;
        console.error('[vessels] Failed to fetch vessels:', error);
      } finally {
        if (activeRef.current) {
          clearTimeout(pollTimerRef.current);
          pollTimerRef.current = setTimeout(fetchVessels, POLL_INTERVAL_MS);
        }
      }
    }

    clearTimeout(debounceTimerRef.current);
    clearTimeout(pollTimerRef.current);

    if (key) {
      // Viewport changed — debounce before fetching
      debounceTimerRef.current = setTimeout(fetchVessels, DEBOUNCE_MS);
    } else {
      // No bounds yet (initial mount) — fetch immediately
      pollTimerRef.current = setTimeout(fetchVessels, 0);
    }

    return () => {
      activeRef.current = false;
      clearTimeout(pollTimerRef.current);
      clearTimeout(debounceTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { vessels, lastUpdated };
}
