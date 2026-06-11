import { Polyline } from 'react-leaflet';
import { TMTM_ROUTE } from '../constants';

export function RouteOverlay() {
  return (
    <Polyline
      positions={TMTM_ROUTE}
      pathOptions={{
        color: '#2563eb',
        weight: 2.5,
        dashArray: '12 8',
        opacity: 0.7,
        className: 'animated-route',
      }}
    />
  );
}
