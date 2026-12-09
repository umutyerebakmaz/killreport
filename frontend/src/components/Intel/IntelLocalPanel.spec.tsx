import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { IntelPilotFlag, IntelPilotStatus } from '@/generated/graphql';
import IntelLocalPanel from './IntelLocalPanel';
import type { IntelLocalData, IntelPilotData } from './types';

function pilot(overrides: Partial<IntelPilotData>): IntelPilotData {
  return {
    name: 'Pilot',
    status: IntelPilotStatus.Found,
    character: { id: 1 },
    corporation: { id: 10, name: 'Corp', ticker: 'CORP' },
    alliance: null,
    lastActivity: null,
    kills30d: 0,
    losses30d: 0,
    iskEfficiency30d: null,
    iskDestroyed30d: null,
    iskLost30d: null,
    soloRatio30d: null,
    topShips: [],
    flags: [],
    flagCounts: [],
    dscanShips: [],
    ...overrides,
  };
}

function local(overrides: Partial<IntelLocalData> = {}): IntelLocalData {
  return {
    pilotCount: 2,
    unknownCount: 1,
    groups: [
      {
        alliance: { id: 99, name: 'Fraternity.', ticker: 'FRT' },
        corporation: null,
        pilotCount: 1,
        kills30d: 120,
        losses30d: 15,
      },
    ],
    pilots: [
      pilot({ name: 'Busy', kills30d: 41 }),
      pilot({
        name: 'Nobody',
        status: IntelPilotStatus.Unknown,
        character: null,
        corporation: null,
      }),
    ],
    ...overrides,
  };
}

