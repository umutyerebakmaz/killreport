'use client';

import RangeRowsForm, {
  type RangeRowInitial,
} from '@/components/BattleReport/RangeRowsForm';
import {
  useCreateBattleReportMutation,
  useSearchSolarSystemQuery,
} from '@/generated/graphql';
import { rangeFromSearchParams } from '@/utils/battleReport';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

function NewBattleReport() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const prefill = rangeFromSearchParams(searchParams);

  // Only the id travels in the URL; the name is a nicety, so the form falls
  // back to the id while it loads.
  const { data } = useSearchSolarSystemQuery({
    variables: { id: prefill?.systemId ?? 0 },
    skip: !prefill,
  });

  const [createBattleReport, { loading, error }] =
    useCreateBattleReportMutation();

  const initial: RangeRowInitial[] = prefill
    ? [
        {
          ...prefill,
          systemName: data?.solarSystem?.name,
          systemRegion: data?.solarSystem?.constellation?.region?.name,
        },
      ]
    : [{ systemId: null, start: '', end: '' }];

  const handleSubmit = async (
    ranges: { systemId: number; start: string; end: string }[],
  ) => {
    try {
      const result = await createBattleReport({
        variables: {
          ranges: ranges.map(({ systemId, start, end }) => ({
            solarSystemId: systemId,
            start,
            end,
          })),
        },
      });
      const id = result.data?.createBattleReport.id;
      if (id) router.push(`/battle-reports/${id}`);
    } catch {
      // Shown through the mutation's `error` below.
    }
  };

  return (
    <div>
      <h1 className="mb-1 text-2xl font-semibold text-white">
        New battle report
      </h1>
      <p className="mb-6 text-sm text-ink-muted">
        Add up to 10 system and time ranges, all within one 24-hour window. All
        times are UTC.
      </p>
      {/* key: the form reads `initial` once, so a name arriving later must
          remount it rather than be ignored. */}
      <RangeRowsForm
        key={data?.solarSystem?.name ?? 'pending'}
        initial={initial}
        onSubmit={handleSubmit}
        submitting={loading}
        error={error?.message ?? null}
      />
    </div>
  );
}

export default function NewBattleReportPage() {
  return (
    <Suspense fallback={null}>
      <NewBattleReport />
    </Suspense>
  );
}
