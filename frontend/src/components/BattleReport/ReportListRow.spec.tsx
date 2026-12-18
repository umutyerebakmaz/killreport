import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import ReportListRow, { type ReportListRowItem } from './ReportListRow';

const alliance = (id: number) => ({
  key: `alliance:${id}`,
  alliance: { id, name: `Alliance ${id}`, ticker: `A${id}` },
  corporation: null,
  character: null,
  ships: [] as {
    count: number;
    shipType: { id: number; name: string } | null;
  }[],
});

const hull = (id: number, name: string, count: number) => ({
  count,
  shipType: { id, name },
});

const item: ReportListRowItem = {
  id: 'abcDEF1234',
  start: '2026-12-05T15:00:00.000Z',
  end: '2026-12-05T17:00:00.000Z',
  solarSystems: [
    {
      id: 30004696,
      name: 'G-M4GK',
      constellation: { region: { id: 10000023, name: 'Pure Blind' } },
    },
    {
      id: 30000142,
      name: 'Jita',
      constellation: { region: { id: 10000002, name: 'The Forge' } },
    },
  ],
  teams: [[1, 2, 3, 4, 5, 6].map(alliance), [alliance(7)]],
  kills: 292,
  pilots: 269,
  iskDestroyed: 12_760_883_732,
  views: 1234,
};

