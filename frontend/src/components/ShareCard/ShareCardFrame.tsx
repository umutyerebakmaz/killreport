import { SHARE } from '@/lib/shareCard/palette';
import type { ReactNode } from 'react';

const STRIP = 14;
const PANEL_HEIGHT = 560;
const FOOTER_HEIGHT = 70;

/** Position and size only; the panels and cards fill and clip themselves. */
const panel = (left: number, width: number) =>
  ({
    position: 'absolute',
    display: 'flex',
    top: 0,
    left,
    width,
    height: PANEL_HEIGHT,
    overflow: 'hidden',
  }) as const;

/**
 * The 1200x630 frame every share card sits in: the coloured strip, two panels
 * and the footer with the mark and wordmark.
 *
 * The mark is the third copy of the drawing in `ui/Logo.tsx` and
 * `app/icon.svg`; satori has no stylesheet, so the colours are written out
 * here as well, and the gap around the marker is drawn in the footer's own
 * surface colour instead of the mask the web copy uses.
 */
export default function ShareCardFrame({
  bar,
  left,
  right,
  footerRight,
}: {
  bar: 'red' | 'accent';
  left: ReactNode;
  right: ReactNode;
  footerRight: ReactNode;
}) {
  return (
    <div
      style={{
        position: 'relative',
        display: 'flex',
        width: 1200,
        height: 630,
        background: SHARE.ground,
        fontFamily: 'RC',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: STRIP,
          height: 630,
          background: SHARE[bar],
        }}
      />
      <div style={panel(STRIP, 560)}>{left}</div>
      <div style={panel(574, 626)}>{right}</div>
      <div
        style={{
          position: 'absolute',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          left: STRIP,
          top: PANEL_HEIGHT,
          width: 1200 - STRIP,
          height: FOOTER_HEIGHT,
          paddingLeft: 20,
          paddingRight: 32,
          background: SHARE.surface,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <svg width="46" height="46" viewBox="0 0 24 24">
            <path d="M4.5 2.5H7.8L5 21.5Z" fill={SHARE.markCut} />
            <path d="M10.5 2.5H13.8L11 21.5Z" fill={SHARE.markCut} />
            <path d="M16.5 2.5H19.8L17 21.5Z" fill={SHARE.markCut} />
            <line
              x1="1.5"
              y1="17"
              x2="22.5"
              y2="7"
              stroke={SHARE.surface}
              strokeWidth="4"
            />
            <line
              x1="1.5"
              y1="17"
              x2="22.5"
              y2="7"
              stroke={SHARE.markMarker}
              strokeWidth="3"
            />
          </svg>
          <div
            style={{
              marginLeft: 16,
              fontSize: 30,
              fontWeight: 500,
              letterSpacing: 3,
              color: SHARE.text,
            }}
          >
            KILLREPORT
          </div>
        </div>
        {footerRight}
      </div>
    </div>
  );
}
