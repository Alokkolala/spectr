import type { Vessel } from '../types';

interface Props {
  vessels: Vessel[];
}

export function VesselList({ vessels }: Props) {
  return (
    <div className="panel">
      <div className="panel-title">Active Vessels</div>
      {vessels.length === 0 ? (
        <p className="panel-label">Waiting for vessel data...</p>
      ) : (
        <>
          <div className="vessel-list">
            {vessels.slice(0, 20).map((v) => (
              <div key={v.mmsi} className="vessel-item">
                <div>
                  <span className="vessel-name">{v.name}</span>
                  <span className="vessel-dest"> &rarr; {v.destination}</span>
                </div>
                <span className="vessel-speed">{v.speed.toFixed(1)} kn</span>
              </div>
            ))}
          </div>
          {vessels.length > 20 && (
            <button className="view-all-btn" type="button">
              View all {vessels.length} vessels
            </button>
          )}
        </>
      )}
    </div>
  );
}