describe('ReportListRow', () => {
  it('links the row to the report, named by its systems and span', () => {
    render(<ReportListRow item={item} />);
    const link = screen.getByRole('link', { name: /^Battle report:/ });
    expect(link.getAttribute('href')).toBe('/battle-reports/abcDEF1234');
    expect(link.getAttribute('aria-label')).toBe(
      'Battle report: G-M4GK, Jita, Dec 5, 15:00–17:00 UTC',
    );
  });

  it('links each logo to its own detail page', () => {
    render(
      <ReportListRow
        item={{
          ...item,
          teams: [
            [alliance(1)],
            [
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

  it('names the first system with its region, and the span', () => {
    render(<ReportListRow item={item} />);
    const system = screen.getByRole('link', { name: 'G-M4GK' });
    const region = screen.getByRole('link', { name: 'Pure Blind' });
    // Orange system, blue region, as on the most valuable killmail card.
    expect(system.className).toMatch(/font-medium text-orange-400/);
    expect(region.className).toMatch(/font-medium text-blue-400/);
    expect(screen.queryByRole('link', { name: 'Jita' })).toBeNull();
    expect(screen.queryByText('The Forge')).toBeNull();
    expect(screen.getAllByText('·')).toHaveLength(1);
    expect(screen.getByText('Dec 5, 15:00–17:00 UTC')).toBeTruthy();
  });

  it('counts the other systems and names them in a tooltip', () => {
    const aridia = { region: { id: 10000054, name: 'Aridia' } };
    render(
      <ReportListRow
        item={{
          ...item,
          solarSystems: [
            {
              id: 30004283,
              name: 'Shafrak',
              securityStatus: 0.4,
              constellation: aridia,
            },
            {
              id: 30004738,
              name: '1-SMEB',
              securityStatus: -0.4,
              constellation: { region: { id: 10000060, name: 'Delve' } },
            },
            {
              id: 30004297,
              name: 'Efu',
              securityStatus: 0.3,
              constellation: aridia,
            },
          ],
        }}
      />,
    );
    // The first system carries its security status, as on the killmail row.
    expect(screen.getByText('0.4')).toBeTruthy();
    const more = screen.getByLabelText('and 2 more systems');
    expect(more.textContent).toBe('+2');
    fireEvent.mouseEnter(more);
    expect(screen.getByText('1-SMEB, Efu')).toBeTruthy();
  });

  describe('when it was and how long it took', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-12-10T17:00:00.000Z'));
    });
    afterEach(() => vi.useRealTimers());

    it('says how long ago the fight started', () => {
      render(<ReportListRow item={item} />);
      expect(screen.getByText('5 days ago')).toBeTruthy();
    });

    it('shows the duration on its own', () => {
      render(<ReportListRow item={item} />);
      expect(screen.getByLabelText('Duration').textContent).toBe('2h 00m');
    });

    it('shows how many times the report was viewed, named in a tooltip', () => {
      render(<ReportListRow item={item} />);
      const views = screen.getByLabelText('Views');
      expect(views.textContent).toBe('1,234');
      fireEvent.mouseEnter(views);
      expect(screen.getByText('Views')).toBeTruthy();
    });

    it('says it is the duration in a tooltip', () => {
      render(<ReportListRow item={item} />);
      fireEvent.mouseEnter(screen.getByLabelText('Duration'));
      expect(screen.getByText('Duration')).toBeTruthy();
    });
  });

  it('links the system and the region to their pages, with tooltips', () => {
    render(<ReportListRow item={item} />);
    const system = screen.getByRole('link', { name: 'G-M4GK' });
    expect(system.getAttribute('href')).toBe('/solar-systems/30004696');
    expect(system.className).toMatch(/text-orange-400/);
    const region = screen.getByRole('link', { name: 'Pure Blind' });
    expect(region.getAttribute('href')).toBe('/regions/10000023');

    fireEvent.mouseEnter(system);
    expect(screen.getByText('Show Solar System Info')).toBeTruthy();
    fireEvent.mouseEnter(region);
    expect(screen.getByText('Show Region Info')).toBeTruthy();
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

describe('ReportListRow hulls', () => {
  const withShips = (ships: ReturnType<typeof hull>[]) => ({
    ...item,
    teams: [[{ ...alliance(1), ships }], []],
  });

  it('draws the hulls of each team under its logos, with the count', () => {
    render(
      <ReportListRow
        item={withShips([
          hull(12003, 'Zealot', 60),
          hull(2161, 'Crucifier', 1),
        ])}
      />,
    );
    const hulls = screen.getByRole('list', { name: 'Team A ships' });
    expect(within(hulls).getByAltText('Zealot')).toBeTruthy();
    expect(within(hulls).getByAltText('Crucifier')).toBeTruthy();
    expect(within(hulls).getByText('60')).toBeTruthy();
    // A count of 1 is left off, as on the killmail item grid.
    expect(within(hulls).queryByText('1')).toBeNull();
  });

  it('sums a hull across the units of a team, the hidden ones too', () => {
    render(
      <ReportListRow
        item={{
          ...item,
          teams: [
            [1, 2, 3, 4, 5].map((id) => ({
              ...alliance(id),
              ships: [hull(12003, 'Zealot', 2)],
            })),
            [{ ...alliance(9), ships: [hull(587, 'Rifter', 3)] }],
          ],
        }}
      />,
    );
    const teamA = screen.getByRole('list', { name: 'Team A ships' });
    expect(within(teamA).getByText('10')).toBeTruthy();
    expect(within(teamA).queryByAltText('Rifter')).toBeNull();
    const teamB = screen.getByRole('list', { name: 'Team B ships' });
    expect(within(teamB).getByAltText('Rifter')).toBeTruthy();
  });

  it('names the hull and its count in the tooltip', () => {
    render(<ReportListRow item={withShips([hull(12003, 'Zealot', 60)])} />);
    fireEvent.mouseEnter(screen.getByAltText('Zealot'));
    expect(screen.getByText('60 x Zealot')).toBeTruthy();
  });

  it('shows sixteen hulls and counts the rest', () => {
    const ships = Array.from({ length: 19 }, (_, i) =>
      hull(1000 + i, `Hull ${i}`, 19 - i),
    );
    render(<ReportListRow item={withShips(ships)} />);
    const hulls = screen.getByRole('list', { name: 'Team A ships' });
    expect(within(hulls).getAllByRole('img')).toHaveLength(16);
    expect(within(hulls).getByLabelText('and 3 more')).toBeTruthy();
  });
});

describe('ReportListRow hull tiers', () => {
  it('marks a hull tile with the killmail row tier corner', () => {
    const { container } = render(
      <ReportListRow
        item={{
          ...item,
          teams: [
            [
              {
                ...alliance(1),
                ships: [
                  {
                    count: 4,
                    shipType: { id: 12003, name: 'Zealot', metaGroupId: 2 },
                  },
                  {
                    count: 2,
                    shipType: { id: 17738, name: 'Machariel', metaGroupId: 4 },
                  },
                ],
              },
            ],
            [],
          ],
        }}
      />,
    );
    expect(container.querySelector('.from-tier-t2')).not.toBeNull();
    expect(container.querySelector('.from-tier-faction-line')).not.toBeNull();
    // and the tier icon in that corner, as every other ship tile has it
    expect(container.querySelectorAll('[data-tier-badge]')).toHaveLength(2);
  });
});

describe('ReportListRow with more teams', () => {
  it('shows every team, with vs between them', () => {
    render(
      <ReportListRow
        item={{
          ...item,
          teams: [1, 2, 3].map((id) => [
            { ...alliance(id), ships: [hull(587, 'Rifter', 1)] },
          ]),
        }}
      />,
    );
    expect(screen.getByRole('list', { name: 'Team A ships' })).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Team B ships' })).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Team C ships' })).toBeTruthy();
    expect(screen.getAllByText('vs')).toHaveLength(2);
  });
});
