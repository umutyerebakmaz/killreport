import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { result } = vi.hoisted(() => ({
  result: {
    data: undefined as unknown,
    loading: false,
    error: undefined as Error | undefined,
  },
}));
vi.mock('@/generated/graphql', () => ({
  useWorkerStatusSubscriptionSubscription: () => result,
}));
vi.mock('@/components/Loader', () => ({
  default: ({ text }: { text: string }) => <p>{text}</p>,
}));

import WorkersPage from './page';

const queue = (name: string, messageCount: number, consumerCount: number) => ({
  name,
  messageCount,
  consumerCount,
  active: consumerCount > 0,
  health: messageCount > 0 && consumerCount === 0 ? 'STALLED' : 'OK',
  workerName: `worker:${name}`,
});

function show(queues: ReturnType<typeof queue>[]) {
  result.data = {
    workerStatusUpdates: {
      timestamp: '2027-01-01T12:00:00.000Z',
      healthy: true,
      databaseSizeMB: 2048,
      redis: null,
      queues,
      standaloneWorkers: [
        {
          name: 'worker:redisq',
          running: true,
          description: '',
          lastProgressAt: new Date().toISOString(),
        },
      ],
    },
  };
  render(<WorkersPage />);
}

beforeEach(() => {
  result.data = undefined;
  result.loading = false;
  result.error = undefined;
});

describe('WorkersPage', () => {
  it('lifts a stalled queue into Needs attention and names it', () => {
    show([
      queue('esi_moons_queue', 12, 0),
      queue('esi_character_info_queue', 0, 1),
    ]);
    const section = screen.getByRole('region', { name: /Needs attention/ });
    expect(within(section).getByText('Moons')).toBeInTheDocument();
    expect(screen.getAllByText('Moons')).toHaveLength(1);
    expect(screen.getByText('1 queue stalled: Moons')).toBeInTheDocument();
  });

  it('draws no attention section when nothing is wrong', () => {
    show([queue('esi_character_info_queue', 0, 1)]);
    expect(screen.queryByText(/Needs attention/)).toBeNull();
    expect(screen.getByText('All systems healthy')).toBeInTheDocument();
    expect(screen.getByText('RedisQ Stream')).toBeInTheDocument();
    expect(screen.getByText('just now')).toBeInTheDocument();
  });

  it('counts the retry queues without making them workers', () => {
    show([queue('killreport.wait', 4, 0), queue('killreport.parking', 9, 0)]);
    const section = screen.getByRole('region', { name: 'Retry queues' });
    expect(within(section).getByText('4')).toBeInTheDocument();
    expect(within(section).getByText('9')).toBeInTheDocument();
    expect(screen.getByText('9 parked messages')).toBeInTheDocument();
  });

  it('still shows the loading and the error screen', () => {
    result.loading = true;
    const { unmount } = render(<WorkersPage />);
    expect(
      screen.getByText('Connecting to worker status...'),
    ).toBeInTheDocument();
    unmount();

    result.loading = false;
    result.error = new Error('socket closed');
    render(<WorkersPage />);
    expect(screen.getByText('socket closed')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reconnect' })).toBeVisible();
  });
});
