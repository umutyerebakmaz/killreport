import { useState } from 'react';
import './rolling-number.css';

/**
 * A number that changes while it is on screen. Only the characters that
 * changed slide: up when the number grows, down when it falls. Text that is
 * already formatted ("4.94 GB") always slides up. Until the first change it
 * is plain text, so a page full of these costs nothing extra; give the parent
 * `tabular-nums` to keep the width the same when it starts to move.
 */
export default function RollingNumber({
  value,
  format = formatCount,
}: {
  value: number | string;
  /** How a number is written; text is shown as it is. */
  format?: (value: number) => string;
}) {
  const [shown, setShown] = useState({
    value,
    previous: value,
    version: 0,
  });
  // Adjusted during render, so the old value is never painted once more.
  if (shown.value !== value) {
    setShown({ value, previous: shown.value, version: shown.version + 1 });
  }

  const write = (v: number | string) => (typeof v === 'number' ? format(v) : v);
  const text = write(shown.value);
  if (shown.version === 0) return text;

  const before = write(shown.previous);
  const direction =
    typeof shown.value === 'number' &&
    typeof shown.previous === 'number' &&
    shown.value < shown.previous
      ? 'down'
      : 'up';

  return (
    <>
      <span className="sr-only">{text}</span>
      <span className="rolling-number" aria-hidden>
        {[...text].map((char, index) => {
          // Counted from the right, so the units stay the units when the
          // number gains or loses a digit.
          const place = text.length - index;
          const old = before[before.length - place] ?? '';
          return old === char ? (
            <span key={place}>{char}</span>
          ) : (
            <span
              key={`${place}-${shown.version}`}
              data-roll={direction}
              data-previous={old}
            >
              {char}
            </span>
          );
        })}
      </span>
    </>
  );
}

function formatCount(value: number): string {
  return value.toLocaleString('en-US');
}
