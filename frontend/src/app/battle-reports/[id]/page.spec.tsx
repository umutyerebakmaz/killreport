import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { recordView, update, create, remove, push, state } = vi.hoisted(() => ({
  recordView: vi.fn(async () => ({ data: { recordBattleReportView: true } })),
  update: vi.fn(),
  create: vi.fn(),
  remove: vi.fn(),
  push: vi.fn(),
  state: {
    report: undefined as unknown,
    user: { characterId: '90000001' } as object | null,
    previewError: undefined as Error | undefined,
  },
}));

// The rows the stand-in form hands to its actions.
const ROWS = [
  {
    systemId: 30000142,
    start: '2026-12-09T10:00:00Z',
    end: '2026-12-09T11:00:00Z',
  },
];
const ROWS_INPUT = [
  {
    solarSystemId: 30000142,
    start: '2026-12-09T10:00:00Z',
    end: '2026-12-09T11:00:00Z',
  },
];

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: state.user, isLoading: false }),
}));
vi.mock('@/components/AuthButton/AuthButton', () => ({
  default: () => <button type="button">LOGIN</button>,
}));
// The form has its own tests; here it only shows which actions the page
// gives it and runs them with fixed rows.
vi.mock('@/components/BattleReport/RangeRowsForm', () => ({
  default: (props: {
    onSubmit: (rows: typeof ROWS) => void;
    submitLabel?: string;
    submitRequiresChange?: boolean;
    otherChanges?: boolean;
    secondaryAction?: { label: string; onRun: (rows: typeof ROWS) => void };
    error: string | null;
    extraActions?: React.ReactNode;
  }) => (
    <div>
      <button
        type="button"
        disabled={props.submitRequiresChange && !props.otherChanges}
        onClick={() => props.onSubmit(ROWS)}
      >
        {props.submitLabel}
      </button>
      {props.secondaryAction && (
        <button
          type="button"
          onClick={() => props.secondaryAction!.onRun(ROWS)}
        >
          {props.secondaryAction.label}
        </button>
      )}
      {props.extraActions}
      {props.error && <p role="alert">{props.error}</p>}
    </div>
  ),
}));

vi.mock('@/components/Loader/Loader', () => ({ default: () => null }));

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'abcDEF1234' }),
  useRouter: () => ({ push }),
}));

