'use client';

import AuthButton from '@/components/AuthButton/AuthButton';
import RangeRowsForm, {
  type RangeRowInitial,
} from '@/components/BattleReport/RangeRowsForm';
import {
  useBattleReportPreviewLazyQuery,
  useCreateBattleReportMutation,
  useSearchSolarSystemQuery,
} from '@/generated/graphql';
import Loader from '@/components/Loader/Loader';
import { useAuth } from '@/hooks/useAuth';
import { rangeFromSearchParams } from '@/utils/battleReport';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

function NewBattleReport() {
  const { user, isLoading } = useAuth();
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
  const [analyze, { data: preview, loading: analyzing, error: previewError }] =
    useBattleReportPreviewLazyQuery({ fetchPolicy: 'network-only' });
  const toInput = (
    ranges: { systemId: number; start: string; end: string }[],
  ) =>
    ranges.map(({ systemId, start, end }) => ({
      solarSystemId: systemId,
      start,
      end,
    }));

  const initial: RangeRowInitial[] = prefill
    ? [
        {
          ...prefill,
          systemName: data?.solarSystem?.name,
          systemRegion: data?.solarSystem?.constellation?.region?.name,
          systemSecurity: data?.solarSystem?.securityStatus,
        },
      ]
    : [{ systemId: null, start: '', end: '' }];

  const handleSubmit = async (
    ranges: { systemId: number; start: string; end: string }[],
  ) => {
    try {
      const result = await createBattleReport({
        variables: {
          ranges: toInput(ranges),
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
      {isLoading ? (
        <Loader />
      ) : !user ? (
        // A report belongs to the character who created it. Logging in comes
        // back to this URL, query and all, so a prefilled range survives.
        <div className="flex flex-wrap items-center gap-4 p-4 border border-white/10 bg-surface">
          <p className="text-sm text-white">
            Log in with EVE Online to create a battle report.
          </p>
          <AuthButton />
        </div>
      ) : (
        <>
          {/* key: the form reads `initial` once, so a name arriving later must
          remount it rather than be ignored. */}
          <RangeRowsForm
            key={data?.solarSystem?.name ?? 'pending'}
            initial={initial}
            onSubmit={handleSubmit}
            submitting={loading}
            error={error?.message ?? previewError?.message ?? null}
            onAnalyze={(ranges) =>
              analyze({ variables: { ranges: toInput(ranges) } })
            }
            analyzing={analyzing}
            preview={preview?.battleReportPreview ?? null}
          />
        </>
      )}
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
