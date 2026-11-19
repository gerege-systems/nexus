// What moves on top of the buildings: the blinking lights, the shield that
// bobs, the hub's rings and the alert's pulse. A drawing of its own above the
// buildings (platform.tsx), so a frame repaints these and nothing else. Only
// what nothing covers belongs here: the rack's four lower lights, behind the
// admin screen, stayed in Part 4.
export default function Lights() {
  return (
    <>
      <polygon className="nx-led" points="604.2,-37.0 606.0,-36.0 606.0,-40.0 604.2,-41.0" fill="#ffffff" />
      <g className="nx-bob">
        <path
          d="M386.01599999999996 -56 l12 4 v8 c0 9 -7 14 -12 16 c-5 -2 -12 -7 -12 -16 v-8 z"
          fill="#22c55e"
          stroke="#ffffff"
          strokeWidth="2"
        />
        <path
          d="M381.01599999999996 -41 l4 4 l7 -8"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
      <polygon className="nx-led [animation-delay:1.24s]" points="806.9,11.0 809.1,12.3 809.1,9.7 806.9,8.4" fill="#5d86f5" />
      <polygon className="nx-led [animation-delay:1.55s]" points="806.9,-2.5 809.1,-1.2 809.1,-3.8 806.9,-5.1" fill="#5d86f5" />
      <polygon className="nx-led [animation-delay:1.86s]" points="806.9,-16.0 809.1,-14.7 809.1,-17.3 806.9,-18.6" fill="#22c55e" />
      <circle className="nx-led" cx="1122.982" cy="238.5" r="4" fill="#22c55e" stroke="#ffffff" strokeWidth="2" />
      <circle className="nx-led" cx="1023.0061099999999" cy="299.07852752288125" r="2.2" fill="#22c55e" />
      <circle className="nx-led" cx="1029.25208" cy="301.03430706254227" r="2.2" fill="#5d86f5" />
      <circle className="nx-led" cx="1035.49805" cy="302.27798545487775" r="2.2" fill="#5d86f5" />
      <ellipse cx="580" cy="294" rx="60" ry="35" fill="none" stroke="#3d8bff" strokeWidth="2.5">
        <animate attributeName="rx" values="60;120" dur="2.4s" repeatCount="indefinite" />
        <animate attributeName="ry" values="35;70" dur="2.4s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.7;0" dur="2.4s" repeatCount="indefinite" />
      </ellipse>
      <ellipse cx="580" cy="294" rx="60" ry="35" fill="none" stroke="#3d8bff" strokeWidth="2">
        <animate attributeName="rx" values="60;120" dur="2.4s" begin="-1.2s" repeatCount="indefinite" />
        <animate attributeName="ry" values="35;70" dur="2.4s" begin="-1.2s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.7;0" dur="2.4s" begin="-1.2s" repeatCount="indefinite" />
      </ellipse>
      <polygon className="nx-led" points="231.0,354.5 233.6,356.0 233.6,353.0 231.0,351.5" fill="#22c55e" />
      <circle cx="274.302" cy="396.5" r="4" fill="none" stroke="#ef4444" strokeWidth="2">
        <animate attributeName="r" values="4;12" dur="1.6s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.8;0" dur="1.6s" repeatCount="indefinite" />
      </circle>
      <ellipse className="nx-led" cx="368.696" cy="446" rx="16" ry="10" fill="rgba(239,68,68,0.25)" filter="url(#blur)" />
      <polygon className="nx-led" points="706.4,599.0 703.0,601.0 703.0,598.0 706.4,596.0" fill="#22c55e" />
    </>
  );
}
