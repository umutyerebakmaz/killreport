'use client';

import Link from 'next/link';
import { useState } from 'react';

import { CharacterCorporationHistoryQuery } from '@/generated/graphql';
import { formatEveDateTime } from '@/utils/date';
import { employmentDays } from '@/utils/employmentDays';
import { isNPCCorporation } from '@/utils/isNPCCorporation';
import Checkbox from '../Checkbox/Checkbox';
import IskEfficiencyBar from '../IskEfficiencyBar';
import Tooltip from '../Tooltip/Tooltip';
import EveImage from '../ui/EveImage';

type Entries = CharacterCorporationHistoryQuery['characterCorporationHistory'];

interface EmploymentHistoryListProps {
  entries: Entries;
  now?: Date;
}

type Entry = Entries[number];

/**
 * The stint's kills and losses; over them, when the stint has any ISK either
 * way, a tooltip with its ISK efficiency and its solo kills.
 */
function StintCounts({
  killLossTotals,
  soloKills,
  iskTotals,
}: Pick<Entry, 'killLossTotals' | 'soloKills' | 'iskTotals'>) {
  if (!killLossTotals) return null;

  const counts = (
    <div className="flex gap-4 text-sm tabular-nums">
      <span className="text-success">{`${killLossTotals.kills} Kills`}</span>
      <span className="text-danger">{`${killLossTotals.losses} Losses`}</span>
    </div>
  );
  if (!iskTotals || iskTotals.iskDestroyed + iskTotals.iskLost === 0) {
    return counts;
  }
  return (
    <Tooltip
      content={
        <IskEfficiencyBar
          iskDestroyed={iskTotals.iskDestroyed}
          iskLost={iskTotals.iskLost}
          solo={
            soloKills == null
              ? undefined
              : { soloKills, kills: killLossTotals.kills }
          }
        />
      }
      position="top-right"
    >
      {counts}
    </Tooltip>
  );
}

/**
 * A character's corporations, newest first. Each row is the corporation's
 * logo, then its name and ticker over the dates it was held and the length of
 * the stay: "Kenshin. [300M]" / "2022.09.18 09:56 to 2026.01.17 18:13 (1217
 * Days)". On the right, the kills and losses of that stint, with its ISK
 * efficiency on hover. When any corporation is an NPC one, a box above the
 * list hides them.
 */
export default function EmploymentHistoryList({
  entries,
  now = new Date(),
}: EmploymentHistoryListProps) {
  const [hideNpc, setHideNpc] = useState(false);

  if (entries.length === 0) {
    return <p className="text-ink-muted">No employment history yet.</p>;
  }

  const hasNpc = entries.some((entry) => isNPCCorporation(entry.corporationId));
  const shown = hideNpc
    ? entries.filter((entry) => !isNPCCorporation(entry.corporationId))
    : entries;

  return (
    <div className="space-y-3">
      {hasNpc && (
        <Checkbox
          id="employment-hide-npc"
          label="Hide NPC corporations"
          checked={hideNpc}
          onChange={setHideNpc}
        />
      )}
      {shown.length === 0 ? (
        <p className="text-ink-muted">No player corporations to show.</p>
      ) : (
        <ul className="divide-y divide-white/5 text-ink-muted">
          {shown.map((entry) => (
            <li
              key={entry.recordId}
              className="flex items-center gap-3 p-3 transition-colors duration-100 hover:bg-surface-inset"
            >
              <EveImage
                kind="corporation"
                id={entry.corporationId}
                name={entry.corporation?.name ?? String(entry.corporationId)}
                size={32}
              />
              <div className="flex-1 min-w-0">
                <div>
                  {entry.corporation ? (
                    <>
                      <Tooltip
                        content="Show Corporation Info"
                        position="top-start"
                      >
                        <Link
                          href={`/corporations/${entry.corporation.id}`}
                          className="transition-colors hover:text-accent-link"
                          prefetch={false}
                        >
                          {entry.corporation.name}
                        </Link>
                      </Tooltip>{' '}
                      <span>[{entry.corporation.ticker}]</span>
                    </>
                  ) : (
                    <span>{entry.corporationId}</span>
                  )}
                  {entry.isDeleted && ' (Closed)'}
                </div>
                <div className="text-sm">
                  {`${formatEveDateTime(entry.startDate)} to ${
                    entry.endDate
                      ? formatEveDateTime(entry.endDate)
                      : 'this day'
                  } (${employmentDays(entry.startDate, entry.endDate, now)} Days)`}
                </div>
              </div>
              <StintCounts
                killLossTotals={entry.killLossTotals}
                soloKills={entry.soloKills}
                iskTotals={entry.iskTotals}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
