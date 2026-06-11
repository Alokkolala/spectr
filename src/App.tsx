import { useState } from 'react';
import { TopBar } from './components/TopBar';
import { Sidebar } from './components/Sidebar';
import { MapView } from './components/MapView';
import './App.css';

function App() {
  const [lastUpdated] = useState<Date | null>(null);

  return (
    <div className="app">
      <TopBar lastUpdated={lastUpdated} />
      <div className="main">
        <Sidebar>
          <div className="panel">Sidebar panels go here</div>
        </Sidebar>
        <div className="map-container">
          <MapView vessels={[]} />
        </div>
      </div>
    </div>
  );
}

export default App;
