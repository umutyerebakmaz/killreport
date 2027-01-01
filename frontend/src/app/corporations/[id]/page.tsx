'use client';

import CardLogoBackdrop from '@/components/Card/CardLogoBackdrop';
import CharactersTable from '@/components/CharactersTable/CharactersTable';
import CorporationGrowthChart from '@/components/CorporationGrowthChart/CorporationGrowthChart';
import KillmailsTable from '@/components/KillmailsTable';
import { Loader } from '@/components/Loader/Loader';
import MemberDeltaBadge from '@/components/MemberDeltaBadge/MemberDeltaBadge';
import Paginator from '@/components/Paginator/Paginator';
import Tooltip from '@/components/Tooltip/Tooltip';
import TopCharacterCard from '@/components/TopCharacterCard/TopCharacterCard';
import TopShipsCard from '@/components/TopShipsCard';
import TopTargetsCard from '@/components/TopTargetsCard';
import TotalMemberBadge from '@/components/TotalMemberBadge/TotalMemberBadge';
import {
  useCorporationCharactersQuery,
  useCorporationGrowthQuery,
  useCorporationKillmailsQuery,
  useCorporationQuery,
  useCorporationTopAllianceTargetsQuery,
  useCorporationTopCharactersQuery,
  useCorporationTopCorporationTargetsQuery,
  useCorporationTopShipTargetsQuery,
  useCorporationTopShipsQuery,
  useKillmailsDateCountsQuery,
  TrackedEntityType,
} from '@/generated/graphql';
import { useLiveKillmails } from '@/hooks/useLiveKillmails';
import { useTabList } from '@/hooks/useTabList';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { use, useCallback, useEffect, useMemo, useState } from 'react';
import EveImage from '@/components/ui/EveImage';
import DiscordWebhookButton from '@/components/DiscordWebhook/DiscordWebhookButton';
import TrackButton from '@/components/Tracker/TrackButton';

interface CorporationDetailPageProps {
  params: Promise<{ id: string }>;
}

type TabType = 'attributes' | 'killmails' | 'members' | 'growth';

const TAB_IDS: TabType[] = ['attributes', 'killmails', 'members', 'growth'];

const TAB_LABELS: Record<TabType, string> = {
  attributes: 'Attributes',
  killmails: 'Killmails',
  members: 'Members',
  growth: 'Growth',
};

