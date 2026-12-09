import type { IntelResultFieldsFragment } from '@/generated/graphql';

import IntelDscanPanel from './IntelDscanPanel';
import IntelLocalPanel from './IntelLocalPanel';

/** One column per section the paste produced: D-scan, Local pilots, Local groups. */
function columns(result: IntelResultFieldsFragment): string {
  if (result.dscan && result.local)
    return 'lg:grid-cols-2 2xl:grid-cols-[3fr_2fr_2fr]';
  if (result.local) return 'lg:grid-cols-2';
  return '';
}

/**
 * D-scan, Local pilots and Local's alliances side by side on a wide screen,
 * fewer columns as it narrows; a half the paste did not have is left out.
 */
export default function IntelResultView({
  result,
}: {
  result: IntelResultFieldsFragment;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className={`grid items-start gap-6 ${columns(result)}`}>
        {result.dscan && <IntelDscanPanel dscan={result.dscan} />}
        {result.local && <IntelLocalPanel local={result.local} />}
      </div>
      {result.unrecognizedLines > 0 && (
        <p className="text-xs text-ink-faint">
          {`${result.unrecognizedLines} lines were neither a D-scan line nor a pilot name.`}
        </p>
      )}
    </div>
  );
}
