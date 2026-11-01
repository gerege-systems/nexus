// Part 2 of the Subsystems design artboard (landing/Subsystems.dc.html).
export default function Part2() {
  return (
    <defs>
      <radialGradient id="glow">
        <stop offset="0" stopColor="#5d86f5" stopOpacity="0.45" />
        <stop offset="1" stopColor="#5d86f5" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="floorG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#f7f9ff" />
        <stop offset="1" stopColor="#eaf0fc" />
      </linearGradient>
      <linearGradient id="cylG" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#e9eef9" />
        <stop offset="0.45" stopColor="#ffffff" />
        <stop offset="1" stopColor="#c7d3ee" />
      </linearGradient>
      <linearGradient id="tankG" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#e6ecf9" />
        <stop offset="0.38" stopColor="#ffffff" />
        <stop offset="0.7" stopColor="#f1f5fd" />
        <stop offset="1" stopColor="#c3cfea" />
      </linearGradient>
      <linearGradient id="bandG" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#2f5be6" />
        <stop offset="0.45" stopColor="#4f7cf7" />
        <stop offset="1" stopColor="#173fb0" />
      </linearGradient>
      <linearGradient id="topG" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="1" stopColor="#e9eef9" />
      </linearGradient>
      <radialGradient id="domeG" cx="0.4" cy="0.3" r="0.8">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="1" stopColor="#dbe3f5" />
      </radialGradient>
      <linearGradient id="logoG" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#4f7cf7" />
        <stop offset="1" stopColor="var(--site-accent)" />
      </linearGradient>
      <filter id="sh" x="-30%" y="-30%" width="160%" height="170%">
        <feDropShadow dx="0" dy="4" stdDeviation="5" floodColor="#0f1a4a" floodOpacity="0.12" />
      </filter>
      <filter id="fGlow" x="-100%" y="-100%" width="300%" height="300%">
        <feGaussianBlur stdDeviation="3" />
      </filter>
      <filter id="blur">
        <feGaussianBlur stdDeviation="6" />
      </filter>
    </defs>
  );
}
