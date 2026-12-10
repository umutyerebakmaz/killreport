import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/generated/graphql', () => ({
  useSearchSolarSystemsQuery: () => ({ data: undefined, loading: false }),
}));

import RangeRowsForm from './RangeRowsForm';

const initialRow = {
  systemId: 30000142,
  systemName: 'Jita',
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
const startTime = () =>
  screen.getByLabelText(/start \(utc\) time/i) as HTMLInputElement;
const endTime = () =>
  screen.getByLabelText(/end \(utc\) time/i) as HTMLInputElement;
const addButton = () => screen.getByRole('button', { name: /add row/i });

describe('RangeRowsForm', () => {
  it('opens prefilled from initial, day and time shown as UTC', () => {
    renderForm();
    expect(screen.getByText('Jita')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /start \(utc\)/i }).textContent,
    ).toBe('Dec 8, 2026');
    expect(startTime().value).toBe('12:00');
    expect(endTime().value).toBe('13:30');
  });

  it('adds rows with + and disables it at 5 rows', () => {
    renderForm();
    for (let i = 0; i < 4; i++) fireEvent.click(addButton());
    expect(rows()).toHaveLength(5);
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
    fireEvent.change(startTime(), { target: { value: '12:05' } });
    fireEvent.click(screen.getByRole('button', { name: /create/i }));
    expect(onSubmit).toHaveBeenCalledWith([
      {
        systemId: 30000142,
        start: '2026-12-08T12:05:00Z',
        end: '2026-12-08T13:30:00Z',
      },
    ]);
  });

  it('does not submit text that is not a valid time', () => {
    const onSubmit = vi.fn();
    renderForm({ onSubmit });
    fireEvent.change(endTime(), { target: { value: 'tomorrow' } });
    fireEvent.click(screen.getByRole('button', { name: /create/i }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toMatch(
      /date and time \(UTC\)/,
    );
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
