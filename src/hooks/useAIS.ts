import { useState, useEffect, useRef } from 'react';
import type { Vessel } from '../types';
import { AIS_BBOX, MAX_VESSELS } from '../constants';

const AIS_WS_URL = 'wss://stream.aisstream.io/v0/stream';
const RECONNECT_DELAY = 5000;

export function useAIS() {
  const [vessels, setVessels] = useState<Vessel[]>([]);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // stable ref so ws.onclose can schedule a reconnect without a circular dependency
  const connectRef = useRef<() => void>(() => {});

  useEffect(() => {
    function connect() {
      const apiKey = import.meta.env.VITE_AIS_KEY;
      if (!apiKey) {
        console.warn('VITE_AIS_KEY not set — AIS feed disabled');
        return;
      }

      const ws = new WebSocket(AIS_WS_URL);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify({
          APIKey: apiKey,
          BoundingBoxes: [AIS_BBOX],
          FilterMessageTypes: ['PositionReport'],
        }));
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          const meta = data.MetaData;
          const pos = data.Message?.PositionReport;
          if (!meta || !pos) return;

          const vessel: Vessel = {
            mmsi: meta.MMSI,
            name: meta.ShipName?.trim() || `MMSI ${meta.MMSI}`,
            lat: meta.latitude,
            lng: meta.longitude,
            speed: pos.Sog ?? 0,
            course: pos.Cog ?? 0,
            destination: meta.Destination?.trim() || 'Unknown',
            lastSeen: Date.now(),
          };

          setVessels((prev) => {
            const filtered = prev.filter((v) => v.mmsi !== vessel.mmsi);
            const updated = [vessel, ...filtered];
            return updated.slice(0, MAX_VESSELS);
          });
          setLastUpdated(new Date());
        } catch {
          // skip malformed messages
        }
      };

      ws.onclose = () => {
        reconnectTimer.current = setTimeout(connectRef.current, RECONNECT_DELAY);
      };

      ws.onerror = () => {
        ws.close();
      };
    }

    connectRef.current = connect;
    connect();

    return () => {
      clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
    };
  }, []);

  return { vessels, lastUpdated };
}
