import { TRACKS } from "./tracks";

// What moves under the buildings: two packets on every track and the ring that
// spreads around the monitoring address, with the three rings it spreads over.
// A drawing of its own between the floor and the buildings (platform.tsx), so a
// frame repaints these and nothing else.
export default function Packets() {
  return (
    <>
      {TRACKS.flatMap((t) =>
        t.begin.map((begin) => (
          <g key={t.d + begin} className="nx-pk">
            <animateMotion dur={t.dur} begin={begin} repeatCount="indefinite" path={t.d} />
            <circle r="16" fill="url(#pkGlow)" opacity="0.35" />
            <circle r="3.4" fill="#ffffff" stroke="var(--site-accent)" strokeWidth="2" />
          </g>
        )),
      )}
      <ellipse
        cx="276.9"
        cy="468"
        rx="116.34649999999999"
        ry="67.1745"
        fill="none"
        stroke="#a9c4f5"
        strokeWidth="1"
        strokeDasharray="3 5"
      />
      <ellipse cx="276.9" cy="468" rx="85.729" ry="49.497" fill="none" stroke="#a9c4f5" strokeWidth="1" />
      <ellipse
        cx="276.9"
        cy="468"
        rx="55.11149999999999"
        ry="31.819499999999998"
        fill="rgba(93,134,245,0.10)"
        stroke="#a9c4f5"
        strokeWidth="1.5"
      />
      <ellipse cx="276.9" cy="468" rx="55" ry="32" fill="none" stroke="#5d86f5" strokeWidth="2">
        <animate attributeName="rx" values="55;116" dur="3s" repeatCount="indefinite" />
        <animate attributeName="ry" values="32;67" dur="3s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.8;0" dur="3s" repeatCount="indefinite" />
      </ellipse>
    </>
  );
}
