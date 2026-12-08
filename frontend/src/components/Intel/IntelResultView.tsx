import type { IntelResultFieldsFragment } from '@/generated/graphql';

import IntelDscanPanel from './IntelDscanPanel';
import IntelLocalPanel from './IntelLocalPanel';

/** The two halves side by side; a half the paste did not have is left out. */
export default function IntelResultView({
  result,
}: {
  result: IntelResultFieldsFragment;
}) {
  const both = result.dscan && result.local;
  return (
    <div className="flex flex-col gap-2">
      <div className={`grid gap-6 ${both ? 'lg:grid-cols-2' : ''}`}>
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
