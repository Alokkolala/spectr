import type { Vessel, CongestionLevel } from '../types';
import { PORTS, PORT_PROXIMITY } from '../constants';

interface Props {
  vessels: Vessel[];
}

function getPortCongestion(count: number): CongestionLevel {
  if (count <= 3) return 'low';
  if (count <= 8) return 'medium';
  return 'high';
}

export function PortPanel({ vessels }: Props) {
  const [portLat, portLng] = PORTS.aktau.coords;
  const nearbyCount = vessels.filter(
    (v) =>
      Math.abs(v.lat - portLat) < PORT_PROXIMITY &&
      Math.abs(v.lng - portLng) < PORT_PROXIMITY
  ).length;

  const level = getPortCongestion(nearbyCount);

  return (
    <div className="panel">
      <div className="panel-title">Port Aktau</div>
      <div className="panel-stat">{nearbyCount}</div>
      <p className="panel-label">vessels within 0.3&deg; of port</p>
      <div style={{ marginTop: 8, display: 'flex', alignItems: 'center' }}>
        <span className={`congestion-dot ${level}`} />
        <span className={`congestion-label ${level}`}>
          {level.charAt(0).toUpperCase() + level.slice(1)} congestion
        </span>
      </div>
    </div>
  );
}
