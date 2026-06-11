import { Marker, Tooltip } from 'react-leaflet';
import L from 'leaflet';
import type { Vessel } from '../types';

const vesselIcon = L.divIcon({
  className: '',
  html: '<div class="vessel-pulse"></div>',
  iconSize: [12, 12],
  iconAnchor: [6, 6],
});

interface Props {
  vessel: Vessel;
}

function timeAgo(ts: number): string {
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

export function VesselMarker({ vessel }: Props) {
  return (
    <Marker position={[vessel.lat, vessel.lng]} icon={vesselIcon}>
      <Tooltip direction="top" offset={[0, -10]}>
        <div style={{ fontSize: 12, lineHeight: 1.5 }}>
          <strong>{vessel.name}</strong>
          <br />
          {vessel.speed.toFixed(1)} kn &middot; {vessel.destination}
          <br />
          <span style={{ color: '#64748b' }}>Last seen: {timeAgo(vessel.lastSeen)}</span>
        </div>
      </Tooltip>
    </Marker>
  );
}
