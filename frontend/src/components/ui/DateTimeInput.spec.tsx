import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import DateTimeInput from './DateTimeInput';

describe('DateTimeInput', () => {
  it('shows the day in English and the time as given', () => {
    render(
      <DateTimeInput
        date="2026-12-08"
        time="12:05"
        onChange={vi.fn()}
        aria-label="Start"
      />,
    );
    expect(screen.getByRole('button', { name: /Start/ })).toHaveTextContent(
      'Dec 8, 2026 12:05',
    );
  });

  it('says so when nothing is chosen', () => {
    render(
      <DateTimeInput date="" time="" onChange={vi.fn()} aria-label="Start" />,
    );
    expect(screen.getByRole('button', { name: /Start/ })).toHaveTextContent(
      'Select date and time',
    );
  });

  it('starts a newly picked day at 00:00 and stays open for the time', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <DateTimeInput
        date="2026-12-08"
        time=""
        max="2026-12-31"
        onChange={onChange}
        aria-label="Start"
      />,
    );

    await user.click(screen.getByRole('button', { name: /Start/ }));
    // The six-week grid ends on January 10th too; December's comes first.
    await user.click(screen.getAllByRole('gridcell', { name: '10' })[0]);

    expect(onChange).toHaveBeenCalledWith({
      date: '2026-12-10',
      time: '00:00',
    });
    expect(
      screen.getByRole('button', { name: 'Increase minute' }),
    ).toBeInTheDocument();
  });

  it('keeps the time when the day changes', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <DateTimeInput
        date="2026-12-08"
        time="18:30"
        max="2026-12-31"
        onChange={onChange}
        aria-label="Start"
      />,
    );

    await user.click(screen.getByRole('button', { name: /Start/ }));
    // The six-week grid ends on January 10th too; December's comes first.
    await user.click(screen.getAllByRole('gridcell', { name: '10' })[0]);

    expect(onChange).toHaveBeenCalledWith({
      date: '2026-12-10',
      time: '18:30',
    });
  });

  it('steps the minute without touching the hour', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <DateTimeInput
        date="2026-12-08"
        time="12:59"
        onChange={onChange}
        aria-label="Start"
      />,
    );

    await user.click(screen.getByRole('button', { name: /Start/ }));
    await user.click(screen.getByRole('button', { name: 'Increase minute' }));

    expect(onChange).toHaveBeenCalledWith({
      date: '2026-12-08',
      time: '12:00',
    });
  });

  it('wraps the hour below midnight', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <DateTimeInput
        date="2026-12-08"
        time="00:30"
        onChange={onChange}
        aria-label="Start"
      />,
    );

    await user.click(screen.getByRole('button', { name: /Start/ }));
    await user.click(screen.getByRole('button', { name: 'Decrease hour' }));

    expect(onChange).toHaveBeenCalledWith({
      date: '2026-12-08',
      time: '23:30',
    });
  });

  it('takes a typed minute on Enter', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <DateTimeInput
        date="2026-12-08"
        time="12:00"
        onChange={onChange}
        aria-label="Start"
      />,
    );

    await user.click(screen.getByRole('button', { name: /Start/ }));
    await user.click(screen.getByRole('textbox', { name: 'minute' }));
    await user.keyboard('45{Enter}');

    expect(onChange).toHaveBeenCalledWith({
      date: '2026-12-08',
      time: '12:45',
    });
  });

  it('drops a typed hour out of range', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <DateTimeInput
        date="2026-12-08"
        time="12:00"
        onChange={onChange}
        aria-label="Start"
      />,
    );

    await user.click(screen.getByRole('button', { name: /Start/ }));
    const hour = screen.getByRole('textbox', { name: 'hour' });
    await user.click(hour);
    await user.keyboard('99{Enter}');

    expect(onChange).not.toHaveBeenCalled();
    expect(hour).toHaveValue('12');
  });
});
