import { Fragment } from 'react';

import FittingItem from './FittingItem';
import { FittingScope, FittingView } from './types';

interface FittingSectionProps {
  title: string;
  items: any[];
  keyPrefix: string;
  hasCharges?: boolean;
  view: FittingView;
  scope: FittingScope;
}

const groupItems = (items: any[]) => {
  const grouped = new Map<
    string,
    {
      itemType: any;
      unitPrice: number;
      singleton: number;
      quantityDestroyed: number;
      quantityDropped: number;
    }
  >();

  items.forEach((item) => {
    const typeId = item.itemType.id;
    const singleton = item.singleton;
    const isDestroyed = (item.quantityDestroyed || 0) > 0;
    const isDropped = (item.quantityDropped || 0) > 0;

    if (isDestroyed) {
      const key = `${typeId}-${singleton}-destroyed`;
      const existing = grouped.get(key);

      if (existing) {
        existing.quantityDestroyed += item.quantityDestroyed || 0;
      } else {
        grouped.set(key, {
          itemType: item.itemType,
          unitPrice: item.unitPrice,
          singleton: item.singleton,
          quantityDestroyed: item.quantityDestroyed || 0,
          quantityDropped: 0,
        });
      }
    }

    if (isDropped) {
      const key = `${typeId}-${singleton}-dropped`;
      const existing = grouped.get(key);

      if (existing) {
        existing.quantityDropped += item.quantityDropped || 0;
      } else {
        grouped.set(key, {
          itemType: item.itemType,
          unitPrice: item.unitPrice,
          singleton: item.singleton,
          quantityDestroyed: 0,
          quantityDropped: item.quantityDropped || 0,
        });
      }
    }
  });

  return Array.from(grouped.values());
};

export default function FittingSection({
  title,
  items,
  keyPrefix,
  hasCharges = false,
  view,
  scope,
}: FittingSectionProps) {
  if (!items || items.length === 0) {
    return null;
  }

  const modules: any[] = [];
  const charges: any[] = [];

  // Separate modules and charges if needed
  if (hasCharges) {
    items.forEach((item: any) => {
      modules.push(item);
      if (item.charge) {
        charges.push(item.charge);
      }
    });
  } else {
    modules.push(...items);
  }

  // The filter is a predicate applied AFTER grouping: groupItems already
  // splits one item into a destroyed entry and a dropped entry, so asking
  // each entry which it is costs nothing and is exact.
  const keep = (entry: {
    quantityDestroyed: number;
    quantityDropped: number;
  }) =>
    scope === 'all' ||
    (scope === 'destroyed' && entry.quantityDestroyed > 0) ||
    (scope === 'dropped' && entry.quantityDropped > 0);

  // An item that holds others (a container, a hangar ship) is never merged
  // with another of its type: each keeps its own contents, listed right
  // under it. It stays visible when only its contents pass the filter.
  const holders = modules
    .filter((item) => (item.contents?.length ?? 0) > 0)
    .map((item) => {
      const entries = groupItems([item]);
      const contents = groupItems(item.contents).filter(keep);
      const shown = entries.filter(keep);
      return {
        entries:
          shown.length > 0 || contents.length === 0 ? shown : [entries[0]],
        contents,
      };
    })
    .filter(({ entries }) => entries.length > 0);

  const groupedModules = groupItems(
    modules.filter((item) => (item.contents?.length ?? 0) === 0),
  ).filter(keep);
  const groupedCharges = hasCharges ? groupItems(charges).filter(keep) : [];

  // The early return above fires when the section was given no items at all.
  // A section can also end up empty because everything it holds filtered out,
  // and a heading with nothing under it is worse than no heading.
  if (
    holders.length === 0 &&
    groupedModules.length === 0 &&
    groupedCharges.length === 0
  ) {
    return null;
  }

  // Grid view packs tiles left to right and wraps, the way the client's
  // inventory does; table view keeps one item per line.
  const listClass =
    view === 'grid'
      ? 'flex flex-wrap gap-1 p-2'
      : 'flex flex-col divide-y divide-white/10';

  return (
    <div className="card">
      <div className="card-header">
        <h3 className="card-title">{title}</h3>
      </div>
      <div className={listClass}>
        {holders.map(({ entries, contents }, holderIndex) => (
          <Fragment key={`${keyPrefix}-holder-${holderIndex}`}>
            {entries.map((item, index) => (
              <FittingItem
                key={`${keyPrefix}-holder-${holderIndex}-${index}`}
                item={item}
                keyPrefix={`${keyPrefix}-holder-${holderIndex}`}
                index={index}
                view={view}
              />
            ))}
            {contents.length > 0 && (
              <div
                data-container-contents
                className={
                  view === 'grid'
                    ? 'flex flex-wrap gap-1 border-l-2 border-white/20 pl-2'
                    : 'flex flex-col divide-y divide-white/10 border-l-2 border-white/20 pl-6'
                }
              >
                {contents.map((content, index) => (
                  <FittingItem
                    key={`${keyPrefix}-holder-${holderIndex}-content-${content.itemType.id}-${index}`}
                    item={content}
                    keyPrefix={`${keyPrefix}-holder-${holderIndex}-content`}
                    index={index}
                    view={view}
                  />
                ))}
              </div>
            )}
          </Fragment>
        ))}

        {groupedModules.map((item, index) => (
          <FittingItem
            key={`${keyPrefix}-module-${item.itemType.id}-${index}`}
            item={item}
            keyPrefix={`${keyPrefix}-module`}
            index={index}
            view={view}
          />
        ))}

        {groupedCharges.map((item, index) => (
          <FittingItem
            key={`${keyPrefix}-charge-${item.itemType.id}-${index}`}
            item={item}
            keyPrefix={`${keyPrefix}-charge`}
            index={index}
            isCharge={true}
            view={view}
          />
        ))}
      </div>
    </div>
  );
}
