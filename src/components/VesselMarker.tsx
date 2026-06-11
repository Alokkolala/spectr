import { Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import type { Vessel, VesselType } from '../types';

const TYPE_COLORS: Record<VesselType, string> = {
  cargo: '#22c55e',     // green
  tanker: '#ef4444',    // red
  passenger: '#3b82f6', // blue
  fishing: '#06b6d4',   // cyan
  other: '#a855f7',     // purple
};

const SELECTED_COLOR = '#f59e0b'; // amber

function createArrowIcon(course: number, isSelected: boolean, vesselType?: VesselType) {
  const color = isSelected ? SELECTED_COLOR : TYPE_COLORS[vesselType ?? 'other'];
  const size = isSelected ? 18 : 14;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${color}" stroke="#fff" stroke-width="1.5" style="transform:rotate(${course}deg)"><path d="M12 2 L5 20 L12 15 L19 20 Z"/></svg>`;
  return L.divIcon({
    className: '',
    html: svg,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function timeAgo(ts: number): string {
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

function formatCoord(value: number, pos: string, neg: string): string {
  const dir = value >= 0 ? pos : neg;
  return `${Math.abs(value).toFixed(4)}${dir}`;
}

const TYPE_LABELS: Record<VesselType, string> = {
  cargo: 'Cargo',
  tanker: 'Tanker',
  passenger: 'Passenger',
  fishing: 'Fishing',
  other: 'Other',
};

interface Props {
  vessel: Vessel;
  isSelected: boolean;
  onSelect: (mmsi: number) => void;
}

export function VesselMarker({ vessel, isSelected, onSelect }: Props) {
  const vType = vessel.type ?? 'other';
  const typeColor = TYPE_COLORS[vType];

  return (
    <Marker
      position={[vessel.lat, vessel.lng]}
      icon={createArrowIcon(vessel.course, isSelected, vessel.type)}
      eventHandlers={{
        click: () => onSelect(vessel.mmsi),
      }}
    >
      <Popup offset={[0, -8]} maxWidth={260}>
        <div style={{ fontFamily: 'Inter, sans-serif', fontSize: 12, lineHeight: 1.6 }}>
          <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 4, color: '#0f172a' }}>
            {vessel.name}
          </div>
          <div style={{ marginBottom: 6 }}>
            <span style={{
              display: 'inline-block',
              padding: '1px 6px',
              borderRadius: 4,
              fontSize: 10,
              fontWeight: 600,
              color: '#fff',
              background: typeColor,
            }}>
              {TYPE_LABELS[vType]}
            </span>
          </div>
          <table style={{ borderCollapse: 'collapse', width: '100%' }}>
            <tbody>
              <tr>
                <td style={{ color: '#64748b', paddingRight: 12 }}>MMSI</td>
                <td style={{ fontWeight: 500 }}>{vessel.mmsi}</td>
              </tr>
              <tr>
                <td style={{ color: '#64748b', paddingRight: 12 }}>Position</td>
                <td style={{ fontWeight: 500 }}>
                  {formatCoord(vessel.lat, 'N', 'S')}, {formatCoord(vessel.lng, 'E', 'W')}
                </td>
              </tr>
              <tr>
                <td style={{ color: '#64748b', paddingRight: 12 }}>Speed</td>
                <td style={{ fontWeight: 500 }}>{vessel.speed.toFixed(1)} kn</td>
              </tr>
              <tr>
                <td style={{ color: '#64748b', paddingRight: 12 }}>Course</td>
                <td style={{ fontWeight: 500 }}>{vessel.course}&deg;</td>
              </tr>
              <tr>
                <td style={{ color: '#64748b', paddingRight: 12 }}>Destination</td>
                <td style={{ fontWeight: 500 }}>{vessel.destination}</td>
              </tr>
              <tr>
                <td style={{ color: '#64748b', paddingRight: 12 }}>Last seen</td>
                <td style={{ fontWeight: 500 }}>{timeAgo(vessel.lastSeen)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Popup>
    </Marker>
  );
}
