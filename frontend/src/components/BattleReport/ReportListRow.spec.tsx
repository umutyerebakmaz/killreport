import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import ReportListRow, { type ReportListRowItem } from './ReportListRow';

const alliance = (id: number) => ({
  key: `alliance:${id}`,
  alliance: { id, name: `Alliance ${id}`, ticker: `A${id}` },
  corporation: null,
  character: null,
});

const item: ReportListRowItem = {
  id: 'abcDEF1234',
  start: '2026-12-05T15:00:00.000Z',
  end: '2026-12-05T17:00:00.000Z',
  solarSystems: [
    { id: 30004696, name: 'G-M4GK' },
    { id: 30000142, name: 'Jita' },
  ],
  teamA: [1, 2, 3, 4, 5, 6].map(alliance),
  teamB: [alliance(7)],
  kills: 292,
  pilots: 269,
  iskDestroyed: 12_760_883_732,
};

describe('ReportListRow', () => {
  it('links the row to the report, named by its systems and span', () => {
    render(<ReportListRow item={item} />);
    const link = screen.getByRole('link', { name: /^Battle report:/ });
    expect(link.getAttribute('href')).toBe('/battle-reports/abcDEF1234');
    expect(link.getAttribute('aria-label')).toBe(
      'Battle report: G-M4GK, Jita, Dec 5, 15:00–17:00 UTC (2h 00m)',
    );
  });

  it('links each logo to its own detail page', () => {
    render(
      <ReportListRow
        item={{
          ...item,
          teamA: [alliance(1)],
          teamB: [
            {
              key: 'corporation:2',
              alliance: null,
              corporation: { id: 2, name: 'Corp Two', ticker: 'C2' },
              character: null,
            },
            {
              key: 'character:3',
              alliance: null,
              corporation: null,
              character: { id: 3, name: 'Pilot Three' },
            },
          ],
        }}
      />,
    );
    expect(
      screen.getByRole('link', { name: 'Alliance 1' }).getAttribute('href'),
    ).toBe('/alliances/1');
    expect(
      screen.getByRole('link', { name: 'Corp Two' }).getAttribute('href'),
    ).toBe('/corporations/2');
    expect(
      screen.getByRole('link', { name: 'Pilot Three' }).getAttribute('href'),
    ).toBe('/characters/3');
  });

  it('names the hidden units for screen readers', () => {
    render(<ReportListRow item={item} />);
    expect(screen.getByLabelText('and 2 more')).toBeTruthy();
  });

  it('names the systems and the UTC span', () => {
    render(<ReportListRow item={item} />);
    expect(screen.getByText('G-M4GK, Jita')).toBeTruthy();
    expect(screen.getByText('Dec 5, 15:00–17:00 UTC (2h 00m)')).toBeTruthy();
  });

  it('shows four logos a side and counts the rest', () => {
    render(<ReportListRow item={item} />);
    expect(screen.getAllByRole('img')).toHaveLength(5);
    expect(screen.getByText('+2')).toBeTruthy();
  });

  it('shows the totals', () => {
    render(<ReportListRow item={item} />);
    expect(screen.getByText('269')).toBeTruthy();
    expect(screen.getByText('292')).toBeTruthy();
    expect(screen.getByText('12.76B')).toBeTruthy();
  });

  it('shows a dash for totals not stored yet', () => {
    render(
      <ReportListRow
        item={{ ...item, kills: null, pilots: null, iskDestroyed: null }}
      />,
    );
    expect(screen.getAllByText('—')).toHaveLength(3);
  });
});
