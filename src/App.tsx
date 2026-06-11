import { useAIS } from './hooks/useAIS';
import { useWeather } from './hooks/useWeather';
import { useCongestion } from './hooks/useCongestion';
import { TopBar } from './components/TopBar';
import { Sidebar } from './components/Sidebar';
import { MapView } from './components/MapView';
import { WeatherPanel } from './components/WeatherPanel';
import { PortPanel } from './components/PortPanel';
import { BorderPanel } from './components/BorderPanel';
import { VesselList } from './components/VesselList';
import './App.css';

function App() {
  const { vessels, lastUpdated } = useAIS();
  const weather = useWeather();
  const borderStatus = useCongestion(weather);

  return (
    <div className="app">
      <TopBar lastUpdated={lastUpdated} />
      <div className="main">
        <Sidebar>
          <WeatherPanel weather={weather} />
          <PortPanel vessels={vessels} />
          <BorderPanel status={borderStatus} />
          <VesselList vessels={vessels} />
        </Sidebar>
        <div className="map-container">
          <MapView vessels={vessels} />
        </div>
      </div>
    </div>
  );
}

export default App;
