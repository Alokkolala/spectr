interface TopBarProps {
  lastUpdated: Date | null;
}

export function TopBar({ lastUpdated }: TopBarProps) {
  const timeStr = lastUpdated
    ? lastUpdated.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : '--:--:--';

  return (
    <header className="topbar">
      <div className="topbar-brand">
        <span className="topbar-logo">SPECTRE</span>
        <span className="topbar-subtitle">Caspian Corridor Intelligence Dashboard</span>
      </div>
      <div className="topbar-time">Last updated {timeStr}</div>
    </header>
  );
}
