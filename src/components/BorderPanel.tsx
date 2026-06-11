import type { BorderStatus } from '../types';

interface Props {
  status: BorderStatus;
}

export function BorderPanel({ status }: Props) {
  return (
    <div className="panel">
      <div className="panel-title">Border Crossing</div>
      <div className="panel-stat">{status.congestionPercent}%</div>
      <div style={{ marginTop: 4, display: 'flex', alignItems: 'center' }}>
        <span className={`congestion-dot ${status.level}`} />
        <span className={`congestion-label ${status.level}`}>
          {status.level.charAt(0).toUpperCase() + status.level.slice(1)}
        </span>
      </div>
      <div className="progress-bar">
        <div
          className={`progress-bar-fill ${status.level}`}
          style={{ width: `${status.congestionPercent}%` }}
        />
      </div>
      <p className="panel-label" style={{ marginTop: 6 }}>
        Predicted wait: {status.predictedWaitHrs} hrs
      </p>
    </div>
  );
}
