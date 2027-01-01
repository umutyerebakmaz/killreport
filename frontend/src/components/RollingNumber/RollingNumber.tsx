import { useState } from 'react';
import './rolling-number.css';

/**
 * A number that changes while it is on screen. Only the characters that
 * changed slide: up when the number grows, down when it falls. Text that is
 * already formatted ("4.94 GB") always slides up.
 */
export default function RollingNumber({ value }: { value: number | string }) {
  const [shown, setShown] = useState({
    value,
    previous: value,
    version: 0,
  });
  // Adjusted during render, so the old value is never painted once more.
  if (shown.value !== value) {
    setShown({ value, previous: shown.value, version: shown.version + 1 });
  }

  const text = format(shown.value);
  const before = format(shown.previous);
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

function format(value: number | string): string {
  return typeof value === 'number' ? value.toLocaleString('en-US') : value;
}
