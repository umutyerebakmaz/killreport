import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { auth } = vi.hoisted(() => ({
  auth: {
    user: null as { characterId: string; characterName: string } | null,
    isLoading: false,
  },
}));

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));
vi.mock('@/components/AuthButton/AuthButton', () => ({
  default: () => <button type="button">LOGIN</button>,
}));
vi.mock('@/components/Loader/Loader', () => ({ default: () => null }));
vi.mock('@/components/BattleReport/RangeRowsForm', () => ({
  default: () => <form aria-label="ranges" />,
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/generated/graphql', () => ({
  useBattleReportPreviewLazyQuery: () => [
    vi.fn(),
    { data: undefined, loading: false },
  ],
  useCreateBattleReportMutation: () => [vi.fn(), { loading: false }],
  useSearchSolarSystemQuery: () => ({ data: undefined }),
}));

import NewBattleReportPage from './page';

beforeEach(() => {
  auth.user = null;
  auth.isLoading = false;
});

describe('NewBattleReportPage', () => {
  it('asks a visitor to log in instead of showing the form', () => {
    render(<NewBattleReportPage />);
    expect(
      screen.getByText('Log in with EVE Online to create a battle report.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'LOGIN' })).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'ranges' })).toBeNull();
  });

  it('shows the form to a logged-in character', () => {
    auth.user = { characterId: '1', characterName: 'Pilot' };
    render(<NewBattleReportPage />);
    expect(screen.getByRole('form', { name: 'ranges' })).toBeInTheDocument();
  });
});
