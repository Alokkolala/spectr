import { useEffect, useRef, useState } from 'react';
import type { Vessel } from '../types';
import type { TrailPoint } from '../components/VesselTrail';

const MAX_TRAIL_POINTS = 50;

/**
 * Accumulates position history for the selected vessel.
 * Each time the vessels list updates and the selected vessel has moved,
 * a new trail point is appended.
 */
export function useVesselTrail(
  vessels: Vessel[],
  selectedMmsi: number | null,
) {
  const [trail, setTrail] = useState<TrailPoint[]>([]);
  const lastPosRef = useRef<string>('');
  const prevMmsiRef = useRef<number | null>(null);

  useEffect(() => {
    // Reset trail when selection changes
    if (selectedMmsi !== prevMmsiRef.current) {
      prevMmsiRef.current = selectedMmsi;
      lastPosRef.current = '';
      setTrail([]);
      if (selectedMmsi === null) return;
    }

    if (selectedMmsi === null) return;
    const vessel = vessels.find((v) => v.mmsi === selectedMmsi);
    if (!vessel) return;

    const posKey = `${vessel.lat.toFixed(4)},${vessel.lng.toFixed(4)}`;
    if (posKey === lastPosRef.current) return;
    lastPosRef.current = posKey;

    const point: TrailPoint = {
      lat: vessel.lat,
      lng: vessel.lng,
      speed: vessel.speed,
      course: vessel.course,
      timestamp: vessel.lastSeen,
    };

    setTrail((prev) => {
      if (prev.length > 0 && prev[prev.length - 1].timestamp === point.timestamp) {
        return prev;
      }
      const next = [...prev, point];
      return next.length > MAX_TRAIL_POINTS ? next.slice(-MAX_TRAIL_POINTS) : next;
    });
  }, [vessels, selectedMmsi]);

  return trail;
}
