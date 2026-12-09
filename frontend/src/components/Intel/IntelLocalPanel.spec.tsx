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
    soloRatio30d: null,
    topShips: [],
    flags: [],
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
});