describe('IntelLocalPanel', () => {
  it('shows unknown pilots last with the no-record label', () => {
    const { container } = render(<IntelLocalPanel local={local()} />);

    expect(screen.getByText('No record on Killreport')).toBeTruthy();
    const text = container.textContent ?? '';
    expect(text.indexOf('Busy')).toBeLessThan(text.indexOf('Nobody'));
  });

  it("shows each group's kills and losses", () => {
    render(<IntelLocalPanel local={local()} />);

    expect(screen.getByText('120 Kills')).toBeTruthy();
    expect(screen.getByText('15 Losses')).toBeTruthy();
  });

  it('shows the excluded-pilots note', () => {
    render(<IntelLocalPanel local={local({ unknownCount: 3 })} />);

    expect(
      screen.getByText(
        '3 pilots are not on Killreport and are left out of the groups.',
      ),
    ).toBeTruthy();
  });

  it('shows flags', () => {
    render(
      <IntelLocalPanel
        local={local({
          pilots: [pilot({ name: 'Alt', flags: [IntelPilotFlag.Cyno] })],
        })}
      />,
    );

    expect(screen.getByText('CYNO')).toBeTruthy();
  });

  it("lists a pilot's flags alphabetically", () => {
    render(
      <IntelLocalPanel
        local={local({
          pilots: [
            pilot({
              name: 'Alt',
              flags: [
                IntelPilotFlag.Fc,
                IntelPilotFlag.Links,
                IntelPilotFlag.Capital,
                IntelPilotFlag.BlackOps,
                IntelPilotFlag.Cyno,
              ],
            }),
          ],
        })}
      />,
    );

    const badges = [...document.querySelectorAll('[data-pilot-row] .tag')].map(
      (b) => b.textContent,
    );
    expect(badges).toEqual(['BLACK OPS', 'CAPITAL', 'CYNO', 'FC', 'LINKS']);
  });

  it('shows ISK efficiency over the kills and losses on hover', () => {
    render(
      <IntelLocalPanel
        local={local({
          pilots: [
            pilot({
              name: 'Hunter',
              kills30d: 7,
              losses30d: 2,
              iskDestroyed30d: 9e9,
              iskLost30d: 1e9,
              soloRatio30d: 1 / 7,
            }),
          ],
        })}
      />,
    );

    fireEvent.mouseEnter(screen.getByLabelText('7 kills, 2 losses'));
    expect(screen.getByText('ISK Efficiency')).toBeTruthy();
    expect(screen.getByText('Solo')).toBeTruthy();
  });

  it('explains a flag in one line on hover', () => {
    render(
      <IntelLocalPanel
        local={local({
          pilots: [
            pilot({
              name: 'Alt',
              flags: [IntelPilotFlag.Cyno],
              flagCounts: [{ flag: IntelPilotFlag.Cyno, count: 3 }],
            }),
          ],
        })}
      />,
    );

    fireEvent.mouseEnter(screen.getByText('CYNO'));
    expect(
      screen.getByText('Lost a ship with a cyno · 3 times · 30 days'),
    ).toBeTruthy();
  });

  it('shows the d-scan ship a pilot was matched to', () => {
    render(
      <IntelLocalPanel
        local={local({
          pilots: [
            pilot({
              name: 'Crystal Matilda',
              dscanShips: [{ id: 671, name: 'Erebus', metaGroupId: null }],
            }),
          ],
        })}
      />,
    );

    expect(screen.getByText('on D-scan: Erebus')).toBeTruthy();
  });

  it('shows ten pilots, then the rest on request', () => {
    const pilots = Array.from({ length: 12 }, (_, i) =>
      pilot({ name: `Pilot ${i + 1}`, character: { id: i + 1 } }),
    );
    render(<IntelLocalPanel local={local({ pilotCount: 12, pilots })} />);

    expect(screen.queryByText('Pilot 11')).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: 'Show other 2 pilots' }),
    );
    expect(screen.getByText('Pilot 11')).toBeTruthy();
  });

  it("lists an alliance's corporations when it is opened", () => {
    render(
      <IntelLocalPanel
        local={local({
          pilots: [
            pilot({
              name: 'Member',
              alliance: { id: 99, name: 'Fraternity.', ticker: 'FRT' },
            }),
          ],
        })}
      />,
    );
    const corpLinks = () =>
      screen
        .getAllByRole('link')
        .filter((a) => a.getAttribute('href') === '/corporations/10');
    const before = corpLinks().length;

    fireEvent.click(
      screen.getByRole('button', { name: 'Show corporations of Fraternity.' }),
    );
    expect(corpLinks().length).toBe(before + 1);
  });

  it("highlights a group's pilots while the group is hovered", () => {
    render(
      <IntelLocalPanel
        local={local({
          pilots: [
            pilot({
              name: 'Member',
              alliance: { id: 99, name: 'Fraternity.', ticker: 'FRT' },
            }),
            pilot({ name: 'Outsider', character: { id: 2 } }),
          ],
        })}
      />,
    );
    const row = (name: string) =>
      screen.getByText(name).closest('[data-pilot-row]');
    const group = screen
      .getAllByRole('link')
      .find(
        (a) =>
          a.getAttribute('href') === '/alliances/99' &&
          a.textContent?.includes('[FRT]'),
      )!
      .closest('[data-local-group]')!;

    fireEvent.mouseEnter(group);
    expect(row('Member')?.hasAttribute('data-highlighted')).toBe(true);
    expect(row('Outsider')?.hasAttribute('data-highlighted')).toBe(false);

    fireEvent.mouseLeave(group);
    expect(row('Member')?.hasAttribute('data-highlighted')).toBe(false);
  });

  it('lists pilots A to Z by default, unknown ones last', () => {
    render(
      <IntelLocalPanel
        local={local({
          pilots: [
            pilot({ name: 'zed', kills30d: 99, character: { id: 1 } }),
            pilot({
              name: 'Aaron',
              status: IntelPilotStatus.Unknown,
              character: null,
              corporation: null,
            }),
            pilot({ name: 'Mira', character: { id: 2 } }),
            pilot({ name: 'bob', character: { id: 3 } }),
          ],
        })}
      />,
    );

    const names = [...document.querySelectorAll('[data-pilot-row]')].map(
      (row) => row.querySelector('a, span')?.textContent,
    );
    expect(names).toEqual(['bob', 'Mira', 'zed', 'Aaron']);
  });

  it('keeps the threat order on request', () => {
    render(
      <IntelLocalPanel
        local={local({
          pilots: [
            pilot({ name: 'Busy', kills30d: 41, character: { id: 1 } }),
            pilot({ name: 'Andy', character: { id: 2 } }),
          ],
        })}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Threat' }));
    const rows = [...document.querySelectorAll('[data-pilot-row]')];
    expect(rows[0].textContent).toContain('Busy');
  });
});
