import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

// The chart is ECharts on a canvas; the list is what is tested here.
vi.mock('./TimelineChart', () => ({ default: () => null }));

import TimelineTab, { type LossRow } from './TimelineTab';

const loss = (
  killmailId: number,
  unitKey: string,
  time: string,
  name: string,
): LossRow => ({
  killmailId,
  time: `2026-12-08T${time}.000Z`,
  unitKey,
  attackerUnitKeys: [],
  corporationId: 98000001,
  character: { id: killmailId, name },
  corporation: null,
  shipType: { id: 641, name: 'Megathron', group: { name: 'Battleship' } },
  value: 230_000_000,
  damageTaken: 62_800,
  solarSystem: { id: 30000021, name: 'C3N-3S' },
});

const teams = [['alliance:1'], ['alliance:2']];

describe('TimelineTab', () => {
  it('lists losses in time order under minute headings, each in its team', () => {
    const { container } = render(
      <TimelineTab
        teams={teams}
        grid="md:grid-cols-2"
        losses={[
          loss(3, 'alliance:2', '13:20:15', 'Third'),
          loss(1, 'alliance:1', '13:19:05', 'First'),
          loss(2, 'alliance:2', '13:19:40', 'Second'),
          loss(4, 'alliance:9', '13:19:50', 'Unplaced'),
        ]}
      />,
    );
    // Every li, the empty aria-hidden cells included: they hold the columns.
    const items = [...container.querySelectorAll('li')];
    const text = items.map((li) => li.textContent ?? '').filter(Boolean);
    expect(
      text.map((t) => t.match(/First|Second|Third|13:\d\d$/)?.[0]),
    ).toEqual(['13:19', 'First', 'Second', '13:20', 'Third']);
    // Team A's loss sits in the first column, B's in the second.
    const first = items.findIndex((li) => li.textContent?.includes('First'));
    expect(items[first + 1]).toHaveAttribute('aria-hidden', 'true');
    const second = items.findIndex((li) => li.textContent?.includes('Second'));
    expect(items[second - 1]).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByText('Unplaced')).toBeNull();
  });

  it('shows the system, what the ship tanked and its value, linked', () => {
    render(
      <TimelineTab
        teams={teams}
        grid="md:grid-cols-2"
        losses={[loss(7, 'alliance:1', '13:19:05', 'Felix')]}
      />,
    );
    const link = screen.getByRole('link', { name: /Felix/ });
    expect(link).toHaveAttribute('href', '/killmails/7');
    expect(link).toHaveTextContent('13:19:05 · C3N-3S');
    expect(link).toHaveTextContent('62.8k tanked, 230.00M');
  });

  it('says so when nothing was lost', () => {
    render(<TimelineTab teams={teams} grid="md:grid-cols-2" losses={[]} />);
    expect(screen.getByText('No losses.')).toBeInTheDocument();
  });
});
