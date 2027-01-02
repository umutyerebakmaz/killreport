import AttackerRow from '@/components/AttackersCard/AttackerRow';
import { KillmailQuery } from '@/generated/graphql';
import { ChevronDownIcon, ChevronUpIcon } from '@heroicons/react/24/outline';
import Link from 'next/link';
import { useState } from 'react';
import EveImage from '../ui/EveImage';
import AttackerBadge from '../ui/AttackerBadge';
import Collapse from '../ui/Collapse';

interface AttackersCardProps {
  attackers: NonNullable<KillmailQuery['killmail']>['attackers'];
  killmail: NonNullable<KillmailQuery['killmail']>;
}

export default function AttackersCard({
  attackers,
  killmail,
}: AttackersCardProps) {
  const [showAll, setShowAll] = useState(false);
  // The rest is rendered from the first opening on, not before: a big fight
  // would load hundreds of portraits nobody asked for. It then stays, so that
  // closing has something to slide shut.
  const [restRendered, setRestRendered] = useState(false);
  const [expandedAlliances, setExpandedAlliances] = useState<Set<number>>(
    new Set(),
  );
  const initialCount = 10;

  // Calculate total damage from all attackers
  const totalDamage = attackers.reduce(
    (sum, attacker) => sum + attacker.damageDone,
    0,
  );

  // Find top damage amount to identify top damage attacker
  const topDamageAmount =
    attackers.length > 0 ? Math.max(...attackers.map((a) => a.damageDone)) : 0;

  // Sort attackers: Final Blow first, then by damage descending
  const sortedAttackers = [...attackers].sort((a, b) => {
    if (a.finalBlow && !b.finalBlow) return -1;
    if (!a.finalBlow && b.finalBlow) return 1;
    return b.damageDone - a.damageDone;
  });

  // Group attackers by alliance with nested corporations
  const allianceGroups: Record<
    number,
    {
      id: number;
      name: string;
      totalCount: number;
      corporations: Record<number, { id: number; name: string; count: number }>;
    }
  > = {};

  const independentCorps: Record<
    number,
    { id: number; name: string; count: number }
  > = {};

  sortedAttackers.forEach((attacker) => {
    const allianceId = attacker.alliance?.id;
    const allianceName = attacker.alliance?.name;
    const corporationId = attacker.corporation?.id;
    const corporationName = attacker.corporation?.name;

    if (allianceId && allianceName && corporationId && corporationName) {
      // Has alliance - group under alliance
      if (!allianceGroups[allianceId]) {
        allianceGroups[allianceId] = {
          id: allianceId,
          name: allianceName,
          totalCount: 0,
          corporations: {},
        };
      }
      allianceGroups[allianceId].totalCount += 1;

      if (!allianceGroups[allianceId].corporations[corporationId]) {
        allianceGroups[allianceId].corporations[corporationId] = {
          id: corporationId,
          name: corporationName,
          count: 0,
        };
      }
      allianceGroups[allianceId].corporations[corporationId].count += 1;
    } else if (corporationId && corporationName) {
      // No alliance - independent corporation
      if (!independentCorps[corporationId]) {
        independentCorps[corporationId] = {
          id: corporationId,
          name: corporationName,
          count: 0,
        };
      }
      independentCorps[corporationId].count += 1;
    }
  });

  // Convert to arrays and sort by count
  const allianceArray = Object.values(allianceGroups).sort(
    (a, b) => b.totalCount - a.totalCount,
  );
  const independentCorpsArray = Object.values(independentCorps).sort(
    (a, b) => b.count - a.count,
  );

  const toggleAlliance = (allianceId: number) => {
    setExpandedAlliances((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(allianceId)) {
        newSet.delete(allianceId);
      } else {
        newSet.add(allianceId);
      }
      return newSet;
    });
  };

  const firstAttackers = sortedAttackers.slice(0, initialCount);
  const restAttackers = sortedAttackers.slice(initialCount);

  const toggleRest = () => {
    setRestRendered(true);
    setShowAll(!showAll);
  };

  const attackerRow = (attacker: (typeof attackers)[0], index: number) => (
    <AttackerRow
      key={index}
      attacker={attacker}
      totalDamage={totalDamage}
      isFinalBlow={attacker.finalBlow}
      isTopDamage={attacker.damageDone === topDamageAmount}
      killmail={killmail}
    />
  );

  return (
    <div>
      <div className="items-end card-header">
        {/* The killmail table's attackers badge, at the 16px a .card-title
            sets, standing in as the card's heading. */}
        <AttackerBadge
          solo={killmail.solo}
          npc={killmail.npc}
          attackerCount={killmail.attackerCount}
          size="md"
        />
      </div>

      {/* All Attackers */}
      <div className="flex flex-col divide-y divide-white/5">
        {firstAttackers.map(attackerRow)}
      </div>

      {restAttackers.length > 0 && (
        <>
          <Collapse open={showAll}>
            {restRendered && (
              <div className="flex flex-col border-t divide-y border-white/5 divide-white/5">
                {restAttackers.map(attackerRow)}
              </div>
            )}
          </Collapse>

          <button
            type="button"
            aria-expanded={showAll}
            onClick={toggleRest}
            className="button button-secondary button-block"
          >
            {showAll ? (
              <>
                <ChevronUpIcon className="w-5 h-5" />
                <span>Show less</span>
              </>
            ) : (
              <>
                <ChevronDownIcon className="w-5 h-5" />
                <span>Show other {restAttackers.length} participants</span>
              </>
            )}
          </button>
        </>
      )}

      {/* Involved Alliances and Corps */}
      {(allianceArray.length > 0 || independentCorpsArray.length > 0) && (
        <div className="mt-6">
          <h3 className="mb-3 text-sm font-medium text-ink-muted">
            Involved Alliances and Corps
          </h3>
          {/* The ground is here and not on the rows: a bg utility on a
              .card-row would also win over its hover */}
          <div className="divide-y divide-white/5 bg-surface">
            {/* Alliances with nested corporations */}
            {allianceArray.map((alliance) => {
              const isExpanded = expandedAlliances.has(alliance.id);
              const corporationsArray = Object.values(
                alliance.corporations,
              ).sort((a, b) => b.count - a.count);

              return (
                <div key={`alliance-${alliance.id}`}>
                  {/* Alliance Row */}
                  <div
                    onClick={() => toggleAlliance(alliance.id)}
                    className="flex items-center gap-2 cursor-pointer card-row"
                  >
                    <EveImage
                      kind="alliance"
                      id={alliance.id}
                      name={alliance.name}
                      size={32}
                    />
                    {/* The link is only as wide as the name: the space after
                        it belongs to the row, which opens the list */}
                    <div className="flex-1 min-w-0">
                      <Link
                        href={`/alliances/${alliance.id}`}
                        className="text-base text-gray-100 hover:text-accent-link"
                        prefetch={false}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {alliance.name}
                      </Link>
                    </div>
                    <span className="px-2 py-0.5 text-xs font-medium text-ink-muted">
                      {alliance.totalCount}
                    </span>
                    {/* No handler of its own: the click reaches the row */}
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      aria-label={`Show corporations of ${alliance.name}`}
                      className="text-ink-muted"
                    >
                      <ChevronDownIcon
                        aria-hidden
                        className={`size-4 transition-transform duration-300 ease-in-out motion-reduce:transition-none ${isExpanded ? 'rotate-180' : ''}`}
                      />
                    </button>
                  </div>

                  {/* Nested Corporations: no indent, so every logo and name
                      keeps one left edge */}
                  <Collapse open={isExpanded}>
                    <div className="border-t divide-y border-white/5 divide-white/5">
                      {corporationsArray.map((corp) => (
                        <Link
                          key={`corp-${corp.id}`}
                          href={`/corporations/${corp.id}`}
                          className="flex items-center gap-2 card-row"
                          prefetch={false}
                        >
                          <EveImage
                            kind="corporation"
                            id={corp.id}
                            name={corp.name}
                            size={32}
                          />
                          <span className="flex-1 text-base text-gray-100">
                            {corp.name}
                          </span>
                          <span className="px-2 py-0.5 text-xs font-medium text-ink-faint">
                            {corp.count}
                          </span>
                          <div className="w-4" /> {/* Under the chevron */}
                        </Link>
                      ))}
                    </div>
                  </Collapse>
                </div>
              );
            })}

            {/* Independent Corporations (no alliance) */}
            {independentCorpsArray.map((corp) => (
              <Link
                key={`independent-corp-${corp.id}`}
                href={`/corporations/${corp.id}`}
                className="flex items-center gap-2 card-row"
                prefetch={false}
              >
                <EveImage
                  kind="corporation"
                  id={corp.id}
                  name={corp.name}
                  size={32}
                />
                <span className="flex-1 text-base text-gray-100">
                  {corp.name}
                </span>
                <span className="px-2 py-0.5 text-xs font-medium text-ink-muted">
                  {corp.count}
                </span>
                <div className="w-4" /> {/* Under the chevrons */}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
