import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { recordView, updateTeams, state } = vi.hoisted(() => ({
  recordView: vi.fn(async () => ({ data: { recordBattleReportView: true } })),
  updateTeams: vi.fn(),
  state: { report: undefined as unknown },
}));

vi.mock('@/components/Loader/Loader', () => ({ default: () => null }));

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'abcDEF1234' }),
}));

vi.mock('@/generated/graphql', () => ({
  // Without a report the page is loading: the count must not wait for it.
  useBattleReportQuery: () =>
    state.report
      ? { data: { battleReport: state.report }, loading: false, error: null }
      : { data: undefined, loading: true, error: null },
  useRecordBattleReportViewMutation: () => [recordView],
  useUpdateBattleReportTeamsMutation: () => [updateTeams, { loading: false }],
}));

import BattleReportPage from './page';

const unit = (id: number, name: string) => ({
  key: `alliance:${id}`,
  alliance: { id, name, ticker: name.slice(0, 3).toUpperCase() },
  corporation: null,
  character: null,
  pilots: 1,
  iskLost: 100,
  shipsLost: 1,
  damageDealt: 10,
});

function report(over: object = {}) {
  return {
    id: 'abcDEF1234',
    createdAt: '2026-12-11T00:00:00.000Z',
    ranges: [],
    summary: {
      killCount: 2,
      pilotCount: 2,
      iskLost: 200,
      firstKillAt: null,
      lastKillAt: null,
    },
    teams: [['alliance:1'], ['alliance:2']],
    canEdit: true,
    creator: { characterId: 90000001, name: 'Prep Pilot' },
    units: [unit(1, 'Alpha'), unit(2, 'Bravo')],
    pilots: [],
    ships: [],
    losses: [],
    ...over,
  };
}

beforeEach(() => {
  recordView.mockClear();
  updateTeams.mockReset();
  state.report = undefined;
  window.sessionStorage.clear();
});

describe('BattleReportPage views', () => {
  it('counts one view when the page opens', () => {
    render(<BattleReportPage />);
    expect(recordView).toHaveBeenCalledTimes(1);
    expect(recordView).toHaveBeenCalledWith({
      variables: { id: 'abcDEF1234' },
    });
  });

  it('does not count again in the same browser session', () => {
    render(<BattleReportPage />).unmount();
    render(<BattleReportPage />);
    expect(recordView).toHaveBeenCalledTimes(1);
  });
});

