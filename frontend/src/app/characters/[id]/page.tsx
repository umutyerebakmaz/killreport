'use client';

import CardLogoBackdrop from '@/components/Card/CardLogoBackdrop';
import EmploymentHistoryList from '@/components/EmploymentHistoryList';
import EveHtmlRenderer from '@/components/EveHtmlRenderer';
import KillmailsTable from '@/components/KillmailsTable';
import { Loader } from '@/components/Loader/Loader';
import Paginator from '@/components/Paginator/Paginator';
import PilotFlagBadges from '@/components/PilotFlagBadges/PilotFlagBadges';
import Tooltip from '@/components/Tooltip/Tooltip';
import MembershipLink from '@/components/ui/MembershipLink';
import TopShipsCard from '@/components/TopShipsCard';
import TopTargetsCard from '@/components/TopTargetsCard';
import {
  useCharacterCorporationHistoryQuery,
  useCharacterFlagsQuery,
  useCharacterKillmailsQuery,
  useCharacterQuery,
  useCharacterTopAllianceTargetsQuery,
  useCharacterTopCorporationTargetsQuery,
  useCharacterTopShipsQuery,
  useCharacterTopShipTargetsQuery,
  useKillmailsDateCountsQuery,
  TrackedEntityType,
} from '@/generated/graphql';
import { useLiveKillmails } from '@/hooks/useLiveKillmails';
import { useTabList } from '@/hooks/useTabList';
import { calculateAge, humanReadableDate } from '@/utils/date';
import { getSecurityStatusColor } from '@/utils/securityStatus';
import { useRouter, useSearchParams } from 'next/navigation';
import { use, useCallback, useEffect, useState } from 'react';
import EveImage from '@/components/ui/EveImage';
import DiscordWebhookButton from '@/components/DiscordWebhook/DiscordWebhookButton';
import TrackButton from '@/components/Tracker/TrackButton';

interface CharacterDetailPageProps {
  params: Promise<{ id: string }>;
}

type TabType = 'bio' | 'killmails' | 'statistics' | 'employment';

const TAB_IDS: TabType[] = ['bio', 'killmails', 'statistics', 'employment'];

const TAB_LABELS: Record<TabType, string> = {
  bio: 'Bio',
  killmails: 'Killmails',
  statistics: 'Statistics',
  employment: 'Employment History',
};

