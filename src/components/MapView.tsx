import { MapContainer, TileLayer, Marker, Tooltip, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MAP_CENTER, MAP_ZOOM, TILE_URL, TILE_ATTR, PORTS } from '../constants';
import { RouteOverlay } from './RouteOverlay';
import { VesselMarker } from './VesselMarker';
import { VesselTrail } from './VesselTrail';
import type { TrailPoint } from './VesselTrail';
import type { Vessel } from '../types';
import type { MapBounds } from '../hooks/useAIS';

function createIcon(className: string) {
  return L.divIcon({
    className: '',
    html: `<div class="${className}">&#9875;</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

const portIcon = createIcon('port-marker');
const borderIcon = createIcon('border-marker');

interface Props {
  vessels: Vessel[];
  selectedMmsi: number | null;
  trail: TrailPoint[];
  onBoundsChange: (bounds: MapBounds) => void;
  onSelectVessel: (mmsi: number | null) => void;
}

function BoundsTracker({ onBoundsChange }: { onBoundsChange: (b: MapBounds) => void }) {
  const map = useMapEvents({
    moveend() {
      const b = map.getBounds();
      onBoundsChange({
        south: b.getSouth(),
        west: b.getWest(),
        north: b.getNorth(),
        east: b.getEast(),
      });
    },
    zoomend() {
      const b = map.getBounds();
      onBoundsChange({
        south: b.getSouth(),
        west: b.getWest(),
        north: b.getNorth(),
        east: b.getEast(),
      });
    },
  });
  return null;
}

export function MapView({ vessels, selectedMmsi, trail, onBoundsChange, onSelectVessel }: Props) {
  return (
    <MapContainer
      center={MAP_CENTER}
      zoom={MAP_ZOOM}
      zoomControl={false}
      style={{ height: '100%', width: '100%' }}
    >
      <TileLayer url={TILE_URL} attribution={TILE_ATTR} />
      <BoundsTracker onBoundsChange={onBoundsChange} />

      {Object.values(PORTS).map((port) => (
        <Marker
          key={port.name}
          position={port.coords}
          icon={port.type === 'border' ? borderIcon : portIcon}
        >
          <Tooltip direction="top" offset={[0, -16]}>
            {port.name}
          </Tooltip>
        </Marker>
      ))}

      <RouteOverlay />

      {selectedMmsi !== null && <VesselTrail trail={trail} />}

      {vessels.map((v) => (
        <VesselMarker
          key={v.mmsi}
          vessel={v}
          isSelected={v.mmsi === selectedMmsi}
          onSelect={(mmsi) => onSelectVessel(mmsi === selectedMmsi ? null : mmsi)}
        />
      ))}
    </MapContainer>
  );
}
