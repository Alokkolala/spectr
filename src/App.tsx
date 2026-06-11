import { useCallback, useState } from 'react';
import { useAIS } from './hooks/useAIS';
import type { MapBounds } from './hooks/useAIS';
import { useVesselTrail } from './hooks/useVesselTrail';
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
  const [bounds, setBounds] = useState<MapBounds | null>(null);
  const [selectedMmsi, setSelectedMmsi] = useState<number | null>(null);
  const { vessels, lastUpdated } = useAIS(bounds);
  const trail = useVesselTrail(vessels, selectedMmsi);
  const weather = useWeather();
  const borderStatus = useCongestion(weather);

  const handleBoundsChange = useCallback((b: MapBounds) => {
    setBounds(b);
  }, []);

  const handleSelectVessel = useCallback((mmsi: number | null) => {
    setSelectedMmsi(mmsi);
  }, []);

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
          <MapView
            vessels={vessels}
            selectedMmsi={selectedMmsi}
            trail={trail}
            onBoundsChange={handleBoundsChange}
            onSelectVessel={handleSelectVessel}
          />
        </div>
      </div>
    </div>
  );
}

export default App;