describe('BattleReportPage teams', () => {
  it('offers save and undo to the creator once teams change', () => {
    state.report = report();
    render(<BattleReportPage />);
    expect(screen.queryByRole('button', { name: 'Save teams' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Add team' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Move Bravo to team C' }),
    );
    expect(screen.getByRole('heading', { name: 'Team C' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.queryByRole('heading', { name: 'Team C' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save teams' })).toBeNull();
  });

  it('saves without empty teams', async () => {
    updateTeams.mockResolvedValue({
      data: {
        updateBattleReportTeams: {
          id: 'abcDEF1234',
          teams: [['alliance:2'], ['alliance:1']],
          canEdit: true,
        },
      },
    });
    state.report = report();
    render(<BattleReportPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Add team' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Move Alpha to team C' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save teams' }));

    expect(updateTeams).toHaveBeenCalledWith({
      variables: { id: 'abcDEF1234', teams: [['alliance:2'], ['alliance:1']] },
    });
    expect(
      await screen.findByRole('heading', { name: 'Team B' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save teams' })).toBeNull();
  });

  it('keeps the edited teams and shows the error when saving fails', async () => {
    updateTeams.mockRejectedValue(new Error('Not authenticated'));
    state.report = report();
    render(<BattleReportPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Add team' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Move Bravo to team C' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save teams' }));

    expect(await screen.findByText('Not authenticated')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Team C' })).toBeInTheDocument();
  });

  it('tells a visitor who is not the creator that changes are not saved', () => {
    state.report = report({ canEdit: false });
    render(<BattleReportPage />);

    fireEvent.click(
      screen.getByRole('button', { name: 'Move Alpha to team B' }),
    );

    expect(screen.getByText(/Changes are not saved/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save teams' })).toBeNull();
  });

  it('stops offering new teams at four', () => {
    state.report = report({
      teams: [['alliance:1'], ['alliance:2'], [], []],
    });
    render(<BattleReportPage />);
    expect(screen.queryByRole('button', { name: 'Add team' })).toBeNull();
  });

  it('names the creator, and nobody on an older report', () => {
    state.report = report();
    const { unmount } = render(<BattleReportPage />);
    expect(screen.getByText('Prep Pilot')).toBeInTheDocument();
    unmount();

    state.report = report({ creator: null });
    render(<BattleReportPage />);
    expect(screen.queryByText(/Prepared by/)).toBeNull();
  });
});

describe('BattleReportPage header', () => {
  const system = (id: number, name: string) => ({
    id,
    name,
    securityStatus: 0.1,
    constellation: { region: { id: 10000054, name: 'Aridia' } },
  });
  const range = (s: ReturnType<typeof system>, start: string, end: string) => ({
    solarSystem: s,
    start: `2026-12-09T${start}:00.000Z`,
    end: `2026-12-09T${end}:00.000Z`,
    killCount: 0,
    pilotCount: 0,
    iskLost: 0,
    firstKillAt: null as string | null,
    lastKillAt: null as string | null,
  });

  it('totals each opened range, with its kill window on hover', () => {
    state.report = report({
      ranges: [
        {
          ...range(system(1, 'Shafrak'), '10:00', '23:00'),
          killCount: 77,
          pilotCount: 79,
          iskLost: 12_400_000_000,
          firstKillAt: '2026-12-09T15:48:00.000Z',
          lastKillAt: '2026-12-09T16:06:00.000Z',
        },
        range(system(2, 'Defsunun'), '10:00', '23:00'),
      ],
    });
    render(<BattleReportPage />);
    fireEvent.click(screen.getByRole('button', { name: /\+1 system/ }));

    const [shafrak, defsunun] = screen
      .getAllByRole('listitem')
      .filter((li) => /Shafrak|Defsunun/.test(li.textContent ?? ''));
    expect(shafrak).toHaveTextContent('77 kills');
    expect(shafrak).toHaveTextContent('79 pilots');
    expect(within(shafrak).getByLabelText('Duration')).toHaveTextContent('18m');
    // A range without kills shows no duration.
    expect(defsunun).toHaveTextContent('0 kills');
    expect(within(defsunun).queryByLabelText('Duration')).toBeNull();
  });

  it('keeps many ranges to one line until they are opened', () => {
    state.report = report({
      ranges: [
        range(system(1, 'Shafrak'), '10:00', '23:00'),
        range(system(2, 'Defsunun'), '10:00', '23:00'),
        range(system(1, 'Shafrak'), '09:00', '09:30'),
      ],
    });
    render(<BattleReportPage />);

    expect(screen.getByText('Dec 9, 09:00–23:00 UTC')).toBeInTheDocument();
    // Rendered so it can slide open, but hidden until it does.
    const hidden = () =>
      screen.getByText('Defsunun').closest('[aria-hidden="true"]');
    expect(hidden()).not.toBeNull();

    const toggle = screen.getByRole('button', { name: /\+1 system/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(hidden()).toBeNull();
    expect(screen.getByText('Defsunun')).toBeInTheDocument();
    expect(screen.getByText('Dec 9, 09:00–09:30 UTC')).toBeInTheDocument();
  });

  it('offers nothing to open for a single range', () => {
    state.report = report({
      ranges: [range(system(1, 'Shafrak'), '10:00', '23:00')],
    });
    render(<BattleReportPage />);
    expect(screen.queryByRole('button', { name: /system|ranges/ })).toBeNull();
  });

  it('shows the views and the three totals', () => {
    state.report = report({
      views: 171,
      ranges: [range(system(1, 'Shafrak'), '10:00', '23:00')],
    });
    render(<BattleReportPage />);
    const header = within(
      screen.getByRole('heading', { name: 'Battle Report' }).closest('header')!,
    );
    expect(header.getByLabelText('Views')).toHaveTextContent('171');
    expect(header.getByText('ISK destroyed')).toBeInTheDocument();
    expect(header.getByText('pilots')).toBeInTheDocument();
    expect(header.getByText('kills')).toBeInTheDocument();
  });
});
