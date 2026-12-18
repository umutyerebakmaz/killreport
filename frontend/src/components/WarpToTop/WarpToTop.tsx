'use client';

import { ChevronDoubleUpIcon } from '@heroicons/react/16/solid';
import { useSyncExternalStore } from 'react';

/** Scrolled past this much of one screen, and the way back up appears. */
const SHOW_AFTER = 1;

const isDown = () => window.scrollY > window.innerHeight * SHOW_AFTER;

function subscribe(onChange: () => void) {
  window.addEventListener('scroll', onChange, { passive: true });
  window.addEventListener('resize', onChange);
  return () => {
    window.removeEventListener('scroll', onChange);
    window.removeEventListener('resize', onChange);
  };
}

/**
 * Back to the top, in the game's own words: fixed in the bottom right corner
 * of every page from the root layout, so it is there wherever the reader is,
 * not only at the foot of the page. It appears once they are a screen down
 * and leaves when they are back near the top; a page too short to scroll
 * that far never shows it. The scroll glides unless the reader asked for
 * reduced motion, then it jumps.
 */
export default function WarpToTop() {
  const down = useSyncExternalStore(subscribe, isDown, () => false);

  const warp = () => {
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  };

  return (
    <button
      type="button"
      onClick={warp}
      aria-hidden={!down}
      tabIndex={down ? 0 : -1}
      className={`fixed z-40 bottom-6 right-6 button button-secondary button-sm transition duration-200 ease-out motion-reduce:transition-none ${
        down
          ? 'opacity-100 translate-y-0'
          : 'opacity-0 translate-y-2 pointer-events-none'
      }`}
    >
      <ChevronDoubleUpIcon aria-hidden className="size-4" />
      Warp to top
    </button>
  );
}
