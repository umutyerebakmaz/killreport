'use client';

import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';

const TIP_GAP = 12;

/**
 * What a chart's own React tooltip shows, and where it sits, kept out of React
 * state. A state update on every pointer move re-rendered the whole chart, and
 * echarts-for-react deep-compares its option on each render: the tooltip
 * lagged and frames dropped. Here only a change of item renders anything, and
 * only the tooltip; the position is written to the node's transform, once a
 * frame. `width` and `height` are the tooltip's box, about its tallest, for
 * keeping it inside the chart.
 */
export function createTipStore<T>({
  width,
  height,
}: {
  width: number;
  height: number;
}) {
  let item: T | null = null;
  let node: HTMLDivElement | null = null;
  let x = 0;
  let y = 0;
  let frame = 0;
  // True from a show until the first placement: that one jumps, the rest glide.
  let opening = false;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());

  // Beside the pointer, flipped to its left or above it near the chart's
  // right or bottom edge so it never leaves the chart.
  const place = () => {
    frame = 0;
    const box = node?.parentElement;
    if (!node || !box) return;
    const left =
      x + TIP_GAP + width > box.clientWidth ? x - TIP_GAP - width : x + TIP_GAP;
    const top =
      y + TIP_GAP + height > box.clientHeight
        ? y - TIP_GAP - height
        : y + TIP_GAP;
    // A tooltip that has just opened goes straight to the pointer; one that
    // is already up glides there, eased as ECharts eases its own (the
    // transition is on TipLayer's class), so pointer jitter is smoothed out.
    if (opening) node.style.transition = 'none';
    // Whole pixels, and a 2D translate with no will-change: a fractional
    // offset on a layer of its own blurred the text and the pictures.
    node.style.transform = `translate(${Math.round(Math.max(0, left))}px, ${Math.round(Math.max(0, top))}px)`;
    if (opening) {
      void node.offsetWidth; // commit the jump before the transition returns
      node.style.transition = '';
      opening = false;
    }
  };

  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    snapshot: () => item,
    attach: (element: HTMLDivElement | null) => {
      node = element;
      if (element) place();
    },
    show: (next: T) => {
      if (item === next) return;
      if (!item) opening = true;
      item = next;
      notify();
    },
    move: (nextX: number, nextY: number) => {
      if (!item) return;
      x = nextX;
      y = nextY;
      if (!frame) frame = requestAnimationFrame(place);
    },
    hide: () => {
      if (!item) return;
      item = null;
      notify();
    },
  };
}

export type TipStore<T> = ReturnType<typeof createTipStore<T>>;

/** The tooltip, re-rendered only when the hovered item changes. */
export function TipLayer<T>({
  tip,
  children,
}: {
  tip: TipStore<T>;
  children: (item: T) => ReactNode;
}) {
  const item = useSyncExternalStore(tip.subscribe, tip.snapshot, () => null);
  const node = useRef<HTMLDivElement>(null);
  useEffect(() => {
    tip.attach(node.current);
    return () => tip.attach(null);
  }, [tip]);
  return (
    <div
      ref={node}
      role="tooltip"
      hidden={!item}
      // ECharts' own tooltip easing: 0.4s, fast then settling.
      className="absolute top-0 left-0 z-30 pointer-events-none transition-transform duration-400 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
    >
      {item && children(item)}
    </div>
  );
}
