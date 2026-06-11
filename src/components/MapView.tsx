import { MapContainer, TileLayer, Marker, Tooltip } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MAP_CENTER, MAP_ZOOM, TILE_URL, TILE_ATTR, PORTS } from '../constants';
import { RouteOverlay } from './RouteOverlay';
import { VesselMarker } from './VesselMarker';
import type { Vessel } from '../types';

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
}

export function MapView({ vessels }: Props) {
  return (
    <MapContainer
      center={MAP_CENTER}
      zoom={MAP_ZOOM}
      zoomControl={false}
      style={{ height: '100%', width: '100%' }}
    >
      <TileLayer url={TILE_URL} attribution={TILE_ATTR} />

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

      {vessels.map((v) => (
        <VesselMarker key={v.mmsi} vessel={v} />
      ))}
    </MapContainer>
  );
}
