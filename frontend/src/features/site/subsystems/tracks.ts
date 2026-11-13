// The seven tracks from the hub to the addresses: the line a packet follows,
// where the track ends, how long one trip takes and when its two packets set
// off. Part 3 draws the tracks; packets.tsx sends the packets along them.
export const TRACKS = [
  { d: "M545.4,228.0 L389.5,138.0", end: [389.48, 138], dur: "2.6s", begin: ["0.00s", "-1.30s"] },
  { d: "M614.6,228.0 L770.5,138.0", end: [770.52, 138], dur: "3.1s", begin: ["-0.70s", "-2.25s"] },
  {
    d: "M735.9,338.0 L879.6,421.0 Q900.4,433.0 921.2,421.0 L995.7,378.0",
    end: [995.6800000000001, 378],
    dur: "3.6s",
    begin: ["-1.40s", "-3.20s"],
  },
  {
    d: "M632.0,398.0 L784.4,486.0 Q805.2,498.0 784.4,510.0 L744.5,533.0",
    end: [744.54, 533],
    dur: "4.1s",
    begin: ["-2.10s", "-4.15s"],
  },
  { d: "M476.1,368.0 L370.4,429.0", end: [370.428, 429], dur: "2.6s", begin: ["-2.80s", "-4.10s"] },
  {
    d: "M424.1,298.0 L241.4,192.5 Q220.6,180.5 199.8,192.5 L160.0,215.5",
    end: [159.99, 215.5],
    dur: "3.1s",
    begin: ["-3.50s", "-5.05s"],
  },
  {
    d: "M588.7,213.0 L645.8,180.0 Q666.6,168.0 645.8,156.0 L483.9,62.5 Q463.1,50.5 483.9,38.5 L515.0,20.5",
    end: [515.05, 20.5],
    dur: "3.6s",
    begin: ["-4.20s", "-6.00s"],
  },
];