export default function CorporationDetailPage({
  params,
}: CorporationDetailPageProps) {
  const { id } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();

  const pageFromUrl = Number(searchParams.get('page')) || 1;
  const pageSizeFromUrl = Number(searchParams.get('pageSize')) || 25;
  const tabFromUrl = (searchParams.get('tab') as TabType) || 'attributes';

  const [activeTab, setActiveTab] = useState<TabType>(tabFromUrl);
  const [currentPage, setCurrentPage] = useState(pageFromUrl);
  const [pageSize, setPageSize] = useState(pageSizeFromUrl);
  const { onKeyDown } = useTabList(TAB_IDS, activeTab, setActiveTab);

  // Separate pagination for characters
  const [charactersPage, setCharactersPage] = useState(1);
  const [charactersPageSize, setCharactersPageSize] = useState(25);

  const { data, loading, error } = useCorporationQuery({
    variables: {
      id: parseInt(id),
    },
  });

  // Fetch top targets independently - these run in parallel
  const { data: allianceTargetsData, loading: allianceTargetsLoading } =
    useCorporationTopAllianceTargetsQuery({
      variables: {
        corporationId: parseInt(id),
        filter: 'LAST_7_DAYS' as any,
      },
    });

  const { data: corporationTargetsData, loading: corporationTargetsLoading } =
    useCorporationTopCorporationTargetsQuery({
      variables: {
        corporationId: parseInt(id),
        filter: 'LAST_7_DAYS' as any,
      },
    });

  const { data: shipTargetsData, loading: shipTargetsLoading } =
    useCorporationTopShipTargetsQuery({
      variables: {
        corporationId: parseInt(id),
        filter: 'LAST_7_DAYS' as any,
      },
    });

  const { data: shipsData, loading: shipsLoading } =
    useCorporationTopShipsQuery({
      variables: {
        corporationId: parseInt(id),
        filter: 'LAST_7_DAYS' as any,
      },
    });

  const { data: topCharactersData, loading: topCharactersLoading } =
    useCorporationTopCharactersQuery({
      variables: {
        corporationId: parseInt(id),
        filter: 'LAST_7_DAYS' as any,
      },
    });

  // Fetch killmails when killmails tab is active
  const { data: killmailsData, loading: killmailsLoading } =
    useCorporationKillmailsQuery({
      variables: {
        filter: {
          corporationId: parseInt(id),
          page: currentPage,
          limit: pageSize,
        },
      },
      skip: activeTab !== 'killmails', // Only fetch when killmails tab is active
    });

  const { data: charactersData, loading: charactersLoading } =
    useCorporationCharactersQuery({
      variables: {
        filter: {
          corporationId: parseInt(id),
          page: charactersPage,
          limit: charactersPageSize,
        },
      },
      skip: activeTab !== 'members',
    });

  // Fetch date counts for correct totals per date
  const { data: dateCountsData } = useKillmailsDateCountsQuery({
    variables: {
      filter: {
        corporationId: parseInt(id),
      },
    },
    skip: activeTab !== 'killmails',
  });

  // Fetch growth snapshots only when growth tab is active
  const { data: growthData, loading: growthLoading } =
    useCorporationGrowthQuery({
      variables: { id: parseInt(id), days: 90 },
      skip: activeTab !== 'growth',
    });

  // Memoize characters array
  const characters = useMemo(
    () => charactersData?.characters.items || [],
    [charactersData],
  );

  const pageInfo = killmailsData?.killmails.pageInfo;
  const { killmails, animatingKillmails, dayTotals, totalCount } =
    useLiveKillmails({
      scope: { corporationId: parseInt(id) },
      live: activeTab === 'killmails' && currentPage === 1,
      pageSize,
      fetched: killmailsData?.killmails.items,
      dateCounts: dateCountsData?.killmailsDateCounts,
      totalCount: pageInfo?.totalCount,
    });
  const totalPages = pageInfo?.totalPages || 0;

  const charactersPageInfo = charactersData?.characters.pageInfo;
  const charactersTotalPages = charactersPageInfo?.totalPages || 0;

  // URL sync for pagination and tab
  useEffect(() => {
    const params = new URLSearchParams();
    params.set('tab', activeTab);
    if (activeTab === 'killmails') {
      params.set('page', currentPage.toString());
      params.set('pageSize', pageSize.toString());
    }
    if (activeTab === 'members') {
      params.set('page', charactersPage.toString());
      params.set('pageSize', charactersPageSize.toString());
    }
    router.push(`/corporations/${id}?${params.toString()}`, { scroll: false });
  }, [
    currentPage,
    pageSize,
    activeTab,
    id,
    router,
    charactersPage,
    charactersPageSize,
  ]);

  const handleNext = useCallback(
    () => pageInfo?.hasNextPage && setCurrentPage((prev) => prev + 1),
    [pageInfo?.hasNextPage],
  );
  const handlePrev = useCallback(
    () => pageInfo?.hasPreviousPage && setCurrentPage((prev) => prev - 1),
    [pageInfo?.hasPreviousPage],
  );
  const handleFirst = useCallback(() => setCurrentPage(1), []);
  const handleLast = useCallback(
    () => totalPages > 0 && setCurrentPage(totalPages),
    [totalPages],
  );

  // Character pagination handlers
  const handleCharactersNext = useCallback(
    () =>
      charactersPageInfo?.hasNextPage && setCharactersPage((prev) => prev + 1),
    [charactersPageInfo?.hasNextPage],
  );
  const handleCharactersPrev = useCallback(
    () =>
      charactersPageInfo?.hasPreviousPage &&
      setCharactersPage((prev) => prev - 1),
    [charactersPageInfo?.hasPreviousPage],
  );
  const handleCharactersFirst = useCallback(() => setCharactersPage(1), []);
  const handleCharactersLast = useCallback(
    () => charactersTotalPages > 0 && setCharactersPage(charactersTotalPages),
    [charactersTotalPages],
  );

  if (loading) {
    return <Loader fullHeight size="lg" text="Loading corporation..." />;
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-lg text-danger">Error: {error.message}</div>
      </div>
    );
  }

  const corporation = data?.corporation;

  if (!corporation) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-lg">Corporation not found</div>
      </div>
    );
  }

  // Member deltas (weekly change)
  const memberDelta7d = corporation.metrics?.memberCountDelta7d ?? null;
  const memberGrowthRate7d =
    corporation.metrics?.memberCountGrowthRate7d ?? null;

  // Map top ship targets from independent query (killed ships)
  const topShipTargets =
    shipTargetsData?.corporationTopShipTargets?.map((ship) => ({
      id: ship.shipType.id,
      name: ship.shipType.name,
      killCount: ship.killCount,
      metaGroupId: ship.shipType.metaGroupId ?? null,
      dogmaAttributes: ship.shipType.dogmaAttributes,
    })) || [];

  // Map top attacker ships from independent query (used ships)
  const topAttackerShips =
    shipsData?.corporationTopShips?.map((ship) => ({
      id: ship.shipType.id,
      name: ship.shipType.name,
      killCount: ship.killCount,
      metaGroupId: ship.shipType.metaGroupId ?? null,
      dogmaAttributes: ship.shipType.dogmaAttributes,
    })) || [];

  // Map alliance targets from independent query
  const allianceTargets =
    allianceTargetsData?.corporationTopAllianceTargets?.map((target) => ({
      id: target.alliance.id,
      name: target.alliance.name,
      count: target.killCount,
    })) || [];

  // Map corporation targets from independent query
  const corporationTargets =
    corporationTargetsData?.corporationTopCorporationTargets?.map((target) => ({
      id: target.corporation.id,
      name: target.corporation.name,
      count: target.killCount,
    })) || [];

  // Map top characters from independent query
  const topCharacters =
    topCharactersData?.corporationTopCharacters?.map((target) => ({
      id: target.character.id,
      name: target.character.name,
      killCount: target.killCount,
      securityStatus: target.character.securityStatus,
      corporation: target.character.corporation
        ? {
            id: target.character.corporation.id,
            name: target.character.corporation.name,
          }
        : null,
      alliance: target.character.alliance
        ? {
            id: target.character.alliance.id,
            name: target.character.alliance.name,
          }
        : null,
    })) || [];

  // Format the founding date (DD.MM.YYYY)
  const foundedDate = corporation.date_founded
    ? new Date(corporation.date_founded).toLocaleDateString('tr-TR', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      })
    : 'Unknown';

  return (
    <main>
      {/* The logo sits flush against the card's top, left and bottom edges,
          as on the character page; only what is beside it gets the padding.
          256px drawn; EveImage fetches 512 for retina. Under both, the logo
          blurred into glass, as on CorporationCard. */}
      <div className="card relative flex flex-col overflow-hidden sm:flex-row">
        <CardLogoBackdrop
          kind="corporation"
          id={corporation.id}
          name={corporation.name}
          size={256}
        />
        <EveImage
          kind="corporation"
          id={corporation.id}
          name={corporation.name}
          size={256}
          className="relative flex-none object-cover size-64"
        />
        <div className="relative flex flex-row items-center justify-between flex-1 min-w-0 gap-6 p-6">
          <div className="flex items-center gap-6">
            <div className="flex-1">
              <h1 className="text-4xl font-bold">{corporation.name}</h1>
              <div className="mt-2">
                <Tooltip content="Corporation Ticker" position="top">
                  <span className="py-1 text-base font-bold text-green-500">
                    [{corporation.ticker}]
                  </span>
                </Tooltip>
              </div>

              {/* Alliance Link */}
              {corporation.alliance && (
                <div className="mt-3">
                  <Tooltip content="Alliance" position="top">
                    <Link
                      href={`/alliances/${corporation.alliance.id}`}
                      prefetch={false}
                      className="inline-flex items-center gap-2 text-base font-bold text-yellow-400 hover:text-yellow-300"
                    >
                      {corporation.alliance.name}
                    </Link>
                  </Tooltip>
                </div>
              )}

              <div className="flex items-center gap-2 mt-3">
                <TrackButton
                  type={TrackedEntityType.Corporation}
                  id={corporation.id}
                />
                <DiscordWebhookButton
                  type={TrackedEntityType.Corporation}
                  id={corporation.id}
                />
              </div>
            </div>
          </div>

          {/* Metric Container */}
          <div className="flex items-center gap-4">
            {/* member count */}
            <TotalMemberBadge count={corporation.member_count} />

            {/* member delta 7d */}
            <MemberDeltaBadge
              memberDelta={memberDelta7d}
              memberGrowthRate={memberGrowthRate7d}
            />
          </div>
        </div>
      </div>

      <div className="tab-shell mt-6">
        <nav
          className="flex gap-1 mb-3 overflow-x-auto"
          aria-label="Tabs"
          role="tablist"
        >
          {TAB_IDS.map((tabId) => (
            <button
              key={tabId}
              role="tab"
              id={`tab-${tabId}`}
              aria-controls={`panel-${tabId}`}
              aria-selected={activeTab === tabId}
              tabIndex={activeTab === tabId ? 0 : -1}
              onClick={() => setActiveTab(tabId)}
              onKeyDown={onKeyDown}
              className="button button-secondary button-sm"
            >
              {TAB_LABELS[tabId]}
            </button>
          ))}
        </nav>

        {activeTab === 'attributes' && (
          <div
            role="tabpanel"
            id="panel-attributes"
            aria-labelledby="tab-attributes"
            className="p-6 bg-white/5 border-white/10"
          >
            <h2 className="mb-4 text-2xl font-bold">Attributes</h2>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-ink-muted">Ticker</span>
                <span className="ml-2 font-medium">{corporation.ticker}</span>
              </div>
              <div>
                <span className="text-ink-muted">CEO</span>
                <span className="ml-2 font-medium">
                  {corporation.ceo ? (
                    <Link
                      href={`/characters/${corporation.ceo.id}`}
                      prefetch={false}
                      className="text-ink-muted hover:text-accent-link"
                    >
                      {corporation.ceo.name}
                    </Link>
                  ) : (
                    'N/A'
                  )}
                </span>
              </div>
              <div>
                <span className="text-ink-muted">Creator</span>
                <span className="ml-2 font-medium">
                  {corporation.creator ? (
                    <Link
                      href={`/characters/${corporation.creator.id}`}
                      prefetch={false}
                      className="text-ink-muted hover:text-accent-link"
                    >
                      {corporation.creator.name}
                    </Link>
                  ) : (
                    'N/A'
                  )}
                </span>
              </div>
              <div>
                <span className="text-ink-muted">Member Count</span>
                <span className="ml-2 font-medium">
                  {corporation.member_count?.toLocaleString('en-US') || 'N/A'}
                </span>
              </div>
              <div>
                <span className="text-ink-muted">Tax Rate</span>
                <span className="ml-2 font-medium">
                  {corporation.tax_rate
                    ? `${(corporation.tax_rate * 100).toFixed(1)}%`
                    : 'N/A'}
                </span>
              </div>
              <div>
                <span className="text-ink-muted">Founded</span>
                <span className="ml-2 font-medium">{foundedDate}</span>
              </div>
              <div>
                <span className="text-ink-muted">Alliance</span>
                <span className="ml-2 font-medium">
                  {corporation.alliance ? (
                    <Link
                      href={`/alliances/${corporation.alliance.id}`}
                      prefetch={false}
                      className="text-ink-muted hover:text-accent-link"
                    >
                      [{corporation.alliance.ticker}]{' '}
                      {corporation.alliance.name}
                    </Link>
                  ) : (
                    <span className="text-ink-faint">No Alliance</span>
                  )}
                </span>
              </div>
              {corporation.url && (
                <div className="col-span-2">
                  <span className="text-ink-muted">Website</span>
                  <a
                    href={corporation.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-2 font-medium text-accent-link hover:text-accent-hover"
                  >
                    {corporation.url}
                  </a>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'killmails' && (
          <div
            role="tabpanel"
            id="panel-killmails"
            aria-labelledby="tab-killmails"
            className="killmails-tab"
          >
            <h2 className="sr-only">Killmails</h2>

            {/* 2-column grid layout */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
              {/* Left side - Killmails Table (takes 3 columns) */}
              <div className="lg:col-span-3">
                <KillmailsTable
                  killmails={killmails}
                  animatingKillmails={animatingKillmails}
                  loading={killmailsLoading}
                  corporationId={parseInt(id)}
                  dayTotals={dayTotals}
                  showBalance
                  totalCount={totalCount}
                />

                {killmails.length > 0 && (
                  <div className="mt-6">
                    <Paginator
                      hasNextPage={pageInfo?.hasNextPage ?? false}
                      hasPrevPage={pageInfo?.hasPreviousPage ?? false}
                      onNext={handleNext}
                      onPrev={handlePrev}
                      onFirst={handleFirst}
                      onLast={handleLast}
                      loading={killmailsLoading}
                      currentPage={currentPage}
                      totalPages={totalPages}
                      pageSize={pageSize}
                      onPageSizeChange={(size) => {
                        setPageSize(size);
                        setCurrentPage(1);
                      }}
                    />
                  </div>
                )}
              </div>

              {/* Right side - Top Targets Cards */}
              {/*
              lg:mt-10 drops the first card past the table's header row, so it
              lines up with the first killmail rather than with the column
              titles. It was a negative -mt-9, which pulled the cards up over
              the header instead. The killmails page and KillmailsTab use 10.
            */}
              <div className="space-y-6 lg:col-span-1 lg:mt-10">
                <TopCharacterCard
                  title="Top Characters"
                  subtitle={<>Last 7 days</>}
                  characters={topCharacters}
                  emptyText="No pilots yet"
                  loading={topCharactersLoading}
                />

                <TopShipsCard
                  title="Top Ships Used"
                  subtitle={<>Last 7 days</>}
                  ships={topAttackerShips}
                  emptyText="No ships used yet"
                  loading={shipsLoading}
                />

                <TopShipsCard
                  title="Top Ships Killed"
                  subtitle={<>Last 7 days</>}
                  ships={topShipTargets}
                  emptyText="No ships killed yet"
                  loading={shipTargetsLoading}
                />

                <TopTargetsCard
                  title="Top Alliances Killed"
                  subtitle={<>Last 7 days</>}
                  targets={allianceTargets}
                  targetType="alliance"
                  linkPrefix="/alliances"
                  emptyText="No alliance targets yet"
                  loading={allianceTargetsLoading}
                />

                <TopTargetsCard
                  title="Top Corporations Killed"
                  subtitle={<>Last 7 days</>}
                  targets={corporationTargets}
                  targetType="corporation"
                  linkPrefix="/corporations"
                  emptyText="No corporation targets yet"
                  loading={corporationTargetsLoading}
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'members' && (
          <div
            role="tabpanel"
            id="panel-members"
            aria-labelledby="tab-members"
            className="p-6 bg-white/5 border-white/10"
          >
            <h2 className="mb-4 text-2xl font-bold">Members</h2>
            <CharactersTable characters={characters} loading={false} />
            {characters.length > 0 && (
              <div className="mt-6">
                <Paginator
                  hasNextPage={charactersPageInfo?.hasNextPage ?? false}
                  hasPrevPage={charactersPageInfo?.hasPreviousPage ?? false}
                  onNext={handleCharactersNext}
                  onPrev={handleCharactersPrev}
                  onFirst={handleCharactersFirst}
                  onLast={handleCharactersLast}
                  loading={charactersLoading}
                  currentPage={charactersPage}
                  totalPages={charactersTotalPages}
                  pageSize={charactersPageSize}
                  onPageSizeChange={(size) => {
                    setCharactersPageSize(size);
                    setCharactersPage(1);
                  }}
                />
              </div>
            )}
          </div>
        )}

        {activeTab === 'growth' && (
          <div
            role="tabpanel"
            id="panel-growth"
            aria-labelledby="tab-growth"
            className="detail-tab-content"
          >
            <CorporationGrowthChart
              snapshots={growthData?.corporation?.snapshots ?? []}
              loading={growthLoading}
            />
          </div>
        )}
      </div>
    </main>
  );
}
