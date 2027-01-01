import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { flags, url, subscription } = vi.hoisted(() => ({
  flags: { current: undefined as unknown },
  url: { current: '' },
  subscription: vi.fn<(options: object) => unknown>(() => ({})),
}));

const character = {
  id: 2113983724,
  name: 'Test Pilot',
  title: null,
  characterTitle: null,
  achievementScore: null,
  corporation: { id: 1000, name: 'Test Corp' },
  alliance: null,
  birthday: '2015-01-01T00:00:00Z',
  updatedAt: '2026-12-26T00:00:00Z',
  securityStatus: null,
};

vi.mock('@/generated/graphql', async (importOriginal) => {
  const none = () => ({ data: undefined, loading: false, error: undefined });
  return {
    ...(await importOriginal<typeof import('@/generated/graphql')>()),
    useCharacterQuery: () => ({ ...none(), data: { character } }),
    useCharacterFlagsQuery: () => ({ ...none(), data: flags.current }),
    useCharacterCorporationHistoryQuery: none,
    useCharacterKillmailsQuery: none,
    useCharacterTopAllianceTargetsQuery: none,
    useCharacterTopCorporationTargetsQuery: none,
    useCharacterTopShipsQuery: none,
    useCharacterTopShipTargetsQuery: none,
    useKillmailsDateCountsQuery: none,
    useNewKillmailSubscription: (options: object) => subscription(options),
  };
});
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(url.current),
}));
vi.mock('@/components/Loader/Loader', () => ({ Loader: () => null }));
vi.mock('@/components/KillmailsTable', () => ({ default: () => null }));
vi.mock('@/components/Paginator/Paginator', () => ({ default: () => null }));
vi.mock('@/components/Tracker/TrackButton', () => ({ default: () => null }));
vi.mock('@/components/DiscordWebhook/DiscordWebhookButton', () => ({
  default: () => null,
}));

import { IntelPilotFlag } from '@/generated/graphql';
import CharacterDetailPage from './page';

async function renderPage() {
  const params = Promise.resolve({ id: String(character.id) });
  await act(async () => {
    render(<CharacterDetailPage params={params} />);
  });
  await screen.findByRole('heading', { name: 'Test Pilot' });
}

describe('character detail page', () => {
  beforeEach(() => {
    flags.current = undefined;
    url.current = '';
  });

  it("shows the pilot's Intel flags", async () => {
    flags.current = {
      characterFlags: [
        { flag: IntelPilotFlag.Titan, count: 3 },
        { flag: IntelPilotFlag.Cyno, count: 1 },
      ],
    };

    await renderPage();

    const badges = [...document.querySelectorAll('.tag')].map(
      (b) => b.textContent,
    );
    expect(badges).toEqual(['CYNO', 'TITAN']);
  });

  it('follows the pilot live on the first page of the killmails tab', async () => {
    await renderPage();

    expect(subscription.mock.lastCall?.[0]).toMatchObject({
      skip: false,
      variables: { scope: { characterId: character.id } },
    });
  });

  it.each(['tab=bio', 'tab=killmails&page=2'])(
    'has the live feed off on ?%s',
    async (query) => {
      url.current = query;
      await renderPage();

      expect(subscription.mock.lastCall?.[0]).toMatchObject({ skip: true });
    },
  );

  it('renders without badges while the flags load', async () => {
    await renderPage();

    expect(document.querySelectorAll('.tag')).toHaveLength(0);
  });
});
