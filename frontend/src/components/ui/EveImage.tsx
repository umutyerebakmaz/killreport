'use client';

import {
  eveImageUrl,
  fetchSize,
  servedSize,
  type EveImageKind,
} from '@/utils/eveImageUrl';
import Image from 'next/image';
import { useState, type CSSProperties } from 'react';

/**
 * A `fill` image has no pixel box to derive a fetch size from, so it is
 * treated as drawn at 256, which fetchSize doubles to a 512 request — enough
 * for the killmail cards that use it. (It was 512 until the fetch cap rose to
 * 1024; at 512 every card would now download the 1024 render.) Something drawn
 * larger, like the fit screen's hull, passes its real `size` instead.
 */
const FILL_SIZE = 256;

type Sizing = { size: number; fill?: never } | { fill: true; size?: never };

export type EveImageProps = {
  kind: EveImageKind;
  id: number;
  /** The entity's name; it is the alt text. */
  name: string;
  className?: string;
  /** The fit screen counter-rotates its slot icons; nothing else sets this. */
  style?: CSSProperties;
  /** The three entity cards fade their image in once it has arrived. */
  onLoad?: () => void;
  /**
   * `ship` only: the class to draw with once the render has 404'd and the
   * icon has taken its place. KillmailCard is the one caller that needs it —
   * a render is a photograph and fills its card, an icon is a small square
   * and has to sit inside one.
   */
  fallbackClassName?: string;
  /** Only the killmail page's victim hull sets this. */
  priority?: boolean;
  /** `type` only: 2 is a blueprint copy. */
  singleton?: number;
  /** `type` only: the caller's `isBlueprint(itemType)`. */
  blueprint?: boolean;
} & Sizing;

/**
 * Every image this app loads from the EVE image server.
 *
 * Never through `/_next/image`: the server already serves the exact size
 * asked for, and re-encoding it would spend CPU on what is already right. A
 * fixed size uses a loader that names the server's own URL, which is how it
 * gets its 1x/2x srcset; a filled image is `unoptimized`. What next/image is
 * here for is the explicit width and height — 56 of the 59 `<img>` elements
 * this replaced had none, so every one of them shifted its row as it loaded —
 * the srcset, and lazy loading.
 */
export default function EveImage({
  kind,
  id,
  name,
  className,
  style,
  onLoad,
  fallbackClassName,
  priority,
  singleton,
  blueprint,
  size,
  fill,
}: EveImageProps) {
  /*
   * Which id the render 404'd for, not a bare boolean: a row that re-renders
   * with a different ship must ask for its render again rather than inherit
   * the previous one's fallback. RegionMap holds a failed map's id the same
   * way.
   */
  const [iconFor, setIconFor] = useState<number | null>(null);

  const isFallback = kind === 'ship' && iconFor === id;

  const src = eveImageUrl({
    kind,
    id,
    size: fill ? FILL_SIZE : size,
    singleton,
    blueprint,
    icon: isFallback,
  });

  const drawnClassName =
    isFallback && fallbackClassName ? fallbackClassName : className;

  /* Only a ship has somewhere to fall back to: a hull with no render still
     has an icon. Nothing else does, so nothing else listens. */
  const onError =
    kind === 'ship' && !isFallback ? () => setIconFor(id) : undefined;

  if (fill) {
    return (
      <Image
        src={src}
        alt={name}
        fill
        className={drawnClassName}
        style={style}
        priority={priority}
        onLoad={onLoad}
        onError={onError}
        unoptimized
      />
    );
  }

  /*
   * A fixed size gets a `1x, 2x` srcset from next/image through this loader:
   * a standard display downloads the drawn size and shows it pixel for pixel,
   * a retina one downloads twice it. Every display used to get twice the
   * size, and a 1x screen drew a 64px icon scaled into 32px, which looks soft.
   * The loader only names the server's own URL, so nothing passes through
   * /_next/image.
   */
  const loader = ({ width }: { width: number }) =>
    eveImageUrl({
      kind,
      id,
      size,
      singleton,
      blueprint,
      icon: isFallback,
      // next/image offers candidates from its own width list, which jumps
      // past powers of two (384 → 640). Up to the drawn size is the 1x copy,
      // anything larger the 2x one, whatever width it was offered as.
      fetch: width <= size ? servedSize(size) : fetchSize(size),
    });

  return (
    <Image
      src={src}
      loader={loader}
      alt={name}
      width={size}
      height={size}
      className={drawnClassName}
      style={style}
      priority={priority}
      onLoad={onLoad}
      onError={onError}
    />
  );
}
