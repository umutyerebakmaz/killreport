import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/generated/graphql', () => ({
  useSearchSolarSystemsQuery: () => ({ data: undefined, loading: false }),
}));

import RangeRowsForm from './RangeRowsForm';

const initialRow = {
  systemId: 30000142,
  systemName: 'Jita',
  systemRegion: 'The Forge',
  start: '2026-12-08T12:00:00Z',
  end: '2026-12-08T13:30:00Z',
};

const renderForm = (props: Partial<Parameters<typeof RangeRowsForm>[0]> = {}) =>
  render(
    <RangeRowsForm
      initial={[initialRow]}
      onSubmit={vi.fn()}
      submitting={false}
      error={null}
      {...props}
    />,
  );

const rows = () => screen.getAllByRole('group');
const addButton = () => screen.getByRole('button', { name: /add row/i });
const analysis = () => screen.getByRole('list', { name: /analysis/i });

describe('RangeRowsForm', () => {
  it('opens prefilled from initial, day and time shown as UTC', () => {
    renderForm();
    expect(screen.getByText('Jita')).toBeTruthy();
    expect(screen.getByText('The Forge')).toBeTruthy();
    expect(screen.getByRole('button', { name: /^start\b/i }).textContent).toBe(
      'Dec 8, 2026 12:00',
    );
    expect(screen.getByRole('button', { name: /^end\b/i }).textContent).toBe(
      'Dec 8, 2026 13:30',
    );
  });

  it("shows the picked system's security status", () => {
    renderForm({ initial: [{ ...initialRow, systemSecurity: 0.946 }] });
    expect(screen.getByText('0.9')).toBeTruthy();
  });

  it('folds a removed row shut before taking it out', () => {
    vi.useFakeTimers();
    try {
      renderForm();
      fireEvent.click(addButton());
      fireEvent.click(
        within(rows()[1]).getByRole('button', { name: /remove row/i }),
      );
      // Hidden at once, still in the page while it folds.
      expect(rows()).toHaveLength(1);
      expect(screen.getAllByRole('group', { hidden: true })).toHaveLength(2);
      act(() => vi.advanceTimersByTime(200));
      expect(screen.getAllByRole('group', { hidden: true })).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('adds rows with + and disables it at 10 rows', () => {
    renderForm();
    for (let i = 0; i < 9; i++) fireEvent.click(addButton());
    expect(rows()).toHaveLength(10);
    expect((addButton() as HTMLButtonElement).disabled).toBe(true);
  });

  it('removes a row, but never the last one', () => {
    renderForm();
    fireEvent.click(addButton());
    expect(rows()).toHaveLength(2);
    fireEvent.click(
      within(rows()[0]).getByRole('button', { name: /remove row/i }),
    );
    expect(rows()).toHaveLength(1);
    expect(
      (
        within(rows()[0]).getByRole('button', {
          name: /remove row/i,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });

  it('submits times as Z-terminated ISO strings', () => {
    const onSubmit = vi.fn();
    renderForm({ onSubmit });
    fireEvent.click(screen.getByRole('button', { name: /create/i }));
    expect(onSubmit).toHaveBeenCalledWith([
      {
        systemId: 30000142,
        start: '2026-12-08T12:00:00Z',
        end: '2026-12-08T13:30:00Z',
      },
    ]);
  });

  it('does not submit a row with no end', () => {
    const onSubmit = vi.fn();
    renderForm({ onSubmit, initial: [{ ...initialRow, end: '' }] });
    fireEvent.click(screen.getByRole('button', { name: /create/i }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toMatch(/date and time\./);
  });

  it('does not submit a row without a system', () => {
    const onSubmit = vi.fn();
    renderForm({
      initial: [{ systemId: null, systemName: '', start: '', end: '' }],
    });
    fireEvent.click(screen.getByRole('button', { name: /create/i }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toMatch(/solar system/i);
  });

  it('shows the server error under the form', () => {
    renderForm({ error: 'Total duration exceeds 24 hours' });
    expect(screen.getByRole('alert').textContent).toBe(
      'Total duration exceeds 24 hours',
    );
  });

  it('disables submit while submitting', () => {
    renderForm({ submitting: true });
    expect(
      (screen.getByRole('button', { name: /creating/i }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });
});

describe('RangeRowsForm, new rows and actions', () => {
  it("opens a new row with the last row's start and end and no system", () => {
    renderForm();
    fireEvent.click(addButton());
    const second = rows()[1];
    expect(
      within(second).getByRole('button', { name: /^start\b/i }).textContent,
    ).toMatch(/Dec 8, 2026 12:00/);
    expect(
      within(second).getByRole('button', { name: /^end\b/i }).textContent,
    ).toMatch(/Dec 8, 2026 13:30/);
    expect(
      within(second).getByRole('textbox', { name: /solar system/i }),
    ).toBeTruthy();
  });

  it('runs the second action with the same checked rows', () => {
    const onSubmit = vi.fn();
    const onRun = vi.fn();
    renderForm({
      onSubmit,
      submitLabel: 'Update',
      secondaryAction: { label: 'Create new BR', onRun },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create new BR' }));
    expect(onRun).toHaveBeenCalledWith([
      {
        systemId: 30000142,
        start: '2026-12-08T12:00:00Z',
        end: '2026-12-08T13:30:00Z',
      },
    ]);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('keeps submit off until something changed, when asked to', () => {
    renderForm({ submitLabel: 'Update', submitRequiresChange: true });
    const update = () =>
      screen.getByRole('button', { name: 'Update' }) as HTMLButtonElement;
    expect(update().disabled).toBe(true);
    fireEvent.click(addButton());
    expect(update().disabled).toBe(false);
  });

  it('allows submit with unchanged ranges when something else changed', () => {
    renderForm({
      submitLabel: 'Update',
      submitRequiresChange: true,
      otherChanges: true,
    });
    expect(
      (screen.getByRole('button', { name: 'Update' }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
  });
});

describe('RangeRowsForm Analyze', () => {
  const preview = {
    killCount: 4,
    withinLimits: true,
    ranges: [
      {
        killCount: 4,
        pilotCount: 4,
        iskLost: 36_000_000,
        firstKillAt: '2026-12-08T12:04:00.000Z',
        lastKillAt: '2026-12-08T12:05:00.000Z',
      },
    ],
  };

  it('asks for a preview of the checked rows', () => {
    const onAnalyze = vi.fn();
    renderForm({ onAnalyze, preview: null });
    fireEvent.click(screen.getByRole('button', { name: /analyze/i }));
    expect(onAnalyze).toHaveBeenCalledWith([
      {
        systemId: 30000142,
        start: '2026-12-08T12:00:00Z',
        end: '2026-12-08T13:30:00Z',
      },
    ]);
  });

  it('shows each system in its own box below the rows once analysed', () => {
    const { rerender } = renderForm({ onAnalyze: vi.fn(), preview: null });
    fireEvent.click(screen.getByRole('button', { name: /analyze/i }));
    rerender(
      <RangeRowsForm
        initial={[initialRow]}
        onSubmit={vi.fn()}
        submitting={false}
        error={null}
        onAnalyze={vi.fn()}
        preview={preview}
      />,
    );
    const status = within(analysis()).getByRole('status');
    expect(status.textContent).toMatch(/4 killmails/);
    expect(status.textContent).toMatch(/4 pilots/);
    expect(status.textContent).toMatch(/36\.0?0?M/);
    expect(status.textContent).toMatch(/12:04.*12:05/);
    expect(within(analysis()).getByText('Jita')).toBeTruthy();
    expect(within(rows()[0]).queryByRole('status')).toBeNull();
  });

  it('says so for a row without kills', () => {
    const { rerender } = renderForm({ onAnalyze: vi.fn(), preview: null });
    fireEvent.click(screen.getByRole('button', { name: /analyze/i }));
    rerender(
      <RangeRowsForm
        initial={[initialRow]}
        onSubmit={vi.fn()}
        submitting={false}
        error={null}
        onAnalyze={vi.fn()}
        preview={{
          killCount: 0,
          withinLimits: false,
          ranges: [
            {
              killCount: 0,
              pilotCount: 0,
              iskLost: 0,
              firstKillAt: null,
              lastKillAt: null,
            },
          ],
        }}
      />,
    );
    expect(within(analysis()).getByRole('status').textContent).toMatch(
      /no killmails/i,
    );
  });

  it('hides a preview that no longer matches the rows', () => {
    const { rerender } = renderForm({ onAnalyze: vi.fn(), preview: null });
    fireEvent.click(screen.getByRole('button', { name: /analyze/i }));
    const props = {
      initial: [initialRow],
      onSubmit: vi.fn(),
      submitting: false,
      error: null,
      onAnalyze: vi.fn(),
      preview,
    };
    rerender(<RangeRowsForm {...props} />);
    expect(screen.queryByRole('list', { name: /analysis/i })).not.toBeNull();
    fireEvent.click(addButton());
    expect(screen.queryByRole('list', { name: /analysis/i })).toBeNull();
  });
});

describe('RangeRowsForm toolbar', () => {
  it('puts the buttons above the rows when asked, the page adding its own', () => {
    renderForm({
      actionsAbove: true,
      extraActions: <button type="button">Add team</button>,
    });
    const [firstRow] = rows();
    const addTeam = screen.getByRole('button', { name: 'Add team' });
    // The toolbar comes first in the document, as the tabs above their panel.
    expect(
      addTeam.compareDocumentPosition(firstRow) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(addButton().compareDocumentPosition(firstRow)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });
});
