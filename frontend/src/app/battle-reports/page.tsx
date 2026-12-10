'use client';

import { ReportListRow } from '@/components/BattleReport';
import Loader from '@/components/Loader';
import Paginator from '@/components/Paginator/Paginator';
import { useBattleReportsQuery } from '@/generated/graphql';
import { PlusIcon } from '@heroicons/react/24/outline';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

function BattleReportsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // The URL is the one source of the page, so back and forward just work.
  const page = Math.max(1, Number(searchParams.get('page')) || 1);

  const { data, loading, error } = useBattleReportsQuery({
    variables: { page },
  });

  const goTo = (next: number) =>
    router.push(`/battle-reports?page=${next}`, { scroll: false });

  const items = data?.battleReports.items ?? [];
  const pageInfo = data?.battleReports.pageInfo;

  return (
    <div className="max-w-5xl p-4 mx-auto">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="mb-1 text-2xl font-semibold text-white">
            Battle reports
          </h1>
          <p className="text-sm text-ink-muted">
            Saved fights, newest first. All times are UTC.
          </p>
        </div>
        <Link href="/battle-reports/new" className="button button-secondary">
          <PlusIcon className="w-4 h-4" />
          New battle report
        </Link>
      </div>

      {loading && !data ? (
        <Loader size="lg" text="Loading battle reports..." className="p-8" />
      ) : error ? (
        <p role="alert" className="text-sm text-red-400">
          {error.message}
        </p>
      ) : items.length === 0 ? (
        <p className="py-12 text-sm text-center text-ink-muted">
          No battle reports yet.
        </p>
      ) : (
        <>
          <div className="border-t border-white/5">
            {items.map((item) => (
              <ReportListRow key={item.id} item={item} />
            ))}
          </div>
          <Paginator
            hasNextPage={pageInfo?.hasNextPage ?? false}
            hasPrevPage={pageInfo?.hasPreviousPage ?? false}
            onNext={() => goTo(page + 1)}
            onPrev={() => goTo(page - 1)}
            onFirst={() => goTo(1)}
            onLast={() => goTo(pageInfo?.totalPages || 1)}
            loading={loading}
            currentPage={page}
            totalPages={pageInfo?.totalPages ?? 0}
          />
        </>
      )}
    </div>
  );
}

export default function BattleReportsPage() {
  return (
    <Suspense
      fallback={
        <Loader size="lg" text="Loading battle reports..." className="p-8" />
      }
    >
      <BattleReportsContent />
    </Suspense>
  );
}
