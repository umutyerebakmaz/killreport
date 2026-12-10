import { act, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { battleReportNewUrl } from '@/utils/battleReport';

const killmail = {
  id: 123,
  killmailHash: 'abc',
  killmailTime: '2026-12-08T12:30:00Z',
  solarSystem: { id: 30000142, name: 'Jita', securityStatus: 0.9 },
  victim: null,
  attackers: [],
  fitting: null,
};

vi.mock('@/generated/graphql', () => ({
  useKillmailQuery: () => ({
    data: { killmail },
    loading: false,
    error: undefined,
  }),
  useCharacterFlagsQuery: () => ({ data: undefined }),
}));

vi.mock('@/hooks/useTracker', () => ({
  useTracker: () => ({ signedIn: false }),
}));
vi.mock('@/utils/trackDialogEntries', () => ({
  killmailTrackEntries: () => [],
}));
vi.mock('@/components/AttackersCard', () => ({ default: () => null }));
vi.mock('@/components/FitScreen/FitScreen', () => ({ default: () => null }));
vi.mock('@/components/KillmailSummaryCard/KillmailSummaryCard', () => ({
  default: () => null,
}));
vi.mock('@/components/Tracker/TrackDialog', () => ({ default: () => null }));
vi.mock('@/components/PilotFlagBadges/PilotFlagBadges', () => ({
  default: () => null,
}));
vi.mock('@/components/Loader/Loader', () => ({ Loader: () => null }));

import KillmailDetailPage from './page';

describe('killmail detail page', () => {
  it('links to a new battle report for the kill system and time', async () => {
    const params = Promise.resolve({ id: '123' });
    await act(async () => {
      render(<KillmailDetailPage params={params} />);
    });

    const link = await screen.findByRole('link', { name: /battle report/i });
    expect(link.getAttribute('href')).toBe(
      battleReportNewUrl(30000142, '2026-12-08T12:30:00Z'),
    );
  });
});
