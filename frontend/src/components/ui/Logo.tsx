/**
 * The KillReport mark: three blade cuts and a marker drawn across them.
 *
 * Three red strokes, wide where the blade went in and narrowing to a point
 * where it left, are the kills; the orange line laid across them is the
 * marker that counts them, the closing stroke of a tally. It says what a
 * killboard is for without a word, and it borrows nothing from CCP, which
 * matters because the developer licence forbids building a mark out of theirs.
 *
 * The cuts are red-500 (EVE's red, the project's red) and the marker is
 * orange-400, the orange the site already uses for ship names. The marker is
 * cut out of the strokes by a mask rather than outlined in the ground colour,
 * so the gap shows whatever the mark sits on: the header's translucent ground,
 * a card, a light page.
 *
 * Geometry on a 24 grid, no radius, no shadow, in step with the rest of the
 * system. `app/icon.svg` is the same drawing with its colours written out,
 * because a favicon has no stylesheet to inherit from. A third copy, with its
 * colours written out for satori, lives in `ShareCard/ShareCardFrame.tsx`; all
 * three change together.
 */
export default function Logo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <mask id="killreport-logo-cut" maskUnits="userSpaceOnUse">
        <rect width="24" height="24" fill="white" />
        <line
          x1="1.5"
          y1="17"
          x2="22.5"
          y2="7"
          stroke="black"
          strokeWidth="4"
        />
      </mask>
      <g mask="url(#killreport-logo-cut)" className="fill-red-500">
        <path d="M4.5 2.5H7.8L5 21.5Z" />
        <path d="M10.5 2.5H13.8L11 21.5Z" />
        <path d="M16.5 2.5H19.8L17 21.5Z" />
      </g>
      <line
        x1="1.5"
        y1="17"
        x2="22.5"
        y2="7"
        strokeWidth="3"
        className="stroke-orange-400"
      />
    </svg>
  );
}
