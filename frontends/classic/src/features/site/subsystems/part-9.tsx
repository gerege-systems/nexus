// The turning mark (Part 9 of the Subsystems artboard): eleven flat discs
// stacked along Z for its edge, and a face each side. The design's rim was
// sixty slices, each its own 3D group — a phone composited them every frame
// and the scene stuttered; flat discs (as petronet.mn draws its mark) read the
// same and cost a dozen layers.
export default function Part9() {
  return (
    <>
      <div className="[position:absolute] [inset:0.6%] [border-radius:50%] [background:#1a47c4] [transform:translateZ(-10px)]" />
      <div className="[position:absolute] [inset:0.6%] [border-radius:50%] [background:#1a47c4] [transform:translateZ(-8px)]" />
      <div className="[position:absolute] [inset:0.6%] [border-radius:50%] [background:#1a47c4] [transform:translateZ(-6px)]" />
      <div className="[position:absolute] [inset:0.6%] [border-radius:50%] [background:#1a47c4] [transform:translateZ(-4px)]" />
      <div className="[position:absolute] [inset:0.6%] [border-radius:50%] [background:#1a47c4] [transform:translateZ(-2px)]" />
      <div className="[position:absolute] [inset:0.6%] [border-radius:50%] [background:#1a47c4] [transform:translateZ(0px)]" />
      <div className="[position:absolute] [inset:0.6%] [border-radius:50%] [background:#1a47c4] [transform:translateZ(2px)]" />
      <div className="[position:absolute] [inset:0.6%] [border-radius:50%] [background:#1a47c4] [transform:translateZ(4px)]" />
      <div className="[position:absolute] [inset:0.6%] [border-radius:50%] [background:#1a47c4] [transform:translateZ(6px)]" />
      <div className="[position:absolute] [inset:0.6%] [border-radius:50%] [background:#1a47c4] [transform:translateZ(8px)]" />
      <div className="[position:absolute] [inset:0.6%] [border-radius:50%] [background:#1a47c4] [transform:translateZ(10px)]" />
      <div className="[position:absolute] [inset:0] [border-radius:50%] [transform:translateZ(11px)] [backface-visibility:hidden] [background:radial-gradient(circle_at_34%_28%,_#7fa2ff_0%,_#3d6cf2_38%,_var(--site-accent)_70%,_#173fb0_100%)] [box-shadow:inset_0_0_0_3px_rgba(255,255,255,0.28),_inset_0_-10px_18px_rgba(10,30,110,0.35)]">
        <svg className="[position:absolute] [inset:0] [width:100%] [height:100%]" aria-hidden="true" viewBox="0 0 40 40">
          <circle cx="20" cy="20" r="13.2" fill="none" stroke="#ffffff" strokeOpacity="0.32" strokeWidth="1.6" />
          <path d="M20 20V11M20 20l-8 5M20 20l8 5" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="20" cy="20" r="3.6" fill="#ffffff" />
          <circle cx="20" cy="10.5" r="3" fill="#ffffff" />
          <circle cx="11.5" cy="25.5" r="3" fill="#ffffff" />
          <circle cx="28.5" cy="25.5" r="3" fill="#ffffff" />
          <ellipse cx="14" cy="11" rx="7" ry="3.2" fill="#ffffff" fillOpacity="0.18" transform="rotate(-35 14 11)" />
        </svg>
      </div>
      <div className="[position:absolute] [inset:0] [border-radius:50%] [transform:translateZ(-11px)_rotateY(180deg)] [backface-visibility:hidden] [background:radial-gradient(circle_at_34%_28%,_#7fa2ff_0%,_#3d6cf2_38%,_var(--site-accent)_70%,_#173fb0_100%)] [box-shadow:inset_0_0_0_3px_rgba(255,255,255,0.28),_inset_0_-10px_18px_rgba(10,30,110,0.35)]">
        <svg className="[position:absolute] [inset:0] [width:100%] [height:100%]" aria-hidden="true" viewBox="0 0 40 40">
          <circle cx="20" cy="20" r="13.2" fill="none" stroke="#ffffff" strokeOpacity="0.32" strokeWidth="1.6" />
          <path d="M20 20V11M20 20l-8 5M20 20l8 5" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="20" cy="20" r="3.6" fill="#ffffff" />
          <circle cx="20" cy="10.5" r="3" fill="#ffffff" />
          <circle cx="11.5" cy="25.5" r="3" fill="#ffffff" />
          <circle cx="28.5" cy="25.5" r="3" fill="#ffffff" />
          <ellipse cx="14" cy="11" rx="7" ry="3.2" fill="#ffffff" fillOpacity="0.18" transform="rotate(-35 14 11)" />
        </svg>
      </div>
    </>
  );
}
