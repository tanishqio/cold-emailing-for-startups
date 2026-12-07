// A flat black-and-white paper plane, side on, nose to the right. Used in Section 3 (after the
// email has flown its loop) and in the footer. `halo` adds a white outline behind the black edges,
// so the plane still reads where it crosses onto a black background.
const PARTS = [
  { d: "M10 128 L510 12 L198 174 Z", fill: "#FFFFFF" },
  { d: "M198 174 L510 12 L236 248 Z", fill: "#0A0A0A" },
  { d: "M198 174 L236 248 L184 200 Z", fill: "#FFFFFF" },
];

export function PlaneArt({ className, halo = false }: { className?: string; halo?: boolean }) {
  return (
    <svg viewBox="-8 -8 536 276" className={className} aria-hidden>
      {halo && (
        <g stroke="#FFFFFF" strokeWidth={12} strokeLinejoin="round" fill="#FFFFFF">
          {PARTS.map((p) => (
            <path key={p.d} d={p.d} />
          ))}
        </g>
      )}
      <g stroke="#0A0A0A" strokeWidth={4} strokeLinejoin="round">
        {PARTS.map((p) => (
          <path key={p.d} d={p.d} fill={p.fill} />
        ))}
      </g>
    </svg>
  );
}