vi.mock('@/generated/graphql', () => ({
  // Without a report the page is loading: the count must not wait for it.
  useBattleReportQuery: () =>
    state.report
      ? { data: { battleReport: state.report }, loading: false, error: null }
      : { data: undefined, loading: true, error: null },
  useRecordBattleReportViewMutation: () => [recordView],
  useUpdateBattleReportMutation: () => [update, { loading: false }],
  useCreateBattleReportMutation: () => [create, { loading: false }],
  useDeleteBattleReportMutation: () => [remove, { loading: false }],
  useBattleReportPreviewLazyQuery: () => [
    vi.fn(),
    { data: undefined, loading: false, error: state.previewError },
  ],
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
  update.mockReset();
  create.mockReset();
  push.mockReset();
  state.report = undefined;
  state.user = { characterId: '90000001' };
  state.previewError = undefined;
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
  it('lets the creator undo moved teams, and Update save them', () => {
    state.report = report();
    render(<BattleReportPage />);
    const updateButton = () =>
      screen.getByRole('button', { name: 'Update' }) as HTMLButtonElement;
    expect(updateButton().disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Add team' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Move Bravo to team C' }),
    );
    expect(screen.getByRole('heading', { name: 'Team C' })).toBeInTheDocument();
    expect(updateButton().disabled).toBe(false);
    expect(screen.getByText(/Update saves them/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.queryByRole('heading', { name: 'Team C' })).toBeNull();
    expect(updateButton().disabled).toBe(true);
  });

  it('saves the ranges with the moved teams, without empty ones', async () => {
    update.mockResolvedValue({
      data: {
        updateBattleReport: {
          id: 'abcDEF1234',
          teams: [['alliance:2'], ['alliance:1']],
        },
      },
    });
    state.report = report();
    render(<BattleReportPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Add team' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Move Alpha to team C' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Update' }));

    expect(update).toHaveBeenCalledWith({
      variables: {
        id: 'abcDEF1234',
        ranges: ROWS_INPUT,
        teams: [['alliance:2'], ['alliance:1']],
      },
    });
    expect(
      await screen.findByRole('heading', { name: 'Team B' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Update saves them/)).toBeNull();
  });

  it('lets the creator save the rows as a new report too', () => {
    state.report = report();
    render(<BattleReportPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Create new BR' }));
    expect(update).not.toHaveBeenCalled();
    expect(create).toHaveBeenCalledWith({
      variables: { ranges: ROWS_INPUT },
    });
  });

  it('keeps the edited teams and shows the error when saving fails', async () => {
    update.mockRejectedValue(new Error('Not authenticated'));
    state.report = report();
    render(<BattleReportPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Add team' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Move Bravo to team C' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Update' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Not authenticated',
    );
    expect(screen.getByRole('heading', { name: 'Team C' })).toBeInTheDocument();
  });

  it('offers another pilot only Create new BR, and opens the new report', async () => {
    create.mockResolvedValue({
      data: { createBattleReport: { id: 'newREP1234' } },
    });
    state.report = report({ canEdit: false });
    render(<BattleReportPage />);

    fireEvent.click(
      screen.getByRole('button', { name: 'Move Alpha to team B' }),
    );
    expect(screen.getByText(/Changes are not saved/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Update' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Create new BR' }));
    expect(create).toHaveBeenCalledWith({ variables: { ranges: ROWS_INPUT } });
    await vi.waitFor(() =>
      expect(push).toHaveBeenCalledWith('/battle-reports/newREP1234'),
    );
  });

  it('shows why Analyze failed', () => {
    state.previewError = new Error('A range must start before it ends');
    state.report = report();
    render(<BattleReportPage />);
    expect(screen.getByRole('alert').textContent).toBe(
      'A range must start before it ends',
    );
  });

  it('asks a visitor to log in instead of showing the form', () => {
    state.user = null;
    state.report = report({ canEdit: false });
    render(<BattleReportPage />);
    expect(screen.getByText(/Log in with EVE Online/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create new BR' })).toBeNull();
    // Anyone may try teams out, so Add team waits beside Log in.
    expect(
      screen.getByRole('button', { name: 'Add team' }),
    ).toBeInTheDocument();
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

describe('BattleReportPage delete', () => {
  it('lets the creator delete the report after asking once more', async () => {
    remove.mockResolvedValue({ data: { deleteBattleReport: true } });
    state.report = report();
    render(<BattleReportPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Delete report' }));
    expect(
      screen.getByText('Delete this report for good?'),
    ).toBeInTheDocument();
    expect(remove).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await vi.waitFor(() =>
      expect(push).toHaveBeenCalledWith('/battle-reports'),
    );
    expect(remove).toHaveBeenCalledWith({ variables: { id: 'abcDEF1234' } });
  });

  it('steps back on Cancel', () => {
    state.report = report();
    render(<BattleReportPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete report' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(
      screen.getByRole('button', { name: 'Delete report' }),
    ).toBeInTheDocument();
  });

  it('shows why a delete failed and stays on the report', async () => {
    remove.mockRejectedValue(
      new Error('Only the report\u2019s creator can delete it'),
    );
    state.report = report();
    render(<BattleReportPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete report' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/creator/);
    expect(push).not.toHaveBeenCalled();
  });

  it('offers no delete to anyone but the creator', () => {
    state.report = report({ canEdit: false });
    render(<BattleReportPage />);
    expect(screen.queryByRole('button', { name: 'Delete report' })).toBeNull();
  });
});

describe('BattleReportPage pilot sort', () => {
  const pilot = (
    characterId: number,
    name: string,
    unitKey: string,
    damageDealt: number,
    lossValue: number | null,
  ) => ({
    characterId,
    character: { id: characterId, name },
    unitKey,
    corporationId: 98000001,
    corporation: null,
    alliance: null,
    ships: [
      {
        shipType: null,
        damageDealt,
        kills: 0,
        lossValue,
        lossKillmailId: lossValue ? characterId : null,
        damageTaken: null,
      },
    ],
  });
  const names = (panel: HTMLElement) =>
    within(panel)
      .getAllByRole('link', { name: /^(Lost|Hit)/ })
      .map((link) => link.textContent);

  it('sorts every team column by losses, or by damage, and keeps the choice', () => {
    state.report = report({
      pilots: [
        pilot(1, 'Lost A', 'alliance:1', 10, 500),
        pilot(2, 'Hit A', 'alliance:1', 900, null),
        pilot(3, 'Lost B', 'alliance:2', 10, 500),
        pilot(4, 'Hit B', 'alliance:2', 900, null),
      ],
    });
    render(<BattleReportPage />);
    const panel = screen.getByRole('tabpanel');
    const losses = screen.getByRole('button', { name: 'Losses' });
    expect(losses).toHaveAttribute('aria-pressed', 'true');
    expect(names(panel)).toEqual(['Lost A', 'Hit A', 'Lost B', 'Hit B']);

    fireEvent.click(screen.getByRole('button', { name: 'Damage' }));
    expect(names(panel)).toEqual(['Hit A', 'Lost A', 'Hit B', 'Lost B']);

    fireEvent.click(screen.getByRole('tab', { name: 'Ships' }));
    expect(screen.queryByRole('button', { name: 'Damage' })).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Pilots' }));
    expect(screen.getByRole('button', { name: 'Damage' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});

describe('BattleReportPage ship toggles', () => {
  const hull = (id: number, name: string, group: string, groupId: number) => ({
    id,
    name,
    group: { id: groupId, name: group },
    metaGroupId: null,
    dogmaAttributes: [],
  });
  const typhoon = hull(644, 'Typhoon', 'Battleship', 27);
  const raven = hull(638, 'Raven', 'Battleship', 27);
  const scythe = hull(631, 'Scythe', 'Cruiser', 26);
  const shipRow = (shipType: typeof typhoon, pilots: number) => ({
    unitKey: 'alliance:1',
    shipType,
    pilots,
    lost: 0,
    iskLost: 0,
  });
  const pilot = (
    characterId: number,
    shipType: typeof typhoon,
    damageDealt: number,
  ) => ({
    characterId,
    character: { id: characterId, name: `Pilot ${characterId}` },
    unitKey: 'alliance:1',
    corporationId: 98000001,
    corporation: null,
    alliance: null,
    ships: [
      {
        shipType,
        damageDealt,
        kills: 0,
        lossValue: null,
        lossKillmailId: null,
        damageTaken: null,
      },
    ],
  });
  const hullNames = (panel: HTMLElement) =>
    [...panel.querySelectorAll('li .text-orange-400')].map(
      (el) => el.textContent,
    );

  it('groups ships and switches their figures, and only on the ships tab', () => {
    state.report = report({
      ships: [shipRow(typhoon, 5), shipRow(raven, 3), shipRow(scythe, 8)],
      pilots: [
        pilot(1, typhoon, 100),
        pilot(2, raven, 900),
        pilot(3, scythe, 0),
      ],
    });
    render(<BattleReportPage />);
    expect(screen.queryByRole('group', { name: 'Group ships' })).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Ships' }));
    const panel = screen.getByRole('tabpanel');
    // Types and lost by default: the most flown first.
    expect(hullNames(panel)).toEqual(['Scythe', 'Typhoon', 'Raven']);

    fireEvent.click(screen.getByRole('button', { name: 'Dmg' }));
    expect(screen.getByRole('button', { name: 'Dmg' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(hullNames(panel)).toEqual(['Raven', 'Typhoon', 'Scythe']);

    fireEvent.click(screen.getByRole('button', { name: 'Groups' }));
    expect(hullNames(panel)).toEqual(['Battleship', 'Cruiser']);
    expect(
      within(panel).getByText('Battleship').closest('li'),
    ).toHaveTextContent('2 types');

    // The choice survives a trip to another tab.
    fireEvent.click(screen.getByRole('tab', { name: 'Pilots' }));
    expect(screen.queryByRole('group', { name: 'Ship figures' })).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Ships' }));
    expect(screen.getByRole('button', { name: 'Groups' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});
