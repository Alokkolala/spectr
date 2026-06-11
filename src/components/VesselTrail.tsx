import { Polyline, CircleMarker, Tooltip } from 'react-leaflet';
import type { LatLngTuple } from 'leaflet';

export interface TrailPoint {
  lat: number;
  lng: number;
  speed: number;
  course: number;
  timestamp: number;
}

interface Props {
  trail: TrailPoint[];
}

function timeLabel(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function VesselTrail({ trail }: Props) {
  if (trail.length < 2) return null;

  const positions: LatLngTuple[] = trail.map((p) => [p.lat, p.lng]);

  return (
    <>
      <Polyline
        positions={positions}
        pathOptions={{
          color: '#dc2626',
          weight: 2,
          opacity: 0.6,
          dashArray: '6 4',
        }}
      />
      {trail.map((point, i) => (
        <CircleMarker
          key={point.timestamp}
          center={[point.lat, point.lng]}
          radius={i === trail.length - 1 ? 0 : 3}
          pathOptions={{
            color: '#dc2626',
            fillColor: '#fff',
            fillOpacity: 1,
            weight: 1.5,
          }}
        >
          <Tooltip direction="top" offset={[0, -6]}>
            <span style={{ fontSize: 11 }}>
              {timeLabel(point.timestamp)} &middot; {point.speed.toFixed(1)} kn
            </span>
          </Tooltip>
        </CircleMarker>
      ))}
    </>
  );
}
