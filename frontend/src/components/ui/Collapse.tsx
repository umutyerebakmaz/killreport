import type { ReactNode } from 'react';

/**
 * Content that slides open and shut, as the Intel panel's corporation lists
 * do. Always rendered, so opening can animate: the grid row grows from 0fr to
 * 1fr, ease-in-out, and the inner box clips what has not come into view yet.
 * Closed, it is inert and hidden from assistive technology; with reduced
 * motion it simply appears.
 */
export default function Collapse({
  open,
  children,
}: {
  open: boolean;
  children: ReactNode;
}) {
  return (
    <div
      aria-hidden={!open}
      inert={!open}
      className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out motion-reduce:transition-none ${
        open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
      }`}
    >
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}
