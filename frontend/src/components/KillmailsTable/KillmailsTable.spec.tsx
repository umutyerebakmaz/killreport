import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('./KillmailRow', () => ({ default: () => null }));
vi.mock('@/components/Loader', () => ({ default: () => null }));

import KillmailsTable from './KillmailsTable';
import type { Killmail } from './types';

const killmails = [
  { id: '1', killmailTime: '2026-12-22T10:00:00Z', totalValue: 5 },
] as unknown as Killmail[];

describe('KillmailsTable day header', () => {
  it("shows the whole day's kills and ISK destroyed", () => {
    render(
      <KillmailsTable
        killmails={killmails}
        dayTotals={
          new Map([
            [
              '2026-12-22',
              { count: 755, iskDestroyed: 101_990_000_000, iskLost: 0 },
            ],
          ])
        }
      />,
    );
    const header = screen.getByRole('heading', { level: 2 });
    expect(header.textContent).toContain('(755 killmails)');
    expect(header.textContent).toContain('101.99B ISK destroyed');
    expect(header.textContent).not.toContain('ISK lost');
    // No entity, so no side to be up or down.
    expect(header.textContent).not.toContain('ISK balance');
  });

  it('shows what the entity lost apart from what it destroyed', () => {
    render(
      <KillmailsTable
        killmails={killmails}
        dayTotals={
          new Map([
            [
              '2026-12-22',
              { count: 3, iskDestroyed: 2_000_000, iskLost: 5_000_000 },
            ],
          ])
        }
      />,
    );
    expect(screen.getByText('2.00M')).toHaveClass('text-isk');
    expect(screen.getByText('5.00M')).toHaveClass('text-destroyed');
    // The words are for screen readers and the tooltip only.
    expect(screen.getByText('ISK lost')).toHaveClass('sr-only');
  });

  it('leaves the ISK out until the day totals arrive', () => {
    render(<KillmailsTable killmails={killmails} />);
    expect(screen.queryByText(/ISK destroyed/)).toBeNull();
  });

  it.each([
    ['only kills', 5_000_000, 0, '+5.00M ISK balance', 'text-green-500'],
    ['only losses', 0, 5_000_000, '−5.00M ISK balance', 'text-destroyed'],
  ])(
    'shows a day with %s as its balance alone',
    (_name, won, lost, text, colour) => {
      render(
        <KillmailsTable
          showBalance
          killmails={killmails}
          dayTotals={
            new Map([
              ['2026-12-22', { count: 3, iskDestroyed: won, iskLost: lost }],
            ])
          }
        />,
      );
      const balance = screen.getByText('ISK balance').parentElement;
      expect(balance?.textContent).toBe(text);
      expect(balance).toHaveClass(colour);
      // The figure once, not again in yellow or red beside it.
      expect(screen.queryByText('ISK destroyed')).toBeNull();
      expect(screen.queryByText('ISK lost')).toBeNull();
    },
  );

  it.each([
    [5_000_000, 2_000_000, '+3.00M ISK balance', 'text-green-500'],
    [2_000_000, 5_000_000, '−3.00M ISK balance', 'text-destroyed'],
  ])('balances %d destroyed against %d lost', (won, lost, text, colour) => {
    render(
      <KillmailsTable
        showBalance
        killmails={killmails}
        dayTotals={
          new Map([
            ['2026-12-22', { count: 3, iskDestroyed: won, iskLost: lost }],
          ])
        }
      />,
    );
    const balance = screen.getByText('ISK balance').parentElement;
    expect(balance?.textContent).toBe(text);
    expect(balance).toHaveClass(colour);
  });
});
