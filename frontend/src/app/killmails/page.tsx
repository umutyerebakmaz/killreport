'use client';

import KillmailFilterForm from '@/components/Filters/KillmailFilterForm';
import KillmailsTable from '@/components/KillmailsTable';
import Loader from '@/components/Loader';
import MostValuableCarousel from '@/components/MostValuableCarousel/MostValuableCarousel';
import Paginator from '@/components/Paginator/Paginator';
import TopEntitySidebar, {
  TopEntityCardSpec,
} from '@/components/TopEntitySidebar/TopEntitySidebar';
import {
  KillmailOrderBy,
  useKillmailsDateCountsQuery,
  useKillmailsQuery,
} from '@/generated/graphql';
import { useLiveKillmails } from '@/hooks/useLiveKillmails';
import {
  buildKillmailFiltersUrl,
  hasActiveKillmailFilters,
  killmailFiltersOf,
  parseKillmailFiltersFromUrl,
  type KillmailFilters,
} from '@/utils/filterUrlHelpers';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useMemo, useState } from 'react';

const SIDEBAR_CARDS: TopEntityCardSpec[] = [
  {
    kind: 'characters',
    title: 'Top Characters',
    emptyText: 'No pilot data available',
  },
  {
    kind: 'corporations',
    title: 'Top Corporations',
    emptyText: 'No corporation data available',
  },
  {
    kind: 'alliances',
    title: 'Top Alliances',
    emptyText: 'No alliance data available',
  },
  {
    kind: 'factions',
    title: 'Top Factions',
    emptyText: 'No faction data available',
  },
  {
    kind: 'attackerShips',
    title: 'Top Ships Used',
    emptyText: 'No ship data available',
  },
  {
    kind: 'ships',
    title: 'Top Ships Killed',
    emptyText: 'No ship data available',
  },
  {
    kind: 'systems',
    title: 'Top Systems',
    emptyText: 'No system data available',
  },
  {
    kind: 'regions',
    title: 'Top Regions',
    emptyText: 'No region data available',
  },
];

function KillmailsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Parse all filters from URL
  const urlFilters = useMemo(() => {
    return parseKillmailFiltersFromUrl(searchParams);
  }, [searchParams]);

  // The URL is the only place the page and the filters are kept. The KILLMAILS
  // nav menu links in with filters already set (`?regionId=10000070`,
  // `?securitySpace=wormhole`), and App Router keeps this component mounted when
  // only the query string changes — state seeded from the URL on mount would
  // never see those links.
  const currentPage = urlFilters.page;
  // Every filter the URL carries; see killmailFiltersOf for why not a copy.
  const filters = useMemo<KillmailFilters>(
    () => killmailFiltersOf(urlFilters),
    [urlFilters],
  );

  const [pageSize, setPageSize] = useState(25);

  // A live killmail may not match an active filter, so the feed only runs on
  // the unfiltered first page.
  const hasActiveFilters = useMemo(
    () => hasActiveKillmailFilters(filters),
    [filters],
  );

  const navigate = useCallback(
    (page: number, nextFilters: KillmailFilters) => {
      router.push(`/killmails?${buildKillmailFiltersUrl(page, nextFilters)}`, {
        scroll: false,
      });
    },
    [router],
  );

  const goToPage = useCallback(
    (page: number) => {
      if (page === currentPage) return;
      navigate(page, filters);
    },
    [currentPage, filters, navigate],
  );

  const handleFilterChange = (newFilters: KillmailFilters) => {
    navigate(1, newFilters); // Reset to first page when filters change
  };

  const handleClearFilters = () => {
    navigate(1, {});
  };

  const { data, loading, error } = useKillmailsQuery({
    variables: {
      filter: {
        page: currentPage,
        limit: pageSize,
        orderBy: KillmailOrderBy.TimeDesc,
        ...filters,
      },
    },
  });

  // Fetch date counts for correct totals per date
  const { data: dateCountsData } = useKillmailsDateCountsQuery({
    variables: { filter: filters },
  });

  const pageInfo = data?.killmails.pageInfo;
  const totalPages = pageInfo?.totalPages || 0;

  const { killmails, animatingKillmails, dayTotals, totalCount } =
    useLiveKillmails({
      live: currentPage === 1 && !hasActiveFilters,
      pageSize,
      fetched: data?.killmails.items,
      dateCounts: dateCountsData?.killmailsDateCounts,
      totalCount: pageInfo?.totalCount,
    });

  const handleNext = useCallback(
    () => pageInfo?.hasNextPage && goToPage(currentPage + 1),
    [pageInfo?.hasNextPage, goToPage, currentPage],
  );
  const handlePrev = useCallback(
    () => pageInfo?.hasPreviousPage && goToPage(currentPage - 1),
    [pageInfo?.hasPreviousPage, goToPage, currentPage],
  );
  const handleFirst = useCallback(() => goToPage(1), [goToPage]);
  const handleLast = useCallback(
    () => totalPages > 0 && goToPage(totalPages),
    [totalPages, goToPage],
  );

  // Handle error state
  if (error) {
    return (
      <div>
        <div className="p-8 text-danger">Error: {error.message}</div>
      </div>
    );
  }

  return (
    <div>
      {/* New Killmail Toast Stack */}
      {/* <KillmailToastContainer
        toasts={killmailToasts}
        onDismiss={handleDismissToast}
      /> */}

      <h1 className="sr-only">Killmails</h1>

      <MostValuableCarousel />

      {/* Filters, directly above the table. */}
      <div className="mt-8">
        <KillmailFilterForm
          onFilterChange={handleFilterChange}
          onClearFilters={handleClearFilters}
          initialShipTypeId={urlFilters.shipTypeId}
          initialShipGroupIds={urlFilters.shipGroupIds}
          initialShipTier={urlFilters.shipTier}
          initialCharacterId={urlFilters.characterId}
          initialSystemId={urlFilters.systemId}
          initialConstellationId={urlFilters.constellationId}
          initialRegionId={urlFilters.regionId}
          initialMinAttackers={urlFilters.minAttackers}
          initialMaxAttackers={urlFilters.maxAttackers}
          initialMinValue={urlFilters.minValue}
          initialMaxValue={urlFilters.maxValue}
          initialShipRole={urlFilters.shipTypeRole}
          initialCharacterRole={urlFilters.characterRole}
          initialSecuritySpace={urlFilters.securitySpaceRole}
          initialWarRelated={urlFilters.warRelated}
        />
      </div>

      {/* 2-column grid layout */}
      <div className="grid grid-cols-1 gap-6 mt-2 lg:grid-cols-4">
        {/* Left side - Killmails Table (takes 3 columns) */}
        <div className="lg:col-span-3">
          <KillmailsTable
            killmails={killmails}
            animatingKillmails={animatingKillmails}
            loading={loading}
            dayTotals={dayTotals}
            showBalance={filters.characterId !== undefined}
            totalCount={totalCount}
          />

          <div className="mt-6">
            <Paginator
              hasNextPage={pageInfo?.hasNextPage ?? false}
              hasPrevPage={pageInfo?.hasPreviousPage ?? false}
              onNext={handleNext}
              onPrev={handlePrev}
              onFirst={handleFirst}
              onLast={handleLast}
              loading={loading}
              currentPage={currentPage}
              totalPages={totalPages}
              pageSize={pageSize}
              onPageSizeChange={(size) => {
                setPageSize(size);
                goToPage(1);
              }}
            />
          </div>
        </div>

        {/* Right side - Sidebar */}
        <div className="lg:col-span-1 lg:mt-10">
          <TopEntitySidebar cards={SIDEBAR_CARDS} />
        </div>
      </div>
    </div>
  );
}

export default function KillmailsPage() {
  return (
    <Suspense
      fallback={
        <Loader size="lg" text="Loading killmails..." className="p-8" />
      }
    >
      <KillmailsContent />
    </Suspense>
  );
}