export default function CharacterDetailPage({
  params,
}: CharacterDetailPageProps) {
  const { id } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();

  const pageFromUrl = Number(searchParams.get('page')) || 1;
  const pageSizeFromUrl = Number(searchParams.get('pageSize')) || 25;
  const tabFromUrl = (searchParams.get('tab') as TabType) || 'killmails';

  const [activeTab, setActiveTab] = useState<TabType>(tabFromUrl);
  const [currentPage, setCurrentPage] = useState(pageFromUrl);
  const [pageSize, setPageSize] = useState(pageSizeFromUrl);
  const { onKeyDown } = useTabList(TAB_IDS, activeTab, setActiveTab);

  const { data, loading, error } = useCharacterQuery({
    variables: {
      id: parseInt(id),
    },
  });

  // The pilot's Intel flags, on their own so the header never waits for them
  const { data: flagsData } = useCharacterFlagsQuery({
    variables: { characterId: parseInt(id) },
  });

  // Fetch top targets independently - these run in parallel
  const { data: allianceTargetsData, loading: allianceTargetsLoading } =
    useCharacterTopAllianceTargetsQuery({
      variables: {
        characterId: parseInt(id),
        filter: 'LAST_7_DAYS' as any,
      },
    });

  const { data: corporationTargetsData, loading: corporationTargetsLoading } =
    useCharacterTopCorporationTargetsQuery({
      variables: {
        characterId: parseInt(id),
        filter: 'LAST_7_DAYS' as any,
      },
    });

  const { data: shipTargetsData, loading: shipTargetsLoading } =
    useCharacterTopShipTargetsQuery({
      variables: {
        characterId: parseInt(id),
        filter: 'LAST_7_DAYS' as any,
      },
    });

  const { data: topShipsData, loading: topShipsLoading } =
    useCharacterTopShipsQuery({
      variables: {
        characterId: parseInt(id),
        filter: 'LAST_7_DAYS' as any,
      },
    });

  // Fetch killmails when killmails tab is active
  const { data: killmailsData, loading: killmailsLoading } =
    useCharacterKillmailsQuery({
      variables: {
        filter: {
          characterId: parseInt(id),
          page: currentPage,
          limit: pageSize,
        },
      },
      skip: activeTab !== 'killmails', // Only fetch when killmails tab is active
    });

  // Fetch date counts for correct totals per date
  const { data: dateCountsData } = useKillmailsDateCountsQuery({
    variables: {
      filter: {
        characterId: parseInt(id),
      },
    },
    skip: activeTab !== 'killmails',
  });

  const { data: employmentData, loading: employmentLoading } =
    useCharacterCorporationHistoryQuery({
      variables: { characterId: parseInt(id) },
      skip: activeTab !== 'employment',
    });

  const pageInfo = killmailsData?.killmails.pageInfo;
  const { killmails, animatingKillmails, dayTotals, totalCount } =
    useLiveKillmails({
      scope: { characterId: parseInt(id) },
      live: activeTab === 'killmails' && currentPage === 1,
      pageSize,
      fetched: killmailsData?.killmails.items,
      dateCounts: dateCountsData?.killmailsDateCounts,
      totalCount: pageInfo?.totalCount,
    });
  const totalPages = pageInfo?.totalPages || 0;

  // URL sync for pagination and tab
  useEffect(() => {
    const params = new URLSearchParams();
    params.set('tab', activeTab);
    if (activeTab === 'killmails') {
      params.set('page', currentPage.toString());
      params.set('pageSize', pageSize.toString());
    }
    router.push(`/characters/${id}?${params.toString()}`, { scroll: false });
  }, [currentPage, pageSize, activeTab, id, router]);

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

  if (loading) {
    return <Loader fullHeight size="lg" text="Loading character..." />;
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-lg text-danger">Error: {error.message}</div>
      </div>
    );
  }

  const character = data?.character;

  if (!character) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-lg">Character not found</div>
      </div>
    );
  }

  // Map alliance targets from independent query
  const allianceTargets =
    allianceTargetsData?.characterTopAllianceTargets?.map((target) => ({
      id: target.alliance.id,
      name: target.alliance.name,
      count: target.killCount,
    })) || [];

  // Map corporation targets from independent query
  const corporationTargets =
    corporationTargetsData?.characterTopCorporationTargets?.map((target) => ({
      id: target.corporation.id,
      name: target.corporation.name,
      count: target.killCount,
    })) || [];

  // Map top ship targets from independent query
  const topShipTargets =
    shipTargetsData?.characterTopShipTargets?.map((ship) => ({
      id: ship.shipType.id,
      name: ship.shipType.name,
      killCount: ship.killCount,
      metaGroupId: ship.shipType.metaGroupId ?? null,
      dogmaAttributes: ship.shipType.dogmaAttributes,
    })) || [];

  // Map top attacker ships from independent query
  const topAttackerShips =
    topShipsData?.characterTopShips?.map((ship) => ({
      id: ship.shipType.id,
      name: ship.shipType.name,
      killCount: ship.killCount,
      metaGroupId: ship.shipType.metaGroupId ?? null,
      dogmaAttributes: ship.shipType.dogmaAttributes,
    })) || [];

  const age = calculateAge(character.birthday);
  const updatedAt = humanReadableDate(character.updatedAt);
  const updatedAtHuman = calculateAge(character.updatedAt);

  return (
    <main>
      {/* The portrait sits flush against the card's top, left and bottom
          edges; only the text beside it gets the card's padding. 256px drawn;
          EveImage fetches 512 for retina. Under both, the portrait blurred
          into glass, as on the entity list cards. */}
      <div className="card relative flex flex-col overflow-hidden sm:flex-row">
        <CardLogoBackdrop
          kind="character"
          id={character.id}
          name={character.name}
          size={256}
        />
        <EveImage
          kind="character"
          id={character.id}
          name={character.name}
          size={256}
          className="relative flex-none object-cover size-64"
        />

        <div className="relative flex flex-col justify-center flex-1 min-w-0 gap-1 p-6">
          {character.title && (
            <EveHtmlRenderer
              html={character.title}
              className="text-sm font-medium"
            />
          )}
          <h1 className="text-4xl font-bold truncate">{character.name}</h1>

          {/* The achievement title and score as two square grey badges.
              `!= null` so a score of 0 still shows. */}
          {(character.characterTitle || character.achievementScore != null) && (
            <div className="flex flex-wrap items-center gap-2">
              {character.characterTitle && (
                <span className="max-w-full px-1.5 py-0.5 text-xs text-gray-300 truncate bg-gray-800 border border-gray-600">
                  {character.characterTitle}
                </span>
              )}
              {character.achievementScore != null && (
                <span
                  className="px-1.5 py-0.5 text-xs text-gray-300 tabular-nums bg-gray-800 border border-gray-600"
                  title="Achievement score"
                >
                  {character.achievementScore.toLocaleString('en-US')}
                </span>
              )}
            </div>
          )}

          {(character.corporation || character.alliance) && (
            <div className="flex items-center min-w-0 gap-3">
              {character.corporation && (
                <Tooltip content="Show Corporation Info" className="min-w-0">
                  <MembershipLink
                    kind="corporation"
                    logoSize={32}
                    entity={character.corporation}
                    prefetch={false}
                  />
                </Tooltip>
              )}
              {character.alliance && (
                <Tooltip content="Show Alliance Info" className="min-w-0">
                  <MembershipLink
                    kind="alliance"
                    logoSize={32}
                    entity={character.alliance}
                    prefetch={false}
                  />
                </Tooltip>
              )}
            </div>
          )}

          <PilotFlagBadges flags={flagsData?.characterFlags ?? []} />

          {/* Age */}
          <div>
            <span className="text-sm text-ink-muted">{age}</span>
          </div>

          {/* Security Status — `!= null` so a 0.0 still shows. */}
          {character.securityStatus != null && (
            <div>
              <span
                className={`text-sm font-medium tabular-nums ${getSecurityStatusColor(character.securityStatus)}`}
              >
                {character.securityStatus.toFixed(1)}
              </span>
            </div>
          )}

          <div className="flex items-center gap-2">
            <TrackButton type={TrackedEntityType.Character} id={character.id} />
            <DiscordWebhookButton
              type={TrackedEntityType.Character}
              id={character.id}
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

        {activeTab === 'bio' && (
          <div
            role="tabpanel"
            id="panel-bio"
            aria-labelledby="tab-bio"
            className="p-6 bg-white/5 border-white/10"
          >
            <div className="grid grid-cols-2 gap-4">
              {character.description && (
                <div className="col-span-2">
                  <div className="mt-2">
                    <EveHtmlRenderer html={character.description} />
                  </div>
                </div>
              )}
              <div className="flex flex-col items-end justify-end col-start-2 col-end-3 text-xs text-ink-faint justify-self-end">
                <div>{updatedAt}</div>
                <div>{updatedAtHuman} ago</div>
              </div>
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
                  characterId={parseInt(id)}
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

                <TopShipsCard
                  title="Top Ships Killed"
                  subtitle={<>Last 7 days</>}
                  ships={topShipTargets}
                  emptyText="No ships killed yet"
                  loading={shipTargetsLoading}
                />

                <TopShipsCard
                  title="Top Ships Used"
                  subtitle={<>Last 7 days</>}
                  ships={topAttackerShips}
                  emptyText="No ships used yet"
                  loading={topShipsLoading}
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'statistics' && (
          <div
            role="tabpanel"
            id="panel-statistics"
            aria-labelledby="tab-statistics"
            className="p-6 bg-white/5 border-white/10"
          >
            <h2 className="mb-4 text-2xl font-bold">Statistics</h2>
            <p className="text-ink-muted">Statistics coming soon...</p>
          </div>
        )}

        {activeTab === 'employment' && (
          <div
            role="tabpanel"
            id="panel-employment"
            aria-labelledby="tab-employment"
            className="p-6 bg-white/5 border-white/10"
          >
            <h2 className="sr-only">Employment History</h2>
            {employmentLoading ? (
              <Loader />
            ) : (
              <EmploymentHistoryList
                entries={employmentData?.characterCorporationHistory ?? []}
              />
            )}
          </div>
        )}
      </div>
    </main>
  );
}
