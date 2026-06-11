import type { WeatherData } from '../types';

interface Props {
  weather: WeatherData | null;
}

export function WeatherPanel({ weather }: Props) {
  return (
    <div className="panel">
      <div className="panel-title">Caspian Weather</div>
      {weather ? (
        <div className="weather-stats">
          <div className="weather-stat">
            <span className="panel-stat">{weather.windSpeed}</span>
            <span className="panel-label">km/h wind</span>
          </div>
          <div className="weather-stat">
            <span className="panel-stat">{weather.visibility}</span>
            <span className="panel-label">km visibility</span>
          </div>
          <div className="weather-stat">
            <span className="panel-stat">{weather.temperature}&#176;</span>
            <span className="panel-label">celsius</span>
          </div>
        </div>
      ) : (
        <p className="panel-label">Loading weather...</p>
      )}
    </div>
  );
}
