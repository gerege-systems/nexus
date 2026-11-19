import { TRACKS } from "./tracks";

// Part 3 of the Subsystems design artboard (landing/Subsystems.dc.html): the
// floor and the tracks. The packets that travel them are drawn in packets.tsx,
// a layer of their own above this one.
export default function Part3() {
  return (
    <>
      <polygon points="580.0,-302.0 1601.9,288.0 580.0,878.0 -441.9,288.0" fill="url(#floorG)" />
      <path d="M597.3,-292.0 L-424.6,298.0 M562.7,-292.0 L1584.6,298.0" stroke="#dfe6f5" strokeWidth="1" opacity="0.6" />
      <path d="M666.6,-252.0 L-355.3,338.0 M493.4,-252.0 L1515.3,338.0" stroke="#dfe6f5" strokeWidth="1" opacity="0.6" />
      <path d="M735.9,-212.0 L-286.0,378.0 M424.1,-212.0 L1446.0,378.0" stroke="#dfe6f5" strokeWidth="1" opacity="0.6" />
      <path d="M805.2,-172.0 L-216.7,418.0 M354.8,-172.0 L1376.7,418.0" stroke="#dfe6f5" strokeWidth="1" opacity="0.6" />
      <path d="M874.4,-132.0 L-147.4,458.0 M285.6,-132.0 L1307.4,458.0" stroke="#dfe6f5" strokeWidth="1" opacity="0.6" />
      <path d="M943.7,-92.0 L-78.2,498.0 M216.3,-92.0 L1238.2,498.0" stroke="#dfe6f5" strokeWidth="1" opacity="0.6" />
      <path d="M1013.0,-52.0 L-8.9,538.0 M147.0,-52.0 L1168.9,538.0" stroke="#dfe6f5" strokeWidth="1" opacity="0.6" />
      <path d="M1082.3,-12.0 L60.4,578.0 M77.7,-12.0 L1099.6,578.0" stroke="#dfe6f5" strokeWidth="1" opacity="0.6" />
      <path d="M1151.6,28.0 L129.7,618.0 M8.4,28.0 L1030.3,618.0" stroke="#dfe6f5" strokeWidth="1" opacity="0.6" />
      <path d="M1220.8,68.0 L199.0,658.0 M-60.8,68.0 L961.0,658.0" stroke="#dfe6f5" strokeWidth="1" opacity="0.6" />
      <path d="M1290.1,108.0 L268.2,698.0 M-130.1,108.0 L891.8,698.0" stroke="#dfe6f5" strokeWidth="1" opacity="0.6" />
      <path d="M1359.4,148.0 L337.5,738.0 M-199.4,148.0 L822.5,738.0" stroke="#dfe6f5" strokeWidth="1" opacity="0.6" />
      <path d="M1428.7,188.0 L406.8,778.0 M-268.7,188.0 L753.2,778.0" stroke="#dfe6f5" strokeWidth="1" opacity="0.6" />
      <path d="M1498.0,228.0 L476.1,818.0 M-338.0,228.0 L683.9,818.0" stroke="#dfe6f5" strokeWidth="1" opacity="0.6" />
      <path d="M1567.2,268.0 L545.4,858.0 M-407.2,268.0 L614.6,858.0" stroke="#dfe6f5" strokeWidth="1" opacity="0.6" />
      {TRACKS.map((t) => (
        <g key={t.d}>
          <path d={t.d} fill="none" stroke="#cfe1fb" strokeWidth="9" strokeLinejoin="round" strokeLinecap="round" />
          <path d={t.d} fill="none" stroke="#ffffff" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
          <path d={t.d} fill="none" stroke="#5d86f5" strokeWidth="1.4" strokeDasharray="2 7" strokeLinecap="round" />
          <circle cx={t.end[0]} cy={t.end[1]} r="4.5" fill="#ffffff" stroke="var(--site-accent)" strokeWidth="2" />
        </g>
      ))}
    </>
  );
}
